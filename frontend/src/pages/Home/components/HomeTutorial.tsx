import { useState, type ReactNode } from 'react'
import { Button, Panel } from '../../../components/ui'

type TutorialStep = {
    title: string
    description: string
    illustration: ReactNode
}

const TUTORIAL_STEPS: TutorialStep[] = [
    {
        title: 'Draw a card',
        description: 'On your turn, take a card from the deck or the discard pile.',
        illustration: (
            <div className="page-home__example page-home__example--draw" aria-hidden="true">
                <span className="page-home__card-back" />
                <span>W</span>
            </div>
        ),
    },
    {
        title: 'Build words',
        description: 'Place letter cards on your board. Make a word of the required length in each row.',
        illustration: (
            <div className="page-home__example" aria-label="Example word: CAT" role="img">
                <span aria-hidden="true">C</span>
                <span aria-hidden="true">A</span>
                <span aria-hidden="true">T</span>
            </div>
        ),
    },
    {
        title: 'Discard a card',
        description: 'Discard one card to end your turn. Complete every row before the other players to win.',
        illustration: (
            <div className="page-home__example page-home__example--discard" aria-hidden="true">
                <span>R</span>
                <b>↓</b>
            </div>
        ),
    },
]

export function HomeTutorial() {
    const [stepIndex, setStepIndex] = useState(0)
    const { title, description, illustration } = TUTORIAL_STEPS[stepIndex]
    const isLastStep = stepIndex === TUTORIAL_STEPS.length - 1

    return (
        <section className="page-home__guide" aria-labelledby="page-home-guide-title">
            <Panel className="page-home__guide-panel">
                <h2 id="page-home-guide-title">How to play</h2>
                <div className="page-home__lesson" aria-live="polite" aria-atomic="true">
                    <p className="page-home__step-count">Step {stepIndex + 1} of {TUTORIAL_STEPS.length}</p>
                    <div className="page-home__illustration">{illustration}</div>
                    <h3>{title}</h3>
                    <p className="page-home__step-description">{description}</p>
                </div>
                <div className="page-home__step-controls">
                    <Button variant="ghost" size="sm" disabled={stepIndex === 0} onClick={() => setStepIndex(stepIndex - 1)}>
                        Back
                    </Button>
                    <Button size="sm" onClick={() => setStepIndex(isLastStep ? 0 : stepIndex + 1)}>
                        {isLastStep ? 'Start over' : 'Next'}
                    </Button>
                </div>
            </Panel>
        </section>
    )
}
