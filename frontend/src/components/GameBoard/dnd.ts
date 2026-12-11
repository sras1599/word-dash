import { closestCenter, pointerWithin, type CollisionDetection } from '@dnd-kit/core'
export const HAND_DROP_ID = 'player-hand'

export const gameBoardCollisionDetection: CollisionDetection = (args) => {
    const isHandDrag = args.active.data.current?.source === 'hand'
    const targets = args.droppableContainers.filter(({ id, data }) => (
        id !== HAND_DROP_ID || isHandDrag || data.current?.canReturnCard
    ))
    const pointerCollisions = pointerWithin({ ...args, droppableContainers: targets })
    return pointerCollisions.length > 0 ? pointerCollisions : closestCenter({ ...args, droppableContainers: targets })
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

    if (overId === 'discard-pile') {
        if (!options.canDiscard) return null
        return { type: 'discard', cardId }
    }

    return null
}
