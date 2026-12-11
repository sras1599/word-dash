import { m, useReducedMotion } from 'framer-motion'
import { useId } from 'react'
import { soundEngine } from '../../../lib/sound'
import './Party.css'

type SegmentedToggleProps<Value extends string> = {
    label: string
    options: readonly { value: Value; label: string }[]
    value: Value | null
    onChange: (value: Value) => void
}

export function SegmentedToggle<Value extends string>({ label, options, value, onChange }: SegmentedToggleProps<Value>) {
    const pillId = useId()
    const reducedMotion = useReducedMotion()

    return (
        <div className="wd-segmented-toggle" role="group" aria-label={label}>
            {options.map((option) => (
                <button
                    key={option.value}
                    type="button"
                    aria-pressed={option.value === value}
                    onClick={() => {
                        if (option.value === value) return
                        soundEngine.playToggle()
                        onChange(option.value)
                    }}
                >
                    {option.value === value && (
                        <m.span
                            className="wd-segmented-toggle__pill"
                            layoutId={reducedMotion ? undefined : pillId}
                            transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                            aria-hidden="true"
                        />
                    )}
                    <span className="wd-segmented-toggle__label">{option.label}</span>
                </button>
            ))}
        </div>
    )
}
