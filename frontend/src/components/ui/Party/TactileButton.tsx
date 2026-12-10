import type { ComponentProps } from 'react'
import { cx } from '../../../lib/cx'
import { soundEngine } from '../../../lib/sound'
import { Button } from '../Button'
import './Party.css'

type TactileButtonProps = Omit<ComponentProps<typeof Button>, 'variant'> & {
    variant?: 'primary' | 'accent' | 'success' | 'ghost' | 'disabled'
    sound?: 'click' | 'flip' | 'silent'
}

export function TactileButton({
    variant = 'primary',
    sound = 'click',
    className,
    disabled,
    onClick,
    ...props
}: TactileButtonProps) {
    return (
        <Button
            {...props}
            className={cx('wd-tactile-button', className)}
            data-variant={variant}
            disabled={disabled || variant === 'disabled'}
            onClick={(event) => {
                if (sound === 'click') soundEngine.playClick()
                if (sound === 'flip') soundEngine.playCardFlip()
                onClick?.(event)
            }}
        />
    )
}
