import { PartyLogo, SoundToggle, TactileButton } from '../../../components/ui/Party'

type GameTopBarProps = {
    playing?: boolean
    onHome: () => void
}

export function GameTopBar({ onHome, playing }: GameTopBarProps) {
    return (
        <header className="page-game__nav">
            <PartyLogo compact onHome={onHome} />
            {playing && <TactileButton size="sm" variant="ghost" onClick={onHome}>Leave game</TactileButton>}
            <SoundToggle />
        </header>
    )
}
