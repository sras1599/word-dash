import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import type { Card } from '../../../lib/gameTypes'
import { soundEngine } from '../../../lib/sound'

export function useDiscardWarning(card: Card | null, remainingMs: number, pileTopId?: string) {
    const table = useRef<HTMLElement>(null)
    const origin = useRef<{ id: string; rect: DOMRect } | null>(null)
    const lastTick = useRef<string | null>(null)
    const warning = remainingMs <= 10_000 ? card : null
    const seconds = Math.ceil(remainingMs / 1000)
    const stage = !warning ? undefined : seconds <= 2 ? 'critical' : seconds <= 5 ? 'urgent' : 'warning'

    useEffect(() => {
        if (!warning || seconds > 3 || seconds <= 0) {
            lastTick.current = null
            return
        }
        const tick = `${warning.id}:${seconds}`
        if (lastTick.current !== tick && !document.hidden) soundEngine.playDiscardTick()
        lastTick.current = tick
    }, [warning, seconds])

    // Remember the last position before the server removes the card from the hand or board.
    useLayoutEffect(() => {
        const root = table.current
        const source = origin.current
        origin.current = null
        if (!root || (!warning && !source) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        if (warning) {
            const art = root.querySelector('.card--will-auto-discard .card__art')
            if (art) origin.current = { id: warning.id, rect: art.getBoundingClientRect() }
            return
        }
        if (!source || source.id !== pileTopId) return
        const target = root.querySelector('.card-pile--discard .wd-letter-card')
        if (!target) return
        const end = target.getBoundingClientRect()
        const overlay = root.querySelector<HTMLElement>('[data-drag-card-id]')
        const start = overlay?.dataset.dragCardId === source.id ? overlay.getBoundingClientRect() : source.rect
        if (!end.width || !start.width) return
        const dx = start.left + start.width / 2 - end.left - end.width / 2
        const dy = start.top + start.height / 2 - end.top - end.height / 2
        target.animate([
            { transform: `translate(${dx}px, ${dy}px) scale(${start.width / end.width})` },
            { transform: 'none' },
        ], { duration: 240, easing: 'cubic-bezier(.2,.7,.3,1)' })
    })

    const cancelFlight = useCallback(() => {
        origin.current = null
    }, [])

    return { table, stage, warning, cancelFlight }
}
