import type { ReactNode } from 'react'
import { soundEngine } from '../../../lib/sound'
import { SegmentedControl } from '../SegmentedControl'

type SegmentedToggleProps<Value extends string> = {
    className?: string
    label: string
    options: readonly { value: Value; label: ReactNode }[]
    value: Value | null
    onChange: (value: Value) => void
}

export function SegmentedToggle<Value extends string>({ value, onChange, ...props }: SegmentedToggleProps<Value>) {
    return (
        <SegmentedControl<Value>
            {...props}
            value={value}
            animateSelection
            onChange={(next) => {
                if (next === value) return
                soundEngine.playToggle()
                onChange(next)
            }}
        />
    )
}
