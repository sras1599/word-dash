import { API_BASE_URL } from './config'
import type { GamePhase } from './gameTypes'
import type { RoomSession } from './session'

export class ApiError extends Error {
    readonly status: number
    readonly code?: string

    constructor(status: number, code?: string, message?: string) {
        super(message ?? `HTTP ${status}`)
        this.name = 'ApiError'
        this.status = status
        this.code = code
    }
}

async function request<TResponse>(path: string, init?: RequestInit): Promise<TResponse> {
    const response = await fetch(`${API_BASE_URL}${path}`, init)
    if (!response.ok) {
        const error = await response.json().catch(() => null) as { code?: string; message?: string } | null
        throw new ApiError(response.status, error?.code, error?.message)
    }
    return response.json() as Promise<TResponse>
}

type RoomEntry = RoomSession

export type RoomCreationOptions =
    | { mode: 'friends' }
    | { mode: 'bot'; botCount: number }

type RoomSessionStatus = {
    remainingMs?: number
    mode?: 'friends' | 'bot'
    matchId?: number
    exists: boolean
    phase: GamePhase | null
    inRoom: boolean
}

function submitName(path: string, name: string, options?: RoomCreationOptions) {
    return request<RoomEntry>(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, ...options }),
    })
}

export const createRoom = (name: string, options?: RoomCreationOptions) => submitName('/rooms', name, options)

const invitePath = (token: string) => `/invites/${encodeURIComponent(token)}`

export const getInvite = (token: string, signal?: AbortSignal) =>
    request<{ phase: GamePhase }>(invitePath(token), { signal })

export const joinInvite = (token: string, name: string) => submitName(`${invitePath(token)}/join`, name)

export async function getRoomSession(roomCode: string, playerId: string, signal?: AbortSignal) {
    const query = new URLSearchParams({ playerId, recovery: '1' })
    return request<RoomSessionStatus>(`/rooms/${encodeURIComponent(roomCode)}/session?${query}`, { signal })
}

export async function forfeitMatch(seat: RoomSession, matchId: number) {
    const response = await fetch(`${API_BASE_URL}/rooms/${encodeURIComponent(seat.roomCode)}/forfeit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: seat.playerId, leaveToken: seat.leaveToken, matchId }),
        signal: AbortSignal.timeout(10000),
    })
    if (response.status !== 204) throw new ApiError(response.status)
}
