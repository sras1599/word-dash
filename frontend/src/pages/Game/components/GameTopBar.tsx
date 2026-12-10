import { PartyLogo, SoundToggle } from '../../../components/ui/Party'

type GameTopBarProps = {
    onHome: () => void
}

export function GameTopBar({ onHome }: GameTopBarProps) {
    return (
        <header className="page-game__nav">
            <PartyLogo compact onHome={onHome} />
            <SoundToggle />
        </header>
    )
}
