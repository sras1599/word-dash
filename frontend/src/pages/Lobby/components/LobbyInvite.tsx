import confetti from 'canvas-confetti'
import { Link2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useHref } from 'react-router-dom'
import { Icon } from '../../../components/Icon/Icon'
import { Dialog, TextInput } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'
import { soundEngine } from '../../../lib/sound'
import { LobbyInviteContext, useLobbyInvite, type InviteSource } from './lobbyInviteContext'

const COPY_FEEDBACK_MS = 2000

type CopyStatus = { state: 'idle' | 'failed' } | { state: 'copied'; source: InviteSource }

export function LobbyInviteProvider({ roomCode, children }: { roomCode: string; children: ReactNode }) {
    const homeHref = useHref('/')
    const [copyStatus, setCopyStatus] = useState<CopyStatus>({ state: 'idle' })
    const resetTimer = useRef<number | undefined>(undefined)
    const copyRequest = useRef<symbol | null>(null)
    const inviteUrl = new URL(homeHref, window.location.href)
    inviteUrl.searchParams.set('room', roomCode)
    const copiedSource = copyStatus.state === 'copied' ? copyStatus.source : null

    useEffect(() => {
        return () => {
            copyRequest.current = null
            window.clearTimeout(resetTimer.current)
        }
    }, [])

    const closeDialog = useCallback((open: boolean) => {
        if (!open) setCopyStatus({ state: 'idle' })
    }, [])

    async function copyInvite(button: HTMLButtonElement, source: InviteSource) {
        const request = Symbol()
        copyRequest.current = request
        window.clearTimeout(resetTimer.current)

        try {
            await navigator.clipboard.writeText(inviteUrl.href)
        } catch {
            if (request === copyRequest.current) setCopyStatus({ state: 'failed' })
            return
        }

        if (request !== copyRequest.current) return
        setCopyStatus({ state: 'copied', source })
        resetTimer.current = window.setTimeout(() => setCopyStatus({ state: 'idle' }), COPY_FEEDBACK_MS)
        soundEngine.playSuccess()
        const rect = button.getBoundingClientRect()
        void confetti({
            origin: {
                x: (rect.left + rect.width / 2) / window.innerWidth,
                y: (rect.top + rect.height / 2) / window.innerHeight,
            },
            particleCount: 22,
            spread: 68,
            startVelocity: 22,
            scalar: 0.72,
            ticks: 48,
            colors: ['#5b3fd6', '#ff7a3d', '#ffc83d', '#2ec4b6'],
            disableForReducedMotion: true,
        })
    }

    return (
        <LobbyInviteContext.Provider value={{ copiedSource, copyInvite }}>
            {children}
            <p className="wd-sr-only" role="status">
                {copiedSource !== null && 'Invite link copied.'}
            </p>
            <Dialog
                open={copyStatus.state === 'failed'}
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
        </LobbyInviteContext.Provider>
    )
}

export function LobbyInvite() {
    const { copiedSource, copyInvite } = useLobbyInvite()
    const inviteCopied = copiedSource === 'footer'

    return (
        <TactileButton
            variant="accent"
            className="page-lobby__invite-button"
            size="lg"
            aria-label="Copy invite link"
            data-copied={inviteCopied || undefined}
            leadingIcon={inviteCopied ? <Icon name="check" /> : <Link2 aria-hidden="true" />}
            onClick={(event) => copyInvite(event.currentTarget, 'footer')}
        >
            <span className="page-lobby__invite-label" aria-hidden="true">
                <span className="page-lobby__invite-ready">Invite</span>
                <span className="page-lobby__invite-copied">Copied!</span>
            </span>
        </TactileButton>
    )
}
