import { Dialog } from '../Dialog'
import { TactileButton } from './TactileButton'

type LeaveDialogProps = {
    open: boolean
    title: string
    description: string
    onOpenChange: (open: boolean) => void
    onLeave: () => void
}

export function LeaveDialog({ open, title, description, onOpenChange, onLeave }: LeaveDialogProps) {
    return (
        <Dialog
            open={open}
            title={title}
            description={description}
            onOpenChange={onOpenChange}
            footer={
                <>
                    <TactileButton variant="ghost" onClick={() => onOpenChange(false)}>Cancel</TactileButton>
                    <TactileButton onClick={onLeave}>Leave</TactileButton>
                </>
            }
        />
    )
}
