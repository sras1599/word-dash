import { useNavigate, useParams } from 'react-router-dom'
import { PartyShell } from '../../components/ui/Party'
import { session } from '../../lib/session'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { LobbyInviteProvider } from './components/LobbyInvite'
import { LobbyLayout } from './components/LobbyLayout'
import { LobbyStateScreen } from './components/LobbyStateScreen'
import { useLobbyRoom } from './hooks/useLobbyRoom'
import './Lobby.css'

export function Lobby() {
    const { roomCode } = useParams<{ roomCode: string }>()
    const navigate = useNavigate()
    const localPlayerId = session.getPlayerId() ?? ''
    const { lobby, pageStatus, settingsError, startGame, updateSettings, updateBotDifficulty } = useLobbyRoom(roomCode, localPlayerId)
    useDocumentTitle('Lobby')

    const readyLobby = pageStatus === 'ready' ? lobby : null

    const layout = readyLobby && (
        <LobbyLayout
            lobby={readyLobby}
            localPlayerId={localPlayerId}
            settingsError={settingsError}
            onStart={startGame}
            onSettingsChange={updateSettings}
            onBotDifficultyChange={updateBotDifficulty}
        />
    )

    return (
        <PartyShell className={readyLobby ? 'page-lobby' : 'page-lobby page-lobby--loading'}>
            {readyLobby ? readyLobby.mode === 'bot' ? layout : (
                <LobbyInviteProvider key={readyLobby.roomCode} roomCode={readyLobby.roomCode}>
                    {layout}
                </LobbyInviteProvider>
            ) : (
                <LobbyStateScreen pageStatus={pageStatus} onHome={() => navigate('/')} />
            )}
        </PartyShell>
    )
}
