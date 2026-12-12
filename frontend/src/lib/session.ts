export type RoomSession = {
    roomCode: string
    playerId: string
    inviteToken?: string
    leaveToken?: string
}

const SESSION_KEY = 'wordit_roomSession'
const LEGACY_ROOM_KEY = 'wordit_roomCode'
const LEGACY_PLAYER_KEY = 'wordit_playerId'
const configuredStorage = import.meta.env.VITE_SESSION_STORAGE
const useLocalStorage = configuredStorage === 'local'
    || (configuredStorage !== 'session' && !import.meta.env.DEV)

let fallbackSession: RoomSession | null = null

function getStorage() {
    return useLocalStorage ? window.localStorage : window.sessionStorage
}

function isRoomSession(value: unknown): value is RoomSession {
    if (typeof value !== 'object' || value === null) return false
    const { roomCode, playerId, inviteToken } = value as Partial<RoomSession>
    return typeof roomCode === 'string' && roomCode.length > 0
        && typeof playerId === 'string' && playerId.length > 0
        && (inviteToken === undefined || typeof inviteToken === 'string')
}

function clearLegacySession() {
    try {
        window.sessionStorage.removeItem(LEGACY_ROOM_KEY)
        window.sessionStorage.removeItem(LEGACY_PLAYER_KEY)
    } catch {
        // Older browsers or privacy settings can block storage.
    }
}

function save(value: RoomSession) {
    fallbackSession = null
    try {
        getStorage().setItem(SESSION_KEY, JSON.stringify(value))
    } catch {
        fallbackSession = value
    }
    clearLegacySession()
}

function read(): RoomSession | null {
    if (fallbackSession) return fallbackSession
    try {
        const raw = getStorage().getItem(SESSION_KEY)
        if (raw) {
            const value: unknown = JSON.parse(raw)
            return isRoomSession(value) ? value : null
        }
        const roomCode = window.sessionStorage.getItem(LEGACY_ROOM_KEY)
        const playerId = window.sessionStorage.getItem(LEGACY_PLAYER_KEY)
        if (roomCode && playerId) {
            const value = { roomCode, playerId }
            save(value)
            return value
        }
    } catch {
        // The session may be unavailable or unreadable.
    }
    return null
}

function clear(expected?: Pick<RoomSession, 'roomCode' | 'playerId'>) {
    if (expected) {
        const current = read()
        if (current?.roomCode !== expected.roomCode || current.playerId !== expected.playerId) return
    }
    fallbackSession = null
    try {
        getStorage().removeItem(SESSION_KEY)
    } catch {
        // The in-memory session has already been cleared.
    }
    clearLegacySession()
}

export const session = { save, read, clear }
