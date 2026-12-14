import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { TactileButton } from '../../components/ui/Party'
import { ApiError } from '../../lib/api'
import { GENERIC_INVITE_TEXT, INVITER_QUERY_PARAM, PERSONALIZED_INVITE_SUFFIX } from '../../lib/invite'
import { useInviteQuery } from '../../lib/roomQueries'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { HomeLayout } from '../Home/components/HomeLayout'
import { LobbyEntryForm } from '../Home/components/LobbyEntryForm'

export function Invite() {
    useDocumentTitle('Invite')
    const { token = '' } = useParams<{ token: string }>()
    const [searchParams] = useSearchParams()
    const inviterName = searchParams.get(INVITER_QUERY_PARAM)?.trim()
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
        const heading = inviterName ? (
            <><bdi className="page-home__inviter-name">{inviterName}</bdi>{PERSONALIZED_INVITE_SUFFIX}</>
        ) : GENERIC_INVITE_TEXT

        return (
            <HomeLayout heading={heading} onHome={goHome}>
                <LobbyEntryForm key={token} token={token} />
            </HomeLayout>
        )
    }

    let message = 'This room no longer exists.'
    if (invite.isError && !(invite.error instanceof ApiError && invite.error.status === 404)) {
        message = 'Unable to check this invite. Try again later.'
    } else if (invite.data?.phase === 'playing') {
        message = 'A game is in progress. Try again when the lobby reopens.'
    } else if (invite.data?.phase === 'finished') {
        message = 'The game has ended. Try again when the lobby reopens.'
    }

    return (
        <HomeLayout heading="Unable to join" onHome={goHome}>
            <div className="page-home__invite-status">
                <p role="alert">{message}</p>
                {invite.data && <TactileButton onClick={() => void invite.refetch()}>Retry</TactileButton>}
                <TactileButton variant={invite.data ? 'ghost' : 'primary'} onClick={goHome}>Go home</TactileButton>
            </div>
        </HomeLayout>
    )
}
