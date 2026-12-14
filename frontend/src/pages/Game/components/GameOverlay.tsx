import type { ReactNode } from 'react'
import { GamePanel } from '../../../components/ui/Party'
import { cx } from '../../../lib/cx'

type GameOverlayProps = {
    label: string
    recovery?: boolean
    children: ReactNode
}

// A game state or an explicit action closes these overlays.
export function GameOverlay({ label, recovery, children }: GameOverlayProps) {
    return (
        <div
            className={cx('page-game__overlay', recovery && 'page-game__recovery')}
            role="dialog"
            aria-modal="true"
            aria-label={label}
        >
            <GamePanel className="page-game__overlay-card">{children}</GamePanel>
        </div>
    )
}
