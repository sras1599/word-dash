import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { forfeitMatch } from '../../../lib/api'
import { session, type RoomSession } from '../../../lib/session'
import { Dialog } from '../Dialog'
import { TactileButton } from './TactileButton'

type Props = {
    seat: RoomSession
    matchId: number
    bot: boolean
    onStay: () => void
    onLeft: () => void
}

export function ForfeitDialog({ seat, matchId, bot, onStay, onLeft }: Props) {
    const mounted = useRef(false)
    useEffect(() => {
        mounted.current = true
        return () => { mounted.current = false }
    }, [])
    const [pending, setPending] = useState(false)
    const [failed, setFailed] = useState(false)

    async function leave() {
        if (pending) return
        setPending(true)
        try {
            await forfeitMatch(seat, matchId)
        } catch {
            setFailed(true)
            setPending(false)
            return
        }
        session.clear(seat)
        if (mounted.current) onLeft()
    }

    return createPortal(
        <Dialog
            open
            title="Leave game?"
            description={bot
                ? 'Your game will end and all progress will be lost.'
                : 'You will forfeit this game and cannot rejoin until the next game.'}
            onOpenChange={(open) => { if (!open && !pending) onStay() }}
            footer={<>
                <TactileButton variant="ghost" disabled={pending} onClick={onStay}>Stay</TactileButton>
                <TactileButton pending={pending} onClick={leave}>{failed ? 'Retry' : 'Leave game'}</TactileButton>
            </>}
        >
            {failed && <p role="alert">Could not confirm your departure. Your session is still saved.</p>}
        </Dialog>,
        document.body,
    )
}
