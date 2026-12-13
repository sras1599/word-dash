import type { ReactNode } from 'react'
import { GamePanel, PartyLogo, PartyShell, SoundToggle } from '../../../components/ui/Party'
import { HomeTutorial } from './HomeTutorial'
import '../Home.css'

type HomeLayoutProps = {
    heading: ReactNode
    children: ReactNode
    onHome?: () => void
    banner?: ReactNode
}

export function HomeLayout({ heading, children, onHome, banner }: HomeLayoutProps) {
    return (
        <PartyShell drift="normal" className="page-home" showSoundToggle={!banner}>
            <main className="wd-content-layer page-home__main">
                {banner}
                <header className="page-home__header">
                    {banner && <SoundToggle />}
                    <PartyLogo onHome={onHome} />
                </header>
                <div className="page-home__layout">
                    <GamePanel className="page-home__lobby">
                        <h2>{heading}</h2>
                        <div className="page-home__form-slot">{children}</div>
                    </GamePanel>
                    <HomeTutorial />
                </div>
            </main>
        </PartyShell>
    )
}
