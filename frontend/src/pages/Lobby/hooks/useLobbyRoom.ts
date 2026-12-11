import { useEffect, useRef, useState } from 'react'
import { useMachine } from '@xstate/react'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../../lib/api'
import type { BotDifficulty, LobbyPlayer, LobbyState } from '../../../lib/gameTypes'
import { useValidateRoomQuery } from '../../../lib/roomQueries'
import { claimLobbySocket, createWsClient, type WsClient } from '../../../lib/ws'
import { getLobbyPageStatus, lobbyMachine } from '../state/lobbyMachine'

export type LobbyPageStatus = 'connecting' | 'ready' | 'room-not-found' | 'connection-error'

export type BotDifficultyChange = { playerId?: string; difficulty: BotDifficulty }

export type LobbySettings = Pick<LobbyState, 'variation' | 'turnDurationMs'>

export function useLobbyRoom(roomCode: string | undefined, localPlayerId: string) {
    const navigate = useNavigate()
    const [snapshot, send] = useMachine(lobbyMachine)
    const validateRoomQuery = useValidateRoomQuery(roomCode, localPlayerId)
    const wsRef = useRef<WsClient | null>(null)
    const connectionRef = useRef<{ key: string; ws: WsClient } | null>(null)
    const [settingsError, setSettingsError] = useState('')

    useEffect(() => {
        if (!roomCode || !localPlayerId) {
            send({ type: 'CONNECTION_ERROR' })
            return
        }

        if (validateRoomQuery.isPending) {
            send({ type: 'VALIDATING' })
        }

        if (validateRoomQuery.isError) {
            send({
                type:
                    validateRoomQuery.error instanceof ApiError && validateRoomQuery.error.status === 404
                        ? 'ROOM_NOT_FOUND'
                        : 'CONNECTION_ERROR',
            })
        }

        if (validateRoomQuery.isSuccess && !wsRef.current) {
            send({ type: 'CONNECTING' })
        }
    }, [
        localPlayerId,
        roomCode,
        send,
        validateRoomQuery.error,
        validateRoomQuery.isError,
        validateRoomQuery.isPending,
        validateRoomQuery.isSuccess,
    ])

    useEffect(() => {
        if (!roomCode || !localPlayerId || !validateRoomQuery.isSuccess) return

        const key = `${roomCode}/${localPlayerId}`
        const existing = connectionRef.current?.key === key ? connectionRef.current.ws : null
        const transferred = existing ?? claimLobbySocket(roomCode, localPlayerId)
        const ws = transferred ?? createWsClient(roomCode, localPlayerId)
        connectionRef.current = { key, ws }
        wsRef.current = ws

        ws.on('lobby:state', (payload) => {
            send({ type: 'LOBBY_STATE', state: payload as LobbyState })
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
            if (code === 'NOT_ENOUGH_CARDS') {
                setSettingsError('Choose shorter words or fewer words for this player count.')
            } else if (code === 'BOT_NOT_FOUND' || code === 'INVALID_PAYLOAD') {
                setSettingsError('Could not change bot difficulty.')
            } else if (code === 'INVALID_WORD_LENGTHS') {
                setSettingsError('Choose valid word lengths before starting.')
            }
        })
        ws.on('lobby:game_starting', (payload) => {
            const { roomCode: rc } = payload as { roomCode: string }
            navigate(`/game/${rc}`)
        })

        ws.on('game:state', () => navigate(`/game/${roomCode}`, { replace: true }))
        if (transferred) ws.send('lobby:join')

        return () => {
            ws.clearHandlers()
            if (wsRef.current === ws) wsRef.current = null
            // The next effect can reuse this socket during a React Strict Mode remount.
            queueMicrotask(() => {
                if (wsRef.current === ws) return
                if (connectionRef.current?.ws === ws) connectionRef.current = null
                ws.close()
            })
        }
    }, [localPlayerId, navigate, roomCode, send, validateRoomQuery.isSuccess])

    function startGame() {
        setSettingsError('')
        wsRef.current?.send('lobby:start_game')
    }

    function updateSettings(settings: LobbySettings) {
        setSettingsError('')
        wsRef.current?.send('lobby:settings_changed', settings)
        send({ type: 'SETTINGS_CHANGED', ...settings })
    }

    function updateBotDifficulty(change: BotDifficultyChange) {
        setSettingsError('')
        wsRef.current?.send('lobby:bot_difficulty_changed', change)
    }

    return {
        updateBotDifficulty,
        lobby: snapshot.context.lobby,
        pageStatus: getLobbyPageStatus(snapshot.value),
        settingsError,
        startGame,
        updateSettings,
    }
}
