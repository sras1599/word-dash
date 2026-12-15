import { forwardRef, type HTMLAttributes } from 'react'

import { cx } from '../../../lib/cx'
import './Panel.css'

type PanelDensity = 'compact' | 'comfortable'
type PanelElevation = 'flat' | 'subtle' | 'raised' | 'elevated'

type PanelProps = HTMLAttributes<HTMLDivElement> & {
    tone?: 'cream' | 'lilac'
    density?: PanelDensity
    elevation?: PanelElevation
}

export const Panel = forwardRef<HTMLDivElement, PanelProps>(function Panel(
    {
        tone = 'cream',
        density = 'comfortable',
        elevation = 'raised',
        className,
        children,
        ...props
    },
    ref,
) {
    return (
        <div
            ref={ref}
            data-tone={tone}
            className={cx(
                'wd-panel',
                `wd-panel--${density}`,
                elevation !== 'raised' && `wd-panel--${elevation}`,
                className,
            )}
            {...props}
        >
            {children}
        </div>
    )
})

export type { PanelDensity, PanelElevation }
