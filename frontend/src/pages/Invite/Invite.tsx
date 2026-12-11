import { useNavigate, useParams } from 'react-router-dom'
import { TactileButton } from '../../components/ui/Party'
import { ApiError } from '../../lib/api'
import { useInviteQuery } from '../../lib/roomQueries'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { HomeLayout } from '../Home/components/HomeLayout'
import { LobbyEntryForm } from '../Home/components/LobbyEntryForm'

export function Invite() {
    useDocumentTitle('Invite')
    const { token = '' } = useParams<{ token: string }>()
    const navigate = useNavigate()
    const invite = useInviteQuery(token)
    const goHome = () => navigate('/')

    if (invite.isPending || invite.isFetching) {
        return (
            <HomeLayout heading="Lobby invite" onHome={goHome}>
                <p role="status">Checking invite…</p>
            </HomeLayout>
        )
    }

    if (invite.data?.phase === 'waiting' && !invite.isError) {
        return (
            <HomeLayout heading="You’re invited to join a room!" onHome={goHome}>
                <LobbyEntryForm key={token} token={token} />
            </HomeLayout>
        )
    }

    let message = 'This room no longer exists.'
    if (invite.isError && !(invite.error instanceof ApiError && invite.error.status === 404)) {
        message = 'Unable to check this invite. Try again later.'
    } else if (invite.data?.phase === 'playing') {
        message = 'A game is already in progress in this room.'
    }

    return (
        <HomeLayout heading="Unable to join" onHome={goHome}>
            <div className="page-home__invite-status">
                <p role="alert">{message}</p>
                <TactileButton onClick={goHome}>Go home</TactileButton>
            </div>
        </HomeLayout>
    )
}
