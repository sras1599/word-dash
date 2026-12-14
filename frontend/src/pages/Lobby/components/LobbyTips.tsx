import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Lightbulb } from 'lucide-react'
import { useEffect, useState } from 'react'

const TIP_DURATION_MS = 8_000

const tips = [
    "You can build words (and win!) during another player's turn.",
    'Check the discard pile before drawing a new letter.',
    'You can discard a card directly from your board.',
    'Try shuffling your hand to spot words you missed.',
    'A letter you discard could help the next player.',
    'Stuck on your last word? Try rearranging a completed one.',
    'Look for common letter pairs like TH, SH and CH.',
    'The same letters can form different words. CAT can become ACT.',
    'Try building your longest word first.',
    'If time runs out after you draw, you automatically discard the card you drew.',
]

export function LobbyTips() {
    const reducedMotion = useReducedMotion()
    const [index, setIndex] = useState(0)

    useEffect(() => {
        const timeout = window.setTimeout(() => setIndex(current => (current + 1) % tips.length), TIP_DURATION_MS)
        return () => window.clearTimeout(timeout)
    }, [index])

    return (
        <aside className="page-lobby__tips" aria-label="Game tips">
            <Lightbulb aria-hidden="true" fill="var(--wd-gold)" />
            <div className="page-lobby__tip-text">
                {tips.map(tip => (
                    <div key={tip} aria-hidden="true" className="page-lobby__tip-sizer">
                        <strong>Tip</strong>
                        <p>{tip}</p>
                    </div>
                ))}
                <AnimatePresence initial={false}>
                    <m.div
                        key={index}
                        aria-hidden="true"
                        initial={reducedMotion ? false : { x: 40, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: reducedMotion ? 0 : -40, opacity: 0 }}
                        transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 370, damping: 30 }}
                    >
                        <strong>Tip</strong>
                        <p>{tips[index]}</p>
                    </m.div>
                </AnimatePresence>
            </div>
            <p className="wd-sr-only">{tips[index]}</p>
            {!reducedMotion && (
                <span className="page-lobby__tip-timer" aria-hidden="true">
                    <svg key={index} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="16" cy="16" r="15" opacity="0.15" />
                        <circle
                            cx="16" cy="16" r="15" pathLength="1" strokeDasharray="1"
                            transform="rotate(-90 16 16)"
                            style={{ animationDuration: `${TIP_DURATION_MS}ms` }}
                        />
                    </svg>
                </span>
            )}
        </aside>
    )
}
