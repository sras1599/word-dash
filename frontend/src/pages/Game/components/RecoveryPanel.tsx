import { duration } from '../../../lib/turnTimer'
import { GamePanel, TactileButton } from '../../../components/ui/Party'

type Props = {
    notice?: string
    lost: boolean
    estimate?: number
    missing: { id: string; name: string; countdown?: string }[]
    retry: () => void
    leave?: () => void
}

export function RecoveryPanel({ notice, lost, estimate, missing, retry, leave }: Props) {
    return (
        <div className="page-game__overlay page-game__recovery" role="dialog" aria-modal="true" aria-label={lost ? 'Connection lost' : 'Game paused'}>
            <GamePanel className="page-game__overlay-card">
                <h2 className="page-game__overlay-heading">{lost ? 'Connection lost' : 'Game paused'}</h2>
                {lost ? <>
                    <p role="status">Trying to reconnect…</p>
                    {estimate !== undefined && <p>Estimated time left · {duration(estimate)}</p>}
                    <TactileButton onClick={retry}>Retry</TactileButton>
                </> : <>
                    {notice && <p role="status">{notice}</p>}
                    <p>Waiting for players to reconnect. Time until forfeit</p>
                    <ul>{missing.map(p => <li key={p.id}>{p.name} · {p.countdown}</li>)}</ul>
                    <TactileButton variant="ghost" onClick={leave}>Leave game</TactileButton>
                </>}
            </GamePanel>
        </div>
    )
}
