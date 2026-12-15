import { cx } from '../../../lib/cx'
import { LetterCard } from './LetterCard'

type WordDashCardsProps = {
    className?: string
    monochrome?: boolean
}

export function WordDashCards({ className, monochrome = false }: WordDashCardsProps) {
    return (
        <span
            className={cx('wd-word-dash-cards', className)}
            data-monochrome={monochrome || undefined}
            aria-hidden="true"
        >
            <LetterCard letter="W" tone="lilac" />
            <LetterCard letter="D" tone="gold" />
        </span>
    )
}
