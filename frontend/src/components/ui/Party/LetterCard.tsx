import { useId, type ComponentPropsWithoutRef } from 'react'
import { cx } from '../../../lib/cx'
import './Party.css'

type LetterCardProps = ComponentPropsWithoutRef<'svg'> & {
    letter: string
    glow?: 'selection' | 'discard'
    tone?: 'cream' | 'lilac' | 'plum' | 'orange' | 'gold' | 'mint'
}

function CardGlow({ discard }: { discard: boolean }) {
    const id = useId()
    return (
        <>
            <defs>
                <linearGradient id={id} x1="0%" y1={discard ? '40%' : '60%'} x2="0%" y2={discard ? '100%' : '85%'}>
                    <stop offset="0%" stopColor={discard ? '#ff685f' : 'var(--party-gold)'} stopOpacity="0" />
                    {discard && <stop offset="65%" stopColor="#ff6355" stopOpacity="0.88" />}
                    <stop offset="100%" stopColor={discard ? '#c61c36' : 'var(--party-gold)'} stopOpacity={discard ? 1 : 0.9} />
                </linearGradient>
            </defs>
            <rect className="wd-letter-card__glow" x="4.35" y="4.35" width="45.3" height="55.3" rx="7.65" fill={`url(#${id})`} />
        </>
    )
}

export function LetterCard({ letter, tone = 'cream', glow, className, ...props }: LetterCardProps) {
    return (
        <svg {...props} aria-hidden="true" viewBox="0 0 54 68" className={cx('wd-letter-card', className)} data-tone={tone}>
            <rect className="wd-letter-card__edge" x="3" y="7" width="48" height="58" rx="9" />
            <rect className="wd-letter-card__face" x="3" y="3" width="48" height="58" rx="9" />
            {glow && <CardGlow discard={glow === 'discard'} />}
            <path className="wd-letter-card__shine" d="M10 14v-2a3 3 0 0 1 3-3h27" />
            <text x="27" y="45" textAnchor="middle">{letter}</text>
            <path className="wd-letter-card__pip" d="m42 48 3 4-3 4-3-4z" />
        </svg>
    )
}
