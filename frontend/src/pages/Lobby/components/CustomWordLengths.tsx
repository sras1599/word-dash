import { CircleAlert, Pencil } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { Button, TextInput } from '../../../components/ui'
import { soundEngine } from '../../../lib/sound'
import { areWordLengthsEqual, getVariationDifficulty, parseCustomVariation } from '../../../lib/variation'
import { PresetCheck } from './PresetCheck'

type CustomWordLengthsProps = {
    wordLengths: number[]
    onApply: (wordLengths: number[]) => void
    panelProps: ComponentProps<'section'>
}

const MAX_WORD_LENGTH = 98

export function CustomWordLengths({ wordLengths, onApply, panelProps }: CustomWordLengthsProps) {
    const [savedLengths, setSavedLengths] = useState(wordLengths)
    const [draft, setDraft] = useState<string | null>(null)
    const [invalid, setInvalid] = useState(false)
    const isActive = getVariationDifficulty(wordLengths) === 'Custom'
    const customLengths = isActive ? wordLengths : savedLengths
    const label = customLengths.join(', ')
    const value = draft ?? label
    const canApply = value !== wordLengths.join(', ')
    const showApplied = isActive && !canApply
    const descriptionId = invalid ? 'page-lobby-custom-error' : showApplied ? 'page-lobby-custom-applied' : undefined

    function cancelEdit() {
        setDraft(null)
        setInvalid(false)
    }

    function applyDraft() {
        const lengths = parseCustomVariation(value)
        if (!lengths || lengths.some((length) => length > MAX_WORD_LENGTH)) {
            setInvalid(true)
            return
        }

        soundEngine.playClick()
        setSavedLengths(lengths)
        if (!areWordLengthsEqual(lengths, wordLengths)) onApply(lengths)
        cancelEdit()
    }

    return (
        <section {...panelProps}>
            <form
                className="page-lobby__preset-card page-lobby__custom-form"
                onSubmit={(event) => {
                    event.preventDefault()
                    if (!canApply) return
                    event.currentTarget.querySelector('input')?.focus()
                    applyDraft()
                }}
                onKeyDown={(event) => {
                    if (event.key === 'Escape') cancelEdit()
                }}
            >
                <label className="page-lobby__custom-edit" htmlFor="page-lobby-custom-input">
                    <Pencil aria-hidden="true" />
                    <span className="wd-sr-only">Custom word lengths, separated by commas</span>
                </label>
                <TextInput
                    id="page-lobby-custom-input"
                    className="page-lobby__custom-input"
                    size="sm"
                    value={value}
                    maxLength={Math.max(20, label.length)}
                    aria-describedby={descriptionId}
                    invalid={invalid}
                    onChange={(event) => {
                        setDraft(event.target.value)
                        setInvalid(false)
                    }}
                />
                {canApply && (
                    <Button className="page-lobby__custom-apply" type="submit" variant="quiet" size="sm">
                        Apply
                    </Button>
                )}
                {showApplied && (
                    <>
                        <PresetCheck />
                        <span className="wd-sr-only" id="page-lobby-custom-applied">Current room word lengths.</span>
                    </>
                )}
            </form>
            {invalid && (
                <p className="page-lobby__custom-error" id="page-lobby-custom-error" role="alert">
                    <CircleAlert aria-hidden="true" />
                    <span>Use whole numbers from 1 to {MAX_WORD_LENGTH}. Separate multiple lengths with commas.</span>
                </p>
            )}
        </section>
    )
}
