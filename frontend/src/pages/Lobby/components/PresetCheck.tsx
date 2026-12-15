import { m, useReducedMotion } from 'framer-motion'
import { Check } from 'lucide-react'

export function PresetCheck() {
    const reducedMotion = useReducedMotion()

    return (
        <m.span
            className="page-lobby__preset-check"
            aria-hidden="true"
            initial={reducedMotion ? false : { scale: 0.25, rotate: -24 }}
            animate={{ scale: 1, rotate: 8 }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 470, damping: 19 }}
        >
            <Check />
        </m.span>
    )
}
