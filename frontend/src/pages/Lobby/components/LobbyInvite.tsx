import { Link2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useHref } from 'react-router-dom'
import { Icon } from '../../../components/Icon/Icon'
import { Button, Dialog, TextInput } from '../../../components/ui'

const COPY_FEEDBACK_MS = 1800

export function LobbyInvite({ roomCode }: { roomCode: string }) {
    const homeHref = useHref('/')
    const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
    const resetTimer = useRef<number | undefined>(undefined)
    const copyRequest = useRef(0)
    const inviteUrl = new URL(homeHref, window.location.href)
    inviteUrl.searchParams.set('room', roomCode)
    const inviteCopied = copyStatus === 'copied'

    useEffect(() => {
        return () => {
            copyRequest.current++
            window.clearTimeout(resetTimer.current)
        }
    }, [])

    const closeDialog = useCallback((open: boolean) => {
        if (!open) setCopyStatus('idle')
    }, [])

    async function copyInvite() {
        const request = ++copyRequest.current
        window.clearTimeout(resetTimer.current)

        try {
            await navigator.clipboard.writeText(inviteUrl.href)
        } catch {
            if (request === copyRequest.current) setCopyStatus('failed')
            return
        }

        if (request !== copyRequest.current) return
        setCopyStatus('copied')
        resetTimer.current = window.setTimeout(() => setCopyStatus('idle'), COPY_FEEDBACK_MS)
    }

    return (
        <>
            <Button
                className="page-lobby__invite-button"
                size="lg"
                aria-label="Copy invite link"
                data-copied={inviteCopied || undefined}
                leadingIcon={inviteCopied ? <Icon name="check" /> : <Link2 aria-hidden="true" />}
                onClick={copyInvite}
            >
                <span className="page-lobby__invite-label" aria-hidden="true">
                    <span className="page-lobby__invite-ready">Invite</span>
                    <span className="page-lobby__invite-copied">Copied!</span>
                </span>
            </Button>
            <p className="wd-sr-only" role="status">
                {inviteCopied && 'Invite link copied.'}
            </p>
            <Dialog
                open={copyStatus === 'failed'}
                onOpenChange={closeDialog}
                title="Invite link"
                description="Select and copy the link to share it."
            >
                <TextInput
                    aria-label="Invite link"
                    value={inviteUrl.href}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                />
            </Dialog>
        </>
    )
}
