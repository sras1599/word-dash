import { m, useReducedMotion } from 'framer-motion'
import { useId, type ReactNode } from 'react'
import { cx } from '../../../lib/cx'
import './SegmentedControl.css'

export type SegmentedControlOption<Value extends string = string> = {
    value: Value
    label: ReactNode
    disabled?: boolean
}

type SegmentedControlProps<Value extends string> = {
    label: string
    options: readonly SegmentedControlOption<Value>[]
    value: Value | null
    onChange: (value: Value) => void
    disabled?: boolean
    className?: string
    animateSelection?: boolean
}

export function SegmentedControl<Value extends string>({
    label,
    options,
    value,
    onChange,
    disabled = false,
    className,
    animateSelection = false,
}: SegmentedControlProps<Value>) {
    const pillId = useId()
    const reducedMotion = useReducedMotion()

    return (
        <div className={cx('wd-segmented-toggle', className)} role="group" aria-label={label}>
            {options.map((option) => {
                const selected = option.value === value
                return (
                    <button
                        key={option.value}
                        type="button"
                        disabled={disabled || option.disabled}
                        aria-pressed={selected}
                        onClick={() => onChange(option.value)}
                    >
                        {selected && (animateSelection && !reducedMotion ? (
                            <m.span
                                className="wd-segmented-toggle__pill"
                                layoutId={pillId}
                                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                                aria-hidden="true"
                            />
                        ) : (
                            <span className="wd-segmented-toggle__pill" aria-hidden="true" />
                        ))}
                        <span className="wd-segmented-toggle__label">{option.label}</span>
                    </button>
                )
            })}
        </div>
    )
}
