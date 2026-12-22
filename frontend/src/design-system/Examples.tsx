import { useState } from 'react'
import { LazyMotion, domMax } from 'framer-motion'
import { CardPile } from '../components/CardPile/CardPile'
import { OpponentBoardPreview } from '../components/GameBoard/OpponentBoardPreview'
import '../components/GameBoard/GameBoard.css'
import { PlayerHand } from '../components/PlayerHand/PlayerHand'
import { PlayerStatusStrip } from '../components/PlayerStatusStrip/PlayerStatusStrip'
import { WordBoard } from '../components/WordBoard/WordBoard'
import { SegmentedControl } from '../components/ui'
import { TactileButton } from '../components/ui/Party'
import { LeaveDialog } from '../components/ui/Party/LeaveDialog'
import { GameHud } from '../pages/Game/components/GameHud'
import { createSimulationFixture, LOCAL_PLAYER_ID } from '../story-support/gameSimulation/fixtures'

export function ChoiceExample() {
    const [choice, setChoice] = useState('friends')
    return (
        <SegmentedControl
            label="Example game mode"
            value={choice}
            onChange={setChoice}
            options={[
                { value: 'friends', label: 'Friends' },
                { value: 'bot', label: 'VS Computer' },
                { value: 'locked', label: 'Locked', disabled: true },
            ]}
        />
    )
}

export function LeaveExample() {
    const [open, setOpen] = useState(false)
    return (
        <>
            <TactileButton variant="ghost" sound="silent" onClick={() => setOpen(true)}>
                Preview lobby confirmation
            </TactileButton>
            <LeaveDialog
                open={open}
                title="Leave the lobby?"
                description="If you leave, the next player in join order will become the host."
                onOpenChange={setOpen}
                onLeave={() => setOpen(false)}
            />
        </>
    )
}

const hand = Array.from('DASH', letter => ({ id: letter, letter }))
const drawn = { id: 'drawn', letter: 'E' }

export function PileExample() {
    const [source, setSource] = useState<'draw' | 'discard' | null>(null)
    const [selected, select] = useState<string | null>(null)
    const top = { id: 'top', letter: 'R' }
    const extra = source === 'draw' ? drawn : source === 'discard' ? top : null

    function reset() {
        setSource(null)
        select(null)
    }

    return (
        <LazyMotion features={domMax} strict>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 'var(--wd-space-4)' }}>
                <CardPile type="draw" topCard={null} cardCount={source === 'draw' ? 11 : 12} isActive={!source} onDraw={setSource} />
                <CardPile
                    type="discard"
                    topCard={source === 'discard' ? null : top}
                    cardCount={source === 'discard' ? 0 : 1}
                    isActive={!source}
                    isDropTarget={!!source}
                    onDraw={setSource}
                    onDiscardSelected={source && selected ? reset : undefined}
                />
            </div>
            <PlayerHand
                hand={hand}
                drawnCard={extra}
                selectedCardId={selected}
                onCardClick={id => select(selected === id ? null : id)}
            />
            <TactileButton size="sm" sound="silent" variant="ghost" onClick={reset}>Reset example</TactileButton>
        </LazyMotion>
    )
}

const board = {
    allComplete: false,
    rows: ['CAT', 'ZXQ', 'D SH'].map((word, row) => ({
        targetLength: word.length,
        isComplete: row === 0,
        slots: Array.from(word, (letter, slotIndex) => ({
            slotIndex,
            card: letter === ' ' ? null : { id: `row-${row}-${slotIndex}`, letter },
        })),
    })),
}

const { gameState } = createSimulationFixture()
const roster = gameState.players.map(player => ({
    id: player.id,
    name: player.name,
    isLocal: player.id === LOCAL_PLAYER_ID,
    isConnected: player.isConnected,
    cardCount: player.handCount,
    validWordCount: player.wordBoard.rows.filter(row => row.isComplete).length,
    totalWordCount: player.wordBoard.rows.length,
}))

export function BoardExample() {
    const [exampleBoard, setExampleBoard] = useState(board)

    function clearRows(rowIndex?: number) {
        setExampleBoard(current => ({
            ...current,
            rows: current.rows.map((row, index) => {
                if (rowIndex !== undefined && rowIndex !== index) return row
                return {
                    ...row,
                    isComplete: false,
                    slots: row.slots.map(slot => ({ ...slot, card: null })),
                }
            }),
        }))
    }

    return (
        <LazyMotion features={domMax} strict>
            <WordBoard
                wordBoard={exampleBoard}
                drawnCardId="row-0-1"
                onClearWord={clearRows}
                onClearBoard={() => clearRows()}
            />
            <TactileButton size="sm" sound="silent" variant="ghost" onClick={() => setExampleBoard(board)}>
                Reset example
            </TactileButton>
            <div className="game-board__players" style={{ width: 'min(100%, 15.5rem)' }}>
                <PlayerStatusStrip
                    players={roster}
                    phase={gameState.phase}
                    currentPlayerId={gameState.turn.currentPlayerId}
                    turnPhase={gameState.turn.phase}
                    winnerId={gameState.winnerId}
                    renderPreview={player => {
                        const opponent = gameState.players.find(({ id }) => id === player.id)
                        return opponent && <OpponentBoardPreview opponent={opponent} />
                    }}
                />
            </div>
        </LazyMotion>
    )
}

export function TurnExample() {
    const [phase, setPhase] = useState('draw')
    const urgent = phase === 'urgent'
    const owner = phase === 'other' ? gameState.players[1].id : LOCAL_PLAYER_ID
    const arranging = phase === 'arrange' || urgent
    const turn = { ...gameState.turn, currentPlayerId: owner, drawnCard: arranging ? drawn : null }
    if (arranging) turn.phase = 'arrange'
    return (
        <>
            <SegmentedControl
                label="Example turn"
                value={phase}
                onChange={setPhase}
                options={[
                    { value: 'draw', label: 'Draw' },
                    { value: 'arrange', label: 'Arrange' },
                    { value: 'urgent', label: 'Urgent' },
                    { value: 'other', label: 'Opponent' },
                ]}
            />
            <GameHud
                gameState={{ ...gameState, turn }}
                localPlayerId={LOCAL_PLAYER_ID}
                timeRemainingMs={urgent ? 8000 : 42000}
                turnDurationMs={60000}
                timerIsUrgent={urgent}
                warningLetter={urgent ? drawn.letter : undefined}
            />
            <PlayerStatusStrip
                players={roster.map(player => ({
                    ...player,
                    cardCount: player.cardCount + Number(arranging && player.id === owner),
                }))}
                phase="playing"
                currentPlayerId={owner}
                turnPhase={turn.phase}
                winnerId={null}
            />
        </>
    )
}
