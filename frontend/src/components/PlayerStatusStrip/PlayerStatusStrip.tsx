import './PlayerStatusStrip.css'
import type { ReactNode } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import type { GamePhase, TurnPhase } from '../../lib/gameTypes'
import { cx } from '../../lib/cx'
import { Icon } from '../Icon/Icon'

export interface PlayerStatusStripPlayer {
    id: string
    name: string
    isLocal: boolean
    countdown?: string
    isConnected: boolean
    isBot?: boolean
    cardCount: number
    validWordCount: number
    totalWordCount: number
}

export interface PlayerStatusStripProps {
    /** Players to display, in presentation order. */
    players: PlayerStatusStripPlayer[]
    /** Current game phase. */
    phase: GamePhase
    /** ID of the player whose turn is active. */
    currentPlayerId: string
    /** Current turn phase. */
    turnPhase: TurnPhase
    /** Winning player ID, if the round is finished. */
    winnerId: string | null
    /** Show the turn phase and player role below each name. */
    showTurnAndRoleLabels?: boolean
    renderPreview?: (player: PlayerStatusStripPlayer) => ReactNode
    previewControl?: {
        expandedPlayerId: string | null
        controlsId?: string
        onToggle: (playerId: string) => void
    }
}

interface PlayerStatusCardProps {
    player: PlayerStatusStripPlayer
    phase: GamePhase
    currentPlayerId: string
    turnPhase: TurnPhase
    winnerId: string | null
    showTurnAndRoleLabels: boolean
    preview?: ReactNode
    previewControl?: PlayerStatusStripProps['previewControl']
}

function getInitials(name: string): string {
    const parts = name.trim().split(/\s+/).filter(Boolean)

    if (parts.length === 0) {
        return '?'
    }

    return parts
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? '')
        .join('')
}

function getPlayerStatus(
    player: PlayerStatusStripPlayer,
    phase: GamePhase,
    currentPlayerId: string,
    turnPhase: TurnPhase,
    winnerId: string | null,
): string {
    if (!player.isBot && !player.isConnected) {
        return player.countdown ? `Offline ${player.countdown}` : 'Disconnected'
    }

    if (phase === 'finished') {
        return player.id === winnerId ? 'Winner' : player.isLocal ? 'You' : 'Opponent'
    }

    if (phase === 'waiting') {
        return 'Waiting'
    }

    if (turnPhase !== 'idle' && player.id === currentPlayerId) {
        return turnPhase === 'draw' ? 'Drawing…' : 'Building…'
    }

    return player.isLocal ? 'You' : 'Opponent'
}

function PlayerStatusCard({
    player,
    phase,
    currentPlayerId,
    turnPhase,
    winnerId,
    showTurnAndRoleLabels,
    preview,
    previewControl,
}: PlayerStatusCardProps) {
    const isCurrent = phase === 'playing' && turnPhase !== 'idle' && player.id === currentPlayerId
    const isDisconnected = !player.isBot && !player.isConnected
    const status = getPlayerStatus(player, phase, currentPlayerId, turnPhase, winnerId)
    const showStatus = showTurnAndRoleLabels || isDisconnected || phase === 'waiting' || status === 'Winner'
    const accessibleName = [
        player.isLocal ? `${player.name}, you` : player.name,
        player.isBot ? 'bot' : null,
        isCurrent ? 'active player' : null,
        status,
        `${player.validWordCount} of ${player.totalWordCount} valid words`,
    ].filter(Boolean).join(', ')

    const isPreviewOpen = previewControl?.expandedPlayerId === player.id
    const PreviewIcon = isPreviewOpen ? EyeOff : Eye
    const summary = (
        <>
            <span
                className={cx(
                    'player-status-strip__initial',
                    player.isLocal && 'player-status-strip__initial--local',
                )}
                aria-hidden="true"
            >
                {getInitials(player.name)}
            </span>

            <span className="player-status-strip__copy">
                <span className="player-status-strip__name">
                    <span className="player-status-strip__name-text" title={player.name}>{player.name}</span>
                    {player.isLocal && <span className="player-status-strip__local-tag">You</span>}
                    {player.isBot && <span className="player-status-strip__bot-tag">Bot</span>}
                </span>
                {showStatus && (
                    <span
                        className={cx(
                            'player-status-strip__role',
                            isCurrent && 'player-status-strip__role--active',
                            isDisconnected && 'player-status-strip__role--disconnected',
                        )}
                    >
                        {status}
                    </span>
                )}
            </span>

            <span className="player-status-strip__stats">
                <span
                    key={player.validWordCount}
                    className={cx('player-status-strip__stat', player.validWordCount > 0 && 'player-status-strip__stat--progress')}
                    aria-label={`${player.validWordCount} of ${player.totalWordCount} valid words`}
                    title="Valid words"
                >
                    <span className="player-status-strip__stat-icon" aria-hidden="true">
                        <Icon name="check" />
                    </span>
                    <span className="player-status-strip__stat-value">
                        {player.validWordCount}<span aria-hidden="true">/</span>{player.totalWordCount}
                    </span>
                </span>
                {previewControl && <PreviewIcon className="player-status-strip__preview-icon" aria-hidden="true" />}
            </span>
        </>
    )

    return (
        <article
            className={cx(
                'player-status-strip__card',
                player.isLocal && 'player-status-strip__card--local',
                isCurrent && 'player-status-strip__card--active',
                isDisconnected && 'player-status-strip__card--disconnected',
            )}
            aria-label={accessibleName}
            aria-current={isCurrent ? 'true' : undefined}
        >
            {previewControl ? (
                <button
                    type="button"
                    className="player-status-strip__summary player-status-strip__summary--button"
                    aria-label={`${isPreviewOpen ? 'Hide' : 'Preview'} board for ${accessibleName}`}
                    aria-expanded={isPreviewOpen}
                    aria-controls={isPreviewOpen ? previewControl.controlsId : undefined}
                    onClick={() => previewControl.onToggle(player.id)}
                >
                    {summary}
                </button>
            ) : (
                <div className="player-status-strip__summary">{summary}</div>
            )}
            {preview}
        </article>
    )
}

export function PlayerStatusStrip({
    players,
    phase,
    currentPlayerId,
    turnPhase,
    winnerId,
    showTurnAndRoleLabels = true,
    renderPreview,
    previewControl,
}: PlayerStatusStripProps) {
    return (
        <section className="player-status-strip" aria-label="Player status">
            {players.map((player) => (
                <PlayerStatusCard
                    key={player.id}
                    player={player}
                    phase={phase}
                    currentPlayerId={currentPlayerId}
                    turnPhase={turnPhase}
                    winnerId={winnerId}
                    showTurnAndRoleLabels={showTurnAndRoleLabels}
                    preview={player.isLocal ? undefined : renderPreview?.(player)}
                    previewControl={player.isLocal ? undefined : previewControl}
                />
            ))}
        </section>
    )
}
