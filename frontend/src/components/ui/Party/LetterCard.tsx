import type { ComponentPropsWithoutRef } from 'react'
import { cx } from '../../../lib/cx'
import './Party.css'

type LetterCardProps = ComponentPropsWithoutRef<'svg'> & {
    letter: string
    tone?: 'cream' | 'lilac' | 'plum' | 'orange' | 'gold' | 'mint'
}

export function LetterCard({ letter, tone = 'cream', className, ...props }: LetterCardProps) {
    return (
        <svg {...props} aria-hidden="true" viewBox="0 0 54 68" className={cx('wd-letter-card', className)} data-tone={tone}>
            <rect className="wd-letter-card__edge" x="3" y="7" width="48" height="58" rx="9" />
            <rect className="wd-letter-card__face" x="3" y="3" width="48" height="58" rx="9" />
            <path className="wd-letter-card__shine" d="M10 14v-2a3 3 0 0 1 3-3h27" />
            <text x="27" y="45" textAnchor="middle">{letter}</text>
            <path className="wd-letter-card__pip" d="m42 48 3 4-3 4-3-4z" />
        </svg>
    )
}
