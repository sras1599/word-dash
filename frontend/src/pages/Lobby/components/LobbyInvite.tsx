import confetti from 'canvas-confetti'
import { confettiColors } from '../../../components/ui/Party/confettiColors'
import { Link2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { Dialog, TextInput } from '../../../components/ui'
import { TactileButton } from '../../../components/ui/Party'
import { GENERIC_INVITE_TEXT, INVITER_QUERY_PARAM, PERSONALIZED_INVITE_SUFFIX } from '../../../lib/invite'
import { soundEngine } from '../../../lib/sound'
import { LobbyInviteContext, useLobbyInvite, type InviteSource } from './lobbyInviteContext'

const COPY_FEEDBACK_MS = 2000

type CopyStatus = { state: 'idle' | 'failed' } | { state: 'copied'; source: InviteSource }

function copyFromPage(message: string, focusTarget: HTMLButtonElement) {
    const field = document.createElement('textarea')
    field.value = message
    field.readOnly = true
    field.style.position = 'fixed'
    field.style.opacity = '0'
    document.body.append(field)
    field.select()
    try {
        return document.execCommand('copy')
    } catch {
        return false
    } finally {
        field.remove()
        if (focusTarget.isConnected) focusTarget.focus({ preventScroll: true })
    }
}

type LobbyInviteProviderProps = {
    inviteToken?: string
    inviterName?: string
    children: ReactNode
}

export function LobbyInviteProvider({ inviteToken, inviterName, children }: LobbyInviteProviderProps) {
    const [copyStatus, setCopyStatus] = useState<CopyStatus>({ state: 'idle' })
    const resetTimer = useRef<number | undefined>(undefined)
    const copyRequest = useRef<symbol | null>(null)
    const name = inviterName?.trim()
    const invitePath = inviteToken ? `/i/${encodeURIComponent(inviteToken)}` : ''
    const inviteQuery = name ? `?${new URLSearchParams({ [INVITER_QUERY_PARAM]: name })}` : ''
    const inviteUrl = invitePath ? `${window.location.origin}${invitePath}${inviteQuery}` : ''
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

    async function shareInvite(button: HTMLButtonElement, source: InviteSource) {
        if (!inviteUrl) return
        const invitation = name ? `${name}${PERSONALIZED_INVITE_SUFFIX}` : GENERIC_INVITE_TEXT
        const message = `${invitation}\n\n${inviteUrl}`
        const request = Symbol()
        copyRequest.current = request
        window.clearTimeout(resetTimer.current)
        setCopyStatus({ state: 'idle' })

        const touch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
        if (touch && typeof navigator.share === 'function') {
            try {
                await navigator.share({ text: message })
                return
            } catch (error) {
                if (error instanceof Error && error.name === 'AbortError') return
            }
        }

        if (request !== copyRequest.current) return
        try {
            await navigator.clipboard.writeText(message)
        } catch {
            if (request !== copyRequest.current) return
            if (!copyFromPage(message, button)) {
                setCopyStatus({ state: 'failed' })
                return
            }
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
            colors: confettiColors('invite'),
            disableForReducedMotion: true,
        })
    }

    return (
        <LobbyInviteContext.Provider value={{ copiedSource, shareInvite, canInvite: !!inviteUrl }}>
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
                    value={inviteUrl}
                    readOnly
                    onFocus={(event) => event.currentTarget.select()}
                />
            </Dialog>
        </LobbyInviteContext.Provider>
    )
}

export function LobbyInvite({ canStart }: { canStart: boolean }) {
    const { copiedSource, shareInvite, canInvite } = useLobbyInvite()
    const inviteCopied = copiedSource === 'footer'

    return (
        <TactileButton
            variant={canStart ? 'ghost' : 'accent'}
            className="page-lobby__invite-button"
            size="lg"
            aria-label="Invite players"
            disabled={!canInvite}
            data-copied={inviteCopied || undefined}
            leadingIcon={inviteCopied ? <Icon name="check" /> : <Link2 aria-hidden="true" />}
            onClick={(event) => shareInvite(event.currentTarget, 'footer')}
        >
            <span className="page-lobby__invite-label" aria-hidden="true">
                <span className="page-lobby__invite-ready">Invite</span>
                <span className="page-lobby__invite-copied">Copied!</span>
            </span>
        </TactileButton>
    )
}
