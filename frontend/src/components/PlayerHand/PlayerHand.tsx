import { m, useReducedMotion } from 'framer-motion'
import { memo, useEffect, useId, useRef, useState, type RefObject } from 'react'
import { useDroppable } from '@dnd-kit/core'
import './PlayerHand.css'
import { Card, type CardData } from '../Card/Card'
import { HAND_DROP_ID } from '../GameBoard/dnd'

const HAND_CARD_TILTS = [-3, -1, 2, 3]

function EmptyHandCard({ excited }: { excited: boolean }) {
    return (
        <svg className="player-hand__mascot" viewBox="0 0 80 72" aria-hidden="true">
            <ellipse cx="39" cy="66" rx="22" ry="3" fill="currentColor" opacity=".14" />
            <g className="player-hand__float" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <g transform={excited ? 'rotate(9 39 34)' : 'rotate(-12 39 34)'}>
                    <rect x="19" y="12" width="40" height="50" rx="8" fill="currentColor" />
                    <rect x="19" y="8" width="40" height="50" rx="8" fill={excited ? 'var(--wd-mint-light)' : '#ffcf98'} />
                    <path d="M24 19v-2q0-4 4-4h10" fill="none" stroke="white" opacity=".8" />
                    {excited ? (
                        <>
                            <path d="M26 31q4-9 9 0m8 0q4-9 9 0" fill="none" />
                            <path d="M32 38h14q-1 9-7 9t-7-9Z" fill="currentColor" />
                        </>
                    ) : (
                        <>
                            <circle cx="32" cy="31" r="6" fill="white" />
                            <circle cx="47" cy="31" r="6" fill="white" />
                            <path d="M34 30h.5M49 30h.5" strokeWidth="5" />
                            <path d="M43 20q4-3 9 0M37 43q4 3 7-1" fill="none" />
                        </>
                    )}
                    <path d="m52 46 3 4-3 4-3-4Z" fill="currentColor" stroke="none" />
                </g>
                {excited ? (
                    <path d="m11 12 2 6 6 2-6 2-2 6-2-6-6-2 6-2Zm56 17 2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" fill="var(--wd-gold)" />
                ) : (
                    <path d="M62 13q1-6 7-5c6 1 6 7 1 10q-3 2-3 5m0 6v.5" fill="none" />
                )}
            </g>
        </svg>
    )
}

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
    /** The currently selected card id, for keyboard navigation. */
    selectedCardId?: string | null
    /** Axis on which the layout shows scroll cues. */
    scrollPreview?: 'horizontal' | 'vertical'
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

export function PlayerHand(props: PlayerHandProps) {
    const canDropOnHand = !!props.isDraggable && !!props.onDropOnHand
    const { active, isOver, setNodeRef } = useDroppable({
        id: HAND_DROP_ID,
        disabled: !props.isDraggable,
        data: { type: HAND_DROP_ID, canReturnCard: canDropOnHand },
    })
    const returningCard = canDropOnHand && active?.data.current?.source === 'board'
    return (
        <PlayerHandView
            {...props}
            setNodeRef={setNodeRef}
            dragging={!!active}
            canDropOnHand={canDropOnHand}
            returningCard={returningCard}
            isOver={isOver && returningCard}
        />
    )
}

type PlayerHandViewProps = PlayerHandProps & {
    setNodeRef: ReturnType<typeof useDroppable>['setNodeRef']
    dragging: boolean
    canDropOnHand: boolean
    returningCard: boolean
    isOver: boolean
}

const PlayerHandView = memo(function PlayerHandView({
    setNodeRef,
    dragging,
    canDropOnHand,
    returningCard,
    isOver,
    hand,
    drawnCard = null,
    drawnCardId = null,
    willAutoDiscardCardId = null,
    isDraggable = false,
    selectedCardId = null,
    scrollPreview,
    emptyLabel = 'Your hand is empty!',
    onCardClick,
    onDragStart,
    onDragEnd,
}: PlayerHandViewProps) {
    const reducedMotion = useReducedMotion()
    const animateCards = !reducedMotion && !dragging
    const selectedCardRef = useRef<HTMLDivElement>(null)
    const cardsRef = useRef<HTMLDivElement>(null)
    const scrollHintId = useId()
    const [scrollEdges, setScrollEdges] = useState({ before: false, after: false })
    const hasScrolledCards = !!scrollPreview && (scrollEdges.before || scrollEdges.after)
    const visibleHand = drawnCard ? [drawnCard, ...hand] : hand
    const activeDrawnCardId = drawnCard?.id ?? drawnCardId
    const firstCardId = visibleHand[0]?.id
    const selectedCardIndex = visibleHand.findIndex((card) => card.id === selectedCardId)
    useEffect(() => {
        selectedCardRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    }, [selectedCardId, selectedCardIndex])
    useEffect(() => {
        if (activeDrawnCardId && activeDrawnCardId === firstCardId) {
            cardsRef.current?.scrollTo({ top: 0, left: 0 })
        }
    }, [activeDrawnCardId, firstCardId])
    useEffect(() => {
        const cards = cardsRef.current
        if (!scrollPreview || !cards) return

        const updatePreview = () => {
            const horizontal = scrollPreview === 'horizontal'
            const offset = horizontal ? Math.abs(cards.scrollLeft) : cards.scrollTop
            const scrollSize = horizontal ? cards.scrollWidth : cards.scrollHeight
            const clientSize = horizontal ? cards.clientWidth : cards.clientHeight
            const before = offset > 1
            const after = scrollSize - clientSize - offset > 1
            setScrollEdges((current) => current.before === before && current.after === after
                ? current
                : { before, after })
        }
        cards.addEventListener('scroll', updatePreview, { passive: true })
        const observer = new ResizeObserver(updatePreview)
        observer.observe(cards)

        return () => {
            cards.removeEventListener('scroll', updatePreview)
            observer.disconnect()
        }
    }, [scrollPreview, visibleHand.length])

    const handleCardClick = (cardId: string) => {
        onCardClick?.(cardId)
    }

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
            aria-describedby={hasScrolledCards ? scrollHintId : undefined}
            data-scroll-preview={scrollPreview}
            data-cards-before={(scrollPreview && scrollEdges.before) || undefined}
            data-cards-after={(scrollPreview && scrollEdges.after) || undefined}
        >
            <m.div ref={cardsRef} className="player-hand__cards" layoutScroll={animateCards}>
                {hand.length === 0 && !drawnCard && (
                    <p className="player-hand__empty" role="status">
                        <EmptyHandCard excited={returningCard} />
                        <span>{returningCard ? 'Drop here to return to your hand.' : emptyLabel}</span>
                    </p>
                )}

                {visibleHand.map((card, index) => (
                    <HandCard
                        key={card.id}
                        card={card}
                        index={index}
                        animatePosition={animateCards}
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
            {hasScrolledCards && (
                <span id={scrollHintId} className="wd-sr-only">
                    Scroll the tray to see all cards.
                </span>
            )}
        </div>
    )
})

type HandCardProps = {
    card: CardData
    index: number
    animatePosition: boolean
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
    animatePosition,
    isDraggable,
    isDrawn,
    isSelected,
    willAutoDiscard,
    selectedCardRef,
    onClick,
    onDragStart,
    onDragEnd,
}: HandCardProps) {
    return (
        <m.div
            className="player-hand__card"
            ref={selectedCardRef}
            layout={animatePosition ? 'position' : false}
            initial={animatePosition ? { opacity: 0, y: 8 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={animatePosition ? {
                type: 'spring',
                stiffness: 380,
                damping: 28,
                layout: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
            } : { duration: 0 }}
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
                dragData={{ source: 'hand', cardId: card.id }}
            />
        </m.div>
    )
}
