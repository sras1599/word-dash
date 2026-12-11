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
    const query = new URLSearchParams({ playerId })
    try {
        return await request<RoomSessionStatus>(`/rooms/${encodeURIComponent(roomCode)}/session?${query}`, { signal })
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
            return { exists: false, phase: null, inRoom: false }
        }
        throw error
    }
}
