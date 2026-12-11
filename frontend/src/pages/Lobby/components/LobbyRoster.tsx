import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Check, Crown } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { GamePanel, LetterCard, SegmentedToggle } from '../../../components/ui/Party'
import type { LobbyPlayer } from '../../../lib/gameTypes'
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
    const globalDifficulty = bots.every((player) => player.botDifficulty === firstDifficulty) ? firstDifficulty : null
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
                            options={BOT_DIFFICULTIES}
                            value={globalDifficulty}
                            onChange={(difficulty) => canChangeDifficulty({ difficulty })}
                        />
                    </div>
                )}
                <ul className="page-lobby__players" data-bot-room={isBotRoom || undefined}>
                    <AnimatePresence initial={false}>
                        {players.map((player, seat) => {
                            const playerIsHost = player.id === hostPlayerId
                            return (
                                <m.li
                                    className="page-lobby__seat page-lobby__seat--occupied"
                                    key={player.id}
                                    initial={reducedMotion ? false : { opacity: 0, scale: 0.82, rotateY: -32 }}
                                    animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                                    transition={reducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 390, damping: 21 }}
                                >
                                    <span className="page-lobby__seat-index" aria-hidden="true">
                                        {playerIsHost ? <Crown /> : seat + 1}
                                    </span>
                                    <LetterCard
                                        className="page-lobby__seat-initial"
                                        letter={Array.from(player.name)[0]?.toUpperCase() ?? '?'}
                                        tone={SEAT_TONES[seat % SEAT_TONES.length]}
                                    />
                                    <div className="page-lobby__seat-details">
                                        <strong title={player.name}>{player.name}</strong>
                                        <div className="page-lobby__seat-tags">
                                            {playerIsHost && <span className="page-lobby__host">Host</span>}
                                            {player.id === localPlayerId && <span className="page-lobby__you">You</span>}
                                            {player.isBot && <span className="page-lobby__bot">Bot</span>}
                                            {!player.isBot && !player.isConnected && <span className="page-lobby__offline">Disconnected</span>}
                                        </div>
                                        {player.isBot && canChangeDifficulty && (
                                            <SegmentedToggle
                                                label={`Difficulty for ${player.name}`}
                                                options={BOT_DIFFICULTIES}
                                                value={player.botDifficulty ?? 'medium'}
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
                                {isBotRoom ? <span className="page-lobby__seat-closed">Empty</span> : (
                                    <OpenSeat seat={seat} />
                                )}
                            </li>
                        )
                    })}
                </ul>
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
            aria-label={`Invite a player for seat ${seat + 1}`}
            disabled={!canInvite}
            data-copied={copiedSource === seat || undefined}
            whileHover={reducedMotion ? undefined : { y: -4, rotate: -2 }}
            whileTap={reducedMotion ? undefined : { y: 2, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 405, damping: 24 }}
            onClick={(event) => {
                soundEngine.playClick()
                void shareInvite(event.currentTarget, seat)
            }}
        >
            <span className="page-lobby__seat-index" aria-hidden="true">{seat + 1}</span>
            <SeatDoodle seat={seat} />
            <span className="page-lobby__seat-labels" aria-hidden="true">
                <span className="page-lobby__seat-waiting">{WAITING_LABELS[seat]}</span>
                <span className="page-lobby__seat-invite">+ Invite</span>
                <span className="page-lobby__seat-copied"><Check />Copied!</span>
            </span>
        </m.button>
    )
}
