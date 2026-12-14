import { Layers, Star, Timer } from 'lucide-react'
import { LetterCard } from '../../../components/ui/Party'
import type { TurnDurationFields } from '../../../lib/turnTimer'
import type { VariationTab } from '../../../lib/variation'

type GuestSettingsProps = {
    isMobile: boolean
    difficulty: VariationTab
    wordLengths: number[]
    turnFields: TurnDurationFields
    variationRevision: number
    timerRevision: number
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

export function GuestSettings({ isMobile, difficulty, wordLengths, turnFields, variationRevision, timerRevision }: GuestSettingsProps) {
    return (
        <>
            <div>
                <h2 id="page-lobby-settings">Game settings</h2>
                <p className="page-lobby__settings-note">Only the host can change these settings.</p>
            </div>
            <dl className="page-lobby__summary">
                <div>
                    <dt><Star aria-hidden="true" fill="var(--wd-gold)" />Difficulty</dt>
                    <dd key={difficulty} data-settings-pulse={variationRevision > 0 || undefined}>
                        {difficulty}
                    </dd>
                </div>
                <div>
                    <dt>
                        {isMobile ? <Layers aria-hidden="true" /> : <WordLengthsIcon />}
                        Word lengths<span className="wd-sr-only"> in letters</span>
                    </dt>
                    <dd key={variationRevision} data-settings-pulse={variationRevision > 0 || undefined}>
                        {wordLengths.join(', ')}
                    </dd>
                </div>
                <div>
                    <dt>
                        {isMobile ? <Timer aria-hidden="true" /> : <TurnTimerIcon />}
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
