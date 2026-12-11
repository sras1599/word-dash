import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { HomeLayout } from './components/HomeLayout'
import { LobbyEntryForm } from './components/LobbyEntryForm'
import { ReconnectPrompt } from './components/ReconnectPrompt'

export function Home() {
    useDocumentTitle('Home')

    return (
        <HomeLayout heading="Play with friends" dialog={<ReconnectPrompt />}>
            <LobbyEntryForm />
        </HomeLayout>
    )
}
