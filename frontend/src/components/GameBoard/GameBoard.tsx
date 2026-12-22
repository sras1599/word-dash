import { memo, useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { LazyMotion, m, useAnimationControls, useReducedMotion } from 'framer-motion'
import {
    DragOverlay,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    TouchSensor,
    useSensor,
    useSensors,
    type CollisionDetection,
    type DragEndEvent,
    type DragStartEvent,
    type DropAnimationFunction,
} from '@dnd-kit/core'
import './GameBoard.css'
import { CardPile, type CardPileProps } from '../CardPile/CardPile'
import { PlayerHand } from '../PlayerHand/PlayerHand'
import { WordBoard, type WordBoardState } from '../WordBoard/WordBoard'
import { Card, type CardData } from '../Card/Card'
import type { TurnPhase } from '../../lib/gameTypes'
import { Icon } from '../Icon/Icon'
import { gameBoardCollisionDetection, getGameBoardDropAction } from './dnd'
import { HandOrderControls } from './HandOrderControls'
import { putDrawnCardFirst, reconcileHandDisplay, shuffleHandDisplay, sortHand, toggleHandSort, type HandDisplay, type SortMode } from './handOrder'
import { getShortcutAction, shouldIgnoreShortcutTarget, type BoardSelection } from './shortcuts'
import { KeyboardShortcutsModal } from './KeyboardShortcutsModal'
import { OpponentBoardOverlay, OpponentBoardPreview } from './OpponentBoardPreview'
import { PlayerStatusStrip, type PlayerStatusStripPlayer } from '../PlayerStatusStrip/PlayerStatusStrip'
import { GamePanel } from '../ui/Party/GamePanel'
import { TactileButton } from '../ui/Party/TactileButton'

const loadMotionFeatures = () => import('../ui/Party/motionFeatures').then(({ default: features }) => features)
const rejectedMoveShake = { x: [0, -5, 5, -3, 0], transition: { duration: 0.24 } }
// Animate the destination artwork so the drop target and its hit area stay fixed.
const settleCard: DropAnimationFunction = ({ active, dragOverlay }) => {
    const source = dragOverlay.node.querySelector('.card__art')
    const destination = active.node.querySelector('.card__art')
    if (!source || !destination) return

    const start = dragOverlay.node.getBoundingClientRect()
    const end = active.node.getBoundingClientRect()
    if (!start.width || !end.width) return
    const dx = start.left + start.width / 2 - end.left - end.width / 2
    const dy = start.top + start.height / 2 - end.top - end.height / 2
    const timing = { duration: 190, easing: 'cubic-bezier(.2,.8,.35,1)' }
    destination.animate([
        {
            offset: 0,
            translate: `${dx}px ${dy}px`,
            scale: String(start.width / end.width),
            rotate: getComputedStyle(source).rotate,
        },
    ], timing)

    const from = source.querySelector('.wd-letter-card__face')
    const to = destination.querySelector('.wd-letter-card__face')
    if (from && to) to.animate([{ offset: 0, fill: getComputedStyle(from).fill }], timing)
    const glow = destination.querySelector('.wd-letter-card__glow')
    if (glow && !source.querySelector('.wd-letter-card__glow')) {
        glow.animate({ opacity: [0, 1] }, timing)
    }
}

type DragCard = {
    card: CardData
    fromBoard: boolean
    face?: string
}

const EMPTY_HAND: CardData[] = []
const OPPONENT_BOARDS_KEY = 'word-dash:show-opponent-boards'
// Match the stacked GameBoard layout, including its short landscape exception.
const STACKED_LAYOUT = '(max-width: 56rem) and ((height > 31rem) or (width < 34rem))'
const STACKED_HAND_COLUMNS = 6
const STACKED_HAND_ROWS = 2
const TOUCH_POINTER = '(hover: none) and (pointer: coarse)'

function getPointerType(event: Event) {
    return 'pointerType' in event && typeof event.pointerType === 'string' ? event.pointerType : ''
}

function isTouchDrag(event: Event) {
    const pointerType = getPointerType(event)
    if (pointerType) return pointerType === 'touch'
    return event instanceof MouseEvent && window.matchMedia(TOUCH_POINTER).matches
}

function subscribeToLayout(onChange: () => void) {
    const query = window.matchMedia(STACKED_LAYOUT)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
}

function getStackedLayout() {
    return window.matchMedia(STACKED_LAYOUT).matches
}

function readOpponentBoardsPreference() {
    try {
        return localStorage.getItem(OPPONENT_BOARDS_KEY) !== 'false'
    } catch {
        return true
    }
}

export interface GameBoardLocalPlayer {
    id: string
    name: string
    isConnected: boolean
    hand: CardData[]
    wordBoard: WordBoardState
}

export interface GameBoardOpponentPlayer {
    countdown?: string
    id: string
    name: string
    isConnected: boolean
    isBot?: boolean
    handCount: number
    wordBoard: WordBoardState
}

export interface GameBoardTurn {
    currentPlayerId: string
    phase: TurnPhase
}

export interface GameBoardVariation {
    wordLengths: number[]
}

type BoardDragSource = {
    cardId: string
    rowIndex: number
    slotIndex: number
}

export interface GameBoardProps {
    blocked?: boolean
    /** Turn guidance rendered above the word board. */
    turnGuidance?: ReactNode
    /** Fit the word rows when the table has a fixed height. */
    fitWordBoardHeight?: boolean
    /** Current game phase. */
    phase: 'waiting' | 'playing' | 'finished'
    /** Player IDs in authoritative server turn order. */
    playerOrder?: string[]
    /** The local player's ID, used for status labels. */
    localPlayerId: string
    /** Winning player ID, if the round is finished. */
    winnerId: string | null
    /** The local (human) player. Null while the game state is loading. */
    localPlayer: GameBoardLocalPlayer | null
    confirmedWordBoard?: WordBoardState
    rejectionCount?: number
    /** All opponent players. */
    opponents: GameBoardOpponentPlayer[]
    /** Current turn state. */
    turn: GameBoardTurn
    /** Game variation (word lengths). */
    variation: GameBoardVariation
    /** Top card visible in the discard pile. */
    discardTopCard: CardData | null
    /** Total cards remaining in the draw pile. */
    drawPileCount: number
    /** Local hand count from the server. */
    handCount: number
    /** ID of the drawn card when it is already present in localPlayer.hand. */
    drawnCardId: string | null
    /** ID of the card that should flash before automatic discard. */
    willAutoDiscardCardId: string | null
    /** Called when the local player draws from a pile. */
    onDraw?: (source: 'draw' | 'discard') => void
    /** Called when a card is placed into a word slot. */
    onPlace?: (cardId: string, rowIndex: number, slotIndex: number) => void
    /** Called when a card is removed from a word slot. */
    onUnplace?: (rowIndex: number, slotIndex: number) => void
    /** Called when all cards in a word row should be returned to hand. */
    onClearWord?: (rowIndex: number) => void
    /** Called when all cards on the word board should be returned to hand. */
    onClearBoard?: () => void
    /** Called when a card is discarded. */
    onDiscard?: (cardId: string) => void
}

type BoardHandDisplay = HandDisplay & {
    sourceHand: CardData[]
    phase: GameBoardProps['phase']
    hasOpeningHand: boolean
}

function createOpeningHandDisplay(hand: CardData[], drawnCardId: string | null, phase: GameBoardProps['phase']): BoardHandDisplay {
    return {
        sourceHand: hand,
        cards: putDrawnCardFirst(sortHand(hand, 'vowels'), drawnCardId),
        drawnCardId,
        sortMode: null,
        phase,
        hasOpeningHand: hand.length > 0,
    }
}

export const GameBoard = memo(function GameBoard({
    blocked = false,
    turnGuidance,
    fitWordBoardHeight = false,
    phase,
    playerOrder,
    localPlayerId,
    winnerId,
    localPlayer,
    confirmedWordBoard,
    rejectionCount = 0,
    opponents,
    turn,
    variation,
    discardTopCard,
    drawPileCount,
    handCount,
    drawnCardId,
    willAutoDiscardCardId,
    onDraw,
    onPlace,
    onUnplace,
    onClearWord,
    onClearBoard,
    onDiscard,
}: GameBoardProps) {
    const boardDragSourceRef = useRef<BoardDragSource | null>(null)
    const shortcutsTitleId = useId()
    const [activeDragCard, setActiveDragCard] = useState<DragCard | null>(null)
    const [draggingBoardCardByTouch, setDraggingBoardCardByTouch] = useState(false)
    const [isShortcutsOpen, setIsShortcutsOpen] = useState(false)
    const [isSortOpen, setIsSortOpen] = useState(false)
    const [selectedBoardSlot, setSelectedBoardSlot] = useState<BoardSelection | null>(null)
    const [selectedHandCardId, setSelectedHandCardId] = useState<string | null>(null)
    const isStacked = useSyncExternalStore(subscribeToLayout, getStackedLayout)
    const [showOpponentBoards, setShowOpponentBoards] = useState(readOpponentBoardsPreference)
    const singleDesktopOpponent = !isStacked && opponents.length === 1
    const [preview, setPreview] = useState<{ playerId: string; isStacked: boolean } | null>(null)
    const previewId = useId()
    const workspaceRef = useRef<HTMLDivElement>(null)
    const lastPointerType = useRef('')

    const canOpenPreview = !isStacked || (phase === 'playing' && localPlayer !== null)
    const previewOpponent = canOpenPreview && preview?.isStacked === isStacked
        ? opponents.find((opponent) => opponent.id === preview.playerId) ?? null
        : null
    if (preview && !previewOpponent) {
        setPreview(null)
    }
    const overlayOpponent = isStacked && localPlayer ? previewOpponent : null
    const localHand = localPlayer?.hand ?? EMPTY_HAND
    const [handDisplay, setHandDisplay] = useState(() => createOpeningHandDisplay(localHand, drawnCardId, phase))
    const { cards: orderedHand, sortMode } = handDisplay
    const canArrangeHand = localHand.length >= 2
    const handScrollPreview = isStacked
        ? (orderedHand.length > STACKED_HAND_COLUMNS * STACKED_HAND_ROWS ? 'vertical' : undefined)
        : 'horizontal'

    // Apply each incoming hand before the dock and shortcuts use its display order.
    const isNewRound = handDisplay.phase !== phase && phase !== 'finished'
    if (isNewRound || (!handDisplay.hasOpeningHand && localHand.length > 0)) {
        setHandDisplay(createOpeningHandDisplay(localHand, drawnCardId, phase))
    } else if (handDisplay.sourceHand !== localHand || handDisplay.phase !== phase || handDisplay.drawnCardId !== drawnCardId) {
        setHandDisplay({ ...handDisplay, ...reconcileHandDisplay(handDisplay, localHand, drawnCardId), sourceHand: localHand, phase })
    }
    if (isSortOpen && (!canArrangeHand || handDisplay.phase !== phase)) {
        setIsSortOpen(false)
    }
    const boardFeedback = useAnimationControls()
    const reducedMotion = useReducedMotion()
    const previousRejection = useRef(rejectionCount)
    const playersRef = useRef<HTMLDivElement>(null)
    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
        useSensor(TouchSensor),
        useSensor(KeyboardSensor),
    )

    const isActiveTurn = localPlayer !== null && turn.currentPlayerId === localPlayer.id
    const canEditBoard = localPlayer !== null && phase === 'playing' && (turn.phase === 'draw' || turn.phase === 'arrange')
    const canDiscard = isActiveTurn && phase === 'playing' && turn.phase === 'arrange'
    const isDrawPhase = phase === 'playing' && isActiveTurn && turn.phase === 'draw'
    const hasAvailableDraw = isDrawPhase && !blocked && !!onDraw && (drawPileCount > 0 || discardTopCard !== null)
    const visibleSelectedBoardSlot = selectedHandCardId ? null : selectedBoardSlot
    const selectedBoardCard = selectedBoardSlot
        ? localPlayer?.wordBoard.rows[selectedBoardSlot.rowIndex]?.slots[selectedBoardSlot.slotIndex]?.card
        : null

    const draggedId = activeDragCard?.card.id
    const dragDiscarded = draggedId !== undefined && draggedId === discardTopCard?.id && draggedId !== drawnCardId
    useLayoutEffect(() => {
        if (!dragDiscarded) return

        const source = boardDragSourceRef.current
        if (source) {
            setSelectedBoardSlot(slot => slot?.rowIndex === source.rowIndex && slot.slotIndex === source.slotIndex ? null : slot)
        }
        setSelectedHandCardId(id => id === draggedId ? null : id)

        // Both dnd-kit sensors listen for Escape on the document. Cancel before
        // paint without sending a browser Back or closing a window-level dialog.
        document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', cancelable: true }))
    }, [dragDiscarded, draggedId])

    function toggleOpponentBoards() {
        const next = !showOpponentBoards
        setShowOpponentBoards(next)
        setPreview(null)
        try {
            localStorage.setItem(OPPONENT_BOARDS_KEY, String(next))
        } catch {
            // The toggle still works for this game if storage is unavailable.
        }
    }

    const closeOverlay = useCallback((restoreFocus: boolean) => {
        if (restoreFocus || workspaceRef.current?.contains(document.activeElement)) {
            playersRef.current?.querySelector<HTMLElement>('button[aria-expanded="true"]')?.focus()
        }
        setPreview(null)
    }, [])

    const collisionDetection = useCallback<CollisionDetection>((args) => {
        const pointer = args.pointerCoordinates
        const workspace = overlayOpponent && workspaceRef.current?.getBoundingClientRect()
        if (pointer && workspace && pointer.x >= workspace.left && pointer.x < workspace.right &&
            pointer.y >= workspace.top && pointer.y < workspace.bottom) {
            return []
        }
        return gameBoardCollisionDetection(args)
    }, [overlayOpponent])

    const shuffleDisplayedHand = useCallback(() => {
        if (!canArrangeHand) return
        setHandDisplay({ ...handDisplay, ...shuffleHandDisplay(handDisplay) })
        setIsSortOpen(false)
    }, [canArrangeHand, handDisplay])

    const sortDisplayedHand = (mode: SortMode) => {
        setHandDisplay((display) => ({
            ...display,
            ...toggleHandSort(display, mode),
        }))
    }

    const openShortcuts = useCallback(() => {
        setIsSortOpen(false)
        setIsShortcutsOpen(true)
    }, [])

    useEffect(() => {
        const roster = playersRef.current
        const currentPlayer = roster?.querySelector('[aria-current="true"]')
        if (!roster || !currentPlayer || roster.scrollWidth <= roster.clientWidth) return

        const viewport = roster.getBoundingClientRect()
        const player = currentPlayer.getBoundingClientRect()
        if (player.left < viewport.left) roster.scrollLeft += player.left - viewport.left - 3
        if (player.right > viewport.right) roster.scrollLeft += player.right - viewport.right + 3
    }, [phase, turn.currentPlayerId])

    useEffect(() => {
        if (rejectionCount !== previousRejection.current && localPlayer && !reducedMotion) {
            void boardFeedback.start(rejectedMoveShake)
        }
        previousRejection.current = rejectionCount
    }, [boardFeedback, localPlayer, reducedMotion, rejectionCount])

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            if (blocked || event.defaultPrevented || event.isComposing || shouldIgnoreShortcutTarget(event.target)) return

            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.shiftKey && event.key === '?') {
                event.preventDefault()
                openShortcuts()
                return
            }

            if (!event.ctrlKey && !event.metaKey && !event.altKey && event.shiftKey) {
                const key = event.key.toLowerCase()
                if (key === 'r' || key === 's') {
                    const insideDialog = event.target instanceof Element && event.target.closest('dialog, [role="dialog"]')
                    if (!canArrangeHand || event.repeat || phase === 'finished' || insideDialog) return
                    event.preventDefault()
                    if (key === 'r') {
                        shuffleDisplayedHand()
                    } else {
                        setIsSortOpen((open) => !open)
                    }
                    return
                }
            }

            if (isShortcutsOpen) {
                if (event.key === 'Escape') {
                    event.preventDefault()
                    setIsShortcutsOpen(false)
                }
                return
            }

            if (overlayOpponent && event.key === 'Escape') {
                event.preventDefault()
                closeOverlay(false)
                return
            }

            const action = getShortcutAction(
                {
                    key: event.key,
                    shiftKey: event.shiftKey,
                    altKey: event.altKey,
                    ctrlKey: event.ctrlKey,
                    metaKey: event.metaKey,
                },
                {
                    canDraw: isDrawPhase,
                    canDiscard,
                    canEditBoard,
                    canDrawFromDiscard: discardTopCard !== null,
                    drawPileCount,
                    hand: orderedHand,
                    isBoardSelected: selectedHandCardId === null,
                    selectedHandCardId,
                    selection: selectedBoardSlot,
                    wordBoard: localPlayer?.wordBoard ?? null,
                },
            )

            if (action.type === 'none') return

            event.preventDefault()

            switch (action.type) {
                case 'select-board':
                    setSelectedBoardSlot(action.selection)
                    setSelectedHandCardId(null)
                    break
                case 'select-hand':
                    setSelectedHandCardId(action.cardId)
                    break
                case 'draw':
                    onDraw?.(action.source)
                    break
                case 'place':
                    onPlace?.(action.cardId, action.rowIndex, action.slotIndex)
                    setSelectedHandCardId(null)
                    if (action.selection) {
                        setSelectedBoardSlot(action.selection)
                    }
                    break
                case 'unplace':
                    onUnplace?.(action.rowIndex, action.slotIndex)
                    setSelectedHandCardId(null)
                    break
                case 'discard':
                    onDiscard?.(action.cardId)
                    if (action.source === 'hand') {
                        setSelectedHandCardId(null)
                    } else {
                        setSelectedBoardSlot(null)
                    }
                    break
                case 'clear-word':
                    onClearWord?.(action.rowIndex)
                    break
                case 'clear-board':
                    onClearBoard?.()
                    break
            }
        }

        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [
        blocked,
        canArrangeHand,
        canEditBoard,
        canDiscard,
        closeOverlay,
        discardTopCard,
        drawPileCount,
        isDrawPhase,
        isShortcutsOpen,
        localPlayer,
        onClearBoard,
        onClearWord,
        onDraw,
        onDiscard,
        onPlace,
        onUnplace,
        openShortcuts,
        orderedHand,
        overlayOpponent,
        phase,
        selectedBoardSlot,
        selectedHandCardId,
        shuffleDisplayedHand,
    ])

    const handleBoardCardDragStart = (cardId: string, rowIndex: number, slotIndex: number) => {
        boardDragSourceRef.current = { cardId, rowIndex, slotIndex }
    }

    const handleBoardCardDragEnd = () => {
        boardDragSourceRef.current = null
    }

    const isTouchClick = (event: ReactMouseEvent) => {
        const pointerType = getPointerType(event.nativeEvent)
        if (pointerType) return pointerType === 'touch'
        if (event.detail === 0) return false

        // Some browsers report a MouseEvent for a click that started with a pointer event.
        return lastPointerType.current ? lastPointerType.current === 'touch' : window.matchMedia(TOUCH_POINTER).matches
    }

    const selectBoardSlot = (rowIndex: number, slotIndex: number) => {
        if (!canEditBoard) return
        setSelectedBoardSlot({ rowIndex, slotIndex })
        setSelectedHandCardId(null)
    }

    const handleSlotSelected = (rowIndex: number, slotIndex: number, event: ReactMouseEvent) => {
        const targetCard = localPlayer?.wordBoard.rows[rowIndex]?.slots[slotIndex]?.card
        if (targetCard || !isTouchClick(event)) {
            selectBoardSlot(rowIndex, slotIndex)
            return
        }

        if (!canEditBoard || overlayOpponent || !onPlace) return

        const card = selectedHandCardId
            ? localHand.find((candidate) => candidate.id === selectedHandCardId)
            : selectedBoardCard
        if (!card) return

        onPlace(card.id, rowIndex, slotIndex)
        setSelectedHandCardId(null)
        if (!selectedBoardCard || card.id === selectedBoardCard.id) setSelectedBoardSlot(null)
    }

    const handleBoardCardSelected = (_card: CardData, rowIndex: number, slotIndex: number) => {
        selectBoardSlot(rowIndex, slotIndex)
    }

    const handleHandCardSelected = (cardId: string) => {
        if (!canEditBoard) return
        setSelectedHandCardId(cardId)
    }

    const handleClearWord = (rowIndex: number, event: ReactMouseEvent) => {
        onClearWord?.(rowIndex)
        if (isTouchClick(event) && (!selectedBoardCard || selectedBoardSlot?.rowIndex === rowIndex)) {
            setSelectedBoardSlot(null)
        }
    }

    const handleClearBoard = (event: ReactMouseEvent) => {
        onClearBoard?.()
        if (isTouchClick(event)) setSelectedBoardSlot(null)
    }

    const handleDiscard = (cardId: string) => {
        onDiscard?.(cardId)

        if (selectedHandCardId === cardId) {
            setSelectedHandCardId(null)
        }

        if (selectedBoardCard?.id === cardId) {
            setSelectedBoardSlot(null)
        }
    }

    const enableDropOnHand = () => undefined

    const findLocalCard = (cardId: string): CardData | null => {
        if (!localPlayer) return null

        const handCard = localPlayer.hand.find((card) => card.id === cardId)
        if (handCard) return handCard

        for (const row of localPlayer.wordBoard.rows) {
            for (const slot of row.slots) {
                if (slot.card?.id === cardId) {
                    return slot.card
                }
            }
        }

        return null
    }

    const handleDndDragStart = (event: DragStartEvent) => {
        const data = event.active.data.current
        const cardId = String(data?.cardId ?? event.active.id)
        const card = findLocalCard(cardId)
        const fromBoard = data?.source === 'board'
        const target = event.activatorEvent.target
        const face = target instanceof Element
            ? target.closest('.card')?.querySelector('.wd-letter-card__face')
            : null
        setActiveDragCard(card && {
            card,
            fromBoard,
            face: face ? getComputedStyle(face).fill : undefined,
        })
        setDraggingBoardCardByTouch(data?.source === 'board' && isTouchDrag(event.activatorEvent))

        if (data?.source !== 'board') {
            return
        }

        boardDragSourceRef.current = {
            cardId: String(data.cardId),
            rowIndex: Number(data.rowIndex),
            slotIndex: Number(data.slotIndex),
        }
    }

    const handleDndDragEnd = (event: DragEndEvent) => {
        const source = boardDragSourceRef.current
        boardDragSourceRef.current = null
        setActiveDragCard(null)
        setDraggingBoardCardByTouch(false)

        const cardId = String(event.active.data.current?.cardId ?? event.active.id)
        if (cardId === discardTopCard?.id || !findLocalCard(cardId)) return
        const action = getGameBoardDropAction(cardId, event.over ? String(event.over.id) : null, source, { canDiscard })
        if (!action) {
            if (event.over?.id === 'discard-pile' && !reducedMotion) {
                void boardFeedback.start(rejectedMoveShake)
            }
            return
        }

        const draggedByTouch = isTouchDrag(event.activatorEvent)

        switch (action.type) {
            case 'place':
                if (!onPlace || !canEditBoard || overlayOpponent) break
                onPlace(action.cardId, action.rowIndex, action.slotIndex)
                selectBoardSlot(action.rowIndex, action.slotIndex)
                break
            case 'unplace':
                onUnplace?.(action.rowIndex, action.slotIndex)
                if (draggedByTouch && onUnplace && (!selectedBoardCard || selectedBoardCard.id === cardId)) {
                    setSelectedBoardSlot(null)
                }
                break
            case 'discard':
                onDiscard?.(action.cardId)
                break
        }
    }

    const handleDndDragCancel = () => {
        boardDragSourceRef.current = null
        setActiveDragCard(null)
        setDraggingBoardCardByTouch(false)
    }

    const selectedDiscardCardId = selectedHandCardId ?? selectedBoardCard?.id ?? null

    const drawPileProps: CardPileProps = {
        type: 'draw',
        topCard: null,
        cardCount: drawPileCount,
        isActive: hasAvailableDraw,
        onDraw,
    }

    const discardPileProps: CardPileProps = {
        type: 'discard',
        topCard: discardTopCard,
        cardCount: discardTopCard ? 1 : 0,
        isActive: hasAvailableDraw,
        isDropTarget: canDiscard,
        onDraw,
        onDiscard: handleDiscard,
        onDiscardSelected: canDiscard && selectedDiscardCardId
            ? () => handleDiscard(selectedDiscardCardId)
            : undefined,
    }

    const unorderedStatusPlayers: PlayerStatusStripPlayer[] = [
        ...(localPlayer
            ? [
                {
                    id: localPlayer.id,
                    name: localPlayer.name,
                    isLocal: localPlayer.id === localPlayerId,
                    isConnected: localPlayer.isConnected,
                    cardCount: handCount,
                    validWordCount: localPlayer.wordBoard.rows.filter((row) => row.isComplete).length,
                    totalWordCount: localPlayer.wordBoard.rows.length,
                },
            ]
            : []),
        ...opponents.map((opponent) => ({
            id: opponent.id,
            name: opponent.name,
            isLocal: opponent.id === localPlayerId,
            isConnected: opponent.isConnected,
            countdown: opponent.countdown,
            isBot: opponent.isBot,
            cardCount: opponent.handCount,
            validWordCount: opponent.wordBoard.rows.filter((row) => row.isComplete).length,
            totalWordCount: opponent.wordBoard.rows.length,
        })),
    ]
    const statusPlayersById = new Map(unorderedStatusPlayers.map((player) => [player.id, player]))
    const statusPlayers: PlayerStatusStripPlayer[] = playerOrder
        ? [
            ...playerOrder.flatMap((playerId) => {
                const player = statusPlayersById.get(playerId)
                return player ? [player] : []
            }),
            ...unorderedStatusPlayers.filter((player) => !playerOrder.includes(player.id)),
        ]
        : unorderedStatusPlayers

    function hasPlacedBoardCards(wordBoard: WordBoardState): boolean {
        return wordBoard.rows.some((row) => row.slots.some((slot) => slot.card !== null))
    }

    const totalBoardSlots = variation.wordLengths.reduce((sum, length) => sum + length, 0)
    const longestWordLength = Math.max(0, ...variation.wordLengths)
    const hasBoardCards = localPlayer !== null && hasPlacedBoardCards(localPlayer.wordBoard)

    return (
        <LazyMotion features={loadMotionFeatures} strict>
            <DndContext
                sensors={sensors}
                autoScroll={!draggingBoardCardByTouch}
                collisionDetection={collisionDetection}
                onDragStart={handleDndDragStart}
                onDragEnd={handleDndDragEnd}
                onDragCancel={handleDndDragCancel}
            >
                <div
                    className="game-board"
                    style={{
                        '--game-board-longest-row': longestWordLength,
                        '--game-hand-columns': STACKED_HAND_COLUMNS,
                        '--game-hand-visible-rows': STACKED_HAND_ROWS,
                    } as CSSProperties}
                    onPointerDownCapture={(event) => { lastPointerType.current = event.pointerType }}
                    data-stacked={isStacked || undefined}
                    data-bot-room={statusPlayers.some((player) => player.isBot) || undefined}
                    aria-label={`Game board, ${totalBoardSlots} word slots`}
                    data-game-phase={phase}
                    data-turn-phase={turn.phase}
                    data-turn-owner={isActiveTurn ? 'local' : 'opponent'}
                    data-draw-available={hasAvailableDraw || undefined}
                >
                    <div className="game-board__roster">
                        {!isStacked && opponents.length >= 2 && (
                            <div className="game-board__opponent-toolbar">
                                <button
                                    type="button"
                                    className="game-board__opponent-toggle"
                                    aria-pressed={showOpponentBoards}
                                    aria-label={showOpponentBoards ? 'Hide opponent boards' : 'Show opponent boards'}
                                    title={showOpponentBoards ? 'Hide opponent boards' : 'Show opponent boards'}
                                    onClick={toggleOpponentBoards}
                                >
                                    {showOpponentBoards ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                                </button>
                            </div>
                        )}
                        <div ref={playersRef} className="game-board__players" tabIndex={0} aria-label="Scrollable player statuses">
                            <PlayerStatusStrip
                                players={statusPlayers}
                                phase={phase}
                                currentPlayerId={turn.currentPlayerId}
                                turnPhase={turn.phase}
                                winnerId={winnerId}
                                showTurnAndRoleLabels={false}
                                previewControl={
                                    canOpenPreview && (singleDesktopOpponent || isStacked || !showOpponentBoards)
                                        ? {
                                            expandedPlayerId: singleDesktopOpponent && showOpponentBoards
                                                ? opponents[0].id
                                                : previewOpponent?.id ?? null,
                                            controlsId: previewId,
                                            onToggle: (playerId) => {
                                                if (singleDesktopOpponent) {
                                                    toggleOpponentBoards()
                                                    return
                                                }
                                                setPreview(playerId === previewOpponent?.id ? null : { playerId, isStacked })
                                            },
                                        }
                                        : undefined
                                }
                                renderPreview={(player) => {
                                    if (isStacked || (!showOpponentBoards && previewOpponent?.id !== player.id)) return null
                                    const opponent = opponents.find(({ id }) => id === player.id)
                                    return opponent && (
                                        <div id={singleDesktopOpponent || !showOpponentBoards ? previewId : undefined}>
                                            <OpponentBoardPreview opponent={opponent} />
                                        </div>
                                    )
                                }}
                            />
                        </div>
                    </div>

                    {turnGuidance && <div className="game-board__hud">{turnGuidance}</div>}

                    {localPlayer && (
                        <div className="game-board__workspace" ref={workspaceRef}>
                            <GamePanel
                                className="game-board__board-section"
                                elevation={isDrawPhase ? 'subtle' : 'flat'}
                                role="region"
                                aria-labelledby="game-board-title"
                                inert={!!overlayOpponent}
                            >
                                <div className="game-board__board-header">
                                    <h1 className="wd-sr-only" id="game-board-title">
                                        Build Your Words
                                    </h1>
                                    {onClearBoard && (
                                        <TactileButton
                                            className="game-board__clear-board-btn"
                                            variant="ghost"
                                            size="sm"
                                            sound="silent"
                                            onClick={handleClearBoard}
                                            disabled={!canEditBoard || !hasBoardCards}
                                            aria-hidden={!hasBoardCards || undefined}
                                            title="Clear board"
                                        >
                                            <Icon name="clear" className="game-board__clear-icon" />
                                            <span>Clear board</span>
                                        </TactileButton>
                                    )}
                                </div>

                                <m.div
                                    className="game-board__word-mat"
                                    animate={boardFeedback}
                                    data-fit-height={fitWordBoardHeight || undefined}
                                    style={{ '--game-board-word-row-count': Math.max(1, localPlayer.wordBoard.rows.length) } as CSSProperties}
                                >
                                    <WordBoard
                                        wordBoard={localPlayer.wordBoard}
                                        confirmedWordBoard={confirmedWordBoard}
                                        drawnCardId={drawnCardId}
                                        willAutoDiscardCardId={willAutoDiscardCardId}
                                        selectedSlot={canEditBoard ? visibleSelectedBoardSlot : null}
                                        onPlace={canEditBoard && !overlayOpponent ? onPlace : undefined}
                                        onClearWord={onClearWord ? handleClearWord : undefined}
                                        canClearRows={canEditBoard}
                                        onSlotSelected={canEditBoard ? handleSlotSelected : undefined}
                                        onCardDragStart={canEditBoard ? handleBoardCardDragStart : undefined}
                                        onCardDragEnd={canEditBoard ? handleBoardCardDragEnd : undefined}
                                        onCardSelected={canEditBoard ? handleBoardCardSelected : undefined}
                                    />
                                </m.div>
                            </GamePanel>
                            {overlayOpponent && (
                                <OpponentBoardOverlay
                                    id={previewId}
                                    opponent={overlayOpponent}
                                    players={statusPlayers.filter((player) => !player.isLocal)}
                                    activePlayerId={turn.phase === 'idle' ? null : turn.currentPlayerId}
                                    onSelect={(playerId) => setPreview({ playerId, isStacked })}
                                    onClose={() => closeOverlay(true)}
                                />
                            )}
                        </div>
                    )}

                    <GamePanel className="game-board__piles" tone="lilac" elevation="subtle" role="region" aria-label="Card piles">
                        <div className="game-board__pile">
                            <p className="game-board__pile-label">Draw pile</p>
                            <CardPile {...drawPileProps} />
                        </div>
                        <div className="game-board__pile">
                            <p className="game-board__pile-label">Discard pile</p>
                            <CardPile {...discardPileProps} />
                        </div>
                    </GamePanel>

                    <footer className="game-board__hand-footer">
                        <GamePanel className="game-board__hand-shell" tone="lilac" elevation="flat">
                            <div className="game-board__hand-header">
                                {localPlayer && <h2 className="wd-sr-only">Your Hand</h2>}
                                <div className="game-board__hand-actions">
                                    {localPlayer && (
                                        <HandOrderControls
                                            disabled={!canArrangeHand}
                                            sortMode={sortMode}
                                            isOpen={isSortOpen}
                                            onOpenChange={setIsSortOpen}
                                            onShuffle={shuffleDisplayedHand}
                                            onSort={sortDisplayedHand}
                                        />
                                    )}
                                    <TactileButton
                                        className="game-board__hand-btn game-board__shortcuts-btn"
                                        variant="ghost"
                                        size="sm"
                                        onClick={openShortcuts}
                                        aria-label="Open keyboard shortcuts"
                                        title="Keyboard shortcuts"
                                    >
                                        <Icon name="keyboard" />
                                    </TactileButton>
                                </div>
                            </div>
                            {localPlayer && (
                                <PlayerHand
                                    hand={orderedHand}
                                    drawnCardId={drawnCardId}
                                    willAutoDiscardCardId={willAutoDiscardCardId}
                                    isDraggable={canEditBoard}
                                    selectedCardId={selectedHandCardId}
                                    scrollPreview={handScrollPreview}
                                    onCardClick={handleHandCardSelected}
                                    onDropOnHand={canEditBoard && onUnplace ? enableDropOnHand : undefined}
                                />
                            )}
                        </GamePanel>
                    </footer>
                </div>
                <DragOverlay
                    style={{ willChange: 'transform' }}
                    dropAnimation={reducedMotion || dragDiscarded ? null : settleCard}
                >
                    {activeDragCard ? (
                        <div
                            className="game-board__drag-overlay"
                            data-drag-card-id={activeDragCard.card.id}
                            style={{ '--word-face': activeDragCard.face } as CSSProperties}
                        >
                            <Card
                                card={{ ...activeDragCard.card, id: `${activeDragCard.card.id}:overlay` }}
                                boardAppearance={activeDragCard.fromBoard}
                                isDrawn={activeDragCard.card.id === drawnCardId}
                                willAutoDiscard={activeDragCard.card.id === willAutoDiscardCardId}
                                readOnly
                            />
                        </div>
                    ) : null}
                </DragOverlay>
                {isShortcutsOpen && (
                    <KeyboardShortcutsModal titleId={shortcutsTitleId} onClose={() => setIsShortcutsOpen(false)} />
                )}
            </DndContext>
        </LazyMotion>
    )
})
