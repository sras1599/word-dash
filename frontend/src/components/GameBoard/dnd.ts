import { pointerWithin, type CollisionDetection } from '@dnd-kit/core'

export const HAND_DROP_ID = 'player-hand'

export const gameBoardCollisionDetection: CollisionDetection = (args) => {
    const { collisionRect, droppableContainers, droppableRects, pointerCoordinates: pointer } = args
    const isHandDrag = args.active.data.current?.source === 'hand'
    const centerX = collisionRect.left + collisionRect.width / 2
    const centerY = collisionRect.top + collisionRect.height / 2
    const hits: typeof droppableContainers = []
    let nearest: typeof droppableContainers[number] | undefined
    let nearestDistanceSquared = Infinity

    for (const target of droppableContainers) {
        if (target.id === HAND_DROP_ID && !isHandDrag && !target.data.current?.canReturnCard) continue
        const rect = droppableRects.get(target.id)
        if (!rect) continue

        // Each edge getter reads ancestor scroll offsets. Derive the far edges from size.
        const { left, top, width, height } = rect
        if (pointer && pointer.x >= left && pointer.x <= left + width &&
            pointer.y >= top && pointer.y <= top + height) {
            hits.push(target)
        }
        if (hits.length) continue

        // Gaps and keyboard drags need only the closest target, in registration order on ties.
        const dx = left + width / 2 - centerX
        const dy = top + height / 2 - centerY
        const distanceSquared = dx * dx + dy * dy
        if (distanceSquared < nearestDistanceSquared) {
            nearest = target
            nearestDistanceSquared = distanceSquared
        }
    }

    // Preserve dnd-kit's corner-distance ranking for overlapping targets.
    if (hits.length > 1) return pointerWithin({ ...args, droppableContainers: hits })
    const winner = hits[0] ?? nearest
    return winner ? [{ id: winner.id }] : []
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
