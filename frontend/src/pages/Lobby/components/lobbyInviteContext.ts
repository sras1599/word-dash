import { createContext, useContext } from 'react'

export type InviteSource = 'footer' | number

type LobbyInviteState = {
    copiedSource: InviteSource | null
    canInvite: boolean
    shareInvite: (button: HTMLButtonElement, source: InviteSource) => Promise<void>
}

export const LobbyInviteContext = createContext<LobbyInviteState | null>(null)

export function useLobbyInvite() {
    const invite = useContext(LobbyInviteContext)
    if (!invite) throw new Error('Lobby invite controls require a LobbyInviteProvider.')
    return invite
}
