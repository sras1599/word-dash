import { soundEngine } from '../../../lib/sound'
import { BrandLogo } from '../../BrandLogo/BrandLogo'

export function PartyLogo({ compact = false, onHome }: { compact?: boolean; onHome?: () => void }) {
    if (!onHome) {
        return (
            <h1 className="wd-party-logo" data-compact={compact || undefined}>
                <BrandLogo />
            </h1>
        )
    }

    return (
        <div className="wd-party-logo" data-compact={compact || undefined}>
            <button
                type="button"
                aria-label="Return home"
                onClick={() => {
                    soundEngine.playCardFlip()
                    onHome()
                }}
            >
                <BrandLogo decorative />
            </button>
        </div>
    )
}
