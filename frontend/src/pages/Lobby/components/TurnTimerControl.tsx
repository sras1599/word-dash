import { m, useAnimationControls, useReducedMotion } from 'framer-motion'
import { useEffect, useRef } from 'react'
import { Icon } from '../../../components/Icon/Icon'
import { TactileButton } from '../../../components/ui/Party'
import { MAX_TURN_MINUTES, MAX_TURN_SECONDS, MIN_TURN_SECONDS } from '../../../lib/turnTimer'

type TurnTimerControlProps = {
    durationMs: number
    minutes: string
    seconds: string
    isHost: boolean
    guestRevision: number
    onMinutesChange: (value: string) => void
    onSecondsChange: (value: string) => void
    onBlur: () => void
    onStep: (deltaSeconds: number) => void
}

export function TurnTimerControl({
    durationMs,
    minutes,
    seconds,
    isHost,
    guestRevision,
    onMinutesChange,
    onSecondsChange,
    onBlur,
    onStep,
}: TurnTimerControlProps) {
    const previousDuration = useRef(durationMs)
    const controls = useAnimationControls()
    const reducedMotion = useReducedMotion()

    useEffect(() => {
        if (previousDuration.current === durationMs) return
        previousDuration.current = durationMs
        if (isHost && !reducedMotion) {
            void controls.start({ y: [4, -4, 0], scale: [0.97, 1.07, 1], transition: { duration: 0.26 } })
        }
    }, [controls, durationMs, isHost, reducedMotion])

    return (
        <section className="page-lobby__timer-card" aria-labelledby="page-lobby-timer-title">
            <div className="page-lobby__timer-copy">
                <span className="page-lobby__timer-icon-wrap"><Icon name="timer" /></span>
                <h2 className="page-lobby__timer-title" id="page-lobby-timer-title">Turn timer</h2>
            </div>

            <div className="page-lobby__timer-controls">
                {isHost && (
                    <TactileButton
                        className="page-lobby__timer-step"
                        size="sm"
                        variant="ghost"
                        disabled={durationMs <= MIN_TURN_SECONDS * 1_000}
                        onClick={() => onStep(-15)}
                        aria-label="Decrease turn time"
                    >
                        <Icon name="minus" />
                    </TactileButton>
                )}
                <m.div className="page-lobby__timer-display" animate={controls}>
                    {isHost ? (
                        <>
                            <label className="wd-sr-only" htmlFor="turn-minutes">Turn length minutes</label>
                            <input
                                id="turn-minutes"
                                className="page-lobby__timer-input page-lobby__timer-input--minutes"
                                type="number"
                                min={0}
                                max={MAX_TURN_MINUTES}
                                value={minutes}
                                onChange={(event) => onMinutesChange(event.target.value)}
                                onBlur={onBlur}
                            />
                            <span aria-hidden="true">:</span>
                            <label className="wd-sr-only" htmlFor="turn-seconds">Turn length seconds</label>
                            <input
                                id="turn-seconds"
                                className="page-lobby__timer-input page-lobby__timer-input--seconds"
                                type="number"
                                min={0}
                                max={59}
                                value={seconds.padStart(2, '0')}
                                onChange={(event) => onSecondsChange(event.target.value)}
                                onBlur={onBlur}
                            />
                        </>
                    ) : (
                        <span className="page-lobby__timer-value" key={guestRevision} data-settings-pulse={guestRevision > 0 || undefined}>
                            <span className="page-lobby__timer-input page-lobby__timer-input--minutes">{minutes}</span>
                            <span>:</span>
                            <span className="page-lobby__timer-input">{seconds.padStart(2, '0')}</span>
                        </span>
                    )}
                </m.div>
                {isHost && (
                    <TactileButton
                        className="page-lobby__timer-step"
                        size="sm"
                        variant="ghost"
                        disabled={durationMs >= MAX_TURN_SECONDS * 1_000}
                        onClick={() => onStep(15)}
                        aria-label="Increase turn time"
                    >
                        <Icon name="plus" />
                    </TactileButton>
                )}
            </div>
        </section>
    )
}
