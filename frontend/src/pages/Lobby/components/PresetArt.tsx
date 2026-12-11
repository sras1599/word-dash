import { m, useReducedMotion } from 'framer-motion'
import { Check, Layers } from 'lucide-react'

export function PresetArt({ selected = false, animateCheck = true }: { selected?: boolean; animateCheck?: boolean }) {
    const reducedMotion = useReducedMotion()
    const animate = animateCheck && !reducedMotion

    return (
        <>
            <span className="page-lobby__preset-art" aria-hidden="true"><Layers /></span>
            {selected && (
                <m.span
                    className="page-lobby__preset-check"
                    aria-hidden="true"
                    initial={animate ? { scale: 0.25, rotate: -24 } : false}
                    animate={{ scale: 1, rotate: 8 }}
                    transition={animate ? { type: 'spring', stiffness: 470, damping: 19 } : { duration: 0 }}
                >
                    <Check />
                </m.span>
            )}
        </>
    )
}
