import { useState } from 'react'
import { SegmentedToggle } from '../../components/ui/Party'
import type { RoomMode } from '../../lib/gameTypes'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { HomeLayout } from './components/HomeLayout'
import { LobbyEntryForm } from './components/LobbyEntryForm'
import { ReconnectPrompt } from './components/ReconnectPrompt'

const PLAY_MODES = [
    { value: 'friends', label: 'Friends' },
    { value: 'bot', label: 'VS Computer' },
] as const

const BOT_COUNTS = [
    { value: '1', label: '1' },
    { value: '2', label: '2' },
    { value: '3', label: '3' },
] as const

export function Home() {
    const [mode, setMode] = useState<RoomMode>('friends')
    const [botCount, setBotCount] = useState<'1' | '2' | '3'>('1')
    const [roomEntry] = useState(() => new AbortController())

    useDocumentTitle('Home')

    return (
        <HomeLayout heading="Create a lobby" banner={<ReconnectPrompt roomEntrySignal={roomEntry.signal} />}>
            <SegmentedToggle
                className="wd-segmented-toggle--no-focus-indicator"
                label="Game mode"
                options={PLAY_MODES}
                value={mode}
                onChange={setMode}
            />
            <LobbyEntryForm
                options={mode === 'bot' ? { mode, botCount: Number(botCount) } : { mode }}
                onEntryStart={() => roomEntry.abort()}
            >
                <div className="page-home__bot-count" data-inactive={mode === 'friends' || undefined}>
                    <span aria-hidden="true">Opponents</span>
                    <SegmentedToggle
                        label="Number of opponents"
                        options={BOT_COUNTS}
                        value={botCount}
                        onChange={setBotCount}
                    />
                </div>
            </LobbyEntryForm>
        </HomeLayout>
    )
}
