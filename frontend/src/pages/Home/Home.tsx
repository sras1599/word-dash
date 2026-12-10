import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { BrandLogo } from '../../components/BrandLogo/BrandLogo'
import { PageShell, type FloatingLetter } from '../../components/PageShell/PageShell'
import { Panel, SegmentedControl } from '../../components/ui'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { CreateGamePanel } from './components/CreateGamePanel'
import { HomeTutorial } from './components/HomeTutorial'
import { JoinGamePanel } from './components/JoinGamePanel'
import { useHomeActions } from './hooks/useHomeActions'
import './Home.css'

const FLOATING_LETTERS: FloatingLetter[] = [
    { key: 'w', letter: 'W', className: 'page-home__floating-letter--w' },
    { key: 'a', letter: 'A', className: 'page-home__floating-letter--a' },
    { key: 'd', letter: 'D', className: 'page-home__floating-letter--d' },
    { key: 's', letter: 'S', className: 'page-home__floating-letter--s' },
    { key: 'h', letter: 'H', className: 'page-home__floating-letter--h' },
    { key: 'o', letter: 'O', className: 'page-home__floating-letter--o' },
    { key: 'r', letter: 'R', className: 'page-home__floating-letter--r' },
    { key: 'd2', letter: 'D', className: 'page-home__floating-letter--d2' },
    { key: 'a2', letter: 'A', className: 'page-home__floating-letter--a2' },
    { key: 's2', letter: 'S', className: 'page-home__floating-letter--s2' },
    { key: 'h2', letter: 'H', className: 'page-home__floating-letter--h2' },
]

const LOBBY_OPTIONS = [
    { value: 'create', label: 'Create' },
    { value: 'join', label: 'Join' },
]

export function Home() {
    useDocumentTitle('Home')
    const [searchParams] = useSearchParams()
    const inviteRoomCode = searchParams.get('room')?.trim().toUpperCase() ?? ''
    const [mode, setMode] = useState(inviteRoomCode ? 'join' : 'create')

    const {
        createForm,
        joinForm,
        handleCreateSubmit,
        handleJoinSubmit,
    } = useHomeActions(inviteRoomCode)

    return (
        <PageShell
            pageClassName="page-home"
            floatingBgClassName="page-home__floating-bg"
            floatingLetterClassName="page-home__floating-letter"
            floatingLetters={FLOATING_LETTERS}
            tileLetters
            animatedLetters
            renderLetter={(letter) => <span className="page-home__floating-letter-text">{letter}</span>}
        >
            <main className="wd-content-layer page-home__main">
                <header className="page-home__header">
                    <h1><BrandLogo className="page-home__logo" /></h1>
                </header>

                <div className="page-home__layout">
                    <Panel className="page-home__lobby">
                        <h2>Play with friends</h2>
                        <SegmentedControl
                            className="page-home__mode"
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
                    </Panel>

                    <HomeTutorial />
                </div>
            </main>
        </PageShell>
    )
}
