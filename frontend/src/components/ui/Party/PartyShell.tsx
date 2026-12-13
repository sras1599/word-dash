import { LazyMotion } from 'framer-motion'
import type { ReactNode } from 'react'
import { cx } from '../../../lib/cx'
import { LetterField } from './LetterField'
import { LetterCard } from './LetterCard'
import { SoundToggle } from './SoundToggle'

const loadMotionFeatures = () => import('./motionFeatures').then(({ default: features }) => features)

const BACKDROP_LETTERS = ['W', 'O', 'R', 'D', 'A', 'S', 'H'] as const
const CARD_TONES = ['cream', 'lilac', 'orange', 'gold', 'mint'] as const

export function PartyShell({
    className,
    children,
    showSoundToggle = true,
    drift,
}: { className: string; children: ReactNode; showSoundToggle?: boolean; drift?: 'normal' | 'slow' }) {
    return (
        <LazyMotion features={loadMotionFeatures} strict>
            <div className={cx('wd-page wd-party-page', className)}>
                {drift ? <LetterField drift={drift} /> : (
                    <div className="wd-party-backdrop" aria-hidden="true">
                        {BACKDROP_LETTERS.map((letter, index) => (
                            <LetterCard key={letter} letter={letter} tone={CARD_TONES[index % CARD_TONES.length]} />
                        ))}
                    </div>
                )}
                {showSoundToggle && <SoundToggle />}
                {children}
            </div>
        </LazyMotion>
    )
}
