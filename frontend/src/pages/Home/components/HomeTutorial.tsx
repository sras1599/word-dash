import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { GamePanel, TactileButton } from '../../../components/ui/Party'
import { soundEngine } from '../../../lib/sound'
import { TutorialIllustration, type TutorialArt } from './TutorialIllustration'

type TutorialStep = {
    art: TutorialArt
    badge?: 'START' | 'WIN'
    title: string
    description: string
}

const STEPS: TutorialStep[] = [
    {
        art: 'start',
        badge: 'START',
        title: 'YOUR HAND & BOARD',
        description: 'Everyone starts with dealt letter tiles and the same target word lengths.',
    },
    {
        art: 'draw',
        title: 'DRAW A CARD',
        description: 'On your turn, take a card from the draw pile or the discard pile.',
    },
    {
        art: 'arrange',
        title: 'ARRANGE ANYTIME',
        description: "Move tiles to build words during any player's turn—not just your own.",
    },
    {
        art: 'discard',
        title: 'DISCARD A CARD',
        description: 'Discard one card from your hand or board to end your turn.',
    },
    {
        art: 'win',
        badge: 'WIN',
        title: 'COMPLETE TO WIN',
        description: 'First player to fill every row with valid words wins immediately—even out of turn.',
    },
]

function LessonCopy({ badge, title, description }: TutorialStep) {
    return (
        <>
            {badge && <span className="page-home__lesson-badge">{badge}</span>}
            <h3>{title}</h3>
            <p>{description}</p>
        </>
    )
}

export function HomeTutorial() {
    const [{ index, direction }, setStep] = useState({ index: 0, direction: 1 })
    const reducedMotion = useReducedMotion()
    const step = STEPS[index]
    const isLastStep = index === STEPS.length - 1

    function goTo(next: number, slideDirection: number) {
        setStep({ index: next, direction: slideDirection })
    }

    return (
        <section className="page-home__guide" aria-labelledby="page-home-guide-title">
            <GamePanel className="page-home__guide-panel" tone="lilac">
                <h2 id="page-home-guide-title">How to play</h2>
                <div className="page-home__lesson" data-badge={step.badge}>
                    {/* Keep the tallest slide's space at the current width. */}
                    {STEPS.map((lesson) => (
                        <div key={lesson.art} className="page-home__lesson-card page-home__lesson-sizer" aria-hidden="true">
                            <LessonCopy {...lesson} />
                        </div>
                    ))}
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
                            <TutorialIllustration art={step.art} />
                            <LessonCopy {...step} />
                        </m.article>
                    </AnimatePresence>
                </div>
                <p className="wd-sr-only" role="status">{`Step ${index + 1} of ${STEPS.length}: ${step.title}`}</p>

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
