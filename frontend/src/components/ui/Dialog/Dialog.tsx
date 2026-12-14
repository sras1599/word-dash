import { X } from 'lucide-react'
import { type ReactNode, useEffect, useId, useRef } from 'react'

import { cx } from '../../../lib/cx'
import { IconButton } from '../IconButton'
import { Panel } from '../Panel'
import './Dialog.css'

type DialogProps = {
    className?: string
    open: boolean
    title: ReactNode
    description?: ReactNode
    children?: ReactNode
    footer?: ReactNode
    closeLabel?: string
    onOpenChange: (open: boolean) => void
}

export function Dialog({
    className,
    open,
    title,
    description,
    children,
    footer,
    closeLabel = 'Close dialog',
    onOpenChange,
}: DialogProps) {
    const panelRef = useRef<HTMLDivElement>(null)
    const titleId = useId()
    const descriptionId = useId()

    useEffect(() => {
        if (!open) {
            return
        }

        const previousActiveElement = document.activeElement instanceof HTMLElement ? document.activeElement : null
        panelRef.current?.focus()

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onOpenChange(false)
                return
            }
            const panel = panelRef.current
            if (event.key !== 'Tab' || !panel) return
            const focusable = Array.from(panel.querySelectorAll<HTMLElement>(
                'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]',
            )).filter((element) => element.tabIndex >= 0 && element.getClientRects().length > 0)
            const first = focusable[0]
            const last = focusable.at(-1)
            if (!first || !last) return
            const active = document.activeElement
            if (event.shiftKey && (active === first || active === panel)) {
                event.preventDefault()
                last?.focus()
            } else if (!event.shiftKey && active === last) {
                event.preventDefault()
                first?.focus()
            }
        }

        document.addEventListener('keydown', handleKeyDown)

        return () => {
            document.removeEventListener('keydown', handleKeyDown)
            previousActiveElement?.focus()
        }
    }, [onOpenChange, open])

    if (!open) {
        return null
    }

    return (
        <div className={cx('wd-dialog', className)} role="presentation" onMouseDown={() => onOpenChange(false)}>
            <Panel
                className="wd-dialog__panel"
                elevation="elevated"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                tabIndex={-1}
                ref={panelRef}
                onMouseDown={(event) => event.stopPropagation()}
            >
                <div className="wd-dialog__header">
                    <div className="wd-dialog__heading">
                        <h2 className="wd-dialog__title" id={titleId}>
                            {title}
                        </h2>
                        {description && (
                            <p className="wd-dialog__description" id={descriptionId}>
                                {description}
                            </p>
                        )}
                    </div>
                    <IconButton variant="secondary" label={closeLabel} icon={<X aria-hidden="true" />} onClick={() => onOpenChange(false)} />
                </div>
                {children && <div className="wd-dialog__body">{children}</div>}
                {footer && <div className="wd-dialog__footer">{footer}</div>}
            </Panel>
        </div>
    )
}
