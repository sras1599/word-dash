import { Link2, Play } from 'lucide-react'
import { BrandLogo } from '../../../components/BrandLogo/BrandLogo'
import { Icon } from '../../../components/Icon/Icon'
import { Button, Dialog, Panel, TextInput } from '../../../components/ui'
import { areWordLengthsEqual, getVariationDifficulty, VARIATION_PRESET_GROUPS } from '../../../lib/variation'
import type { LobbyPlayer, Variation } from '../../../lib/gameTypes'
import { CustomWordLengths } from './CustomWordLengths'
import { TurnTimerControl } from './TurnTimerControl'

type LobbyLayoutProps = {
    room: {
        copyStatus: 'idle' | 'copied' | 'failed'
        inviteUrl: string
        onInvite: () => void
        onInviteDialogChange: (open: boolean) => void
    }
    roster: {
        players: LobbyPlayer[]
        hostPlayerId: string
        localPlayerId: string
        maxPlayers: number
    }
    settings: {
        isHost: boolean
        canStart: boolean
        variation: Variation
        turnMinutes: string
        turnSeconds: string
        onWordLengthsChange: (wordLengths: number[]) => void
        onTurnMinutesChange: (value: string) => void
        onTurnSecondsChange: (value: string) => void
        onTurnLengthBlur: () => void
        onTimerStep: (deltaSeconds: number) => void
        onStart: () => void
    }
}

export function LobbyLayout({ room, roster, settings }: LobbyLayoutProps) {
    const openPlaces = Math.max(0, roster.maxPlayers - roster.players.length)
    const wordLengths = settings.variation.wordLengths
    const difficulty = getVariationDifficulty(wordLengths)
    const inviteCopied = room.copyStatus === 'copied'
    const hostStatus = settings.canStart ? 'Ready to start.' : 'Waiting for one more player.'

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
                            <span>{roster.players.length} of {roster.maxPlayers}</span>
                        </div>
                        <ul className="page-lobby__players">
                            {roster.players.map((player) => (
                                <li key={player.id} data-current-player={player.id === roster.localPlayerId || undefined}>
                                    <span className="page-lobby__avatar" aria-hidden="true">
                                        {player.name.charAt(0).toUpperCase()}
                                    </span>
                                    <strong>{player.id === roster.localPlayerId ? 'You' : player.name}</strong>
                                    {player.id === roster.hostPlayerId && <span className="page-lobby__host">Host</span>}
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
                        {settings.isHost ? (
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
                                                    onClick={() => settings.onWordLengthsChange(preset.wordLengths)}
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
                                    onApply={settings.onWordLengthsChange}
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
                            minutes={settings.turnMinutes}
                            seconds={settings.turnSeconds}
                            isHost={settings.isHost}
                            onMinutesChange={settings.onTurnMinutesChange}
                            onSecondsChange={settings.onTurnSecondsChange}
                            onBlur={settings.onTurnLengthBlur}
                            onStep={settings.onTimerStep}
                        />
                        <div className="page-lobby__actions">
                            <Button
                                className="page-lobby__invite-button"
                                size="lg"
                                aria-label="Copy invite link"
                                data-copied={inviteCopied || undefined}
                                leadingIcon={inviteCopied ? <Icon name="check" /> : <Link2 aria-hidden="true" />}
                                onClick={room.onInvite}
                            >
                                <span className="page-lobby__invite-label" aria-hidden="true">
                                    <span className="page-lobby__invite-ready">Invite</span>
                                    <span className="page-lobby__invite-copied">Copied!</span>
                                </span>
                            </Button>
                            {settings.isHost && (
                                <Button
                                    className="page-lobby__start-button"
                                    variant="secondary"
                                    size="lg"
                                    leadingIcon={<Play aria-hidden="true" fill="currentColor" />}
                                    disabled={!settings.canStart}
                                    onClick={settings.onStart}
                                >
                                    Start game
                                </Button>
                            )}
                        </div>
                        <p role="status">
                            {settings.isHost ? hostStatus : 'Waiting for the host to start the game.'}
                        </p>
                        <p className="wd-sr-only" role="status">
                            {inviteCopied && 'Invite link copied.'}
                        </p>
                    </footer>
                    <Dialog
                        open={room.copyStatus === 'failed'}
                        onOpenChange={room.onInviteDialogChange}
                        title="Invite link"
                        description="Select and copy the link to share it."
                    >
                        <TextInput
                            aria-label="Invite link"
                            value={room.inviteUrl}
                            readOnly
                            onFocus={(event) => event.currentTarget.select()}
                        />
                    </Dialog>
                </Panel>
            </div>
        </main>
    )
}
