import { useCallback, useEffect, useRef, useState } from 'react'
import { useHref, useNavigate, useParams } from 'react-router-dom'
import { PageShell, type FloatingLetter } from '../../components/PageShell/PageShell'
import { session } from '../../lib/session'
import { turnDurationSchema } from '../../lib/schemas'
import { useDocumentTitle } from '../../lib/useDocumentTitle'
import { toVariation } from '../../lib/variation'
import {
    sanitizeNumericInput,
    stepTurnDurationMs,
    type TurnDurationFields,
    turnDurationFieldsToMs,
    turnDurationMsToFields,
} from '../../lib/turnTimer'
import { LobbyLayout } from './components/LobbyLayout'
import { LobbyStateScreen } from './components/LobbyStateScreen'
import { useLobbyRoom } from './hooks/useLobbyRoom'
import './Lobby.css'

const MAX_PLAYERS = 4
const COPY_STATUS_RESET_MS = 1800

const FLOATING_LETTERS: FloatingLetter[] = [
    { key: 'w', letter: 'W', className: 'page-lobby__floating-letter--w' },
    { key: 'd', letter: 'D', className: 'page-lobby__floating-letter--d' },
    { key: 'a', letter: 'A', className: 'page-lobby__floating-letter--a' },
    { key: 's', letter: 'S', className: 'page-lobby__floating-letter--s' },
    { key: 'h', letter: 'H', className: 'page-lobby__floating-letter--h' },
]

export function Lobby() {
    const { roomCode } = useParams<{ roomCode: string }>()
    const navigate = useNavigate()
    const homeHref = useHref('/')
    const localPlayerId = session.getPlayerId() ?? ''
    const { lobby, pageStatus, startGame, updateSettings } = useLobbyRoom(roomCode, localPlayerId)
    useDocumentTitle('Lobby')

    const [turnDurationDraft, setTurnDurationDraft] = useState<TurnDurationFields | null>(null)
    const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>('idle')
    const copyStatusTimerRef = useRef<number | null>(null)

    const handleInviteDialogChange = useCallback((open: boolean) => {
        if (!open) setCopyStatus('idle')
    }, [])

    const isHost = lobby !== null && lobby.hostPlayerId === localPlayerId
    const canStart = lobby !== null && lobby.players.length >= 2
    const turnDurationFields = turnDurationDraft ?? turnDurationMsToFields(lobby?.turnDurationMs ?? 90_000)

    useEffect(() => {
        return () => {
            if (copyStatusTimerRef.current !== null) {
                window.clearTimeout(copyStatusTimerRef.current)
            }
        }
    }, [])

    function scheduleCopyStatusReset() {
        if (copyStatusTimerRef.current !== null) {
            window.clearTimeout(copyStatusTimerRef.current)
        }
        copyStatusTimerRef.current = window.setTimeout(() => {
            setCopyStatus('idle')
            copyStatusTimerRef.current = null
        }, COPY_STATUS_RESET_MS)
    }

    function handleWordLengthsChange(wordLengths: number[]) {
        if (!lobby) return

        const variation = toVariation(wordLengths)
        const turnDurationResult = turnDurationSchema.safeParse(turnDurationFields)
        updateSettings({
            variation,
            turnDurationMs: (turnDurationResult.success
                ? turnDurationResult.data
                : turnDurationFieldsToMs(turnDurationFields.minutes, turnDurationFields.seconds) / 1_000) * 1_000,
        })
    }

    function handleTurnLengthBlur() {
        if (!lobby) return

        const turnDurationResult = turnDurationSchema.safeParse(turnDurationFields)
        const turnDurationMs = (turnDurationResult.success
            ? turnDurationResult.data
            : turnDurationFieldsToMs(turnDurationFields.minutes, turnDurationFields.seconds) / 1_000) * 1_000

        setTurnDurationDraft(null)
        updateSettings({
            variation: lobby.variation,
            turnDurationMs,
        })
    }

    function handleTimerStep(deltaSeconds: number) {
        if (!lobby || !isHost) return

        const nextTurnDurationMs = stepTurnDurationMs(lobby.turnDurationMs, deltaSeconds)

        setTurnDurationDraft(null)
        updateSettings({
            variation: lobby.variation,
            turnDurationMs: nextTurnDurationMs,
        })
    }

    async function handleInvite() {
        if (copyStatusTimerRef.current !== null) {
            window.clearTimeout(copyStatusTimerRef.current)
            copyStatusTimerRef.current = null
        }

        try {
            await navigator.clipboard.writeText(inviteUrl.href)
        } catch {
            setCopyStatus('failed')
            return
        }

        setCopyStatus('copied')
        scheduleCopyStatusReset()
    }

    function goHome() {
        navigate('/')
    }

    if (pageStatus !== 'ready' || !lobby) {
        return (
            <PageShell
                pageClassName="page-lobby"
                modifierClassName="page-lobby--loading"
                floatingBgClassName="page-lobby__floating-bg"
                floatingLetterClassName="page-lobby__floating-letter"
                floatingLetters={FLOATING_LETTERS}
            >
                <LobbyStateScreen pageStatus={pageStatus} onHome={goHome} />
            </PageShell>
        )
    }

    const inviteUrl = new URL(homeHref, window.location.href)
    inviteUrl.searchParams.set('room', lobby.roomCode)

    return (
        <PageShell
            pageClassName="page-lobby"
            floatingBgClassName="page-lobby__floating-bg"
            floatingLetterClassName="page-lobby__floating-letter"
            floatingLetters={FLOATING_LETTERS}
        >
            <LobbyLayout
                room={{
                    inviteUrl: inviteUrl.href,
                    onInvite: handleInvite,
                    onInviteDialogChange: handleInviteDialogChange,
                    copyStatus,
                }}
                settings={{
                    isHost,
                    canStart,
                    variation: lobby.variation,
                    turnMinutes: turnDurationFields.minutes,
                    turnSeconds: turnDurationFields.seconds,
                    onWordLengthsChange: handleWordLengthsChange,
                    onTurnMinutesChange: (value) =>
                        setTurnDurationDraft({
                            minutes: sanitizeNumericInput(value),
                            seconds: turnDurationFields.seconds,
                        }),
                    onTurnSecondsChange: (value) =>
                        setTurnDurationDraft({
                            minutes: turnDurationFields.minutes,
                            seconds: sanitizeNumericInput(value),
                        }),
                    onTurnLengthBlur: handleTurnLengthBlur,
                    onTimerStep: handleTimerStep,
                    onStart: startGame,
                }}
                roster={{
                    players: lobby.players,
                    hostPlayerId: lobby.hostPlayerId,
                    localPlayerId,
                    maxPlayers: MAX_PLAYERS,
                }}
            />
        </PageShell>
    )
}
