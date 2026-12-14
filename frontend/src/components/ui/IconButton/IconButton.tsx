import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { cx } from '../../../lib/cx'
import { Button, type ButtonSize, type ButtonVariant } from '../Button'
import './IconButton.css'

type IconButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> & {
    pending?: boolean
    label: string
    icon: ReactNode
    variant?: ButtonVariant
    size?: ButtonSize
}

export function IconButton({
    label,
    icon,
    variant = 'ghost',
    size = 'md',
    className,
    type = 'button',
    ...props
}: IconButtonProps) {
    return (
        <Button
            variant={variant}
            size={size}
            className={cx('wd-icon-button', className)}
            type={type}
            aria-label={label}
            title={props.title ?? label}
            {...props}
        >
            {icon}
        </Button>
    )
}
