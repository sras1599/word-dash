import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { forfeitMatch } from '../../../lib/api'
import { session, type RoomSession } from '../../../lib/session'
import { Dialog } from '../Dialog'
import { LetterCard } from './LetterCard'
import { TactileButton } from './TactileButton'
import './ForfeitDialog.css'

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
            className="wd-forfeit"
            title={<>
                <span className="wd-forfeit__cards" aria-hidden="true">
                    <LetterCard letter="W" tone="lilac" />
                    <LetterCard letter="D" tone="gold" />
                </span>
                Leave this game?
            </>}
            description={bot
                ? 'If you leave, the game ends and you lose your progress.'
                : 'You’ll forfeit this game. You can play again when the lobby reopens.'}
            onOpenChange={(open) => { if (!open && !pending) onStay() }}
            footer={<>
                <TactileButton disabled={pending} onClick={onStay}>Stay</TactileButton>
                <TactileButton variant="ghost" pending={pending} onClick={leave}>
                    {pending ? 'Leaving…' : failed ? 'Retry' : 'Leave game'}
                </TactileButton>
            </>}
        >
            {failed && !pending && <p role="alert">We couldn’t confirm that you left. Try again or select Stay to return.</p>}
        </Dialog>,
        document.body,
    )
}
