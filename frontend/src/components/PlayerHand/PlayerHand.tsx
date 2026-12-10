import { m, useReducedMotion } from 'framer-motion'
import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { useDroppable } from '@dnd-kit/core'
import './PlayerHand.css'
import { Card, type CardData } from '../Card/Card'
import { HAND_CARD_DROP_PREFIX, HAND_DROP_ID } from '../GameBoard/dnd'

const HAND_CARD_TILTS = [-3, -1, 2, 3]

export interface PlayerHandProps {
    /** The player's normal hand cards. */
    hand: CardData[]
    /** The extra card drawn this turn. Null if not in arrange phase. */
    drawnCard?: CardData | null
    /** ID of the drawn card when it is already present in the hand array. */
    drawnCardId?: string | null
    /** ID of the card that should flash before automatic discard. */
    willAutoDiscardCardId?: string | null
    /** Whether cards can be dragged. Only true during local player's own turn. */
    isDraggable?: boolean
    canReorder?: boolean
    /** The currently selected card id, for keyboard navigation. */
    selectedCardId?: string | null
    /** Message shown when the hand contains no cards. */
    emptyLabel?: string
    /** Called when a card is clicked. */
    onCardClick?: (cardId: string) => void
    /** Called when a drag starts, receives the card id. */
    onDragStart?: (cardId: string) => void
    /** Called when a drag ends (success or failure). */
    onDragEnd?: () => void
    /** Called when a card is dropped onto the hand area. */
    onDropOnHand?: (cardId: string) => void
}

export function PlayerHand({
    hand,
    drawnCard = null,
    drawnCardId = null,
    willAutoDiscardCardId = null,
    isDraggable = false,
    canReorder = false,
    selectedCardId = null,
    emptyLabel = 'No cards in hand.',
    onCardClick,
    onDragStart,
    onDragEnd,
    onDropOnHand,
}: PlayerHandProps) {
    const reducedMotion = useReducedMotion()
    const selectedCardRef = useRef<HTMLDivElement>(null)
    const visibleHand = drawnCard ? [...hand, drawnCard] : hand
    const selectedCardIndex = visibleHand.findIndex((card) => card.id === selectedCardId)
    useEffect(() => {
        selectedCardRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [selectedCardId, selectedCardIndex])

    const handleCardClick = (cardId: string) => {
        onCardClick?.(cardId)
    }

    const canDropOnHand = isDraggable && !!onDropOnHand
    const { isOver, setNodeRef } = useDroppable({
        id: HAND_DROP_ID,
        disabled: !canDropOnHand && !canReorder,
        data: { type: HAND_DROP_ID, canReturnCard: canDropOnHand },
    })

    const className = [
        'player-hand',
        hand.length === 0 && !drawnCard && 'player-hand--empty',
        canDropOnHand && 'player-hand--drop-target',
        isOver && 'player-hand--drag-over',
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            ref={setNodeRef}
            className={className}
            role="region"
            aria-label="Your hand"
        >
            <m.div className="player-hand__cards" layoutScroll={!reducedMotion}>
                {hand.length === 0 && !drawnCard && (
                    <p className="player-hand__empty">{emptyLabel}</p>
                )}

                {visibleHand.map((card, index) => (
                    <HandCard
                        key={card.id}
                        card={card}
                        index={index}
                        canReorder={canReorder}
                        isDraggable={isDraggable}
                        isDrawn={drawnCardId === card.id || drawnCard?.id === card.id}
                        isSelected={selectedCardId === card.id}
                        willAutoDiscard={willAutoDiscardCardId === card.id}
                        selectedCardRef={selectedCardId === card.id ? selectedCardRef : undefined}
                        onClick={() => handleCardClick(card.id)}
                        onDragStart={onDragStart}
                        onDragEnd={onDragEnd}
                    />
                ))}
            </m.div>
        </div>
    )
}

type HandCardProps = {
    card: CardData
    index: number
    canReorder: boolean
    isDraggable: boolean
    isDrawn: boolean
    isSelected: boolean
    willAutoDiscard: boolean
    selectedCardRef?: RefObject<HTMLDivElement | null>
    onClick: () => void
    onDragStart?: PlayerHandProps['onDragStart']
    onDragEnd?: PlayerHandProps['onDragEnd']
}

function HandCard({
    card,
    index,
    canReorder,
    isDraggable,
    isDrawn,
    isSelected,
    willAutoDiscard,
    selectedCardRef,
    onClick,
    onDragStart,
    onDragEnd,
}: HandCardProps) {
    const reducedMotion = useReducedMotion()
    const { active, isOver, setNodeRef } = useDroppable({
        id: HAND_CARD_DROP_PREFIX + card.id,
        disabled: !canReorder,
    })
    const setCardRef = useCallback((node: HTMLDivElement | null) => {
        setNodeRef(node)
        if (selectedCardRef) selectedCardRef.current = node
    }, [selectedCardRef, setNodeRef])

    const dragIndex = active?.data.current?.handIndex
    const insertSide = isOver && typeof dragIndex === 'number' && dragIndex !== index
        ? dragIndex < index ? 'after' : 'before'
        : undefined

    return (
        <m.div
            className="player-hand__card"
            ref={setCardRef}
            data-insert-side={insertSide}
            layout={reducedMotion ? false : 'position'}
            initial={reducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 28 }}
        >
            <Card
                card={card}
                handTilt={HAND_CARD_TILTS[index % HAND_CARD_TILTS.length]}
                draggable={isDraggable}
                selected={isSelected}
                isDrawn={isDrawn}
                willAutoDiscard={willAutoDiscard}
                onClick={onClick}
                onDragStart={onDragStart}
                onDragEnd={onDragEnd}
                dragData={{ source: 'hand', cardId: card.id, handIndex: index }}
            />
        </m.div>
    )
}
