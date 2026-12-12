import type { CSSProperties } from 'react'

import { GamePanel, TactileButton } from '../../../components/ui/Party'
import { WordRow } from '../../../components/WordRow/WordRow'
import type { GamePlayer } from '../../../lib/gameTypes'

type GameOverDialogProps = {
    forfeitWin?: boolean
    winner: GamePlayer
    isHost: boolean
    restartPending?: boolean
    restartError?: string | null
    onPlayAgain: () => void
    onHome: () => void
}

function getWinningRowStyle(slotCount: number): CSSProperties {
    const safeSlotCount = Math.max(slotCount, 1)
    const cardWidthRem = 3.8
    const gapRem = 0.55
    const rowPaddingRem = 0.4
    const maxWidthRem = safeSlotCount * cardWidthRem + (safeSlotCount - 1) * gapRem + rowPaddingRem

    return {
        '--word-row-slot-count': safeSlotCount,
        '--word-row-max-width': `${maxWidthRem}rem`,
    } as CSSProperties
}

export function GameOverDialog({ winner, forfeitWin, isHost, restartPending, restartError, onPlayAgain, onHome }: GameOverDialogProps) {
    return (
        <div className="page-game__overlay" role="dialog" aria-modal="true" aria-label="Game over">
            <GamePanel className="page-game__overlay-card">
                <p className="page-game__overlay-eyebrow">Match Complete</p>
                <h2 className="page-game__overlay-heading"><span className="page-game__winner-name">{winner.name}</span> wins!</h2>
                {forfeitWin ? <p>All other players left the game.</p> : <section className="page-game__overlay-words" aria-label="Winning words">
                    {winner.wordBoard.rows.map((row, index) => (
                        <div
                            className="page-game__overlay-word-row"
                            key={index}
                            style={getWinningRowStyle(row.slots.length)}
                        >
                            <WordRow rowState={row} rowIndex={index} presentation="compact-result" />
                        </div>
                    ))}
                </section>}
                <div className="page-game__overlay-actions">
                    {isHost && (
                        <TactileButton className="page-game__overlay-btn" pending={restartPending} onClick={onPlayAgain}>
                            {restartPending ? 'Starting…' : forfeitWin ? 'Return to lobby' : 'Play Again'}
                        </TactileButton>
                    )}
                    <TactileButton className="page-game__overlay-btn" variant="ghost" onClick={onHome}>
                        Home
                    </TactileButton>
                </div>
                {restartError && <p role="alert">{restartError}</p>}
            </GamePanel>
        </div>
    )
}
