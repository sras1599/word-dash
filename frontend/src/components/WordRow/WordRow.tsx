import { useReducedMotion } from 'framer-motion'
import { useEffect, useRef, type CSSProperties, type MouseEvent } from 'react'
import './WordRow.css'
import { WordSlot } from '../WordSlot/WordSlot'
import type { CardData } from '../Card/Card'
import { LetterCard } from '../ui/Party/LetterCard'
import { soundEngine } from '../../lib/sound'

export interface WordSlotState {
    slotIndex: number
    card: CardData | null
}

export interface WordRowState {
    targetLength: number
    slots: WordSlotState[]
    isComplete: boolean
}

export interface WordRowProps {
    /** Full row state from GameState (slots, targetLength, isComplete). */
    rowState: WordRowState
    /** The row's index within the player's word board. */
    rowIndex: number
    /** Alternate read-only presentations for compact results and opponent previews. */
    presentation?: 'default' | 'compact-result' | 'tray' | 'preview'
    isValidationPending?: boolean
    animateFeedback?: boolean
    /** ID of the drawn card, even if it has been placed in this row. */
    drawnCardId?: string | null
    /** ID of the card that should flash before automatic discard. */
    willAutoDiscardCardId?: string | null
    /** Whether this row is selected for keyboard shortcuts. */
    isSelected?: boolean
    /** Selected slot index within this row. */
    selectedSlotIndex?: number | null
    /** Called when a card is dropped into a slot. */
    onPlace?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when a card is dragged out of a slot. */
    onUnplace?: (rowIndex: number, slotIndex: number) => void
    /** Called when a slot is selected. */
    onSlotSelected?: (rowIndex: number, slotIndex: number, event: MouseEvent<HTMLDivElement>) => void
    /** Called when drag starts from a slot, with source coordinates. */
    onCardDragStart?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when a drag operation from a slot ends. */
    onCardDragEnd?: () => void
    /** Called when a placed card is clicked (keyboard-based move support). */
    onCardSelected?: (card: CardData, rowIndex: number, slotIndex: number) => void
}

function deriveIsValid(rowState: WordRowState): boolean | null {
    if (rowState.isComplete) return true
    const allFilled = rowState.slots.every((s) => s.card !== null)
    if (allFilled) return false
    return null
}

export function WordRow({
    rowState,
    rowIndex,
    presentation = 'default',
    isValidationPending = false,
    animateFeedback = false,
    drawnCardId = null,
    willAutoDiscardCardId = null,
    isSelected = false,
    selectedSlotIndex = null,
    onPlace,
    onUnplace,
    onSlotSelected,
    onCardDragStart,
    onCardDragEnd,
    onCardSelected,
}: WordRowProps) {
    const isValid = isValidationPending ? null : deriveIsValid(rowState)
    const confirmedWord = isValid === null ? null : JSON.stringify(rowState.slots.map((slot) => slot.card?.id))
    const previousWord = useRef({ confirmedWord, isValid })
    const rowRef = useRef<HTMLDivElement>(null)
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        if (!animateFeedback || isValidationPending) return

        const previous = previousWord.current
        previousWord.current = { confirmedWord, isValid }
        if (confirmedWord === null || (previous.confirmedWord === confirmedWord && previous.isValid === isValid)) return

        if (isValid) soundEngine.playSuccess()
        if (reducedMotion) return

        const row = rowRef.current
        if (!row) return

        const animations: Animation[] = []
        if (isValid) {
            const cards = row.querySelectorAll('.wd-letter-card')
            cards.forEach((card, index) => {
                const delay = index * 100 / Math.max(1, cards.length - 1)
                const timing = { delay, duration: 150, easing: 'ease-in-out' }
                animations.push(card.animate({ translate: ['0 0', '0 -4px', '0 0'] }, timing))
                const face = card.querySelector('.wd-letter-card__face')
                if (face && !card.closest('.card--selected')) {
                    animations.push(face.animate(
                        { fill: ['var(--letter-face)', 'var(--wd-mint)', 'var(--wd-word-valid)'] },
                        { ...timing, fill: 'backwards' },
                    ))
                }
            })
        } else {
            animations.push(row.animate({ translate: ['0', '-4px', '4px', '-2px', '0'] }, 220))
        }

        return () => animations.forEach(animation => animation.cancel())
    }, [animateFeedback, confirmedWord, isValid, isValidationPending, reducedMotion])

    const className = [
        'word-row',
        isValid === true && 'word-row--valid',
        isValid === false && 'word-row--invalid',
        isSelected && 'word-row--selected',
        presentation === 'tray' && 'word-row--playable',
        presentation === 'compact-result' && 'word-row--compact-result',
        (presentation === 'tray' || presentation === 'preview') && 'word-row--tray',
    ]
        .filter(Boolean)
        .join(' ')

    const sortedSlots = [...rowState.slots].sort((a, b) => a.slotIndex - b.slotIndex)
    const trayStyle = { '--word-row-slot-count': Math.max(1, sortedSlots.length) } as CSSProperties

    if (presentation === 'preview') {
        const validity = isValid === null ? 'incomplete' : isValid ? 'valid' : 'invalid'

        return (
            <div
                className={className}
                role="group"
                aria-label={`Word row ${rowIndex + 1}, ${rowState.targetLength} letters, ${validity}`}
                style={trayStyle}
            >
                {sortedSlots.map(({ slotIndex, card }) => (
                    card ? (
                        <span key={slotIndex} className="word-slot word-slot--filled" role="img" aria-label={`Letter ${card.letter}`}>
                            <LetterCard letter={card.letter.toUpperCase()} />
                        </span>
                    ) : (
                        <span key={slotIndex} className="word-slot word-slot--empty">
                            <span className="word-row__preview-empty-label">Empty</span>
                        </span>
                    )
                ))}
            </div>
        )
    }

    return (
        <div
            className={className}
            style={presentation === 'tray' ? trayStyle : undefined}
            ref={rowRef}
            aria-label={`Word row ${rowIndex + 1}, ${rowState.targetLength} letters`}
        >
            {presentation === 'tray' && isValid !== null && (
                <span className={`word-row__validity word-row__validity--${isValid ? 'valid' : 'invalid'}`} aria-hidden="true">
                    <svg viewBox="0 0 24 24" focusable="false">
                        {isValid
                            ? <path d="m5 12.5 4.2 4.2L19 7" />
                            : <path d="m7 7 10 10M17 7 7 17" />}
                    </svg>
                </span>
            )}
            {sortedSlots.map((slot) => (
                <WordSlot
                    key={slot.slotIndex}
                    boardAppearance={presentation === 'tray'}
                    slotIndex={slot.slotIndex}
                    rowIndex={rowIndex}
                    card={slot.card}
                    drawnCardId={drawnCardId}
                    willAutoDiscardCardId={willAutoDiscardCardId}
                    isSelected={selectedSlotIndex === slot.slotIndex}
                    onPlace={onPlace}
                    onUnplace={onUnplace}
                    onSlotSelected={onSlotSelected}
                    onCardDragStart={onCardDragStart}
                    onCardDragEnd={onCardDragEnd}
                    onCardSelected={onCardSelected}
                />
            ))}
        </div>
    )
}
