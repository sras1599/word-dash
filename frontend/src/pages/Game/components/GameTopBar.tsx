import { PartyLogo, SoundToggle, TactileButton } from '../../../components/ui/Party'

type GameTopBarProps = {
    playing?: boolean
    onHome: () => void
}

export function GameTopBar({ onHome, playing }: GameTopBarProps) {
    return (
        <header className="page-game__nav">
            <PartyLogo compact onHome={onHome} />
            <div className="page-game__nav-actions">
                {playing && (
                    <TactileButton className="page-game__leave-button" size="sm" variant="quiet" onClick={onHome}>
                        Leave game
                    </TactileButton>
                )}
                <SoundToggle variant="quiet" />
            </div>
        </header>
    )
}
