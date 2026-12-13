import { useLayoutEffect, useRef } from 'react'
import { LetterCard } from './LetterCard'

const tones = ['cream', 'lilac', 'orange', 'gold', 'mint'] as const
const layers = [
    { scale: 0.46, opacity: 0.1, speed: 6 },
    { scale: 0.7, opacity: 0.17, speed: 11 },
    { scale: 1, opacity: 0.23, speed: 17 },
]

// Spread each additional card across the viewport as the screen gets wider.
const cards = Array.from({ length: 30 }, (_, index) => ({
    letter: String.fromCharCode(65 + (index * 11 + 22) % 26),
    tone: tones[index % tones.length],
    depth: index % layers.length,
    x: (0.09 + index * 0.754877666) % 1,
    y: (0.14 + index * 0.569840291) % 1,
    angle: (index * 37) % 60 - 30,
    heading: index * 2.4,
    spin: (index % 2 ? -1 : 1) * (1 + index % 7 * 0.35),
}))

// The routes mount separate shells. Keep only motion data between mounts.
function createField() {
    return cards.map(card => ({ ...card, vx: 0, vy: 0, phase: card.heading }))
}
let previousField: ReturnType<typeof createField> | undefined

function visibleCount(width: number) {
    if (width < 640) return 8 + Math.floor(width / 220)
    if (width < 1024) return 12 + Math.floor((width - 640) / 80)
    return Math.min(30, 18 + Math.floor((width - 1024) / 135))
}

export function LetterField({ drift }: { drift: 'normal' | 'slow' }) {
    const container = useRef<HTMLDivElement>(null)

    useLayoutEffect(() => {
        const root = container.current!
        const elements = root.querySelectorAll('svg')
        const field = previousField ?? createField()
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
        let pointer: { x: number; y: number } | undefined
        let width = 0
        let height = 0
        let count = 0
        let size = 0
        let frame = 0
        let lastTime = 0

        function draw(dt: number) {
            const step = dt * (drift === 'slow' ? 0.75 : 1)
            for (let i = 0; i < count; i++) {
                const card = field[i]
                const layer = layers[card.depth]
                const margin = size * layer.scale * 0.85
                const spanX = width + margin * 2
                const spanY = height + margin * 2
                let x = card.x * spanX - margin
                let y = card.y * spanY - margin

                if (pointer) {
                    const dx = x - pointer.x
                    const dy = y - pointer.y
                    const distance = Math.max(1, Math.hypot(dx, dy))
                    const push = 240 * Math.max(0, 1 - distance / 160) ** 2
                    card.vx += dx / distance * push * dt
                    card.vy += dy / distance * push * dt
                }
                card.vx *= Math.exp(-3 * dt)
                card.vy *= Math.exp(-3 * dt)
                card.phase += step * (0.25 + i % 5 * 0.04)
                const direction = card.heading + Math.sin(card.phase) * 0.65
                card.angle += card.spin * step
                x += (Math.cos(direction) * layer.speed + card.vx) * step
                y += (Math.sin(direction) * layer.speed + card.vy) * step

                // Wrap only after the entire rotated card has left the screen.
                card.x = ((x + margin + spanX) % spanX) / spanX
                card.y = ((y + margin + spanY) % spanY) / spanY
                elements[i].style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) rotate(${card.angle}deg)`
            }
        }

        function resize() {
            width = root.clientWidth
            height = root.clientHeight
            count = visibleCount(width)
            size = Math.max(56, Math.min(128, width * 0.09))
            elements.forEach((element, i) => {
                element.style.display = i < count ? 'block' : 'none'
                element.style.width = `${size * layers[field[i].depth].scale}px`
            })
            draw(0)
        }

        function animate(now: number) {
            draw(Math.min(0.05, (now - lastTime) / 1000))
            lastTime = now
            frame = requestAnimationFrame(animate)
        }

        function clearPointer() {
            pointer = undefined
        }

        function trackPointer(event: PointerEvent) {
            if (event.pointerType === 'mouse') pointer = { x: event.clientX, y: event.clientY }
        }

        function updateMotion() {
            cancelAnimationFrame(frame)
            clearPointer()
            if (reduced.matches || document.hidden) return
            lastTime = performance.now()
            frame = requestAnimationFrame(animate)
        }

        resize()
        updateMotion()
        window.addEventListener('resize', resize)
        window.addEventListener('pointermove', trackPointer)
        document.documentElement.addEventListener('pointerleave', clearPointer)
        window.addEventListener('blur', clearPointer)
        document.addEventListener('visibilitychange', updateMotion)
        reduced.addEventListener('change', updateMotion)
        return () => {
            previousField = field
            cancelAnimationFrame(frame)
            window.removeEventListener('resize', resize)
            window.removeEventListener('pointermove', trackPointer)
            document.documentElement.removeEventListener('pointerleave', clearPointer)
            window.removeEventListener('blur', clearPointer)
            document.removeEventListener('visibilitychange', updateMotion)
            reduced.removeEventListener('change', updateMotion)
        }
    }, [drift])

    return (
        <div ref={container} className="wd-party-field" aria-hidden="true">
            {cards.map(({ letter, tone, depth }, index) => (
                <LetterCard
                    key={index}
                    letter={letter}
                    tone={tone}
                    style={{ opacity: layers[depth].opacity, zIndex: depth }}
                />
            ))}
        </div>
    )
}
