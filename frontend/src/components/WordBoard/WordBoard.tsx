import './WordBoard.css'
import type { MouseEvent } from 'react'
import { WordRow } from '../WordRow/WordRow'
import type { WordRowState } from '../WordRow/WordRow'
import type { CardData } from '../Card/Card'
import { Icon } from '../Icon/Icon'
import type { BoardSelection } from '../GameBoard/shortcuts'
import { TactileButton } from '../ui/Party/TactileButton'

export interface WordBoardState {
    rows: WordRowState[]
    allComplete: boolean
}

export interface WordBoardProps {
    /** Full word board state from GameState for the local player. */
    wordBoard: WordBoardState
    /** Displays another player's board without interactions. */
    preview?: boolean
    /** Last confirmed board, used to wait for word validation after a local edit. */
    confirmedWordBoard?: WordBoardState
    /** ID of the drawn card, even if it has been placed on the board. */
    drawnCardId?: string | null
    /** ID of the card that should flash before automatic discard. */
    willAutoDiscardCardId?: string | null
    /** Called when a card is dropped into a slot. */
    onPlace?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when a card is dragged out of a slot. */
    onUnplace?: (rowIndex: number, slotIndex: number) => void
    /** Called when all cards in a row should be returned to hand. */
    onClearWord?: (rowIndex: number, event: MouseEvent<HTMLButtonElement>) => void
    canClearRows?: boolean
    /** Called when all cards on the board should be returned to hand. */
    onClearBoard?: (event: MouseEvent<HTMLButtonElement>) => void
    canClearBoard?: boolean
    /** Currently selected board slot for keyboard shortcuts. */
    selectedSlot?: BoardSelection | null
    /** Called when a word slot is selected. */
    onSlotSelected?: (rowIndex: number, slotIndex: number, event: MouseEvent<HTMLDivElement>) => void
    /** Called when drag starts from a slot, with source coordinates. */
    onCardDragStart?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when a drag operation from a slot ends. */
    onCardDragEnd?: () => void
    /** Called when a placed card is clicked (keyboard-based move support). */
    onCardSelected?: (card: CardData, rowIndex: number, slotIndex: number) => void
}

export function WordBoard({
    wordBoard,
    preview = false,
    confirmedWordBoard,
    drawnCardId = null,
    willAutoDiscardCardId = null,
    onPlace,
    onUnplace,
    onClearWord,
    canClearRows = true,
    onClearBoard,
    canClearBoard = true,
    selectedSlot = null,
    onSlotSelected,
    onCardDragStart,
    onCardDragEnd,
    onCardSelected,
}: WordBoardProps) {
    const hasClearControl = !preview && !!(onClearWord || onClearBoard)
    const hasBoardCards = wordBoard.rows.some(row => row.slots.some(slot => slot.card !== null))
    const className = [
        'word-board',
        wordBoard.allComplete && 'word-board--complete',
        preview && 'word-board--preview',
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <div
            className={className}
            role={preview ? undefined : 'region'}
            aria-label={preview ? undefined : 'Your word board'}
            tabIndex={preview ? undefined : 0}
        >
            {!preview && onClearBoard && hasBoardCards && (
                <TactileButton
                    className="word-board__clear-btn word-board__clear-board-btn"
                    size="sm"
                    variant="ghost"
                    sound="silent"
                    onClick={onClearBoard}
                    disabled={!canClearBoard}
                    aria-label="Clear board"
                    title="Clear board"
                >
                    <Icon name="clearBoard" className="word-board__clear-board-icon" />
                </TactileButton>
            )}
            {wordBoard.rows.map((rowState, index) => {
                const confirmedSlots = confirmedWordBoard?.rows[index]?.slots
                const isValidationPending = confirmedWordBoard !== undefined && rowState.slots.some(
                    (slot) => slot.card?.id !== confirmedSlots?.[slot.slotIndex]?.card?.id,
                )

                const hasCards = rowState.slots.some((slot) => slot.card !== null)

                return (
                    <div key={index} className="word-board__row-wrapper" data-clear-control={hasClearControl || undefined}>
                        {!preview && (
                            <span className="word-board__row-label" aria-hidden="true">
                                Word {index + 1} ({rowState.targetLength})
                            </span>
                        )}
                        <div className="word-board__tray">
                            <div className="word-board__row-content">
                                <WordRow
                                    rowState={rowState}
                                    rowIndex={index}
                                    presentation={preview ? 'preview' : 'tray'}
                                    isValidationPending={isValidationPending}
                                    animateFeedback={!preview}
                                    drawnCardId={drawnCardId}
                                    willAutoDiscardCardId={willAutoDiscardCardId}
                                    selectedSlotIndex={selectedSlot?.rowIndex === index ? selectedSlot.slotIndex : null}
                                    onPlace={onPlace}
                                    onUnplace={onUnplace}
                                    onSlotSelected={onSlotSelected}
                                    onCardDragStart={onCardDragStart}
                                    onCardDragEnd={onCardDragEnd}
                                    onCardSelected={onCardSelected}
                                />
                                {!preview && onClearWord && (
                                    <TactileButton
                                        className="word-board__clear-btn word-board__clear-row-btn"
                                        size="sm"
                                        variant="ghost"
                                        sound="silent"
                                        onClick={(event) => onClearWord(index, event)}
                                        disabled={!hasCards || !canClearRows}
                                        aria-hidden={!hasCards || undefined}
                                        aria-label={`Clear word row ${index + 1}`}
                                        title={`Clear word ${index + 1}`}
                                    >
                                        <Icon name="clear" className="word-board__clear-row-icon" />
                                    </TactileButton>
                                )}
                            </div>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}
