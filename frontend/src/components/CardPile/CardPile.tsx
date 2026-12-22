import React from 'react'
import { useDroppable } from '@dnd-kit/core'
import { m, useReducedMotion } from 'framer-motion'
import './CardPile.css'
import { Card, type CardData } from '../Card/Card'
import { WordDashCards } from '../ui/Party/WordDashCards'

export interface CardPileProps {
    /** Which pile this component represents. */
    type: 'draw' | 'discard'
    /** The top card to display face-up in the discard pile. Irrelevant for the draw pile (always shown face-down). */
    topCard: CardData | null
    /** Total cards in the pile. Drives the badge on the draw pile and empty-state rendering. */
    cardCount: number
    /** True when it is the local player's draw phase — enables click interaction. */
    isActive?: boolean
    /** True during arrange phase — the discard pile can accept card drops. */
    isDropTarget?: boolean
    /** Called when the pile is clicked during the draw phase. */
    onDraw?: (type: 'draw' | 'discard') => void
    /** Called when a card is dropped onto the discard pile during the arrange phase. */
    onDiscard?: (cardId: string) => void
    /** Discards the currently selected card when the discard pile is activated. */
    onDiscardSelected?: () => void
}

export function CardPile(props: CardPileProps) {
    const canRegisterDropArea = props.type === 'discard'
    const canDrop = !!props.isDropTarget && canRegisterDropArea
    const { isOver, setNodeRef } = useDroppable({
        id: 'discard-pile',
        disabled: !canRegisterDropArea,
        data: { type: 'discard-pile', canDrop },
    })
    return <CardPileView {...props} canDrop={canDrop} isOver={canDrop && isOver} setNodeRef={setNodeRef} />
}

type CardPileViewProps = CardPileProps & Pick<ReturnType<typeof useDroppable>, 'isOver' | 'setNodeRef'> & {
    canDrop: boolean
}

const CardPileView = React.memo(function CardPileView({
    canDrop,
    isOver,
    setNodeRef,
    type,
    topCard,
    cardCount,
    isActive = false,
    isDropTarget = false,
    onDraw,
    onDiscardSelected,
}: CardPileViewProps) {
    const canDraw = isActive && cardCount > 0 && (type === 'draw' || topCard !== null) && !!onDraw
    const reducedMotion = useReducedMotion()
    const canDiscardSelection = type === 'discard' && isDropTarget && !!onDiscardSelected
    const isInteractive = canDraw || canDiscardSelection
    const isEmpty = cardCount === 0
    const handleClick = () => {
        if (canDraw) {
            onDraw?.(type)
        } else if (canDiscardSelection) {
            onDiscardSelected?.()
        }
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (!isInteractive) return
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            if (canDraw) {
                onDraw?.(type)
            } else if (canDiscardSelection) {
                onDiscardSelected?.()
            }
        }
    }

    const className = [
        'card-pile',
        `card-pile--${type}`,
        canDraw && 'card-pile--active',
        canDrop && 'card-pile--drop-target',
        isOver && 'card-pile--drag-over',
        canDiscardSelection && 'card-pile--discard-selected',
        isInteractive && 'card-pile--interactive',
        isEmpty && 'card-pile--empty',
    ]
        .filter(Boolean)
        .join(' ')

    const ariaLabel =
        type === 'draw'
            ? `Draw pile, ${cardCount} card${cardCount !== 1 ? 's' : ''}`
            : topCard
                ? `Discard pile, top card is ${topCard.letter}`
                : 'Discard pile, empty'
    const interactiveAriaLabel = canDiscardSelection
        ? `${ariaLabel}, discard selected card`
        : ariaLabel

    return (
        <m.div
            ref={setNodeRef}
            className={className}
            onClick={isInteractive ? handleClick : undefined}
            onKeyDown={isInteractive ? handleKeyDown : undefined}
            role={isInteractive ? 'button' : 'group'}
            tabIndex={isInteractive ? 0 : undefined}
            aria-label={interactiveAriaLabel}
            whileHover={canDraw && !reducedMotion ? 'lifted' : undefined}
        >
            <m.div
                className="card-pile__stack"
                variants={{ lifted: { y: -4, rotate: type === 'draw' ? -3 : 3 } }}
                transition={{ type: 'spring', stiffness: 370, damping: 22 }}
            >
                {!isEmpty && cardCount > 2 && (
                    <div className="card-pile__ghost card-pile__ghost--2" aria-hidden="true" />
                )}
                {!isEmpty && cardCount > 1 && (
                    <div className="card-pile__ghost card-pile__ghost--1" aria-hidden="true" />
                )}
                <Card
                    card={type === 'discard' ? topCard : null}
                    faceDown={type === 'draw' && !isEmpty}
                    emptyIcon={type === 'discard' ? <WordDashCards className="card-pile__empty-discard-icon" monochrome /> : undefined}
                />
                {type === 'draw' && (
                    <span className="card-pile__badge" aria-hidden="true">{cardCount}</span>
                )}
            </m.div>
        </m.div>
    )
})
