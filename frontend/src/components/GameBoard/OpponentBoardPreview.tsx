import { Check, Eye, Layers, X } from 'lucide-react'
import { cx } from '../../lib/cx'
import type { PlayerStatusStripPlayer } from '../PlayerStatusStrip/PlayerStatusStrip'
import { GamePanel } from '../ui/Party/GamePanel'
import { WordBoard } from '../WordBoard/WordBoard'
import type { GameBoardOpponentPlayer } from './GameBoard'

export function OpponentBoardPreview({
    opponent,
    showHandCount = true,
}: {
    opponent: GameBoardOpponentPlayer
    showHandCount?: boolean
}) {
    return (
        <div className="opponent-board-preview" role="group" aria-label={`${opponent.name}'s word board`}>
            <WordBoard wordBoard={opponent.wordBoard} preview />
            {showHandCount && <p className="opponent-board-preview__hand-count">{opponent.handCount} in hand</p>}
        </div>
    )
}

function OpponentProgress({ player }: { player: PlayerStatusStripPlayer }) {
    return (
        <>
            <span className="opponent-board-preview__name">{player.name}</span>
            <span aria-label={`${player.validWordCount} of ${player.totalWordCount} valid words`}>
                {player.validWordCount}/{player.totalWordCount}
            </span>
            {!player.isConnected && <span className="opponent-board-preview__offline">Offline {player.countdown}</span>}
        </>
    )
}

export function OpponentBoardOverlay({
    id,
    opponent,
    players,
    activePlayerId,
    onSelect,
    onClose,
}: {
    id: string
    opponent: GameBoardOpponentPlayer
    players: PlayerStatusStripPlayer[]
    activePlayerId: string | null
    onSelect: (id: string) => void
    onClose: () => void
}) {
    const { rows } = opponent.wordBoard
    const validWordCount = rows.filter((row) => row.isComplete).length
    const selectedPlayer = players.find((player) => player.id === opponent.id)

    return (
        <GamePanel
            className="opponent-board-preview__overlay"
            id={id}
            role="region"
            aria-label="Opponent board preview"
        >
            <header className="opponent-board-preview__header">
                <div className="opponent-board-preview__summary">
                    <div className="opponent-board-preview__viewing">
                        <Eye aria-hidden="true" />
                        <span>Viewing</span>
                        <span className="opponent-board-preview__name">{opponent.name}</span>
                    </div>
                    <div className="opponent-board-preview__stats">
                        <span className="opponent-board-preview__stat opponent-board-preview__stat--words">
                            <Check aria-hidden="true" />
                            {validWordCount}/{rows.length} words
                        </span>
                        <span className="opponent-board-preview__stat opponent-board-preview__stat--hand">
                            <Layers aria-hidden="true" />
                            {opponent.handCount} in hand
                        </span>
                        {selectedPlayer && !selectedPlayer.isConnected && (
                            <span className="opponent-board-preview__offline">Offline {selectedPlayer.countdown}</span>
                        )}
                    </div>
                </div>
                <button
                    type="button"
                    className="opponent-board-preview__close"
                    aria-label="Close opponent board preview"
                    onClick={onClose}
                >
                    <X aria-hidden="true" />
                </button>
            </header>
            {players.length > 1 && (
                <div className="opponent-board-preview__switcher" role="group" aria-label="Choose an opponent">
                    {players.map((player) => (
                        <button
                            key={player.id}
                            type="button"
                            className={cx(
                                'opponent-board-preview__pill',
                                player.id === activePlayerId && 'opponent-board-preview__pill--active',
                            )}
                            aria-pressed={player.id === opponent.id}
                            aria-current={player.id === activePlayerId ? 'true' : undefined}
                            onClick={() => onSelect(player.id)}
                        >
                            <OpponentProgress player={player} />
                        </button>
                    ))}
                </div>
            )}
            <div className="opponent-board-preview__body">
                <OpponentBoardPreview opponent={opponent} showHandCount={false} />
            </div>
        </GamePanel>
    )
}
