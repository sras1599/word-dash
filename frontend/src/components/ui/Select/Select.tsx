import type { SelectHTMLAttributes } from 'react'

import { cx } from '../../../lib/cx'
import '../FormField/FormField.css'
import './Select.css'

type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
    invalid?: boolean
}

export function Select({ invalid = false, className, ...props }: SelectProps) {
    return (
        <select
            className={cx('wd-select', className)}
            aria-invalid={invalid || undefined}
            {...props}
        />
    )
}
