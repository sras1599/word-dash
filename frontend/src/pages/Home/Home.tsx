import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { GamePanel, PartyLogo, PartyShell, SegmentedToggle } from '../../components/ui/Party'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { CreateGamePanel } from './components/CreateGamePanel'
import { HomeTutorial } from './components/HomeTutorial'
import { JoinGamePanel } from './components/JoinGamePanel'
import { useHomeActions } from './hooks/useHomeActions'
import './Home.css'

const LOBBY_OPTIONS = [
    { value: 'create', label: 'Create' },
    { value: 'join', label: 'Join' },
] as const

type LobbyMode = (typeof LOBBY_OPTIONS)[number]['value']

export function Home() {
    useDocumentTitle('Home')
    const [searchParams] = useSearchParams()
    const inviteRoomCode = searchParams.get('room')?.trim().toUpperCase() ?? ''
    const [mode, setMode] = useState<LobbyMode>(inviteRoomCode ? 'join' : 'create')

    const {
        createForm,
        joinForm,
        handleCreateSubmit,
        handleJoinSubmit,
    } = useHomeActions(inviteRoomCode)

    return (
        <PartyShell className="page-home">
            <main className="wd-content-layer page-home__main">
                <header className="page-home__header">
                    <PartyLogo />
                </header>

                <div className="page-home__layout">
                    <GamePanel className="page-home__lobby">
                        <h2>Play with friends</h2>
                        <SegmentedToggle
                            label="Lobby action"
                            options={LOBBY_OPTIONS}
                            value={mode}
                            onChange={setMode}
                        />
                        <div className="page-home__form-slot">
                            <div inert={mode !== 'create'}>
                                <CreateGamePanel
                                    nameError={createForm.nameError}
                                    submitError={createForm.submitError}
                                    isLoading={createForm.isLoading}
                                    isBlocked={joinForm.isLoading}
                                    nameInputProps={createForm.nameInputProps}
                                    onSubmit={handleCreateSubmit}
                                />
                            </div>
                            <div inert={mode !== 'join'}>
                                <JoinGamePanel
                                    nameError={joinForm.nameError}
                                    roomCodeError={joinForm.roomCodeError}
                                    isLoading={joinForm.isLoading}
                                    isBlocked={createForm.isLoading}
                                    nameInputProps={joinForm.nameInputProps}
                                    roomCodeInputProps={joinForm.roomCodeInputProps}
                                    onSubmit={handleJoinSubmit}
                                />
                            </div>
                        </div>
                    </GamePanel>

                    <HomeTutorial />
                </div>
            </main>
        </PartyShell>
    )
}
