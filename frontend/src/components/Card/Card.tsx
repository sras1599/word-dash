import React from 'react'
import { m, useReducedMotion } from 'framer-motion'
import { useDraggable, type Data } from '@dnd-kit/core'
import { LetterCard } from '../ui/Party/LetterCard'
import './Card.css'

const HAND_GESTURE_DISTANCE = 6

export interface CardData {
    id: string
    letter: string
}

export interface CardProps {
    /** The card to display. `null` renders an empty placeholder slot. */
    card: CardData | null
    /** Decorative icon for the empty placeholder. */
    emptyIcon?: React.ReactNode
    /** If true, shows the card back (no letter visible). Default: false. */
    faceDown?: boolean
    /** Whether HTML5 drag-and-drop is enabled. Default: false. */
    draggable?: boolean
    /** Highlights the card as selected (e.g. chosen for discard). */
    selected?: boolean
    boardAppearance?: boolean
    /** Marks the card drawn this turn with a mint diamond. */
    isDrawn?: boolean
    /** Flashes a drawn card that will be auto-discarded when the timer expires. */
    willAutoDiscard?: boolean
    /** Disables all interactions (e.g. results screen). Default: false. */
    readOnly?: boolean
    /** Called when the card is clicked (ignored when readOnly). */
    onClick?: () => void
    /** Called when a drag starts, receives the card id. */
    onDragStart?: (cardId: string) => void
    /** Called when a drag ends (success or failure). */
    onDragEnd?: () => void
    /** Metadata consumed by dnd-kit drop handlers. */
    dragData?: Data
    /** Pops the face into place when the card changes in a word slot. */
    snap?: boolean
    /** Adds hand-card hover motion with the supplied tilt. */
    handTilt?: number
}

export function Card(props: CardProps) {
    // The drag context also changes when other cards move between targets.
    // Pass only the bindings and drag state this card needs to render.
    const canDrag = !!props.draggable && !props.readOnly && !!props.card
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
        id: props.card?.id ?? 'empty-card',
        data: props.dragData,
        disabled: !canDrag,
    })
    return (
        <CardView
            {...props}
            attributes={attributes}
            listeners={listeners}
            setNodeRef={setNodeRef}
            isDragging={isDragging}
            canDrag={canDrag}
        />
    )
}

type CardViewProps = CardProps & Pick<
    ReturnType<typeof useDraggable>, 'attributes' | 'listeners' | 'setNodeRef' | 'isDragging'
> & { canDrag: boolean }

const CardView = React.memo(function CardView({
    attributes,
    listeners,
    setNodeRef,
    isDragging,
    canDrag,
    card,
    emptyIcon = '✦',
    faceDown = false,
    selected = false,
    boardAppearance = false,
    isDrawn = false,
    willAutoDiscard = false,
    readOnly = false,
    onClick,
    onDragStart,
    onDragEnd,
    dragData,
    snap = false,
    handTilt,
}: CardViewProps) {
    const reducedMotion = useReducedMotion()
    const isInteractive = !readOnly && !!onClick
    const wasDraggingRef = React.useRef(false)
    const canLift = handTilt !== undefined && !reducedMotion
    const useHandTouchSensor = dragData?.source === 'hand' && !!listeners?.onTouchStart

    React.useEffect(() => {
        if (!card) return

        if (isDragging && !wasDraggingRef.current) {
            onDragStart?.(card.id)
        }

        if (!isDragging && wasDraggingRef.current) {
            onDragEnd?.()
        }

        wasDraggingRef.current = isDragging
    }, [card, isDragging, onDragEnd, onDragStart])

    const handSwipe = React.useRef(false)

    const handleHandTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
        if (event.touches.length !== 1) return

        const cardElement: HTMLDivElement = event.currentTarget
        const start = event.touches[0]
        const controller = new AbortController()
        const { signal } = controller
        const stopTracking = () => controller.abort()

        // Decide once, before the browser scrolls or the drag sensor takes over.
        cardElement.addEventListener('touchmove', (move) => {
            if (move.touches.length !== 1) return stopTracking()
            const touch = move.touches[0]
            const dx = touch.clientX - start.clientX
            const dy = touch.clientY - start.clientY
            if (Math.hypot(dx, dy) < HAND_GESTURE_DISTANCE) return

            stopTracking()
            handSwipe.current = true
            if (Math.abs(dx) >= Math.abs(dy) || !move.cancelable) return

            move.preventDefault()
            // Use the original touch point so the card stays under the finger.
            listeners?.onTouchStart?.(event)
        }, { capture: true, passive: false, signal })
        cardElement.addEventListener('touchend', stopTracking, { signal })
        cardElement.addEventListener('touchcancel', stopTracking, { signal })
        cardElement.addEventListener('touchstart', stopTracking, { signal })
    }

    const handleClick = (event: React.MouseEvent<HTMLDivElement>) => {
        if (handSwipe.current && event.detail > 0) return
        if (isInteractive) onClick?.()
    }

    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        if (!isInteractive) return
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onClick?.()
        }
    }

    const cardAriaLabel = faceDown
        ? 'Face-down card'
        : card
            ? [
                `Letter ${card.letter}`,
                isDrawn ? 'drawn this turn' : null,
                willAutoDiscard ? 'will be discarded when time expires' : null,
            ].filter(Boolean).join(', ')
            : 'Empty card slot'

    const className = [
        'card',
        faceDown ? 'card--face-down' : 'card--face-up',
        !card && !faceDown && 'card--empty',
        selected && 'card--selected',
        boardAppearance && 'card--board',
        isDrawn && 'card--drawn',
        willAutoDiscard && 'card--will-auto-discard',
        readOnly && 'card--readonly',
        canDrag && 'card--draggable',
        isDragging && 'card--dragging',
    ]
        .filter(Boolean)
        .join(' ')

    return (
        <m.div
            ref={setNodeRef}
            className={className}
            onClick={isInteractive ? handleClick : undefined}
            onKeyDown={handleKeyDown}
            {...attributes}
            {...listeners}
            onPointerDown={(event) => {
                handSwipe.current = false
                if (useHandTouchSensor && event.pointerType === 'touch') return
                listeners?.onPointerDown?.(event)
            }}
            onTouchStart={useHandTouchSensor ? handleHandTouchStart : undefined}
            role={isInteractive ? 'button' : card || faceDown ? 'img' : undefined}
            tabIndex={isInteractive ? 0 : undefined}
            aria-pressed={isInteractive ? selected : undefined}
            aria-label={cardAriaLabel}
            whileHover={canLift && !isDragging ? 'lifted' : undefined}
        >
            {faceDown ? (
                <div className="card__back" aria-hidden="true">
                    <span>W</span><span>D</span>
                </div>
            ) : card ? (
                <m.div
                    key={card.id}
                    className="card__art"
                    initial={snap && !reducedMotion ? { scale: 0.96, y: -5 } : false}
                    animate={{ scale: 1, y: handTilt !== undefined && selected && !reducedMotion ? -6 : 0 }}
                    variants={canLift ? { lifted: { y: -10, rotate: handTilt } } : undefined}
                    transition={reducedMotion ? { duration: 0 } : snap
                        ? { type: 'spring', duration: 0.22, bounce: 0.38 }
                        : { type: 'spring', stiffness: 460, damping: 23 }}
                >
                    <LetterCard
                        letter={card.letter}
                        discardWarning={willAutoDiscard}
                    />
                    {willAutoDiscard && <span className="card__discard-badge" aria-hidden="true">!</span>}
                </m.div>
            ) : (
                <span className="card__placeholder" aria-hidden="true">{emptyIcon}</span>
            )}
        </m.div>
    )
})
