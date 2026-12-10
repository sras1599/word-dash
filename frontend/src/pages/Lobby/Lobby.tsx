import { useNavigate, useParams } from 'react-router-dom'
import { PageShell, type FloatingLetter } from '../../components/PageShell/PageShell'
import { session } from '../../lib/session'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { LobbyLayout } from './components/LobbyLayout'
import { LobbyStateScreen } from './components/LobbyStateScreen'
import { useLobbyRoom } from './hooks/useLobbyRoom'
import './Lobby.css'

const FLOATING_LETTERS: FloatingLetter[] = [
    { key: 'w', letter: 'W', className: 'page-lobby__floating-letter--w' },
    { key: 'd', letter: 'D', className: 'page-lobby__floating-letter--d' },
    { key: 'a', letter: 'A', className: 'page-lobby__floating-letter--a' },
    { key: 's', letter: 'S', className: 'page-lobby__floating-letter--s' },
    { key: 'h', letter: 'H', className: 'page-lobby__floating-letter--h' },
]

export function Lobby() {
    const { roomCode } = useParams<{ roomCode: string }>()
    const navigate = useNavigate()
    const localPlayerId = session.getPlayerId() ?? ''
    const { lobby, pageStatus, settingsError, startGame, updateSettings } = useLobbyRoom(roomCode, localPlayerId)
    useDocumentTitle('Lobby')

    const readyLobby = pageStatus === 'ready' ? lobby : null

    return (
        <PageShell
            pageClassName="page-lobby"
            modifierClassName={readyLobby ? undefined : 'page-lobby--loading'}
            floatingBgClassName="page-lobby__floating-bg"
            floatingLetterClassName="page-lobby__floating-letter"
            floatingLetters={FLOATING_LETTERS}
        >
            {readyLobby ? (
                <LobbyLayout
                    key={readyLobby.roomCode}
                    lobby={readyLobby}
                    localPlayerId={localPlayerId}
                    settingsError={settingsError}
                    onStart={startGame}
                    onSettingsChange={updateSettings}
                />
            ) : (
                <LobbyStateScreen pageStatus={pageStatus} onHome={() => navigate('/')} />
            )}
        </PageShell>
    )
}
