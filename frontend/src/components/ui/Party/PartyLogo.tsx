import { m, useAnimationControls, useReducedMotion } from 'framer-motion'
import { soundEngine } from '../../../lib/sound'
import { LetterCard } from './LetterCard'

export function PartyLogo({ compact = false, onHome }: { compact?: boolean; onHome?: () => void }) {
    const controls = useAnimationControls()
    const reducedMotion = useReducedMotion()
    const Wrapper = onHome ? 'div' : 'h1'

    return (
        <Wrapper className="wd-party-logo" data-compact={compact || undefined}>
            <m.button
                type="button"
                aria-label={onHome ? 'Return home' : 'Word Dash'}
                animate={controls}
                onClick={() => {
                    soundEngine.playCardFlip()
                    if (onHome) {
                        onHome()
                        return
                    }
                    if (!reducedMotion) {
                        void controls.start({
                            rotate: [0, -5, 4, -2, 0],
                            scale: [1, 1.07, 1.03, 1.01, 1],
                            transition: { duration: 0.46 },
                        })
                    }
                }}
            >
                <span className="wd-party-logo__tiles">
                    {Array.from('WORDDASH', (letter, index) => (
                        <LetterCard
                            key={index}
                            letter={letter}
                            tone={index < 4 ? 'lilac' : index % 2 ? 'orange' : 'gold'}
                        />
                    ))}
                </span>
            </m.button>
        </Wrapper>
    )
}
