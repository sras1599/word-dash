import type { ComponentProps } from 'react'
import { cx } from '../../../lib/cx'
import { Panel } from '../Panel'
import './Party.css'

type GamePanelProps = ComponentProps<typeof Panel> & { tone?: 'cream' | 'lilac' }

export function GamePanel({ className, tone = 'cream', ...props }: GamePanelProps) {
    return <Panel {...props} className={cx('wd-game-panel', className)} data-tone={tone} />
}
