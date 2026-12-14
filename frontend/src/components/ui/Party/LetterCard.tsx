import { useId, type ComponentPropsWithoutRef } from 'react'
import { cx } from '../../../lib/cx'
import './Party.css'

type LetterCardProps = ComponentPropsWithoutRef<'svg'> & {
    letter: string
    discardWarning?: boolean
    tone?: 'cream' | 'lilac' | 'plum' | 'orange' | 'gold' | 'mint'
}

function DiscardGlow() {
    const id = useId()
    return (
        <>
            <defs>
                <linearGradient id={id} x1="0%" y1="40%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#ff685f" stopOpacity="0" />
                    <stop offset="65%" stopColor="#ff6355" stopOpacity="0.88" />
                    <stop offset="100%" stopColor="#c61c36" />
                </linearGradient>
            </defs>
            <rect className="wd-letter-card__glow" x="4.35" y="4.35" width="45.3" height="55.3" rx="7.65" fill={`url(#${id})`} />
        </>
    )
}

export function LetterCard({ letter, tone = 'cream', discardWarning, className, ...props }: LetterCardProps) {
    return (
        <svg {...props} aria-hidden="true" viewBox="0 0 54 68" className={cx('wd-letter-card', className)} data-tone={tone}>
            <rect className="wd-letter-card__edge" x="3" y="7" width="48" height="58" rx="9" />
            <rect className="wd-letter-card__face" x="3" y="3" width="48" height="58" rx="9" />
            {discardWarning && <DiscardGlow />}
            <path className="wd-letter-card__shine" d="M10 14v-2a3 3 0 0 1 3-3h27" />
            <text x="27" y="45" textAnchor="middle">{letter}</text>
            <path className="wd-letter-card__pip" d="m42 48 3 4-3 4-3-4z" />
        </svg>
    )
}
