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

export function LobbyTips({ variant = 'panel' }: { variant?: 'panel' | 'strip' }) {
    const [index, setIndex] = useState(0)
    const isStrip = variant === 'strip'
    const bulb = <Lightbulb aria-hidden="true" fill="var(--wd-gold)" />

    useEffect(() => {
        const timeout = window.setTimeout(() => setIndex(current => (current + 1) % tips.length), TIP_DURATION_MS)
        return () => window.clearTimeout(timeout)
    }, [index])

    return (
        <aside className="page-lobby__tips" data-variant={variant} aria-label="Game tips">
            {!isStrip && <strong>{bulb} Tip</strong>}
            <div className="page-lobby__tip-text">
                {tips.map((tip, tipIndex) => (
                    <p key={tip} aria-hidden={tipIndex !== index}>
                        {isStrip && bulb}
                        <span>{tip}</span>
                    </p>
                ))}
            </div>
        </aside>
    )
}
