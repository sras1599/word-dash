import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { delay, http, HttpResponse, ws } from 'msw'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'

import { API_BASE_URL, WS_BASE_URL } from '../lib/config'
import type { GameState, LobbyState } from '../lib/gameTypes'
import { session } from '../lib/session'
import { useTouchTabStops } from '../lib/useTouchTabStops'
import { Game } from '../pages/Game/Game'
import { Home } from '../pages/Home/Home'
import { Invite } from '../pages/Invite/Invite'
import { LobbyRoute } from '../pages/Lobby/Lobby'
import type { BotDifficultyChange } from '../pages/Lobby/hooks/useLobbyRoom'
import { createSimulationFixture, LOCAL_PLAYER_ID } from '../story-support/gameSimulation/fixtures'
import { createSimulationState, drawCard } from '../story-support/gameSimulation/simulation'

const room = {
    roomCode: 'STORY',
    playerId: LOCAL_PLAYER_ID,
    inviteToken: 'storybook-invite',
    leaveToken: 'storybook-seat',
}

const turnDurationMs = 90_000
const socket = ws.link(`${WS_BASE_URL}/ws`)
const { gameState } = createSimulationFixture()
const lobbyState: LobbyState = {
    mode: 'friends',
    roomCode: room.roomCode,
    inviteToken: room.inviteToken,
    hostPlayerId: room.playerId,
    variation: gameState.variation,
    turnDurationMs,
    players: gameState.players.map(({ id, name, isConnected }) => ({ id, name, isConnected })),
}

const botLobbyState: LobbyState = {
    mode: 'bot',
    roomCode: lobbyState.roomCode,
    hostPlayerId: lobbyState.hostPlayerId,
    variation: lobbyState.variation,
    turnDurationMs,
    players: [
        lobbyState.players[0],
        { id: 'bot-1', name: 'DashBot', isConnected: true, isBot: true, botDifficulty: 'medium' },
        { id: 'bot-2', name: 'LexiBot', isConnected: true, isBot: true, botDifficulty: 'medium' },
    ],
}

const inviteEndpoint = `${API_BASE_URL}/invites/${room.inviteToken}`
const handlers = [
    http.post(`${API_BASE_URL}/rooms`, () => HttpResponse.json(room)),
    http.get(inviteEndpoint, () => HttpResponse.json({ phase: 'waiting' })),
    http.post(`${API_BASE_URL}/invites/${room.inviteToken}/join`, () => HttpResponse.json(room)),
    http.get(`${API_BASE_URL}/rooms/${room.roomCode}/session`, () =>
        HttpResponse.json({ exists: true, inRoom: true, phase: 'playing', remainingMs: turnDurationMs })),
    http.post(`${API_BASE_URL}/rooms/${room.roomCode}/forfeit`, () => new HttpResponse(null, { status: 204 })),
]

function lobbySocket(initialState: LobbyState) {
    return socket.addEventListener('connection', ({ client }) => {
        let state = initialState
        const sendState = () => client.send(JSON.stringify({ event: 'lobby:state', payload: state }))
        sendState()

        if (state.mode === 'bot') {
            client.addEventListener('message', ({ data }) => {
                if (typeof data !== 'string') return
                const message = JSON.parse(data) as { event: string; payload?: BotDifficultyChange }
                if (message.event !== 'lobby:bot_difficulty_changed' || !message.payload) return

                const { playerId, difficulty } = message.payload
                state = {
                    ...state,
                    players: state.players.map((player) =>
                        player.isBot && (playerId === undefined || player.id === playerId)
                            ? { ...player, botDifficulty: difficulty }
                            : player),
                }
                sendState()
            })
        }
    })
}

function gameSocket(getState: () => GameState) {
    return socket.addEventListener('connection', ({ client }) => {
        const serverNowMs = Date.now()
        client.send(JSON.stringify({
            event: 'game:state',
            payload: getState(),
            meta: {
                serverNowMs,
                turn: { sequence: 1, endsAtMs: serverNowMs + turnDurationMs, durationMs: turnDurationMs },
            },
        }))
        const heartbeat = window.setInterval(() => {
            client.send(JSON.stringify({ event: 'ping' }))
        }, 8_000)
        client.addEventListener('close', () => window.clearInterval(heartbeat), { once: true })
    })
}

type ScreenPreviewProps = {
    path: string
    startInRoom?: boolean
}

function ScreenPreview({ path }: ScreenPreviewProps) {
    const [router] = useState(() => createMemoryRouter([
        { path: '/', element: <Home /> },
        { path: '/i/:token', element: <Invite /> },
        { path: '/lobby', element: <LobbyRoute /> },
        { path: '/game', element: <Game /> },
    ], { initialEntries: [path] }))
    useTouchTabStops()

    return <div id="root"><RouterProvider router={router} /></div>
}

const meta = {
    title: 'WordDash/Design system/Production screens',
    component: ScreenPreview,
    tags: ['!test'],
    parameters: { layout: 'fullscreen' },
    beforeEach: ({ args: { startInRoom } }) => {
        const previous = session.read()
        if (startInRoom) {
            session.save(room)
        } else {
            session.clear()
        }
        return () => {
            if (previous) session.save(previous)
            else session.clear(room)
        }
    },
    render: (args, { id }) => <ScreenPreview key={id} {...args} />,
} satisfies Meta<typeof ScreenPreview>

export default meta
type Story = StoryObj<typeof meta>

export const HomeScreen: Story = {
    args: { path: '/' },
    parameters: { msw: { handlers: [...handlers, lobbySocket(lobbyState)] } },
}

export const InviteScreen: Story = {
    args: { path: `/i/${room.inviteToken}?inviter=Alice` },
    parameters: { msw: { handlers: [...handlers, lobbySocket(lobbyState)] } },
}

export const InviteChecking: Story = {
    args: InviteScreen.args,
    parameters: {
        msw: {
            handlers: [
                http.get(inviteEndpoint, async () => {
                    await delay('infinite')
                    return HttpResponse.json({ phase: 'waiting' })
                }),
                ...handlers,
            ],
        },
    },
}

export const InviteUnavailable: Story = {
    args: InviteScreen.args,
    parameters: {
        msw: {
            handlers: [
                http.get(inviteEndpoint, () => new HttpResponse(null, { status: 404 })),
                ...handlers,
            ],
        },
    },
}

export const LobbyScreen: Story = {
    args: { path: '/lobby', startInRoom: true },
    parameters: { msw: { handlers: [...handlers, lobbySocket(lobbyState)] } },
}

export const LobbyBotMode: Story = {
    args: LobbyScreen.args,
    parameters: { msw: { handlers: [...handlers, lobbySocket(botLobbyState)] } },
}

export const LobbyWaiting: Story = {
    args: { path: '/lobby', startInRoom: true },
    parameters: {
        msw: { handlers: [...handlers, lobbySocket({ ...lobbyState, players: lobbyState.players.slice(0, 1) })] },
    },
}

export const LobbyConnecting: Story = {
    args: LobbyScreen.args,
    parameters: { msw: { handlers: [...handlers, socket.addEventListener('connection', () => { /* Wait for the first snapshot. */ })] } },
}

const guestLobbyState = { ...lobbyState, hostPlayerId: lobbyState.players[1].id }

export const LobbyGuest: Story = {
    name: 'Lobby Screen (Guest)',
    args: LobbyScreen.args,
    parameters: {
        msw: { handlers: [...handlers, lobbySocket({ ...guestLobbyState, variation: { wordLengths: [3, 4, 5] } })] },
    },
}

export const LobbyGuestLongSetup: Story = {
    name: 'Guest with a long custom setup',
    args: LobbyScreen.args,
    parameters: {
        msw: { handlers: [...handlers, lobbySocket({ ...guestLobbyState, variation: { wordLengths: [3, 4, 3, 4, 5, 3, 4, 5, 3, 4] } })] },
    },
}

const lobbyWithOfflinePlayer: LobbyState = {
    ...lobbyState,
    players: lobbyState.players.map(player => ({ ...player, isConnected: player.id === LOCAL_PLAYER_ID })),
}

export const LobbyOffline: Story = {
    args: LobbyScreen.args,
    parameters: { msw: { handlers: [...handlers, lobbySocket(lobbyWithOfflinePlayer)] } },
}

export const LobbyGuestOffline: Story = {
    name: 'Lobby Screen (Guest Waiting for Connection)',
    args: LobbyScreen.args,
    parameters: {
        msw: { handlers: [...handlers, lobbySocket({
            ...lobbyWithOfflinePlayer,
            hostPlayerId: lobbyState.players[1].id,
        })] },
    },
}

export const GameScreen: Story = {
    args: { path: '/game', startInRoom: true },
    parameters: { msw: { handlers: [...handlers, gameSocket(() => gameState)] } },
}

export const GameMobileHand: Story = {
    ...GameScreen,
    globals: { viewport: { value: 'mobile1', isRotated: false } },
}

export const GameVariation5678: Story = {
    name: 'Game Variation 5, 6, 7, 8',
    args: GameScreen.args,
    parameters: {
        msw: {
            handlers: [...handlers, gameSocket(() => createSimulationFixture({ wordLengths: [5, 6, 7, 8] }).gameState)],
        },
    },
}

export const GameDrawWithEmptyDiscard: Story = {
    args: GameScreen.args,
    parameters: {
        msw: {
            handlers: [...handlers, gameSocket(() => createSimulationFixture({ discardPileEmpty: true }).gameState)],
        },
    },
}

export const GameAfterDraw: Story = {
    args: GameScreen.args,
    parameters: {
        msw: { handlers: [...handlers, gameSocket(() => drawCard(createSimulationState(), 'draw').gameState)] },
    },
}

export const HomeRejoin: Story = {
    args: { path: '/', startInRoom: true },
    parameters: { msw: { handlers: [...handlers, gameSocket(() => gameState)] } },
}

export const GameConnecting: Story = {
    args: GameScreen.args,
    parameters: LobbyConnecting.parameters,
}

export const GameSessionEnded: Story = {
    args: GameScreen.args,
    parameters: {
        msw: {
            handlers: [
                ...handlers,
                socket.addEventListener('connection', ({ client }) => client.close(4001, 'Another tab took the seat')),
            ],
        },
    },
}

export const GamePaused: Story = {
    args: { path: '/game', startInRoom: true },
    parameters: {
        msw: {
            handlers: [...handlers, gameSocket(() => ({
                ...gameState,
                paused: true,
                players: gameState.players.map((player) => player.id === LOCAL_PLAYER_ID
                    ? player
                    : { ...player, isConnected: false, offlineSinceMs: Date.now() }),
            }))],
        },
    },
}

export const GameConnectionLost: Story = {
    args: GameScreen.args,
    parameters: {
        msw: {
            handlers: [
                ...handlers,
                socket.addEventListener('connection', ({ client }) => client.close(1011, 'Preview connection lost')),
            ],
        },
    },
}

export const GameForfeitWin: Story = {
    args: GameScreen.args,
    parameters: {
        msw: { handlers: [...handlers, gameSocket(() => ({
            ...gameState,
            phase: 'finished',
            winnerId: LOCAL_PLAYER_ID,
            forfeitWin: true,
        }))] },
    },
}

export const GameFinished: Story = {
    args: GameScreen.args,
    parameters: {
        msw: {
            handlers: [
                ...handlers,
                gameSocket(() => ({
                    ...gameState,
                    phase: 'finished',
                    winnerId: LOCAL_PLAYER_ID,
                    players: gameState.players.map((player) => player.id !== LOCAL_PLAYER_ID ? player : {
                        ...player,
                        wordBoard: {
                            allComplete: true,
                            rows: ['CAT', 'GAME', 'WORDS'].map((word, rowIndex) => ({
                                targetLength: word.length,
                                isComplete: true,
                                slots: Array.from(word, (letter, slotIndex) => ({
                                    slotIndex,
                                    card: { id: `result-${rowIndex}-${slotIndex}`, letter },
                                })),
                            })),
                        },
                    }),
                })),
            ],
        },
    },
}
