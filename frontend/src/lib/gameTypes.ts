import type { CardData } from '../components/Card/Card'
import type { WordRowState } from '../components/WordRow/WordRow'

export type Card = CardData
export type RoomMode = 'friends' | 'bot'
export type BotDifficulty = 'easy' | 'medium' | 'hard'

export type Variation = {
    wordLengths: number[]
}

export type WordBoardState = {
    rows: WordRowState[]
    allComplete: boolean
}

export type TurnPhase = 'draw' | 'arrange' | 'idle'

export type Turn = {
    currentPlayerId: string
    phase: TurnPhase
    drawnCard: Card | null
}

export type BasePlayer = {
    id: string
    name: string
    isConnected: boolean
    isBot?: boolean
    botDifficulty?: BotDifficulty
}

export type LobbyPlayer = BasePlayer

export type LobbyState = {
    mode?: RoomMode
    roomCode: string
    inviteToken?: string
    hostPlayerId: string
    variation: Variation
    turnDurationMs: number
    players: LobbyPlayer[]
}

export type GamePlayer = BasePlayer & {
    interrupted?: boolean
    offlineUsedMs?: number
    offlineSinceMs?: number
    handCount: number
    hand?: Card[]
    wordBoard: WordBoardState
    boardRevision?: number
}

export type GamePhase = 'waiting' | 'playing' | 'finished'

export type GameState = {
    disconnectBudgetMs?: number
    emptyWindowMs?: number
    paused?: boolean
    frozenMs?: number
    forfeitWin?: boolean
    mode?: RoomMode
    matchId?: number
    roomCode: string
    variation: Variation
    players: GamePlayer[]
    drawPileCount: number
    discardPileTop: Card | null
    turn: Turn
    phase: GamePhase
    winnerId: string | null
    hostPlayerId: string
}
