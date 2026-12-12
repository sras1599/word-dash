import { useCallback, useEffect, useRef, useState } from 'react'
import { useMachine } from '@xstate/react'
import { useNavigate } from 'react-router-dom'
import type { Card, GameState, WordBoardState } from '../../../lib/gameTypes'
import { claimLobbySocket, createWsClient, handoffToLobby, type WsClient } from '../../../lib/ws'
import { session } from '../../../lib/session'
import { getRoomSession } from '../../../lib/api'
import { duration } from '../../../lib/turnTimer'
import { isMissingSessionError } from '../../../lib/useRoomSessionExit'
import { soundEngine } from '../../../lib/sound'
import { gameMachine } from '../state/gameMachine'
import { canDiscardCard, canDrawCard, canPlaceCard } from '../state/gameReducer'
import { useGameClock } from './useGameClock'

export function createClientActionId(): string {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 0x0f) | 0x40
    bytes[8] = (bytes[8] & 0x3f) | 0x80
    return Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
}

export function useGameRoom(roomCode: string | undefined, localPlayerId: string) {
    const navigate = useNavigate()
    const [ended, setEnded] = useState<string>()
    const [notice, setNotice] = useState<string>()
    const [offset, setOffset] = useState(0)
    const [lostAt, setLostAt] = useState<number>()
    const [estimatedEnd, setEstimatedEnd] = useState<number>()
    const [now, setNow] = useState(() => Date.now())
    const [connectionError, setConnectionError] = useState(false)
    const [snapshot, send] = useMachine(gameMachine)
    const wsRef = useRef<WsClient | null>(null)
    const connection = useRef<{ key: string; ws: WsClient } | null>(null)
    const [rejectionFeedback, setRejectionFeedback] = useState<string | null>(null)
    const [rejectionCount, setRejectionCount] = useState(0)
    const restartTimer = useRef<number | undefined>(undefined)
    const [restartPending, setRestartPending] = useState(false)
    const [restartError, setRestartError] = useState<string | null>(null)
    const gameState = snapshot.context.gameState
    const confirmedWordBoard = snapshot.context.authoritativeGameState?.players
        .find((player) => player.id === localPlayerId)?.wordBoard
    const blocked = connectionError || !!ended || !!gameState?.paused
    const counting = connectionError || (gameState?.phase === 'playing' && gameState.players.some(p => !p.isConnected && !p.isBot))
    useEffect(() => {
        if (!counting) return
        const id = window.setInterval(() => setNow(Date.now()), 500)
        return () => window.clearInterval(id)
    }, [counting])
    const drawAllowed = !blocked && canDrawCard(gameState, localPlayerId)
    const discardPileHasCard = !!gameState?.discardPileTop
    const placementAllowed = !blocked && canPlaceCard(gameState)
    const discardAllowed = !blocked && canDiscardCard(gameState, localPlayerId)
    const { reconcileClock, timeRemainingMs, turnDurationMs } = useGameClock(
        !blocked && gameState?.phase === 'playing' && gameState.turn.phase !== 'idle',
    )

    useEffect(() => {
        if (!roomCode || !localPlayerId) {
            send({ type: 'INVALID_SESSION' })
            return
        }

        send({ type: 'CONNECTING' })

        const lifetime = new AbortController()
        const transferred = claimLobbySocket(roomCode, localPlayerId)
        const key = roomCode + '/' + localPlayerId
        const existing = connection.current?.key === key ? connection.current.ws : null
        const ws = transferred ?? existing ?? createWsClient(roomCode, localPlayerId)
        connection.current = { key, ws }
        wsRef.current = ws
        ws.enableGameRecovery()
        let disconnected = false
        let checking: AbortController | undefined
        let noticeTimer: number | undefined
        const room = { roomCode, playerId: localPlayerId }
        function notify(text: string) {
            window.clearTimeout(noticeTimer)
            setNotice(text)
            noticeTimer = window.setTimeout(() => setNotice(undefined), 4500)
        }
        function finish(message: string, clear = true) {
            checking?.abort()
            ws.close()
            if (clear) session.clear(room)
            setEnded(message)
        }
        function foreground() {
            if (!document.hidden) ws.retry(disconnected)
        }
        function online() { ws.retry(disconnected) }
        window.addEventListener('online', online, { signal: lifetime.signal })
        document.addEventListener('visibilitychange', foreground, { signal: lifetime.signal })
        window.addEventListener('pageshow', foreground, { signal: lifetime.signal })
        let rejectionTimer: number | undefined
        let matchId: number | undefined
        let handedOff = false

        function followLobby() {
            if (handedOff || !roomCode) return
            handedOff = true
            checking?.abort()
            handoffToLobby(roomCode, localPlayerId, ws)
            navigate('/lobby', { replace: true })
        }

        ws.on('lobby:restarted', followLobby)
        ws.on('lobby:state', followLobby)

        function onTimedEvent<Payload>(event: string, handle: (payload: Payload) => void) {
            ws.on(event, (payload, meta) => {
                reconcileClock(meta)
                handle(payload as Payload)
            })
        }

        ws.on('connection:departed', () => {
            checking?.abort()
            ws.close()
            session.clear(room)
            navigate('/', { replace: true })
        })
        ws.on('connection:replaced', () => finish('This game is open in another tab.', false))
        ws.on('connection:closed', () => {
            if (!disconnected) {
                disconnected = true
                const at = Date.now()
                setNow(at)
                setLostAt(at)
                setConnectionError(true)
            }
            if (checking) return
            const check = new AbortController()
            checking = check
            void getRoomSession(room.roomCode, localPlayerId, AbortSignal.any([check.signal, AbortSignal.timeout(6000)]))
                .then(status => {
                    if (check.signal.aborted) return
                    if (status.remainingMs !== undefined) setEstimatedEnd(Date.now() + status.remainingMs)
                    if (!status.exists) finish('This room has closed.')
                    else if (!status.inRoom) finish('Your seat has expired or you left the match.')
                })
                .catch(() => { /* An unavailable server cannot confirm a departure. */ })
                .finally(() => { if (checking === check) checking = undefined })
        })

        ws.on('game:forfeited', payload => notify(`${(payload as { name: string }).name} left the game.`))
        ws.on('game:state', (payload, meta) => {
            checking?.abort()
            checking = undefined
            const state = payload as GameState
            const at = Date.now()
            setOffset((meta?.serverNowMs ?? at) - at)
            setNow(at)
            const me = state.players.find(p => p.id === localPlayerId)
            if (state.mode === 'friends' && state.phase === 'playing' &&
                (disconnected || (matchId === undefined && me?.interrupted))) {
                notify(`Reconnected. ${duration((state.disconnectBudgetMs ?? 120000) - (me?.offlineUsedMs ?? 0))} of disconnection time left.`)
            }
            disconnected = false
            setConnectionError(false)
            setEstimatedEnd(undefined)
            setLostAt(undefined)
            const matchChanged = state.matchId !== matchId
            matchId = state.matchId
            reconcileClock(meta, matchChanged)
            if (matchChanged) {
                window.clearTimeout(rejectionTimer)
                setRejectionFeedback(null)
                setRejectionCount(0)
            }
            window.clearTimeout(restartTimer.current)
            restartTimer.current = undefined
            setRestartPending(false)
            setRestartError(null)
            send({ type: 'GAME_STATE', state, localPlayerId })
        })

        onTimedEvent('game:card_drawn', (payload: {
            playerId: string
            card: Card | null
            drawPileCount: number
            discardPileTop: Card | null
        }) => {
            const { playerId, card, drawPileCount, discardPileTop } = payload
            send({ type: 'CARD_DRAWN', localPlayerId, playerId, card, drawPileCount, discardPileTop })
            soundEngine.playCardFlip()
        })

        onTimedEvent('game:board_updated', (payload: {
            playerId: string
            wordBoard: WordBoardState
            handCount: number
            hand?: Card[]
            boardRevision: number
            clientActionId?: string
        }) => {
            const { playerId, wordBoard, handCount, hand, boardRevision, clientActionId } = payload
            send({ type: 'BOARD_UPDATED', localPlayerId, playerId, wordBoard, handCount, hand, boardRevision, clientActionId })
        })

        ws.on('game:error', (payload) => {
            const { clientActionId, code, message: errorMessage } = payload as {
                clientActionId?: string
                code?: string
                message?: string
            }
            if (isMissingSessionError(code)) {
                finish(errorMessage ?? 'Your seat is no longer available.')
                return
            }
            if (restartTimer.current !== undefined && !clientActionId) {
                window.clearTimeout(restartTimer.current)
                restartTimer.current = undefined
                setRestartPending(false)
                setRestartError(code === 'NOT_ENOUGH_CARDS'
                    ? 'There are too few cards to deal this match.'
                    : errorMessage ?? 'Could not start a new match.')
                return
            }
            const message = 'That move was rejected. Your board has been refreshed.'
            send({ type: 'ACTION_REJECTED', clientActionId, message })
            setRejectionFeedback(message)
            setRejectionCount((count) => count + 1)
            if (rejectionTimer !== undefined) window.clearTimeout(rejectionTimer)
            rejectionTimer = window.setTimeout(() => setRejectionFeedback(null), 5_000)
        })

        onTimedEvent('game:turn_ended', ({ nextPlayerId, discardPileTop }: { nextPlayerId: string; discardPileTop: Card }) => {
            send({ type: 'TURN_ENDED', nextPlayerId, discardPileTop })
            soundEngine.playCardFlip()
        })

        onTimedEvent('game:turn_skipped', ({ playerId, nextPlayerId }: { playerId: string; nextPlayerId?: string }) => {
            send({ type: 'TURN_SKIPPED', playerId, nextPlayerId })
        })

        onTimedEvent('game:player_won', ({ winnerId }: { winnerId: string }) => {
            send({ type: 'PLAYER_WON', winnerId })
        })

        onTimedEvent('game:player_disconnected', ({ playerId }: { playerId: string }) => {
            send({ type: 'PLAYER_CONNECTION_CHANGED', playerId, isConnected: false })
        })

        onTimedEvent('game:player_reconnected', ({ playerId }: { playerId: string }) => {
            send({ type: 'PLAYER_CONNECTION_CHANGED', playerId, isConnected: true })
        })

        if (transferred) ws.send('game:player_connected')

        return () => {
            lifetime.abort()
            checking?.abort()
            window.clearTimeout(noticeTimer)
            if (rejectionTimer !== undefined) window.clearTimeout(rejectionTimer)
            window.clearTimeout(restartTimer.current)
            restartTimer.current = undefined
            if (wsRef.current === ws) wsRef.current = null
            if (handedOff) {
                connection.current = null
                return
            }
            // Strict Mode reattaches this effect immediately. Keep the same
            // seat connected across that remount, as the lobby does.
            ws.clearHandlers()
            queueMicrotask(() => {
                if (wsRef.current === ws) return
                if (connection.current?.ws === ws) connection.current = null
                ws.close()
            })
        }
    }, [localPlayerId, navigate, reconcileClock, roomCode, send])

    const draw = useCallback((source: 'draw' | 'discard') => {
        if (!drawAllowed) return
        if (source === 'discard' && !discardPileHasCard) return

        if (source === 'discard') {
            send({ type: 'LOCAL_DISCARD_PILE_DRAWN_OPTIMISTICALLY', localPlayerId })
        }

        wsRef.current?.send('game:draw_card', { source })
    }, [discardPileHasCard, drawAllowed, localPlayerId, send])

    const place = useCallback((cardId: string, rowIndex: number, slotIndex: number) => {
        if (!placementAllowed) return

        soundEngine.playClick()
        const clientActionId = createClientActionId()
        send({ type: 'LOCAL_CARD_PLACED_OPTIMISTICALLY', localPlayerId, clientActionId, cardId, rowIndex, slotIndex })
        wsRef.current?.send('game:place_card', { cardId, rowIndex, slotIndex, clientActionId })
    }, [localPlayerId, placementAllowed, send])

    const unplace = useCallback((rowIndex: number, slotIndex: number) => {
        if (!placementAllowed) return

        soundEngine.playClick()
        const clientActionId = createClientActionId()
        send({ type: 'LOCAL_CARD_UNPLACED_OPTIMISTICALLY', localPlayerId, clientActionId, rowIndex, slotIndex })

        wsRef.current?.send('game:unplace_card', { rowIndex, slotIndex, clientActionId })
    }, [localPlayerId, placementAllowed, send])

    const clearWord = useCallback((rowIndex: number) => {
        if (!placementAllowed) return

        soundEngine.playToggle({ descending: true })
        const clientActionId = createClientActionId()
        send({ type: 'LOCAL_WORD_CLEARED_OPTIMISTICALLY', localPlayerId, clientActionId, rowIndex })

        wsRef.current?.send('game:clear_word', { rowIndex, clientActionId })
    }, [localPlayerId, placementAllowed, send])

    const clearBoard = useCallback(() => {
        if (!placementAllowed) return

        soundEngine.playToggle({ descending: true })
        const clientActionId = createClientActionId()
        send({ type: 'LOCAL_BOARD_CLEARED_OPTIMISTICALLY', localPlayerId, clientActionId })

        wsRef.current?.send('game:clear_board', { clientActionId })
    }, [localPlayerId, placementAllowed, send])

    const discard = useCallback((cardId: string) => {
        if (!discardAllowed) return

        const clientActionId = createClientActionId()
        send({ type: 'LOCAL_CARD_DISCARDED_OPTIMISTICALLY', localPlayerId, clientActionId, cardId })

        wsRef.current?.send('game:discard_card', { cardId, clientActionId })
    }, [discardAllowed, localPlayerId, send])

    function restartLobby() {
        if (restartTimer.current !== undefined) return
        if (!wsRef.current?.send('lobby:restart')) {
            setRestartError('Could not reach the room. Try again when you reconnect.')
            return
        }
        setRestartError(null)
        setRestartPending(true)
        restartTimer.current = window.setTimeout(() => {
            restartTimer.current = undefined
            setRestartPending(false)
            setRestartError('The room did not respond. Try again.')
        }, 10_000)
    }

    function close() {
        wsRef.current?.close()
    }

    return {
        connectionError,
        ended,
        notice,
        serverNow: now + offset,
        estimate: estimatedEnd !== undefined ? estimatedEnd - now : lostAt === undefined || !gameState || gameState.phase !== 'playing'
            ? undefined
            : (gameState.mode === 'bot' || gameState.paused
                ? gameState.emptyWindowMs ?? 120000
                : (gameState.disconnectBudgetMs ?? 120000)
                    - (gameState.players.find(p => p.id === localPlayerId)?.offlineUsedMs ?? 0))
                - (now - lostAt),
        retry: () => wsRef.current?.retry(true),
        gameState,
        confirmedWordBoard,
        rejectionFeedback,
        rejectionCount,
        timeRemainingMs: gameState?.paused ? gameState.frozenMs ?? 0 : timeRemainingMs,
        turnDurationMs,
        draw,
        place,
        unplace,
        clearWord,
        clearBoard,
        discard,
        restartLobby,
        restartPending,
        restartError,
        close,
    }
}
