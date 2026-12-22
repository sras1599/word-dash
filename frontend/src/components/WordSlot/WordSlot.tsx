import { useDroppable } from '@dnd-kit/core'
import { memo, useCallback, useEffect, useRef, type MouseEvent } from 'react'
import './WordSlot.css'
import { Card } from '../Card/Card'
import type { CardData } from '../Card/Card'

export interface WordSlotProps {
    /** 0-based position of this slot within its word row. */
    slotIndex: number
    /** Which word row this slot belongs to. */
    rowIndex: number
    /** Card currently placed here. `null` means the slot is empty. */
    card: CardData | null
    boardAppearance?: boolean
    /** ID of the drawn card when this slot contains it. */
    drawnCardId?: string | null
    /** ID of the card that should flash before automatic discard. */
    willAutoDiscardCardId?: string | null
    /** Whether this slot is selected for keyboard shortcuts. */
    isSelected?: boolean
    /** Called when a card is dropped into this slot. */
    onPlace?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when the card in this slot begins being dragged away. */
    onUnplace?: (rowIndex: number, slotIndex: number) => void
    /** Called when this slot is selected. */
    onSlotSelected?: (rowIndex: number, slotIndex: number, event: MouseEvent<HTMLDivElement>) => void
    /** Called when drag starts from this slot, with source coordinates. */
    onCardDragStart?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when a drag operation from this slot ends. */
    onCardDragEnd?: () => void
    /** Called when the placed card is clicked (keyboard-based move support). */
    onCardSelected?: (card: CardData, rowIndex: number, slotIndex: number) => void
}

export function WordSlot(props: WordSlotProps) {
    const { rowIndex, slotIndex } = props
    const { isOver, setNodeRef } = useDroppable({
        id: `word-slot:${rowIndex}:${slotIndex}`,
        disabled: !props.onPlace,
        data: { type: 'word-slot', rowIndex, slotIndex },
    })
    return <WordSlotView {...props} isOver={isOver} setNodeRef={setNodeRef} />
}

type WordSlotViewProps = WordSlotProps & Pick<ReturnType<typeof useDroppable>, 'isOver' | 'setNodeRef'>

const WordSlotView = memo(function WordSlotView({
    isOver,
    setNodeRef,
    slotIndex,
    rowIndex,
    card,
    boardAppearance = true,
    drawnCardId = null,
    willAutoDiscardCardId = null,
    isSelected = false,
    onPlace,
    onSlotSelected,
    onCardDragStart,
    onCardDragEnd,
    onCardSelected,
}: WordSlotViewProps) {
    const canPlace = !!onPlace
    const canDragCard = !!onCardDragStart
    const slotRef = useRef<HTMLDivElement>(null)
    const setSlotRef = useCallback((node: HTMLDivElement | null) => {
        slotRef.current = node
        setNodeRef(node)
    }, [setNodeRef])

    useEffect(() => {
        if (isSelected) slotRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [isSelected])

    const handleCardDragStart = (cardId: string) => {
        onCardDragStart?.(cardId, rowIndex, slotIndex)
    }

    const handleCardDragEnd = () => {
        onCardDragEnd?.()
    }

    const handleCardClick = () => {
        if (card) {
            onCardSelected?.(card, rowIndex, slotIndex)
        }
    }

    const handleSlotClick = (event: MouseEvent<HTMLDivElement>) => {
        onSlotSelected?.(rowIndex, slotIndex, event)
    }

    const className = [
        'word-slot',
        card ? 'word-slot--filled' : 'word-slot--empty',
        isOver && 'word-slot--drag-over',
        isSelected && 'word-slot--selected',
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            ref={setSlotRef}
            className={className}
            onClick={onSlotSelected ? handleSlotClick : undefined}
            aria-label={
                card
                    ? `Slot ${slotIndex + 1}, contains letter ${card.letter}`
                    : `Slot ${slotIndex + 1}, empty`
            }
            aria-current={isSelected ? 'true' : undefined}
            data-slot-index={slotIndex}
            data-row-index={rowIndex}
        >
            {card && (
                <Card
                    card={card}
                    boardAppearance={boardAppearance}
                    snap={canPlace}
                    draggable={canDragCard}
                    readOnly={!canDragCard && !onCardSelected}
                    isDrawn={card.id === drawnCardId}
                    selected={isSelected}
                    willAutoDiscard={card.id === willAutoDiscardCardId}
                    onClick={handleCardClick}
                    onDragStart={handleCardDragStart}
                    onDragEnd={handleCardDragEnd}
                    dragData={{ source: 'board', cardId: card.id, rowIndex, slotIndex }}
                />
            )}
        </div>
    )
})
