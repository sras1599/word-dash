import { useCallback, useEffect, useState } from 'react'
import {
    getTurnTimerUrgencyMs,
    reconcileTurnTimerAnchor,
    remainingFromAnchor,
    type TurnDeadlineMeta,
    type TurnTimerAnchor,
} from '../../../lib/turnTimer'

export function useGameClock(running: boolean) {
    const [anchor, setAnchor] = useState<TurnTimerAnchor | null>(null)
    const [repaintAtMs, setRepaintAtMs] = useState(() => performance.now())

    const reconcileClock = useCallback((meta?: TurnDeadlineMeta, reset = false) => {
        if (!meta) return

        const receivedAtMs = performance.now()
        setAnchor((current) => reconcileTurnTimerAnchor(reset ? null : current, meta, receivedAtMs))
        setRepaintAtMs(receivedAtMs)
    }, [])

    useEffect(() => {
        if (!running || !anchor) return

        const turnAnchor = anchor
        let timeout: number | undefined

        function schedule(now: number) {
            const remaining = remainingFromAnchor(turnAnchor, now)
            if (remaining <= 0) return

            // The display rounds down. Repaint just after the next whole-second boundary.
            const untilNextSecond = remaining % 1000 + 1
            const urgentAt = getTurnTimerUrgencyMs(turnAnchor.durationMs)
            const untilUrgent = remaining > urgentAt ? remaining - urgentAt : Infinity
            const wait = Math.min(untilNextSecond, untilUrgent, remaining)
            timeout = window.setTimeout(repaint, Math.max(1, Math.ceil(wait)))
        }

        function repaint() {
            if (document.hidden) return
            const now = performance.now()
            setRepaintAtMs(now)
            schedule(now)
        }

        function handleVisibilityChange() {
            window.clearTimeout(timeout)
            repaint()
        }

        if (!document.hidden) schedule(performance.now())
        document.addEventListener('visibilitychange', handleVisibilityChange)
        return () => {
            window.clearTimeout(timeout)
            document.removeEventListener('visibilitychange', handleVisibilityChange)
        }
    }, [running, anchor])

    return {
        reconcileClock,
        timeRemainingMs: remainingFromAnchor(anchor, repaintAtMs),
        turnDurationMs: anchor?.durationMs ?? 0,
    }
}
