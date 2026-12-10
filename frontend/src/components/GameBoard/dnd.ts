import { closestCenter, pointerWithin, type CollisionDetection } from '@dnd-kit/core'
import type { CardData } from '../Card/Card'

export const HAND_DROP_ID = 'player-hand'
export const HAND_CARD_DROP_PREFIX = 'hand-card:'

export const gameBoardCollisionDetection: CollisionDetection = (args) => {
    const isHandDrag = args.active.data.current?.source === 'hand'
    const targets = args.droppableContainers.filter(({ id, data }) => (
        !String(id).startsWith(HAND_CARD_DROP_PREFIX)
        && (id !== HAND_DROP_ID || isHandDrag || data.current?.canReturnCard)
    ))
    const pointerCollisions = pointerWithin({ ...args, droppableContainers: targets })

    if (isHandDrag) {
        const { collisionRect, pointerCoordinates } = args
        const position = pointerCoordinates ?? {
            x: collisionRect.left + collisionRect.width / 2,
            y: collisionRect.top + collisionRect.height / 2,
        }
        const handTargets = args.droppableContainers.filter(({ id }) => id === HAND_DROP_ID)
        const isOverHand = pointerWithin({ ...args, pointerCoordinates: position, droppableContainers: handTargets }).length > 0
        if (isOverHand) {
            const cardTargets = args.droppableContainers.filter(({ id }) => String(id).startsWith(HAND_CARD_DROP_PREFIX))
            const cardCollisions = pointerWithin({ ...args, pointerCoordinates: position, droppableContainers: cardTargets })
            if (cardCollisions.length > 0) return cardCollisions
            return closestCenter({ ...args, droppableContainers: cardTargets })
        }
    }

    return pointerCollisions.length > 0 ? pointerCollisions : closestCenter({ ...args, droppableContainers: targets })
}

export function orderHand(hand: CardData[] | undefined, order: string[]): CardData[] {
    if (!hand || order.length === 0) return hand ?? []

    const cardsById = new Map(hand.map((card) => [card.id, card]))
    const ordered: CardData[] = []
    for (const id of order) {
        const card = cardsById.get(id)
        if (!card) continue
        ordered.push(card)
        cardsById.delete(id)
    }
    return [...ordered, ...cardsById.values()]
}

type BoardDragSource = {
    cardId: string
    rowIndex: number
    slotIndex: number
}

export type GameBoardDropAction =
    | { type: 'place'; cardId: string; rowIndex: number; slotIndex: number }
    | { type: 'unplace'; rowIndex: number; slotIndex: number }
    | { type: 'discard'; cardId: string }
    | { type: 'reorder-hand'; cardId: string; targetCardId: string }

export function getGameBoardDropAction(
    cardId: string,
    overId: string | null,
    boardSource: BoardDragSource | null,
    options: { canDiscard?: boolean } = {},
): GameBoardDropAction | null {
    if (!overId) return null

    if (overId.startsWith('word-slot:')) {
        const [, rowIndex, slotIndex] = overId.split(':')
        return { type: 'place', cardId, rowIndex: Number(rowIndex), slotIndex: Number(slotIndex) }
    }

    if (overId === HAND_DROP_ID && boardSource?.cardId === cardId) {
        return { type: 'unplace', rowIndex: boardSource.rowIndex, slotIndex: boardSource.slotIndex }
    }

    if (!boardSource && overId.startsWith(HAND_CARD_DROP_PREFIX)) {
        const targetCardId = overId.slice(HAND_CARD_DROP_PREFIX.length)
        return cardId === targetCardId ? null : { type: 'reorder-hand', cardId, targetCardId }
    }

    if (overId === 'discard-pile') {
        if (!options.canDiscard) return null
        return { type: 'discard', cardId }
    }

    return null
}
