import { ArrowDownAZ, ArrowDownWideNarrow, ArrowDownZA, Shuffle } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { TactileButton } from '../ui/Party/TactileButton'
import type { SortMode } from './handOrder'

function VowelsFirstIcon() {
    return (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 15 7 5l4 10m-6.5-4h5M20 5h-5v10h5m-5-5h4M3 20h17" />
        </svg>
    )
}

const SORT_OPTIONS = [
    { mode: 'asc', label: 'A to Z', Icon: ArrowDownAZ },
    { mode: 'desc', label: 'Z to A', Icon: ArrowDownZA },
    { mode: 'vowels', label: 'Vowels first', Icon: VowelsFirstIcon },
] as const

type HandOrderControlsProps = {
    disabled: boolean
    sortMode: SortMode | null
    isOpen: boolean
    onOpenChange: (isOpen: boolean) => void
    onShuffle: () => void
    onSort: (mode: SortMode) => void
}

export function HandOrderControls({ disabled, sortMode, isOpen, onOpenChange, onShuffle, onSort }: HandOrderControlsProps) {
    const sortRef = useRef<HTMLDivElement>(null)
    const optionsRef = useRef<HTMLDivElement>(null)
    const optionsId = useId()
    const activeOption = SORT_OPTIONS.find((option) => option.mode === sortMode)
    const SortIcon = activeOption?.Icon ?? ArrowDownWideNarrow
    const sortLabel = activeOption ? `Sort hand: ${activeOption.label}` : 'Sort hand'

    useLayoutEffect(() => {
        if (!isOpen) return
        const options = optionsRef.current
        const initialOption = options?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
            ?? options?.querySelector('button')
        initialOption?.focus({ preventScroll: true })
    }, [isOpen])

    useEffect(() => {
        if (!isOpen) return

        const handleOutsidePointer = (event: PointerEvent) => {
            if (event.target instanceof Node && !sortRef.current?.contains(event.target)) {
                onOpenChange(false)
            }
        }
        const handleEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
            event.preventDefault()
            event.stopPropagation()
            onOpenChange(false)
            sortRef.current?.querySelector('button')?.focus({ preventScroll: true })
        }

        document.addEventListener('pointerdown', handleOutsidePointer, true)
        document.addEventListener('keydown', handleEscape, true)
        return () => {
            document.removeEventListener('pointerdown', handleOutsidePointer, true)
            document.removeEventListener('keydown', handleEscape, true)
        }
    }, [isOpen, onOpenChange])

    const handleOptionKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
        if (event.key === 'Enter' || event.key === ' ') {
            event.stopPropagation()
            return
        }

        const previous = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
        if (!previous && event.key !== 'ArrowRight' && event.key !== 'ArrowDown') return
        const buttons = Array.from(event.currentTarget.querySelectorAll('button'))
        const currentIndex = buttons.findIndex((button) => button === event.target)
        if (currentIndex < 0) return

        event.preventDefault()
        event.stopPropagation()
        const nextIndex = (currentIndex + (previous ? -1 : 1) + buttons.length) % buttons.length
        buttons[nextIndex].focus({ preventScroll: true })
    }

    return (
        <>
            <TactileButton
                className="game-board__hand-btn game-board__hand-order-btn"
                variant="ghost"
                size="sm"
                aria-label="Shuffle hand"
                aria-keyshortcuts="Shift+R"
                title="Shuffle hand (Shift+R)"
                disabled={disabled}
                onClick={onShuffle}
            >
                <Shuffle aria-hidden="true" />
            </TactileButton>
            <div className="game-board__sort" ref={sortRef}>
                <TactileButton
                    className="game-board__hand-btn game-board__hand-order-btn"
                    variant={activeOption ? 'accent' : 'ghost'}
                    size="sm"
                    aria-label="Sort hand"
                    aria-keyshortcuts="Shift+S"
                    aria-expanded={isOpen}
                    aria-controls={isOpen ? optionsId : undefined}
                    aria-pressed={sortMode !== null}
                    title={`${sortLabel} (Shift+S)`}
                    disabled={disabled}
                    onClick={() => onOpenChange(!isOpen)}
                >
                    <SortIcon aria-hidden="true" />
                </TactileButton>
                {isOpen && (
                    <div
                        className="game-board__sort-options"
                        id={optionsId}
                        role="group"
                        aria-label="Hand sort options"
                        ref={optionsRef}
                        onKeyDown={handleOptionKeyDown}
                    >
                        {SORT_OPTIONS.map(({ mode, label, Icon }) => (
                            <TactileButton
                                key={mode}
                                className="game-board__hand-btn"
                                variant={sortMode === mode ? 'accent' : 'ghost'}
                                size="sm"
                                aria-label={label}
                                aria-pressed={sortMode === mode}
                                title={label}
                                onClick={() => {
                                    onSort(mode)
                                    onOpenChange(false)
                                    sortRef.current?.querySelector('button')?.focus({ preventScroll: true })
                                }}
                            >
                                <Icon aria-hidden="true" />
                            </TactileButton>
                        ))}
                    </div>
                )}
            </div>
        </>
    )
}
