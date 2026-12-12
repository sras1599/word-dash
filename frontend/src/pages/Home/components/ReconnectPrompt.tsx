import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GamePanel, TactileButton } from '../../../components/ui/Party'
import { getRoomSession } from '../../../lib/api'
import { session, type RoomSession } from '../../../lib/session'

import { ForfeitDialog } from '../../../components/ui/Party/ForfeitDialog'

const RECONNECT_SECONDS = 3

export function ReconnectPrompt({ roomEntrySignal }: { roomEntrySignal: AbortSignal }) {
    const navigate = useNavigate()
    const [activeSession, setActiveSession] = useState<(RoomSession & { matchId: number; bot: boolean }) | null>(null)
    const [leaving, setLeaving] = useState(false)
    const [seconds, setSeconds] = useState(RECONNECT_SECONDS)

    useEffect(() => {
        if (roomEntrySignal.aborted) return
        const saved = session.read()
        if (!saved) return
        const controller = new AbortController()
        const stopReconnect = () => {
            controller.abort()
            setActiveSession(null)
        }
        roomEntrySignal.addEventListener('abort', stopReconnect, { once: true })
        void getRoomSession(saved.roomCode, saved.playerId, controller.signal).then((status) => {
            if (controller.signal.aborted) return
            const current = session.read()
            if (current?.roomCode !== saved.roomCode || current.playerId !== saved.playerId) return
            if (status.exists && status.inRoom && status.phase === 'playing') {
                setActiveSession({ ...saved, matchId: status.matchId ?? 0, bot: status.mode === 'bot' })
            } else {
                session.clear(saved)
            }
        }).catch(() => {
            // Keep the session when the server cannot confirm its status.
        })
        return () => {
            roomEntrySignal.removeEventListener('abort', stopReconnect)
            controller.abort()
        }
    }, [roomEntrySignal])

    const rejoin = useCallback(() => {
        if (!activeSession || roomEntrySignal.aborted) return
        const current = session.read()
        setActiveSession(null)
        if (current?.roomCode === activeSession.roomCode && current.playerId === activeSession.playerId) {
            navigate('/game', { replace: true })
        }
    }, [activeSession, navigate, roomEntrySignal])

    useLayoutEffect(() => {
        if (leaving || !activeSession || roomEntrySignal.aborted) return
        const deadline = Date.now() + RECONNECT_SECONDS * 1000
        const timer = window.setInterval(() => {
            const remaining = Math.ceil((deadline - Date.now()) / 1000)
            if (remaining <= 0) {
                window.clearInterval(timer)
                rejoin()
                return
            }
            setSeconds(remaining)
        }, 1000)
        const stopTimer = () => window.clearInterval(timer)
        roomEntrySignal.addEventListener('abort', stopTimer, { once: true })
        return () => {
            roomEntrySignal.removeEventListener('abort', stopTimer)
            stopTimer()
        }
    }, [activeSession, leaving, rejoin, roomEntrySignal])

    if (!activeSession) return null

    return (
        <GamePanel className="page-home__reconnect" density="compact" role="region" aria-label="Active game reconnection">
            <div>
                <p className="page-home__reconnect-title">You have an active game</p>
                <p className="page-home__reconnect-countdown" aria-live="polite">Reconnecting in {seconds}s...</p>
            </div>
            <div className="page-home__reconnect-actions">
                <TactileButton size="sm" variant="ghost" onClick={() => setLeaving(true)}>Leave game</TactileButton>
                <TactileButton size="sm" onClick={rejoin}>Rejoin now</TactileButton>
            </div>
            {leaving && <ForfeitDialog
                seat={activeSession}
                matchId={activeSession.matchId}
                bot={activeSession.bot}
                onStay={rejoin}
                onLeft={() => setActiveSession(null)}
            />}
        </GamePanel>
    )
}
