import { AnimatePresence, m, useReducedMotion } from 'framer-motion'
import { Check, Crown } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { GamePanel, LetterCard } from '../../../components/ui/Party'
import type { LobbyPlayer } from '../../../lib/gameTypes'
import { soundEngine } from '../../../lib/sound'
import { useLobbyInvite } from './lobbyInviteContext'
import { SeatDoodle } from './SeatDoodle'

type LobbyRosterProps = {
    players: LobbyPlayer[]
    hostPlayerId: string
    localPlayerId: string
}

const MAX_PLAYERS = 4
const SEAT_TONES = ['plum', 'orange', 'mint', 'gold'] as const
const WAITING_LABELS = ['Waiting…', 'Save a spot', 'Waiting…', 'Deal me in'] as const

export function LobbyRoster({ players, hostPlayerId, localPlayerId }: LobbyRosterProps) {
    const reducedMotion = useReducedMotion()
    const previousPlayers = useRef(new Set(players.map(({ id }) => id)))
    const { copiedSource, shareInvite, canInvite } = useLobbyInvite()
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
                <ul className="page-lobby__players">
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
                                            {!player.isConnected && <span className="page-lobby__offline">Disconnected</span>}
                                        </div>
                                    </div>
                                </m.li>
                            )
                        })}
                    </AnimatePresence>
                    {Array.from({ length: openPlaces }, (_, index) => {
                        const seat = players.length + index
                        return (
                            <li className="page-lobby__seat" key={`empty-${seat}`}>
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
                            </li>
                        )
                    })}
                </ul>
            </section>
        </GamePanel>
    )
}
