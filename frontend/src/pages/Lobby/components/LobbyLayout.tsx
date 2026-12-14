import { ArrowLeft, Play } from 'lucide-react'
import { useState, useSyncExternalStore } from 'react'
import { GamePanel, LetterCard, PartyLogo, SoundToggle, TactileButton } from '../../../components/ui/Party'
import { getVariationDifficulty, toVariation } from '../../../lib/variation'
import type { LobbyState } from '../../../lib/gameTypes'
import {
    sanitizeNumericInput,
    stepTurnDurationMs,
    type TurnDurationFields,
    turnDurationFieldsToMs,
    turnDurationMsToFields,
} from '../../../lib/turnTimer'
import type { BotDifficultyChange, LobbySettings } from '../hooks/useLobbyRoom'
import { GuestSettings } from './GuestSettings'
import { LobbyInvite } from './LobbyInvite'
import { LobbyRoster } from './LobbyRoster'
import { LobbyTips } from './LobbyTips'
import { TurnTimerControl } from './TurnTimerControl'
import { WordLengthSelector } from './WordLengthSelector'

// Keep this in sync with the stacked layout breakpoint in Lobby.css.
const mobileLayoutQuery = '(max-width: 43rem)'

function subscribeToMobileLayout(onChange: () => void) {
    const query = window.matchMedia(mobileLayoutQuery)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
}

function getMobileLayout() {
    return window.matchMedia(mobileLayoutQuery).matches
}

type LobbyLayoutProps = {
    lobby: LobbyState
    localPlayerId: string
    settingsError: string
    onHome: () => void
    onStart: () => void
    onSettingsChange: (settings: LobbySettings) => void
    onBotDifficultyChange?: (change: BotDifficultyChange) => void
}

export function LobbyLayout({ lobby, localPlayerId, settingsError, onHome, onStart, onSettingsChange, onBotDifficultyChange }: LobbyLayoutProps) {
    const isMobile = useSyncExternalStore(subscribeToMobileLayout, getMobileLayout)
    const [turnDraft, setTurnDraft] = useState<TurnDurationFields | null>(null)
    const isHost = lobby.hostPlayerId === localPlayerId
    const readOnly = !isHost
    const turnFields = (isHost ? turnDraft : null) ?? turnDurationMsToFields(lobby.turnDurationMs)
    const isBotRoom = lobby.mode === 'bot'
    const wordLengths = lobby.variation.wordLengths
    const deckSize = 98
    const dealCount = lobby.players.length * wordLengths.reduce((total, length) => total + length, 0)
    const needsMoreCards = isBotRoom && dealCount > deckSize
    const hasOfflinePlayers = lobby.players.some((player) => !player.isBot && !player.isConnected)
    const canStart = lobby.players.length >= 2 && !hasOfflinePlayers && !needsMoreCards
    const difficulty = getVariationDifficulty(wordLengths)
    const variationKey = JSON.stringify(wordLengths)
    const [guestUpdate, setGuestUpdate] = useState({
        readOnly,
        variationKey,
        durationMs: lobby.turnDurationMs,
        variationRevision: 0,
        timerRevision: 0,
        announcement: '',
    })

    if (
        guestUpdate.readOnly !== readOnly ||
        guestUpdate.variationKey !== variationKey ||
        guestUpdate.durationMs !== lobby.turnDurationMs
    ) {
        const trackUpdate = readOnly && guestUpdate.readOnly
        const variationChanged = trackUpdate && guestUpdate.variationKey !== variationKey
        const timerChanged = trackUpdate && guestUpdate.durationMs !== lobby.turnDurationMs
        const { minutes, seconds } = turnDurationMsToFields(lobby.turnDurationMs)
        const announcement = [
            variationChanged ? `Word lengths updated to ${wordLengths.join(', ')} letters. ${difficulty} is active.` : '',
            timerChanged ? `Turn timer changed to ${minutes} minutes and ${seconds} seconds.` : '',
        ].filter(Boolean).join(' ')

        setGuestUpdate({
            readOnly,
            variationKey,
            durationMs: lobby.turnDurationMs,
            variationRevision: trackUpdate ? guestUpdate.variationRevision + Number(variationChanged) : 0,
            timerRevision: trackUpdate ? guestUpdate.timerRevision + Number(timerChanged) : 0,
            announcement,
        })
    }
    const hostName = lobby.players.find(player => player.id === lobby.hostPlayerId)?.name.trim() || 'the host'
    const tableStatus = hasOfflinePlayers
        ? 'Waiting for everyone to connect…'
        : canStart
        ? isHost ? 'Start game is available.' : <>Waiting for <strong><bdi>{hostName}</bdi></strong> to start…</>
        : lobby.players.length === 0 ? 'Need 2 players to deal…' : 'Need 1 more player to deal…'

    function updateTurnField(field: keyof TurnDurationFields, value: string) {
        setTurnDraft({ ...turnFields, [field]: sanitizeNumericInput(value) })
    }

    function changeWordLengths(lengths: number[]) {
        if (readOnly) return
        onSettingsChange({
            variation: toVariation(lengths),
            turnDurationMs: turnDraft === null ? lobby.turnDurationMs : turnDurationFieldsToMs(turnFields.minutes, turnFields.seconds),
        })
    }

    function applyTurnDuration(turnDurationMs: number) {
        if (readOnly) return
        setTurnDraft(null)
        if (turnDurationMs === lobby.turnDurationMs) return
        onSettingsChange({ variation: lobby.variation, turnDurationMs })
    }

    const roomStatus = needsMoreCards ? (
        <p role="alert" className="page-lobby__deal-error">
            These word lengths need too many cards for {lobby.players.length} players ({dealCount} / {deckSize}).
        </p>
    ) : settingsError ? <p role="alert">{settingsError}</p> : canStart && isHost ? (
        <p role="status" className="wd-sr-only">{tableStatus}</p>
    ) : (
        <div className="page-lobby__table-status" data-guest={readOnly || undefined} data-ready={canStart || undefined}>
            <span className="page-lobby__table-fan" aria-hidden="true">
                <LetterCard letter="W" tone="lilac" />
                <LetterCard letter="D" tone="gold" />
            </span>
            <p role="status">{tableStatus}</p>
        </div>
    )

    return (
        <main className="wd-content-layer page-lobby__main">
            <header className="page-lobby__header">
                <TactileButton
                    className="page-lobby__back"
                    variant="ghost"
                    aria-label="Back to home"
                    title="Back to home"
                    onClick={onHome}
                >
                    <ArrowLeft aria-hidden="true" />
                    <span className="page-lobby__back-text">Back</span>
                </TactileButton>
                <PartyLogo compact onHome={onHome} />
                <SoundToggle />
            </header>

            <div className="page-lobby__grid">
                <LobbyRoster
                    players={lobby.players}
                    hostPlayerId={lobby.hostPlayerId}
                    localPlayerId={localPlayerId}
                    isBotRoom={isBotRoom}
                    onBotDifficultyChange={onBotDifficultyChange}
                />

                <GamePanel className="page-lobby__panel page-lobby__panel--settings" tone="lilac">
                    {readOnly && <div className="page-lobby__guest-status">{roomStatus}</div>}
                    <section className="page-lobby__settings" data-guest={readOnly || undefined} aria-labelledby="page-lobby-settings">
                        {isHost ? (
                            <>
                                <div className="page-lobby__settings-heading">
                                    <h2 id="page-lobby-settings">Word lengths</h2>
                                </div>
                                <WordLengthSelector
                                    wordLengths={wordLengths}
                                    difficulty={difficulty}
                                    isMobile={isMobile}
                                    onApply={changeWordLengths}
                                />
                            </>
                        ) : (
                            <GuestSettings
                                isMobile={isMobile}
                                wordLengths={wordLengths}
                                difficulty={difficulty}
                                turnFields={turnFields}
                                variationRevision={guestUpdate.variationRevision}
                                timerRevision={guestUpdate.timerRevision}
                            />
                        )}
                    </section>

                    {isHost ? (
                        <footer className="page-lobby__footer">
                            <TurnTimerControl
                                durationMs={lobby.turnDurationMs}
                                minutes={turnFields.minutes}
                                seconds={turnFields.seconds}
                                onMinutesChange={(value) => updateTurnField('minutes', value)}
                                onSecondsChange={(value) => updateTurnField('seconds', value)}
                                onBlur={() => {
                                    if (turnDraft === null) return
                                    applyTurnDuration(turnDurationFieldsToMs(turnFields.minutes, turnFields.seconds))
                                }}
                                onStep={(delta) => applyTurnDuration(stepTurnDurationMs(lobby.turnDurationMs, delta))}
                            />
                            <div className="page-lobby__actions" data-bot-room={isBotRoom || undefined}>
                                {!isBotRoom && <LobbyInvite />}
                                <TactileButton
                                    className="page-lobby__start-button"
                                    variant="success"
                                    size="lg"
                                    leadingIcon={<Play aria-hidden="true" fill="currentColor" />}
                                    disabled={!canStart}
                                    onClick={onStart}
                                >
                                    Start game
                                </TactileButton>
                            </div>
                            {roomStatus}
                        </footer>
                    ) : (
                        <LobbyTips />
                    )}
                    {readOnly && (
                        <div className="wd-sr-only" aria-live="polite" aria-atomic="true">
                            <span key={guestUpdate.variationRevision + guestUpdate.timerRevision}>
                                {guestUpdate.announcement}
                            </span>
                        </div>
                    )}
                </GamePanel>
            </div>
        </main>
    )
}
