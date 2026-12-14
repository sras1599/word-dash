import { PartyLogo, TactileButton } from '../../../components/ui/Party'

type LobbyStateScreenProps = {
    pageStatus: 'connecting' | 'ready' | 'room-not-found' | 'connection-error'
    onHome: () => void
}

export function LobbyStateScreen({ pageStatus, onHome }: LobbyStateScreenProps) {
    const isRoomNotFound = pageStatus === 'room-not-found'
    const isConnectionError = pageStatus === 'connection-error'

    return (
        <main className="page-lobby__loading-shell">
            <PartyLogo compact onHome={onHome} />
            {isRoomNotFound || isConnectionError ? (
                <div className="page-lobby__error" role="alert">
                    <h2 className="page-lobby__error-title">
                        {isRoomNotFound ? 'Room not found' : 'Unable to connect'}
                    </h2>
                    <p className="page-lobby__error-message">
                        {isRoomNotFound
                            ? 'This room no longer exists. Go back home to create or join another game.'
                            : 'We could not reach the server. Please try again from the home page.'}
                    </p>
                    <TactileButton onClick={onHome}>
                        Go to home
                    </TactileButton>
                </div>
            ) : (
                <p className="page-lobby__loading-text" role="status">Connecting…</p>
            )}
        </main>
    )
}
