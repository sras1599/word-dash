import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Check, Crown, Sparkles, WifiOff } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { GamePanel, LetterCard, SegmentedToggle, TactileButton } from '../../../components/ui/Party'
import type { BotDifficulty, LobbyPlayer } from '../../../lib/gameTypes'
import { soundEngine } from '../../../lib/sound'
import { useLobbyInvite } from './lobbyInviteContext'
import { SeatDoodle } from './SeatDoodle'
import type { BotDifficultyChange } from '../hooks/useLobbyRoom'

type LobbyRosterProps = {
    players: LobbyPlayer[]
    hostPlayerId: string
    localPlayerId: string
    isBotRoom?: boolean
    onBotDifficultyChange?: (change: BotDifficultyChange) => void
}

const BOT_DIFFICULTIES = [
    { value: 'easy', label: 'Easy' },
    { value: 'medium', label: 'Medium' },
    { value: 'hard', label: 'Hard' },
] as const

const globalOptions = BOT_DIFFICULTIES.map(({ value, label }) => ({
    value,
    label: <span className="page-lobby__difficulty-option" data-level={value}>{label}</span>,
}))

function BotDifficultyButton({ name, difficulty, onChange }: {
    name: string
    difficulty: BotDifficulty
    onChange: (difficulty: BotDifficulty) => void
}) {
    const index = BOT_DIFFICULTIES.findIndex(({ value }) => value === difficulty)
    const current = BOT_DIFFICULTIES[index]
    const next = BOT_DIFFICULTIES[(index + 1) % BOT_DIFFICULTIES.length]

    return (
        <TactileButton
            className="page-lobby__difficulty-button"
            size="sm"
            variant="quiet"
            aria-label={`${name}, ${current.label} difficulty. Change to ${next.label}`}
            title={`Change to ${next.label}`}
            onClick={() => onChange(next.value)}
        >
            <span className="page-lobby__difficulty-option" data-level={difficulty}>{current.label}</span>
        </TactileButton>
    )
}

const MAX_PLAYERS = 4
const SEAT_TONES = ['plum', 'orange', 'mint', 'gold'] as const
const WAITING_LABELS = ['Waiting…', 'Save a spot', 'Waiting…', 'Deal me in'] as const

export function LobbyRoster({
    players, hostPlayerId, localPlayerId, isBotRoom, onBotDifficultyChange,
}: LobbyRosterProps) {
    const reducedMotion = useReducedMotion()
    const previousPlayers = useRef(new Set(players.map(({ id }) => id)))
    const bots = players.filter((player) => player.isBot)
    const firstDifficulty = bots[0]?.botDifficulty ?? 'medium'
    const globalDifficulty = bots.every((player) => (player.botDifficulty ?? 'medium') === firstDifficulty) ? firstDifficulty : null
    const canChangeDifficulty = isBotRoom && localPlayerId === hostPlayerId && onBotDifficultyChange
    const openPlaces = Math.max(0, MAX_PLAYERS - players.length)

    useEffect(() => {
        const next = new Set(players.map(({ id }) => id))
        if (players.some(({ id }) => !previousPlayers.current.has(id))) soundEngine.playJoin()
        previousPlayers.current = next
    }, [players])

    return (
        <GamePanel className="page-lobby__panel page-lobby__panel--room">
            <section aria-labelledby="page-lobby-roster">
                <div className="page-lobby__roster-heading">
                    <h2 id="page-lobby-roster">Players</h2>
                    <span>{players.length} of {MAX_PLAYERS}</span>
                </div>
                {canChangeDifficulty && bots.length > 1 && (
                    <div className="page-lobby__global-difficulty">
                        <span aria-hidden="true">All bots</span>
                        {globalDifficulty === null && <span className="page-lobby__mixed">Mixed</span>}
                        <SegmentedToggle
                            label="Difficulty for all bots"
                            options={globalOptions}
                            value={globalDifficulty}
                            onChange={(difficulty) => canChangeDifficulty({ difficulty })}
                        />
                    </div>
                )}
                <ul className="page-lobby__players" data-bot-room={isBotRoom || undefined}>
                    <AnimatePresence initial={false}>
                        {players.map((player, seat) => {
                            const playerIsHost = player.id === hostPlayerId
                            const isLocalPlayer = player.id === localPlayerId
                            const isDisconnected = !player.isBot && !player.isConnected
                            return (
                                <m.li
                                    className="page-lobby__seat page-lobby__seat--occupied"
                                    key={player.id}
                                    data-you={isLocalPlayer || undefined}
                                    data-offline={isDisconnected || undefined}
                                    initial={reducedMotion ? false : { opacity: 0, scale: 0.82, rotateY: -32 }}
                                    animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 390, damping: 21 }}
                                >
                                    {playerIsHost && <Crown className="page-lobby__host-crown" aria-hidden="true" />}
                                    <LetterCard
                                        className="page-lobby__seat-initial"
                                        letter={Array.from(player.name)[0]?.toUpperCase() ?? '?'}
                                        tone={SEAT_TONES[seat % SEAT_TONES.length]}
                                    />
                                    <div className="page-lobby__seat-details">
                                        <strong title={player.name}>{player.name}</strong>
                                        {playerIsHost && <span className="wd-sr-only">Host</span>}
                                        <div className="page-lobby__seat-tags">
                                            {isLocalPlayer && <span className="page-lobby__you">You</span>}
                                            {isDisconnected && (
                                                <span className="page-lobby__offline">
                                                    <WifiOff aria-hidden="true" />
                                                    <span>Disconnected</span>
                                                </span>
                                            )}
                                        </div>
                                        {player.isBot && canChangeDifficulty && (
                                            <BotDifficultyButton
                                                name={player.name}
                                                difficulty={player.botDifficulty ?? 'medium'}
                                                onChange={(difficulty) => canChangeDifficulty({ playerId: player.id, difficulty })}
                                            />
                                        )}
                                    </div>
                                </m.li>
                            )
                        })}
                    </AnimatePresence>
                    {Array.from({ length: openPlaces }, (_, index) => {
                        const seat = players.length + index
                        return (
                            <li className="page-lobby__seat" key={`empty-${seat}`}>
                                {isBotRoom || localPlayerId === hostPlayerId ? (
                                    <div className="page-lobby__seat-placeholder">
                                        <SeatDoodle seat={seat} />
                                        <span className="page-lobby__seat-waiting">Empty</span>
                                    </div>
                                ) : (
                                    <OpenSeat seat={seat} />
                                )}
                            </li>
                        )
                    })}
                </ul>
                {canChangeDifficulty && bots.length > 0 && (
                    <p className="page-lobby__difficulty-hint">
                        <Sparkles aria-hidden="true" />
                        <span>
                            <span className="page-lobby__hint-tap">Tap</span>
                            <span className="page-lobby__hint-click">Click on</span>
                            {' a bot card to change its difficulty!'}
                        </span>
                    </p>
                )}
            </section>
        </GamePanel>
    )
}

function OpenSeat({ seat }: { seat: number }) {
    const reducedMotion = useReducedMotion()
    const { copiedSource, shareInvite, canInvite } = useLobbyInvite()
    return (
        <m.button
            className="page-lobby__seat-back"
            type="button"
            aria-label={`Invite player to seat ${seat + 1}`}
            disabled={!canInvite}
            data-copied={copiedSource === seat || undefined}
            whileHover={reducedMotion || !canInvite ? undefined : { y: -2, rotate: -1 }}
            whileTap={reducedMotion || !canInvite ? undefined : { y: 1, scale: 0.99 }}
            transition={{ type: 'spring', stiffness: 405, damping: 24 }}
            onClick={(event) => {
                soundEngine.playClick()
                void shareInvite(event.currentTarget, seat)
            }}
        >
            <SeatDoodle seat={seat} />
            <span className="page-lobby__seat-waiting" aria-hidden="true">{WAITING_LABELS[seat]}</span>
            {canInvite && (
                <span className="page-lobby__seat-action" aria-hidden="true">
                    <span className="page-lobby__seat-invite">+ Invite</span>
                    <span className="page-lobby__seat-copied"><Check />Copied!</span>
                </span>
            )}
        </m.button>
    )
}
