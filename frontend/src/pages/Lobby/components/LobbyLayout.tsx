import { m, useReducedMotion } from 'framer-motion'
import { Play } from 'lucide-react'
import { useState } from 'react'
import { GamePanel, LetterCard, PartyLogo, TactileButton } from '../../../components/ui/Party'
import { soundEngine } from '../../../lib/sound'
import { areWordLengthsEqual, getVariationDifficulty, toVariation, VARIATION_PRESET_GROUPS } from '../../../lib/variation'
import type { LobbyState } from '../../../lib/gameTypes'
import {
    sanitizeNumericInput,
    stepTurnDurationMs,
    type TurnDurationFields,
    turnDurationFieldsToMs,
    turnDurationMsToFields,
} from '../../../lib/turnTimer'
import type { BotDifficultyChange, LobbySettings } from '../hooks/useLobbyRoom'
import { CustomWordLengths } from './CustomWordLengths'
import { LobbyInvite } from './LobbyInvite'
import { LobbyRoster } from './LobbyRoster'
import { PresetArt } from './PresetArt'
import { TurnTimerControl } from './TurnTimerControl'

type LobbyLayoutProps = {
    lobby: LobbyState
    localPlayerId: string
    settingsError: string
    onStart: () => void
    onSettingsChange: (settings: LobbySettings) => void
    onBotDifficultyChange?: (change: BotDifficultyChange) => void
}

export function LobbyLayout({ lobby, localPlayerId, settingsError, onStart, onSettingsChange, onBotDifficultyChange }: LobbyLayoutProps) {
    const reducedMotion = useReducedMotion()
    const [turnDraft, setTurnDraft] = useState<TurnDurationFields | null>(null)
    const turnFields = turnDraft ?? turnDurationMsToFields(lobby.turnDurationMs)
    const isHost = lobby.hostPlayerId === localPlayerId
    const isBotRoom = lobby.mode === 'bot'
    const wordLengths = lobby.variation.wordLengths
    const deckSize = 98
    const dealCount = lobby.players.length * wordLengths.reduce((total, length) => total + length, 0)
    const needsMoreCards = isBotRoom && dealCount > deckSize
    const canStart = lobby.players.length >= 2 && !needsMoreCards
    const difficulty = getVariationDifficulty(wordLengths)
    const tableStatus = canStart
        ? isHost ? 'Table’s ready — hit Start!' : 'Table’s ready. Waiting for the host.'
        : lobby.players.length === 0 ? 'Need 2 players to deal…' : 'Need 1 more player to deal…'

    function updateTurnField(field: keyof TurnDurationFields, value: string) {
        setTurnDraft({ ...turnFields, [field]: sanitizeNumericInput(value) })
    }

    function changeWordLengths(lengths: number[]) {
        onSettingsChange({
            variation: toVariation(lengths),
            turnDurationMs: turnDurationFieldsToMs(turnFields.minutes, turnFields.seconds),
        })
    }

    function applyTurnDuration(turnDurationMs: number) {
        setTurnDraft(null)
        onSettingsChange({ variation: lobby.variation, turnDurationMs })
    }

    return (
        <main className="wd-content-layer page-lobby__main">
            <header className="page-lobby__header">
                <PartyLogo compact />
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
                    <section className="page-lobby__settings" aria-labelledby="page-lobby-settings">
                        <h2 className="page-lobby__settings-heading" id="page-lobby-settings">Word lengths</h2>
                        {isHost ? (
                            <div className="page-lobby__presets">
                                {VARIATION_PRESET_GROUPS.map(({ difficulty, presets }) => (
                                    <section key={difficulty} aria-label={difficulty}>
                                        <h3>{difficulty}</h3>
                                        {presets.map((preset) => {
                                            const selected = areWordLengthsEqual(wordLengths, preset.wordLengths)
                                            return (
                                                <m.button
                                                    key={preset.label}
                                                    className="page-lobby__preset-card"
                                                    type="button"
                                                    aria-label={`${difficulty}: ${preset.label}`}
                                                    aria-pressed={selected}
                                                    whileHover={reducedMotion ? undefined : { rotate: -2, y: -3 }}
                                                    whileTap={reducedMotion ? undefined : { y: 2 }}
                                                    transition={{ type: 'spring', stiffness: 455, damping: 24 }}
                                                    onClick={() => {
                                                        soundEngine.playClick()
                                                        changeWordLengths(preset.wordLengths)
                                                    }}
                                                >
                                                    <PresetArt selected={selected} />
                                                    <span>{preset.label}</span>
                                                </m.button>
                                            )
                                        })}
                                    </section>
                                ))}
                                <CustomWordLengths
                                    wordLengths={wordLengths}
                                    onApply={changeWordLengths}
                                />
                            </div>
                        ) : (
                            <div className="page-lobby__guest-settings">
                                <h3>{difficulty}</h3>
                                <p>{wordLengths.join(', ')}</p>
                            </div>
                        )}
                    </section>

                    <footer className="page-lobby__footer">
                        <TurnTimerControl
                            durationMs={lobby.turnDurationMs}
                            minutes={turnFields.minutes}
                            seconds={turnFields.seconds}
                            isHost={isHost}
                            onMinutesChange={(value) => updateTurnField('minutes', value)}
                            onSecondsChange={(value) => updateTurnField('seconds', value)}
                            onBlur={() => applyTurnDuration(turnDurationFieldsToMs(turnFields.minutes, turnFields.seconds))}
                            onStep={(delta) => applyTurnDuration(stepTurnDurationMs(lobby.turnDurationMs, delta))}
                        />
                        <div className="page-lobby__actions" data-bot-room={isBotRoom || undefined}>
                            {!isBotRoom && <LobbyInvite />}
                            {isHost && (
                                <TactileButton
                                    className="page-lobby__start-button"
                                    variant={canStart ? 'success' : 'disabled'}
                                    size="lg"
                                    leadingIcon={<Play aria-hidden="true" fill="currentColor" />}
                                    disabled={!canStart}
                                    onClick={onStart}
                                >
                                    Start game
                                </TactileButton>
                            )}
                        </div>
                        {needsMoreCards ? (
                            <p role="alert" className="page-lobby__deal-error">
                                These word lengths need too many cards for {lobby.players.length} players ({dealCount} / {deckSize}).
                            </p>
                        ) : settingsError ? <p role="alert">{settingsError}</p> : (
                            <div className="page-lobby__table-status" data-ready={canStart || undefined}>
                                <span className="page-lobby__table-fan" aria-hidden="true">
                                    <LetterCard letter="W" tone="lilac" />
                                    <LetterCard letter="D" tone="gold" />
                                </span>
                                <p role="status">{tableStatus}</p>
                            </div>
                        )}
                    </footer>
                </GamePanel>
            </div>
        </main>
    )
}
