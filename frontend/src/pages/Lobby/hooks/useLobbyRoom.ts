import { useEffect, useRef, useState } from 'react'
import { useMachine } from '@xstate/react'
import { useNavigate } from 'react-router-dom'
import type { BotDifficulty, LobbyPlayer, LobbyState } from '../../../lib/gameTypes'
import { isMissingSessionError, useRoomSessionExit } from '../../../lib/useRoomSessionExit'
import { claimLobbySocket, createWsClient, retainSocket, type WsClient } from '../../../lib/ws'
import { getLobbyPageStatus, lobbyMachine } from '../state/lobbyMachine'

export type LobbyPageStatus = 'connecting' | 'ready' | 'room-not-found' | 'connection-error'

export type BotDifficultyChange = { playerId?: string; difficulty: BotDifficulty }

export type LobbySettings = Pick<LobbyState, 'variation' | 'turnDurationMs'>

export function useLobbyRoom(roomCode: string | undefined, localPlayerId: string) {
    const navigate = useNavigate()
    const [snapshot, send] = useMachine(lobbyMachine)
    const { invalidate, checkClosedSocket } = useRoomSessionExit(roomCode, localPlayerId)
    const wsRef = useRef<WsClient | null>(null)
    const connectionRef = useRef<{ key: string; ws: WsClient } | null>(null)
    const [settingsError, setSettingsError] = useState('')
    const [pendingDifficulties, setPendingDifficulties] = useState<BotDifficultyChange[]>([])

    useEffect(() => {
        if (!roomCode || !localPlayerId) return

        send({ type: 'VALIDATING' })
        send({ type: 'CONNECTING' })

        const lifetime = new AbortController()
        const key = `${roomCode}/${localPlayerId}`
        const existing = connectionRef.current?.key === key ? connectionRef.current.ws : null
        const transferred = existing ?? claimLobbySocket(roomCode, localPlayerId)
        const ws = transferred ?? createWsClient(roomCode, localPlayerId)
        connectionRef.current = { key, ws }
        wsRef.current = ws

        ws.on('connection:closed', () => {
            void checkClosedSocket(lifetime.signal, () => send({ type: 'CONNECTION_ERROR' }))
        })
        ws.on('lobby:state', (payload) => {
            const state = payload as LobbyState
            send({ type: 'LOBBY_STATE', state })
            // Each difficulty change returns a snapshot. Keep later taps visible until confirmed.
            setPendingDifficulties((pending) => {
                const first = pending[0]
                if (!first) return pending
                const targets = state.players.filter((player) =>
                    player.isBot && (!first.playerId || first.playerId === player.id))
                return targets.every((player) => player.botDifficulty === first.difficulty) ? pending.slice(1) : []
            })
        })
        ws.on('lobby:player_joined', (payload) => {
            const { player } = payload as { player: LobbyPlayer }
            send({ type: 'PLAYER_JOINED', player })
        })
        ws.on('lobby:player_disconnected', (payload) => {
            const { playerId, hostPlayerId } = payload as {
                playerId: string
                hostPlayerId: string
            }
            send({ type: 'PLAYER_DISCONNECTED', playerId, hostPlayerId })
        })
        ws.on('lobby:settings_changed', (payload) => {
            const { variation, turnDurationMs } = payload as LobbySettings
            send({ type: 'SETTINGS_CHANGED', variation, turnDurationMs })
        })
        ws.on('game:error', (payload) => {
            const { code } = payload as { code: string }
            setPendingDifficulties([])
            if (isMissingSessionError(code)) {
                ws.close()
                invalidate()
            } else if (code === 'NOT_ENOUGH_CARDS') {
                setSettingsError('Choose shorter words or fewer words for this player count.')
            } else if (code === 'BOT_NOT_FOUND' || code === 'INVALID_BOT_DIFFICULTY') {
                setSettingsError('Could not change bot difficulty.')
            } else if (code === 'INVALID_TURN_DURATION') {
                setSettingsError('Choose a turn time between 30 seconds and 3 minutes.')
            } else if (code === 'INVALID_PAYLOAD') {
                setSettingsError('Could not apply the lobby change.')
            } else if (code === 'INVALID_WORD_LENGTHS') {
                setSettingsError('Choose valid word lengths before starting.')
            }
        })
        let handedOff = false
        const goToGame = () => {
            if (handedOff) return
            handedOff = true
            retainSocket(roomCode, localPlayerId, ws)
            navigate('/game', { replace: true })
        }
        ws.on('lobby:game_starting', goToGame)
        ws.on('game:state', goToGame)

        if (transferred) ws.send('lobby:join')

        return () => {
            lifetime.abort()
            if (handedOff) return
            ws.clearHandlers()
            if (wsRef.current === ws) wsRef.current = null
            // The next effect can reuse this socket during a React Strict Mode remount.
            queueMicrotask(() => {
                if (wsRef.current === ws) return
                if (connectionRef.current?.ws === ws) connectionRef.current = null
                ws.close()
            })
        }
    }, [checkClosedSocket, invalidate, localPlayerId, navigate, roomCode, send])

    function startGame() {
        setSettingsError('')
        wsRef.current?.send('lobby:start_game')
    }

    function updateSettings(settings: LobbySettings) {
        setSettingsError('')
        wsRef.current?.send('lobby:settings_changed', settings)
        send({ type: 'SETTINGS_CHANGED', ...settings })
    }

    function leaveLobby() {
        wsRef.current?.send('lobby:leave')
        wsRef.current?.close()
    }

    function updateBotDifficulty(change: BotDifficultyChange) {
        setSettingsError('')
        setPendingDifficulties((pending) => [...pending, change])
        wsRef.current?.send('lobby:bot_difficulty_changed', change)
    }

    const lobby = pendingDifficulties.reduce((state, change) => {
        if (!state) return state
        return {
            ...state,
            players: state.players.map((player) =>
                player.isBot && (!change.playerId || change.playerId === player.id)
                    ? { ...player, botDifficulty: change.difficulty }
                    : player),
        }
    }, snapshot.context.lobby)

    return {
        updateBotDifficulty,
        leaveLobby,
        lobby,
        pageStatus: getLobbyPageStatus(snapshot.value),
        settingsError,
        startGame,
        updateSettings,
    }
}
