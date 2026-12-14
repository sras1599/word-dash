import type { ComponentProps } from 'react'
import { cx } from '../../../lib/cx'
import { soundEngine } from '../../../lib/sound'
import { Button } from '../Button'
import './Party.css'

type TactileButtonProps = ComponentProps<typeof Button> & {
    sound?: 'click' | 'flip' | 'silent'
}

export function TactileButton({
    sound = 'click',
    className,
    onClick,
    ...props
}: TactileButtonProps) {
    return (
        <Button
            {...props}
            className={cx('wd-tactile-button', className)}
            onClick={(event) => {
                if (sound === 'click') soundEngine.playClick()
                if (sound === 'flip') soundEngine.playCardFlip()
                onClick?.(event)
            }}
        />
    )
}
