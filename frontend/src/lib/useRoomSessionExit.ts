import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { getRoomSession } from './api'
import { session } from './session'

export function isMissingSessionError(code: string | undefined) {
    return code === 'ROOM_NOT_FOUND' || code === 'PLAYER_NOT_FOUND'
}

export function useRoomSessionExit(roomCode: string | undefined, playerId: string) {
    const navigate = useNavigate()

    const invalidate = useCallback(() => {
        if (roomCode) session.clear({ roomCode, playerId })
        navigate('/', { replace: true })
    }, [navigate, playerId, roomCode])

    const checkClosedSocket = useCallback(async (signal: AbortSignal, showConnectionError: () => void) => {
        if (!roomCode || !playerId) return
        try {
            const status = await getRoomSession(roomCode, playerId, signal)
            if (signal.aborted) return
            if (!status.exists || !status.inRoom) {
                invalidate()
                return
            }
        } catch {
            if (signal.aborted) return
        }
        showConnectionError()
    }, [invalidate, playerId, roomCode])

    return { invalidate, checkClosedSocket }
}
