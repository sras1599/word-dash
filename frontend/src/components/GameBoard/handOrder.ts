import type { CardData } from '../Card/Card'

export type SortMode = 'asc' | 'desc' | 'vowels'

export type HandDisplay = {
    cards: CardData[]
    sortMode: SortMode | null
    drawnCardId: string | null
}

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U'])
const SHUFFLE_ATTEMPTS = 4

function compare(a: string, b: string): number {
    return a < b ? -1 : Number(a > b)
}

export function sortHand(cards: CardData[], mode: SortMode): CardData[] {
    return [...cards].sort((a, b) => {
        const aLetter = a.letter.toUpperCase()
        const bLetter = b.letter.toUpperCase()
        if (mode === 'vowels') {
            const vowelOrder = Number(VOWELS.has(bLetter)) - Number(VOWELS.has(aLetter))
            if (vowelOrder !== 0) return vowelOrder
        }
        const letterOrder = compare(aLetter, bLetter)
        return (mode === 'desc' ? -letterOrder : letterOrder) || compare(a.id, b.id)
    })
}

export function shuffleHand(cards: CardData[]): CardData[] {
    if (cards.length < 2) return cards
    const differentIndex = cards.findIndex((card) => card.letter !== cards[0].letter)
    if (differentIndex < 0) return cards

    const shuffled = [...cards]
    for (let attempt = 0; attempt < SHUFFLE_ATTEMPTS; attempt += 1) {
        for (let index = shuffled.length - 1; index > 0; index -= 1) {
            const other = Math.floor(Math.random() * (index + 1))
            const card = shuffled[index]
            shuffled[index] = shuffled[other]
            shuffled[other] = card
        }
        if (shuffled.some((card, index) => card.letter !== cards[index].letter)) return shuffled
    }

    const fallback = [...cards]
    fallback[0] = cards[differentIndex]
    fallback[differentIndex] = cards[0]
    return fallback
}

export function putDrawnCardFirst(cards: CardData[], drawnCardId: string | null): CardData[] {
    const index = cards.findIndex((card) => card.id === drawnCardId)
    if (index < 1) return cards
    return [cards[index], ...cards.slice(0, index), ...cards.slice(index + 1)]
}

export function reconcileHandDisplay(display: HandDisplay, hand: CardData[], drawnCardId: string | null): HandDisplay {
    if (display.sortMode !== null) {
        return { ...display, cards: putDrawnCardFirst(sortHand(hand, display.sortMode), drawnCardId), drawnCardId }
    }

    const remaining = new Map(hand.map((card) => [card.id, card]))
    const cards: CardData[] = []
    for (const previous of display.cards) {
        const card = remaining.get(previous.id)
        if (!card) continue
        cards.push(card)
        remaining.delete(card.id)
    }
    return { ...display, cards: putDrawnCardFirst([...cards, ...remaining.values()], drawnCardId), drawnCardId }
}

export function toggleHandSort(display: HandDisplay, mode: SortMode): HandDisplay {
    if (display.cards.length < 2) return display
    if (display.sortMode === mode) return { ...display, sortMode: null }
    return { ...display, cards: putDrawnCardFirst(sortHand(display.cards, mode), display.drawnCardId), sortMode: mode }
}

export function shuffleHandDisplay(display: HandDisplay): HandDisplay {
    if (display.cards.length < 2) return display
    const [first, ...remaining] = display.cards
    const cards = first.id === display.drawnCardId
        ? [first, ...shuffleHand(remaining)]
        : shuffleHand(display.cards)
    return { ...display, cards, sortMode: null }
}
