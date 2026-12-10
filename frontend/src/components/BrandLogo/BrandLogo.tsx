import { cx } from '../../lib/cx'
import { LetterCard } from '../ui/Party/LetterCard'

type BrandLogoProps = {
    className?: string
    decorative?: boolean
}

export function BrandLogo({ className, decorative = false }: BrandLogoProps) {
    return (
        <span
            className={cx('wd-party-logo__tiles', className)}
            role={decorative ? undefined : 'img'}
            aria-label={decorative ? undefined : 'Word Dash'}
            aria-hidden={decorative || undefined}
        >
            {Array.from('WORDDASH', (letter, index) => (
                <LetterCard
                    key={index}
                    letter={letter}
                    tone={index < 4 ? 'lilac' : index % 2 ? 'orange' : 'gold'}
                />
            ))}
        </span>
    )
}
