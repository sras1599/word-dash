import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { GamePanel, TactileButton } from '../../../components/ui/Party'
import { soundEngine } from '../../../lib/sound'
import { TutorialIllustration } from './TutorialIllustration'

const STEPS = [
    {
        title: 'Draw a card',
        description: 'On your turn, take a card from the deck or the discard pile.',
    },
    {
        title: 'Build words',
        description: 'Place letter cards on your board. Make a word of the required length in each row.',
    },
    {
        title: 'Discard a card',
        description: 'Discard one card to end your turn. Complete every row before the other players to win.',
    },
]

export function HomeTutorial() {
    const [{ index, direction }, setStep] = useState({ index: 0, direction: 1 })
    const reducedMotion = useReducedMotion()
    const { title, description } = STEPS[index]
    const isLastStep = index === STEPS.length - 1

    function goTo(next: number, slideDirection: number) {
        setStep({ index: next, direction: slideDirection })
    }

    return (
        <section className="page-home__guide" aria-labelledby="page-home-guide-title">
            <GamePanel className="page-home__guide-panel" tone="lilac">
                <h2 id="page-home-guide-title">How to play</h2>
                <div className="page-home__lesson">
                    <AnimatePresence initial={false} custom={direction}>
                        <m.article
                            key={index}
                            className="page-home__lesson-card"
                            custom={direction}
                            variants={{
                                enter: (slide: number) => ({ x: reducedMotion ? 0 : slide * 40, opacity: 0 }),
                                visible: { x: 0, opacity: 1 },
                                exit: (slide: number) => ({ x: reducedMotion ? 0 : slide * -40, opacity: 0 }),
                            }}
                            initial={reducedMotion ? false : 'enter'}
                            animate="visible"
                            exit="exit"
                            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 370, damping: 30 }}
                        >
                            <TutorialIllustration step={index} />
                            <h3>{title}</h3>
                            <p>{description}</p>
                        </m.article>
                    </AnimatePresence>
                </div>
                <p className="wd-sr-only" role="status">{`Step ${index + 1} of ${STEPS.length}: ${title}`}</p>

                <div className="page-home__step-controls">
                    <TactileButton
                        variant="ghost"
                        size="sm"
                        sound="flip"
                        aria-label="Previous step"
                        disabled={index === 0}
                        onClick={() => goTo(index - 1, -1)}
                    >
                        <ArrowLeft aria-hidden="true" />
                    </TactileButton>
                    <div className="page-home__progress" role="group" aria-label="Tutorial steps">
                        {STEPS.map((step, stepIndex) => (
                            <button
                                key={step.title}
                                type="button"
                                aria-label={`Step ${stepIndex + 1}: ${step.title}`}
                                aria-current={index === stepIndex ? 'step' : undefined}
                                onClick={() => {
                                    if (stepIndex === index) return
                                    soundEngine.playCardFlip()
                                    goTo(stepIndex, Math.sign(stepIndex - index))
                                }}
                            />
                        ))}
                    </div>
                    <TactileButton
                        variant="accent"
                        size="sm"
                        sound="flip"
                        aria-label={isLastStep ? 'Start tutorial over' : 'Next step'}
                        onClick={() => goTo(isLastStep ? 0 : index + 1, 1)}
                    >
                        {isLastStep ? <RotateCcw aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                    </TactileButton>
                </div>
            </GamePanel>
        </section>
    )
}
