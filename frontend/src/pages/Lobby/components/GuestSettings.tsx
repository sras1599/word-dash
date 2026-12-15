import { Star } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { LetterCard } from '../../../components/ui/Party'
import type { TurnDurationFields } from '../../../lib/turnTimer'
import type { VariationTab } from '../../../lib/variation'

type GuestSettingsProps = {
    difficulty: VariationTab
    wordLengths: number[]
    turnFields: TurnDurationFields
    variationRevision: number
    timerRevision: number
}

function SettingsLockIcon() {
    return (
        <svg className="page-lobby__settings-lock" aria-hidden="true" viewBox="0 0 28 28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M8 12V9a6 6 0 0 1 12 0v3" />
            <rect x="4" y="11" width="20" height="14" rx="4" fill="var(--wd-gold)" />
            <path d="M7 16q0-2 2-2h2" stroke="var(--wd-white)" strokeWidth="1.5" />
            <circle cx="14" cy="17" r="2" fill="currentColor" stroke="none" />
            <path d="M14 18v3" />
        </svg>
    )
}

function GuestSettingsHeading() {
    const [showTooltip, setShowTooltip] = useState(false)
    const headingRef = useRef<HTMLDivElement>(null)
    const tooltipId = useId()

    useEffect(() => {
        if (!showTooltip) return

        function dismissOnOutsidePress(event: PointerEvent) {
            if (event.target instanceof Node && !headingRef.current?.contains(event.target)) {
                setShowTooltip(false)
            }
        }

        function dismissOnEscape(event: KeyboardEvent) {
            if (event.key === 'Escape') setShowTooltip(false)
        }

        document.addEventListener('pointerdown', dismissOnOutsidePress)
        document.addEventListener('keydown', dismissOnEscape)
        return () => {
            document.removeEventListener('pointerdown', dismissOnOutsidePress)
            document.removeEventListener('keydown', dismissOnEscape)
        }
    }, [showTooltip])

    return (
        <div
            ref={headingRef}
            className="page-lobby__guest-heading"
            onPointerLeave={(event) => {
                if (event.pointerType === 'mouse' && !event.currentTarget.querySelector(':focus-visible')) {
                    setShowTooltip(false)
                }
            }}
        >
            <h2 id="page-lobby-settings">Game settings</h2>
            <button
                className="page-lobby__settings-lock-button"
                type="button"
                aria-label="About locked game settings"
                aria-describedby={tooltipId}
                onPointerEnter={(event) => {
                    if (event.pointerType === 'mouse') setShowTooltip(true)
                }}
                onFocus={(event) => {
                    if (event.currentTarget.matches(':focus-visible')) setShowTooltip(true)
                }}
                onBlur={() => setShowTooltip(false)}
                onClick={() => setShowTooltip(true)}
            >
                <SettingsLockIcon />
            </button>
            <span id={tooltipId} role="tooltip" className="page-lobby__settings-tooltip" hidden={!showTooltip}>
                Only the host can change these settings.
            </span>
        </div>
    )
}

function WordLengthsIcon() {
    return (
        <span className="page-lobby__word-cards" aria-hidden="true">
            <LetterCard letter="A" tone="lilac" />
            <LetterCard letter="B" tone="orange" />
            <LetterCard letter="C" tone="gold" />
        </span>
    )
}

function TurnTimerIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round">
            <circle cx="12" cy="14" r="8" fill="var(--wd-mint-light)" />
            <path d="M10 2h4 M12 14l3-3" fill="none" />
        </svg>
    )
}

export function GuestSettings({ difficulty, wordLengths, turnFields, variationRevision, timerRevision }: GuestSettingsProps) {
    return (
        <>
            <GuestSettingsHeading />
            <dl className="page-lobby__summary">
                <div>
                    <dt><Star aria-hidden="true" fill="var(--wd-gold)" />Difficulty</dt>
                    <dd key={difficulty} data-settings-pulse={variationRevision > 0 || undefined}>
                        {difficulty}
                    </dd>
                </div>
                <div>
                    <dt>
                        <WordLengthsIcon />
                        Word lengths<span className="wd-sr-only"> in letters</span>
                    </dt>
                    <dd key={variationRevision} data-settings-pulse={variationRevision > 0 || undefined}>
                        {wordLengths.join(', ')}
                    </dd>
                </div>
                <div>
                    <dt>
                        <TurnTimerIcon />
                        Turn timer
                    </dt>
                    <dd key={timerRevision} data-settings-pulse={timerRevision > 0 || undefined}>
                        {turnFields.minutes}:{turnFields.seconds.padStart(2, '0')}
                    </dd>
                </div>
            </dl>
        </>
    )
}
