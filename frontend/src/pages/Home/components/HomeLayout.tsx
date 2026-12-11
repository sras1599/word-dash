import type { ReactNode } from 'react'
import { GamePanel, PartyLogo, PartyShell } from '../../../components/ui/Party'
import { HomeTutorial } from './HomeTutorial'
import '../Home.css'

type HomeLayoutProps = {
    heading: ReactNode
    children: ReactNode
    onHome?: () => void
    dialog?: ReactNode
}

export function HomeLayout({ heading, children, onHome, dialog }: HomeLayoutProps) {
    return (
        <PartyShell className="page-home">
            <main className="wd-content-layer page-home__main">
                <header className="page-home__header">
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
            {dialog}
        </PartyShell>
    )
}
