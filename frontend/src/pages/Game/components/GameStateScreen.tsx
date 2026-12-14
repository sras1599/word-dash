import { BrandLogo } from '../../../components/BrandLogo/BrandLogo'
import { GamePanel, PartyLogo, TactileButton } from '../../../components/ui/Party'

type GameStateScreenProps = {
    title?: string
    copy?: string
    actionLabel?: string
    onAction?: () => void
}

export function GameStateScreen({ title, copy, actionLabel, onAction }: GameStateScreenProps) {
    return (
        <main className="page-game__state-shell">
            {onAction ? <PartyLogo compact onHome={onAction} /> : <BrandLogo className="page-game__state-logo" />}
            {title ? (
                <GamePanel className="page-game__state-panel">
                    <h1 className="page-game__state-title">{title}</h1>
                    {copy && <p className="page-game__state-copy">{copy}</p>}
                    {actionLabel && onAction && (
                        <TactileButton className="page-game__state-btn" onClick={onAction}>
                            {actionLabel}
                        </TactileButton>
                    )}
                </GamePanel>
            ) : (
                <p className="page-game__loading-text" role="status">Connecting…</p>
            )}
        </main>
    )
}
