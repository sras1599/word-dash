import { useCallback, useEffect, useRef, useState } from 'react'
import { useMachine } from '@xstate/react'
import { useNavigate } from 'react-router-dom'
import type { Card, GameState, WordBoardState } from '../../../lib/gameTypes'
import { createWsClient, handoffToLobby, type WsClient } from '../../../lib/ws'
import { isMissingSessionError, useRoomSessionExit } from '../../../lib/useRoomSessionExit'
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
    const { invalidate, checkClosedSocket } = useRoomSessionExit(roomCode, localPlayerId)
    const [connectionError, setConnectionError] = useState(false)
    const [snapshot, send] = useMachine(gameMachine)
    const wsRef = useRef<WsClient | null>(null)
    const [rejectionFeedback, setRejectionFeedback] = useState<string | null>(null)
    const [rejectionCount, setRejectionCount] = useState(0)
    const restartTimer = useRef<number | undefined>(undefined)
    const [restartPending, setRestartPending] = useState(false)
    const [restartError, setRestartError] = useState<string | null>(null)
    const gameState = snapshot.context.gameState
    const confirmedWordBoard = snapshot.context.authoritativeGameState?.players
        .find((player) => player.id === localPlayerId)?.wordBoard
    const drawAllowed = canDrawCard(gameState, localPlayerId)
    const discardPileHasCard = !!gameState?.discardPileTop
    const placementAllowed = canPlaceCard(gameState)
    const discardAllowed = canDiscardCard(gameState, localPlayerId)
    const { reconcileClock, timeRemainingMs, turnDurationMs } = useGameClock(
        gameState?.phase === 'playing' && gameState.turn.phase !== 'idle',
    )

    useEffect(() => {
        if (!roomCode || !localPlayerId) {
            send({ type: 'INVALID_SESSION' })
            return
        }

        send({ type: 'CONNECTING' })

        const lifetime = new AbortController()
        const ws = createWsClient(roomCode, localPlayerId)
        wsRef.current = ws
        let rejectionTimer: number | undefined
        let matchId: number | undefined
        let handedOff = false

        function followLobby() {
            if (handedOff || !roomCode) return
            handedOff = true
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

        ws.on('connection:closed', () => {
            void checkClosedSocket(lifetime.signal, () => setConnectionError(true))
        })

        ws.on('game:state', (payload, meta) => {
            setConnectionError(false)
            const state = payload as GameState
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
                ws.close()
                invalidate()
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

        return () => {
            lifetime.abort()
            if (rejectionTimer !== undefined) window.clearTimeout(rejectionTimer)
            window.clearTimeout(restartTimer.current)
            restartTimer.current = undefined
            if (!handedOff) ws.close()
            if (wsRef.current === ws) {
                wsRef.current = null
            }
        }
    }, [checkClosedSocket, invalidate, localPlayerId, navigate, reconcileClock, roomCode, send])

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
        gameState,
        confirmedWordBoard,
        rejectionFeedback,
        rejectionCount,
        timeRemainingMs,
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
