import { Play } from 'lucide-react'
import { useState } from 'react'
import { BrandLogo } from '../../../components/BrandLogo/BrandLogo'
import { Icon } from '../../../components/Icon/Icon'
import { Button, Panel } from '../../../components/ui'
import { areWordLengthsEqual, getVariationDifficulty, toVariation, VARIATION_PRESET_GROUPS } from '../../../lib/variation'
import type { LobbyState } from '../../../lib/gameTypes'
import {
    sanitizeNumericInput,
    stepTurnDurationMs,
    type TurnDurationFields,
    turnDurationFieldsToMs,
    turnDurationMsToFields,
} from '../../../lib/turnTimer'
import type { LobbySettings } from '../hooks/useLobbyRoom'
import { CustomWordLengths } from './CustomWordLengths'
import { LobbyInvite } from './LobbyInvite'
import { TurnTimerControl } from './TurnTimerControl'

type LobbyLayoutProps = {
    lobby: LobbyState
    localPlayerId: string
    settingsError: string
    onStart: () => void
    onSettingsChange: (settings: LobbySettings) => void
}

const MAX_PLAYERS = 4

export function LobbyLayout({ lobby, localPlayerId, settingsError, onStart, onSettingsChange }: LobbyLayoutProps) {
    const [turnDraft, setTurnDraft] = useState<TurnDurationFields | null>(null)
    const turnFields = turnDraft ?? turnDurationMsToFields(lobby.turnDurationMs)
    const isHost = lobby.hostPlayerId === localPlayerId
    const canStart = lobby.players.length >= 2
    const openPlaces = Math.max(0, MAX_PLAYERS - lobby.players.length)
    const wordLengths = lobby.variation.wordLengths
    const difficulty = getVariationDifficulty(wordLengths)
    const hostStatus = canStart ? 'Ready to start.' : 'Waiting for one more player.'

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
                <h1><BrandLogo className="page-lobby__logo" /></h1>
            </header>

            <div className="page-lobby__grid">
                <Panel className="page-lobby__panel page-lobby__panel--room">
                    <section aria-labelledby="page-lobby-roster">
                        <div className="page-lobby__roster-heading">
                            <h2 id="page-lobby-roster">Players</h2>
                            <span>{lobby.players.length} of {MAX_PLAYERS}</span>
                        </div>
                        <ul className="page-lobby__players">
                            {lobby.players.map((player) => (
                                <li key={player.id} data-current-player={player.id === localPlayerId || undefined}>
                                    <span className="page-lobby__avatar" aria-hidden="true">
                                        {player.name.charAt(0).toUpperCase()}
                                    </span>
                                    <strong>{player.id === localPlayerId ? 'You' : player.name}</strong>
                                    {player.id === lobby.hostPlayerId && <span className="page-lobby__host">Host</span>}
                                    {!player.isConnected && <span className="page-lobby__offline">Disconnected</span>}
                                </li>
                            ))}
                            {Array.from({ length: openPlaces }, (_, index) => (
                                <li className="page-lobby__open-seat" key={`open-${index}`}>
                                    <span className="page-lobby__avatar page-lobby__avatar--open">
                                        <Icon name="person" />
                                    </span>
                                    Open seat
                                </li>
                            ))}
                        </ul>
                    </section>
                </Panel>

                <Panel className="page-lobby__panel page-lobby__panel--settings">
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
                                                <button
                                                    key={preset.label}
                                                    className="page-lobby__preset-card"
                                                    type="button"
                                                    aria-label={`${difficulty}: ${preset.label}`}
                                                    aria-pressed={selected}
                                                    onClick={() => changeWordLengths(preset.wordLengths)}
                                                >
                                                    <span className="page-lobby__preset-art">
                                                        <Icon name="cards" />
                                                    </span>
                                                    <span>{preset.label}</span>
                                                    {selected && <Icon name="check" className="page-lobby__preset-check" />}
                                                </button>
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
                            minutes={turnFields.minutes}
                            seconds={turnFields.seconds}
                            isHost={isHost}
                            onMinutesChange={(value) => updateTurnField('minutes', value)}
                            onSecondsChange={(value) => updateTurnField('seconds', value)}
                            onBlur={() => applyTurnDuration(turnDurationFieldsToMs(turnFields.minutes, turnFields.seconds))}
                            onStep={(delta) => applyTurnDuration(stepTurnDurationMs(lobby.turnDurationMs, delta))}
                        />
                        <div className="page-lobby__actions">
                            <LobbyInvite roomCode={lobby.roomCode} />
                            {isHost && (
                                <Button
                                    className="page-lobby__start-button"
                                    variant="secondary"
                                    size="lg"
                                    leadingIcon={<Play aria-hidden="true" fill="currentColor" />}
                                    disabled={!canStart}
                                    onClick={onStart}
                                >
                                    Start game
                                </Button>
                            )}
                        </div>
                        {settingsError ? <p role="alert">{settingsError}</p> : (
                            <p role="status">{isHost ? hostStatus : 'Waiting for the host to start the game.'}</p>
                        )}
                    </footer>
                </Panel>
            </div>
        </main>
    )
}
