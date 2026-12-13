import React from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { useDraggable, type Data } from '@dnd-kit/core'
import { LetterCard } from '../ui/Party/LetterCard'
import './Card.css'

export interface CardData {
    id: string
    letter: string
}

export interface CardProps {
    /** The card to display. `null` renders an empty placeholder slot. */
    card: CardData | null
    /** If true, shows the card back (no letter visible). Default: false. */
    faceDown?: boolean
    /** Whether HTML5 drag-and-drop is enabled. Default: false. */
    draggable?: boolean
    /** Highlights the card as selected (e.g. chosen for discard). */
    selected?: boolean
    boardAppearance?: boolean
    /** Marks the card drawn this turn with a mint diamond. */
    isDrawn?: boolean
    /** Flashes a drawn card that will be auto-discarded when the timer expires. */
    willAutoDiscard?: boolean
    /** Disables all interactions (e.g. results screen). Default: false. */
    readOnly?: boolean
    /** Called when the card is clicked (ignored when readOnly). */
    onClick?: () => void
    /** Called when a drag starts, receives the card id. */
    onDragStart?: (cardId: string) => void
    /** Called when a drag ends (success or failure). */
    onDragEnd?: () => void
    /** Metadata consumed by dnd-kit drop handlers. */
    dragData?: Data
    /** Pops the face into place when the card changes in a word slot. */
    snap?: boolean
    /** Adds hand-card hover motion with the supplied tilt. */
    handTilt?: number
}

export function Card({
    card,
    faceDown = false,
    draggable: isDraggable = false,
    selected = false,
    boardAppearance = false,
    isDrawn = false,
    willAutoDiscard = false,
    readOnly = false,
    onClick,
    onDragStart,
    onDragEnd,
    dragData,
    snap = false,
    handTilt,
}: CardProps) {
    const reducedMotion = useReducedMotion()
    const isInteractive = !readOnly && !!onClick
    const canDrag = isDraggable && !readOnly && !!card
    const wasDraggingRef = React.useRef(false)
    const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
        id: card?.id ?? 'empty-card',
        data: dragData,
        disabled: !canDrag,
    })
    const canLift = handTilt !== undefined && !reducedMotion

    React.useEffect(() => {
        if (!card) return

        if (isDragging && !wasDraggingRef.current) {
            onDragStart?.(card.id)
        }

        if (!isDragging && wasDraggingRef.current) {
            onDragEnd?.()
        }

        wasDraggingRef.current = isDragging
    }, [card, isDragging, onDragEnd, onDragStart])

    const handleClick = () => {
        if (isInteractive) onClick?.()
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (!isInteractive) return
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick?.()
        }
    }

    const isVowel = !faceDown && !!card && 'AEIOU'.includes(card.letter.toUpperCase())
    const cardAriaLabel = faceDown
        ? 'Face-down card'
        : card
            ? [
                `Letter ${card.letter}`,
                isDrawn ? 'drawn this turn' : null,
                willAutoDiscard ? 'will be discarded when time expires' : null,
            ].filter(Boolean).join(', ')
            : 'Empty card slot'

    const className = [
        'card',
        faceDown ? 'card--face-down' : 'card--face-up',
        !card && !faceDown && 'card--empty',
        isVowel && 'card--vowel',
        selected && 'card--selected',
        boardAppearance && 'card--board',
        isDrawn && 'card--drawn',
        willAutoDiscard && 'card--will-auto-discard',
        readOnly && 'card--readonly',
        canDrag && 'card--draggable',
        isDragging && 'card--dragging',
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <m.div
            ref={setNodeRef}
            className={className}
            style={{
                transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
                opacity: isDragging ? 0.72 : undefined,
            }}
            onClick={isInteractive ? handleClick : undefined}
            onKeyDown={handleKeyDown}
            {...attributes}
            {...listeners}
            role={isInteractive ? 'button' : card || faceDown ? 'img' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            aria-pressed={isInteractive ? selected : undefined}
            aria-label={cardAriaLabel}
            whileHover={canLift && !isDragging ? 'lifted' : undefined}
        >
            {faceDown ? (
                <div className="card__back" aria-hidden="true">
                    <span>W</span><span>D</span>
                </div>
            ) : card ? (
                <m.div
                    key={card.id}
                    className="card__art"
                    initial={snap && !reducedMotion ? { scale: 0.96, y: -5 } : false}
                    animate={{ scale: 1, y: handTilt !== undefined && selected && !reducedMotion ? -6 : 0 }}
                    variants={canLift ? { lifted: { y: -10, rotate: handTilt } } : undefined}
                    transition={reducedMotion ? { duration: 0 } : snap
                        ? { type: 'spring', duration: 0.22, bounce: 0.38 }
                        : { type: 'spring', stiffness: 460, damping: 23 }}
                >
                    <LetterCard
                        letter={card.letter}
                        tone={isVowel ? 'lilac' : 'cream'}
                        glow={willAutoDiscard ? 'discard' : selected && boardAppearance ? 'selection' : undefined}
                    />
                    {willAutoDiscard && <span className="card__discard-badge" aria-hidden="true">!</span>}
                </m.div>
            ) : (
                <span className="card__placeholder" aria-hidden="true">✦</span>
            )}
        </m.div>
    )
}
