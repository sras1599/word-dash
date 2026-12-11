import { CircleAlert, Pencil, X } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { IconButton, TextInput } from '../../../components/ui'
import { soundEngine } from '../../../lib/sound'
import { getVariationDifficulty, parseCustomVariation } from '../../../lib/variation'
import { PresetArt } from './PresetArt'

type CustomWordLengthsProps = {
    wordLengths: number[]
    readOnly: boolean
    variationRevision: number
    onApply: (wordLengths: number[]) => void
    panelProps?: ComponentProps<'section'>
}

const MAX_WORD_LENGTH = 98

export function CustomWordLengths({ wordLengths, readOnly, variationRevision, onApply, panelProps }: CustomWordLengthsProps) {
    const [savedLengths, setSavedLengths] = useState(wordLengths)
    const [draft, setDraft] = useState<string | null>(null)
    const [invalid, setInvalid] = useState(false)
    const isActive = getVariationDifficulty(wordLengths) === 'Custom'
    const customLengths = isActive ? wordLengths : savedLengths
    const label = customLengths.join(', ')
    const pulse = readOnly && isActive ? variationRevision : 0

    function cancelEdit() {
        setDraft(null)
        setInvalid(false)
    }

    function applyDraft() {
        const value = draft?.trim() ?? ''
        const lengths = /^\d+(?:\s*,\s*\d+)+$/.test(value) ? parseCustomVariation(value) : null
        if (!lengths || lengths.some((length) => length > MAX_WORD_LENGTH)) {
            setInvalid(true)
            return
        }

        soundEngine.playClick()
        setSavedLengths(lengths)
        onApply(lengths)
        cancelEdit()
    }

    return (
        <section data-difficulty="Custom" aria-labelledby="page-lobby-custom-title" {...panelProps}>
            <h3 id="page-lobby-custom-title">Custom</h3>
            <div
                key={pulse}
                className="page-lobby__preset-card"
                data-selected={isActive || undefined}
                data-settings-pulse={pulse > 0 || undefined}
                role={readOnly ? 'button' : undefined}
                aria-disabled={readOnly || undefined}
                aria-pressed={readOnly ? isActive : undefined}
                aria-label={readOnly ? isActive ? `Custom: ${label}` : 'Custom' : undefined}
            >
                <PresetArt selected={isActive && (readOnly || draft === null)} animateCheck={!readOnly} />

                {readOnly ? (
                    isActive && <span className="page-lobby__preset-label">{label}</span>
                ) : draft === null ? (
                    <div className="page-lobby__custom-choices">
                        <button
                            className="page-lobby__custom-choice"
                            type="button"
                            aria-label={`Custom: ${label}`}
                            title={label}
                            aria-pressed={isActive}
                            onClick={() => {
                                soundEngine.playClick()
                                onApply(customLengths)
                            }}
                        >
                            <span>{label}</span>
                        </button>
                        <IconButton
                            className="page-lobby__custom-icon"
                            size="sm"
                            label="Edit custom word lengths"
                            icon={<Pencil aria-hidden="true" />}
                            onClick={() => {
                                soundEngine.playToggle()
                                setDraft(label)
                            }}
                        />
                    </div>
                ) : (
                    <form
                        className="page-lobby__custom-form"
                        onSubmit={(event) => {
                            event.preventDefault()
                            applyDraft()
                        }}
                        onKeyDown={(event) => {
                            if (event.key === 'Escape') cancelEdit()
                        }}
                    >
                        <TextInput
                            autoFocus
                            className="page-lobby__custom-input"
                            size="sm"
                            value={draft}
                            maxLength={Math.max(20, label.length)}
                            aria-label="Custom word lengths, separated by commas"
                            aria-describedby={invalid ? 'page-lobby-custom-error' : undefined}
                            invalid={invalid}
                            onChange={(event) => {
                                setDraft(event.target.value)
                                setInvalid(false)
                            }}
                        />
                        <IconButton
                            className="page-lobby__custom-icon"
                            size="sm"
                            type="submit"
                            label="Apply custom word lengths"
                            icon={<Icon name="check" />}
                        />
                        <IconButton
                            className="page-lobby__custom-icon page-lobby__custom-cancel"
                            size="sm"
                            label="Cancel edit"
                            icon={<X aria-hidden="true" />}
                            onClick={cancelEdit}
                        />
                        {invalid && (
                            <>
                                <CircleAlert aria-hidden="true" className="page-lobby__preset-check page-lobby__custom-error" />
                                <span className="wd-sr-only" id="page-lobby-custom-error" role="alert">
                                    Enter at least two lengths from 1 to {MAX_WORD_LENGTH}, separated by commas.
                                </span>
                            </>
                        )}
                    </form>
                )}
            </div>
        </section>
    )
}
