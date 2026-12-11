import { m, useAnimationControls, useReducedMotion } from 'framer-motion'
import { useEffect, useRef, type CSSProperties } from 'react'
import './WordRow.css'
import { WordSlot } from '../WordSlot/WordSlot'
import type { CardData } from '../Card/Card'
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
    presentation?: 'default' | 'compact-result' | 'preview'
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
    onSlotSelected?: (rowIndex: number, slotIndex: number) => void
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
    const controls = useAnimationControls()
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        if (!animateFeedback || isValidationPending) return

        const previous = previousWord.current
        previousWord.current = { confirmedWord, isValid }
        if (confirmedWord === null || (previous.confirmedWord === confirmedWord && previous.isValid === isValid)) return

        if (isValid) soundEngine.playSuccess()
        if (reducedMotion) return

        controls.stop()
        void controls.start(isValid
            ? { y: [0, -4, 0], x: 0, transition: { duration: 0.28 } }
            : { x: [0, -4, 4, -2, 0], y: 0, transition: { duration: 0.22 } })
    }, [animateFeedback, confirmedWord, controls, isValid, isValidationPending, reducedMotion])

    const className = [
        'word-row',
        isValid === true && 'word-row--valid',
        isValid === false && 'word-row--invalid',
        isSelected && 'word-row--selected',
        presentation === 'compact-result' && 'word-row--compact-result',
    ]
        .filter(Boolean)
        .join(' ')

    const sortedSlots = [...rowState.slots].sort((a, b) => a.slotIndex - b.slotIndex)

    if (presentation === 'preview') {
        const validity = isValid === null ? 'incomplete' : isValid ? 'valid' : 'invalid'

        return (
            <div
                className={`${className} word-row--preview`}
                role="group"
                aria-label={`Word row ${rowIndex + 1}, ${rowState.targetLength} letters, ${validity}`}
                style={{ '--preview-slot-count': sortedSlots.length } as CSSProperties}
            >
                {sortedSlots.map(({ slotIndex, card }) => (
                    <span
                        key={slotIndex}
                        className={card ? 'word-row__preview-tile' : 'word-row__preview-tile word-row__preview-tile--empty'}
                    >
                        {card ? card.letter.toUpperCase() : <span className="word-row__preview-empty-label">Empty</span>}
                    </span>
                ))}
            </div>
        )
    }

    return (
        <m.div
            className={className}
            animate={animateFeedback ? controls : undefined}
            aria-label={`Word row ${rowIndex + 1}, ${rowState.targetLength} letters`}
        >
            {sortedSlots.map((slot) => (
                <WordSlot
                    key={slot.slotIndex}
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
        </m.div>
    )
}
