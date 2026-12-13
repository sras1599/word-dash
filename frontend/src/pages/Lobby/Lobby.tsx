import { useCallback, useEffect, useState } from 'react'
import { Navigate, useBlocker, useNavigate } from 'react-router-dom'
import { PartyShell } from '../../components/ui/Party'
import { LeaveDialog } from '../../components/ui/Party/LeaveDialog'
import { session } from '../../lib/session'
import { useBeforeUnloadWarning } from '../../lib/useBeforeUnloadWarning'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { LobbyInviteProvider } from './components/LobbyInvite'
import { LobbyLayout } from './components/LobbyLayout'
import { LobbyStateScreen } from './components/LobbyStateScreen'
import { useLobbyRoom } from './hooks/useLobbyRoom'
import './Lobby.css'

export function LobbyRoute() {
    const navigation = useBlocker(({ currentLocation, nextLocation, historyAction }) => {
        const startingGame = historyAction === 'REPLACE' && nextLocation.pathname === '/game'
        return currentLocation.pathname !== nextLocation.pathname && !startingGame && !!session.read()
    })

    return <Lobby blockedNavigation={navigation.state === 'blocked' ? navigation : undefined} />
}

type LobbyProps = {
    blockedNavigation?: { proceed: () => void; reset: () => void }
}

export function Lobby({ blockedNavigation }: LobbyProps) {
    const navigate = useNavigate()
    const [savedSession] = useState(session.read)
    const [confirmingLeave, setConfirmingLeave] = useState(false)
    const localPlayerId = savedSession?.playerId ?? ''
    const { lobby, pageStatus, settingsError, startGame, updateSettings, updateBotDifficulty, leaveLobby } =
        useLobbyRoom(savedSession?.roomCode, localPlayerId)
    useDocumentTitle('Lobby')

    const readyLobby = pageStatus === 'ready' ? lobby : null
    const skipConfirmation = readyLobby?.mode === 'bot' || readyLobby?.players.length === 1
    const transfersHost = readyLobby?.hostPlayerId === localPlayerId && !skipConfirmation

    useBeforeUnloadWarning(!!savedSession && pageStatus !== 'room-not-found' && !skipConfirmation)

    const leave = useCallback(() => {
        leaveLobby()
        if (savedSession) session.clear(savedSession)
        if (blockedNavigation) {
            blockedNavigation.proceed()
        } else {
            navigate('/', { replace: true })
        }
    }, [blockedNavigation, leaveLobby, navigate, savedSession])

    // Browser Back still needs to release the seat before the route unmounts.
    useEffect(() => {
        if (blockedNavigation && skipConfirmation) leave()
    }, [blockedNavigation, skipConfirmation, leave])

    if (!savedSession) return <Navigate to="/" replace />

    function requestLeave() {
        if (skipConfirmation) leave()
        else setConfirmingLeave(true)
    }

    const layout = readyLobby && (
        <LobbyLayout
            lobby={readyLobby}
            localPlayerId={localPlayerId}
            settingsError={settingsError}
            onHome={requestLeave}
            onStart={startGame}
            onSettingsChange={updateSettings}
            onBotDifficultyChange={updateBotDifficulty}
        />
    )

    return (
        <PartyShell
            drift="slow"
            showSoundToggle={!readyLobby}
            className={readyLobby ? 'page-lobby' : 'page-lobby page-lobby--loading'}
        >
            {readyLobby ? readyLobby.mode === 'bot' ? layout : (
                <LobbyInviteProvider
                    inviteToken={readyLobby.inviteToken || savedSession.inviteToken}
                    inviterName={readyLobby.players.find((player) => player.id === localPlayerId)?.name}
                >
                    {layout}
                </LobbyInviteProvider>
            ) : (
                <LobbyStateScreen pageStatus={pageStatus} onHome={requestLeave} />
            )}
            <LeaveDialog
                open={confirmingLeave || (!!blockedNavigation && !skipConfirmation)}
                title="Leave the lobby?"
                description={transfersHost
                    ? 'If you leave, the next player in join order will become the host.'
                    : 'If you leave, your name will be removed from the lobby.'}
                onOpenChange={(open) => {
                    setConfirmingLeave(open)
                    if (!open) blockedNavigation?.reset()
                }}
                onLeave={leave}
            />
        </PartyShell>
    )
}
