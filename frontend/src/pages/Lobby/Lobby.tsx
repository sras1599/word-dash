import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { PartyShell } from '../../components/ui/Party'
import { LeaveDialog } from '../../components/ui/Party/LeaveDialog'
import { session } from '../../lib/session'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { LobbyInviteProvider } from './components/LobbyInvite'
import { LobbyLayout } from './components/LobbyLayout'
import { LobbyStateScreen } from './components/LobbyStateScreen'
import { useLobbyRoom } from './hooks/useLobbyRoom'
import './Lobby.css'

export function Lobby() {
    const navigate = useNavigate()
    const [savedSession] = useState(session.read)
    const [confirmingLeave, setConfirmingLeave] = useState(false)
    const localPlayerId = savedSession?.playerId ?? ''
    const { lobby, pageStatus, settingsError, startGame, updateSettings, updateBotDifficulty, leaveLobby } =
        useLobbyRoom(savedSession?.roomCode, localPlayerId)
    useDocumentTitle('Lobby')

    if (!savedSession) return <Navigate to="/" replace />

    function leave() {
        leaveLobby()
        if (savedSession) session.clear(savedSession)
        navigate('/', { replace: true })
    }

    const readyLobby = pageStatus === 'ready' ? lobby : null

    const layout = readyLobby && (
        <LobbyLayout
            lobby={readyLobby}
            localPlayerId={localPlayerId}
            settingsError={settingsError}
            onHome={() => setConfirmingLeave(true)}
            onStart={startGame}
            onSettingsChange={updateSettings}
            onBotDifficultyChange={updateBotDifficulty}
        />
    )

    return (
        <PartyShell className={readyLobby ? 'page-lobby' : 'page-lobby page-lobby--loading'}>
            {readyLobby ? readyLobby.mode === 'bot' ? layout : (
                <LobbyInviteProvider
                    inviteToken={readyLobby.inviteToken || savedSession.inviteToken}
                    inviterName={readyLobby.players.find((player) => player.id === localPlayerId)?.name}
                >
                    {layout}
                </LobbyInviteProvider>
            ) : (
                <LobbyStateScreen pageStatus={pageStatus} onHome={() => setConfirmingLeave(true)} />
            )}
            <LeaveDialog
                open={confirmingLeave}
                title="Leave the lobby?"
                description="If you leave, your name will be removed from the lobby."
                onOpenChange={setConfirmingLeave}
                onLeave={leave}
            />
        </PartyShell>
    )
}
