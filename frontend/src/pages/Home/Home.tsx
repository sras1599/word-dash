import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { GamePanel, PartyLogo, PartyShell, SegmentedToggle } from '../../components/ui/Party'
import type { RoomMode } from '../../lib/gameTypes'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { CreateGamePanel } from './components/CreateGamePanel'
import { HomeTutorial } from './components/HomeTutorial'
import { JoinGamePanel } from './components/JoinGamePanel'
import { useHomeActions } from './hooks/useHomeActions'
import './Home.css'

const PLAY_MODES = [
    { value: 'friends', label: 'Friends' },
    { value: 'bot', label: 'VS Computer' },
] as const

const BOT_COUNTS = [
    { value: '1', label: '1' },
    { value: '2', label: '2' },
    { value: '3', label: '3' },
] as const

export function Home() {
    useDocumentTitle('Home')
    const [searchParams] = useSearchParams()
    const inviteRoomCode = searchParams.get('room')?.trim().toUpperCase() ?? ''
    const [mode, setMode] = useState<RoomMode>('friends')
    const [botCount, setBotCount] = useState<'1' | '2' | '3'>('1')
    const [joining, setJoining] = useState(!!inviteRoomCode)

    const { createForm, joinForm, handleCreateSubmit, handleJoinSubmit } =
        useHomeActions(inviteRoomCode, mode, Number(botCount))

    return (
        <PartyShell className="page-home">
            <main className="wd-content-layer page-home__main">
                <header className="page-home__header">
                    <PartyLogo />
                </header>

                <div className="page-home__layout">
                    <GamePanel className="page-home__lobby">
                        <h2>{joining ? 'Join a lobby' : mode === 'bot' ? 'Play the computer' : 'Play with friends'}</h2>
                        {!joining && (
                            <SegmentedToggle label="Game mode" options={PLAY_MODES} value={mode} onChange={setMode} />
                        )}
                        <div className="page-home__form-slot">
                            {joining ? (
                                <JoinGamePanel
                                    nameError={joinForm.nameError}
                                    roomCodeError={joinForm.roomCodeError}
                                    isLoading={joinForm.isLoading}
                                    isBlocked={createForm.isLoading}
                                    nameInputProps={joinForm.nameInputProps}
                                    roomCodeInputProps={joinForm.roomCodeInputProps}
                                    onSubmit={handleJoinSubmit}
                                />
                            ) : (
                                <CreateGamePanel
                                    nameError={createForm.nameError}
                                    submitError={createForm.submitError}
                                    isLoading={createForm.isLoading}
                                    isBlocked={joinForm.isLoading}
                                    nameInputProps={createForm.nameInputProps}
                                    onSubmit={handleCreateSubmit}
                                >
                                    {mode === 'bot' && (
                                        <div className="page-home__bot-count">
                                            <span aria-hidden="true">Opponents</span>
                                            <SegmentedToggle
                                                label="Number of opponents"
                                                options={BOT_COUNTS}
                                                value={botCount}
                                                onChange={setBotCount}
                                            />
                                        </div>
                                    )}
                                </CreateGamePanel>
                            )}
                        </div>
                        {mode === 'friends' && (
                            <button
                                type="button"
                                className="page-home__join-link"
                                disabled={joinForm.isLoading || createForm.isLoading}
                                onClick={() => setJoining(!joining)}
                            >
                                {joining ? 'Back to create lobby' : 'Join with a room code'}
                            </button>
                        )}
                    </GamePanel>

                    <HomeTutorial />
                </div>
            </main>
        </PartyShell>
    )
}
