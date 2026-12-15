import { Volume2, VolumeX } from 'lucide-react'
import { useEffect, useSyncExternalStore } from 'react'
import { soundEngine } from '../../../lib/sound'
import { TactileButton } from './TactileButton'

export function SoundToggle({ variant = 'ghost' }: { variant?: 'ghost' | 'quiet' }) {
    const muted = useSyncExternalStore(soundEngine.subscribe, soundEngine.getMuted)

    useEffect(() => {
        const unlock = () => soundEngine.unlock()
        window.addEventListener('pointerup', unlock, { once: true })
        window.addEventListener('keydown', unlock, { once: true })
        return () => {
            window.removeEventListener('pointerup', unlock)
            window.removeEventListener('keydown', unlock)
        }
    }, [])

    return (
        <TactileButton
            className="wd-party-sound"
            variant={variant}
            sound="silent"
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            onClick={() => {
                soundEngine.setMuted(!muted)
                if (muted) soundEngine.playToggle()
            }}
        >
            {muted ? <VolumeX aria-hidden="true" /> : <Volume2 aria-hidden="true" />}
        </TactileButton>
    )
}
