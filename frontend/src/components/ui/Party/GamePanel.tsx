import type { ComponentProps } from 'react'
import { cx } from '../../../lib/cx'
import { Panel } from '../Panel'
import './Party.css'

export function GamePanel({ className, ...props }: ComponentProps<typeof Panel>) {
    return <Panel {...props} className={cx('wd-game-panel', className)} />
}
