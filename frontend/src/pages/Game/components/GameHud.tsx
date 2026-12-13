import type { CSSProperties } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { GamePanel } from '../../../components/ui/Party'
import type { GameState } from '../../../lib/gameTypes'
import { createGameHudModel } from './gameHudModel'
import './GameHud.css'

export type GameHudProps = {
    gameState: GameState
    localPlayerId: string
    timeRemainingMs: number
    turnDurationMs: number
    timerIsUrgent: boolean
    warningLetter?: string
}

export function GameHud({
    gameState,
    localPlayerId,
    timeRemainingMs,
    turnDurationMs,
    timerIsUrgent,
    warningLetter,
}: GameHudProps) {
    const model = createGameHudModel({
        gameState,
        localPlayerId,
        timeRemainingMs,
        turnDurationMs,
        timerIsUrgent,
    })

    const warning = warningLetter
        ? `Discard a card or ${warningLetter.toUpperCase()} will be discarded automatically.`
        : null

    if (!model.isVisible) return null

    const isLocalTurn = model.isActive && gameState.turn.currentPlayerId === localPlayerId

    return (
        <aside className="game-hud" aria-label="Turn guidance" data-local-turn={isLocalTurn}>
            <GamePanel
                className="game-hud__panel"
                tone={isLocalTurn ? 'cream' : 'lilac'}
                data-urgent={model.isUrgent}
            >
                <div className="game-hud__content">
                    <div className="game-hud__copy" aria-hidden="true">
                        <div className="game-hud__heading">
                            {isLocalTurn && <span className="game-hud__owner">{model.ownerLabel}</span>}
                            <strong className="game-hud__title">{model.title}</strong>
                        </div>
                        <span className="game-hud__detail" data-warning={!!warning}>
                            {warning ?? model.detail}
                        </span>
                    </div>

                    <span className="game-hud__announcement" role="status" aria-live="polite" aria-atomic="true">
                        {warning ?? model.announcement}
                    </span>

                    <div
                        className="game-hud__timer"
                        role="timer"
                        aria-label={model.timerAriaLabel}
                        data-active={model.isActive}
                    >
                        <Icon name="timer" className="game-hud__timer-icon" />
                        <span>{model.timerLabel}</span>
                    </div>
                </div>

                <span className="game-hud__progress" aria-hidden="true">
                    <span style={{ '--game-hud-progress': model.progress } as CSSProperties} />
                </span>
            </GamePanel>
        </aside>
    )
}
