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
import { PresetCheck } from './PresetCheck'

type WordLengthSelectorProps = {
    wordLengths: number[]
    difficulty: VariationTab
    onApply: (wordLengths: number[]) => void
}

export function WordLengthSelector({ wordLengths, difficulty, onApply }: WordLengthSelectorProps) {
    const reducedMotion = useReducedMotion()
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

    function getPanelProps(tab: VariationTab): ComponentProps<'section'> {
        return {
            id: `page-lobby-lengths-${tab}`,
            role: 'tabpanel',
            'aria-labelledby': `page-lobby-tab-${tab}`,
            hidden: activeTab !== tab,
        }
    }

    return (
        <>
            <div className="page-lobby__preset-tabs" role="tablist" aria-labelledby="page-lobby-settings">
                {VARIATION_TABS.map((tab, index) => {
                    const isOpen = tab === activeTab
                    const showCurrent = tab === difficulty && !isOpen

                    return (
                        <button
                            key={tab}
                            id={`page-lobby-tab-${tab}`}
                            type="button"
                            role="tab"
                            aria-controls={`page-lobby-lengths-${tab}`}
                            aria-selected={isOpen}
                            aria-label={showCurrent ? `${tab}, current room difficulty` : undefined}
                            tabIndex={isOpen ? 0 : -1}
                            onClick={() => selectTab(tab)}
                            onKeyDown={(event) => handleTabKey(event, index)}
                        >
                            <span className="page-lobby__preset-tab-label" data-current={showCurrent || undefined}>
                                {tab}
                            </span>
                        </button>
                    )
                })}
            </div>
            <div className="page-lobby__presets">
                {VARIATION_PRESET_GROUPS.map(({ difficulty: group, presets }) => (
                    <section key={group} data-difficulty={group} {...getPanelProps(group)}>
                        {presets.map((preset) => {
                            const selected = areWordLengthsEqual(wordLengths, preset.wordLengths)
                            return (
                                <m.button
                                    key={preset.label}
                                    className="page-lobby__preset-card"
                                    type="button"
                                    aria-label={`${group}: ${preset.label}`}
                                    aria-pressed={selected}
                                    whileHover={reducedMotion ? undefined : { rotate: -0.5, y: -3 }}
                                    whileTap={reducedMotion ? undefined : { y: 2 }}
                                    transition={{ type: 'spring', stiffness: 455, damping: 24 }}
                                    onClick={() => {
                                        soundEngine.playClick()
                                        onApply(preset.wordLengths)
                                    }}
                                >
                                    <span className="page-lobby__preset-board" aria-hidden="true">
                                        {preset.wordLengths.map((length, rowIndex) => (
                                            <span className="page-lobby__preset-board-row" key={rowIndex}>
                                                {Array.from({ length }, (_, tileIndex) => (
                                                    <span className="page-lobby__preset-board-tile" key={tileIndex} />
                                                ))}
                                            </span>
                                        ))}
                                    </span>
                                    <span>{preset.wordLengths.join(' · ')}</span>
                                    {selected && <PresetCheck />}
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
