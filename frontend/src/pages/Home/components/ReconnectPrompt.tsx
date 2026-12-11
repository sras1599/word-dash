import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'
import { getRoomSession } from '../../../lib/api'
import { session, type RoomSession } from '../../../lib/session'

const RECONNECT_SECONDS = 5

export function ReconnectPrompt() {
    const navigate = useNavigate()
    const [activeSession, setActiveSession] = useState<RoomSession | null>(null)
    const [seconds, setSeconds] = useState(RECONNECT_SECONDS)

    useEffect(() => {
        const saved = session.read()
        if (!saved) return
        const controller = new AbortController()
        void getRoomSession(saved.roomCode, saved.playerId, controller.signal).then((status) => {
            if (controller.signal.aborted) return
            const current = session.read()
            if (current?.roomCode !== saved.roomCode || current.playerId !== saved.playerId) return
            if (status.exists && status.inRoom && status.phase === 'playing') {
                setActiveSession(saved)
            } else {
                session.clear(saved)
            }
        }).catch(() => {
            // Keep the session when the server cannot confirm its status.
        })
        return () => controller.abort()
    }, [])

    const rejoin = useCallback(() => {
        if (!activeSession) return
        const current = session.read()
        setActiveSession(null)
        if (current?.roomCode === activeSession.roomCode && current.playerId === activeSession.playerId) {
            navigate('/game', { replace: true })
        }
    }, [activeSession, navigate])

    useEffect(() => {
        if (!activeSession) return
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
        return () => window.clearInterval(timer)
    }, [activeSession, rejoin])

    const cancel = useCallback(() => {
        if (activeSession) session.clear(activeSession)
        setActiveSession(null)
    }, [activeSession])

    return (
        <Dialog
            open={!!activeSession}
            title="You have an active game"
            description={`Reconnecting in ${seconds}s…`}
            closeLabel="Cancel reconnect"
            onOpenChange={cancel}
            footer={
                <>
                    <TactileButton variant="ghost" onClick={cancel}>Cancel</TactileButton>
                    <TactileButton onClick={rejoin}>Rejoin now</TactileButton>
                </>
            }
        />
    )
}
