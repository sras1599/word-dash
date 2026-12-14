import { m, useReducedMotion } from 'framer-motion'
import { useState, type ComponentProps, type KeyboardEvent } from 'react'
import { soundEngine } from '../../../lib/sound'
import {
    areWordLengthsEqual,
    VARIATION_PRESET_GROUPS,
    VARIATION_TABS,
    type VariationTab,
} from '../../../lib/variation'
import { CustomWordLengths } from './CustomWordLengths'
import { PresetArt } from './PresetArt'

type WordLengthSelectorProps = {
    wordLengths: number[]
    difficulty: VariationTab
    isMobile: boolean
    onApply: (wordLengths: number[]) => void
}

export function WordLengthSelector({ wordLengths, difficulty, isMobile, onApply }: WordLengthSelectorProps) {
    const reducedMotion = useReducedMotion()
    const showTabs = isMobile
    const variationKey = wordLengths.join(',')
    const [preview, setPreview] = useState({ variationKey, tab: difficulty })
    const activeTab = preview.variationKey === variationKey ? preview.tab : difficulty

    if (preview.variationKey !== variationKey) {
        setPreview({ variationKey, tab: difficulty })
    }

    function selectTab(tab: VariationTab) {
        setPreview({ variationKey, tab })
    }

    function handleTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
        const count = VARIATION_TABS.length
        let nextIndex: number

        switch (event.key) {
            case 'ArrowLeft':
                nextIndex = (index - 1 + count) % count
                break
            case 'ArrowRight':
                nextIndex = (index + 1) % count
                break
            case 'Home':
                nextIndex = 0
                break
            case 'End':
                nextIndex = count - 1
                break
            default: return
        }

        event.preventDefault()
        const nextTab = VARIATION_TABS[nextIndex]
        selectTab(nextTab)
        document.getElementById(`page-lobby-tab-${nextTab}`)?.focus()
    }

    function getPanelProps(tab: VariationTab): ComponentProps<'section'> | undefined {
        if (!showTabs) return undefined

        return {
            id: `page-lobby-lengths-${tab}`,
            role: 'tabpanel',
            'aria-labelledby': `page-lobby-tab-${tab}`,
            hidden: activeTab !== tab,
        }
    }

    return (
        <>
            {showTabs && (
                <div className="page-lobby__preset-tabs" role="tablist" aria-labelledby="page-lobby-settings">
                    {VARIATION_TABS.map((tab, index) => (
                        <button
                            key={tab}
                            id={`page-lobby-tab-${tab}`}
                            type="button"
                            role="tab"
                            data-difficulty={tab}
                            data-room-variation={(tab === difficulty && tab !== activeTab) || undefined}
                            aria-controls={`page-lobby-lengths-${tab}`}
                            aria-selected={tab === activeTab}
                            aria-label={tab === difficulty && tab !== activeTab ? `${tab}, current room variation` : undefined}
                            tabIndex={tab === activeTab ? 0 : -1}
                            onClick={() => selectTab(tab)}
                            onKeyDown={(event) => handleTabKey(event, index)}
                        >
                            {tab}
                        </button>
                    ))}
                </div>
            )}
            <div className="page-lobby__presets">
                {VARIATION_PRESET_GROUPS.map(({ difficulty: group, presets }) => (
                    <section key={group} data-difficulty={group} aria-label={group} {...getPanelProps(group)}>
                        <h3>{group}</h3>
                        {presets.map((preset) => {
                            const selected = areWordLengthsEqual(wordLengths, preset.wordLengths)
                            return (
                                <m.button
                                    key={preset.label}
                                    className="page-lobby__preset-card"
                                    type="button"
                                    aria-label={`${group}: ${preset.label}`}
                                    aria-pressed={selected}
                                    whileHover={reducedMotion ? undefined : { rotate: -2, y: -3 }}
                                    whileTap={reducedMotion ? undefined : { y: 2 }}
                                    transition={{ type: 'spring', stiffness: 455, damping: 24 }}
                                    onClick={() => {
                                        soundEngine.playClick()
                                        onApply(preset.wordLengths)
                                    }}
                                >
                                    <PresetArt selected={selected} />
                                    <span className="page-lobby__preset-label">{preset.label}</span>
                                </m.button>
                            )
                        })}
                    </section>
                ))}
                <CustomWordLengths
                    wordLengths={wordLengths}
                    onApply={onApply}
                    panelProps={getPanelProps('Custom')}
                />
            </div>
        </>
    )
}
