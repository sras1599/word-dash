import { expect, type Page, type Locator } from 'playwright/test'
import type { GameState } from '../src/lib/gameTypes'
import type { RoomSession } from '../src/lib/session'
import type { TurnDeadlineMeta } from '../src/lib/turnTimer'
import { test as serverTest } from './server'
import { clock } from './timing'

type Snapshot = { payload: GameState; meta: TurnDeadlineMeta }
type MatchWindow = Window & { matchSocket?: WebSocket }
export const button = (target: Page | Locator, name: string) =>
    target.getByRole('button', { name, exact: true })

export class Player {
    seat!: RoomSession
    snapshots: Snapshot[] = []

    constructor(readonly page: Page, readonly name: string, readonly api: string) {
        page.on('dialog', dialog => void dialog.accept())
        page.on('websocket', socket => {
            if (new URL(socket.url()).pathname !== '/ws') return
            socket.on('framereceived', ({ payload }) => {
                const message = JSON.parse(String(payload))
                if (message.event === 'game:state') this.snapshots.push(message)
            })
        })
    }

    get board() { return this.page.locator('[aria-label^="Game board,"]') }
    get hand() { return this.page.getByRole('region', { name: 'Your hand' }) }
    get pause() { return this.page.getByRole('dialog', { name: 'Game paused' }) }
    get lost() { return this.page.getByRole('dialog', { name: 'Connection lost' }) }
    get over() { return this.page.getByRole('dialog', { name: 'Game over' }) }
    get confirm() { return this.page.getByRole('dialog', { name: 'Leave game?' }) }
    get invite() { return '/i/' + this.seat.inviteToken }
    get endpoint() { return this.api + '/rooms/' + this.seat.roomCode }
    get latest() { return this.snapshots.at(-1)! }

    async enter(host: boolean) {
        await this.page.locator('#lobby-name').fill(this.name)
        await button(this.page, host ? 'Create lobby' : 'Join lobby').click()
        await expect(this.page).toHaveURL(/\/lobby$/)
        await expect(this.page.locator('strong[title="' + this.name + '"]')).toBeVisible()
        this.seat = await this.saved()
    }

    async saved() {
        return this.page.evaluate(() => JSON.parse(localStorage.getItem('wordit_roomSession') ?? 'null'))
    }

    async status(): Promise<{ exists: boolean; inRoom: boolean; phase: string; remainingMs?: number }> {
        const response = await this.page.request.get(this.endpoint + '/session?recovery=1&playerId=' + this.seat.playerId)
        expect(response.ok()).toBeTruthy()
        return response.json()
    }

    async send(event: string, payload = {}) {
        await this.page.evaluate(message => {
            const socket = (window as MatchWindow).matchSocket
            if (!socket || socket.readyState !== WebSocket.OPEN) throw Error('No game socket')
            socket.send(JSON.stringify(message))
        }, { event, payload })
    }

    async snapshot() {
        const count = this.snapshots.length
        await this.send('game:player_connected')
        await expect.poll(() => this.snapshots.length).toBeGreaterThan(count)
        return this.latest
    }

    async ready() {
        await expect(this.board).toBeVisible()
        await expect(this.lost).toHaveCount(0)
        await expect.poll(() => this.snapshots.length).toBeGreaterThan(0)
    }

    async away() {
        await this.page.goto('about:blank')
        await expect.poll(async () => (await this.status()).remainingMs).toBeDefined()
    }

    async waitBelow(remainingMs: number, timeout = 10000) {
        await expect.poll(async () => (await this.status()).remainingMs, {
            timeout, intervals: [75, 100, 150, 200],
        }).toBeLessThan(remainingMs)
    }

    async resume() {
        const count = this.snapshots.length
        await this.page.goto('/game')
        await this.ready()
        await expect.poll(() => this.snapshots.length).toBeGreaterThan(count)
    }

    async turn(name: string, timeout = 10000) {
        await expect(this.page.locator('article[aria-current="true"]')).toHaveAttribute(
            'aria-label', new RegExp('^' + name + ','), { timeout })
    }

    async draw() {
        await this.page.getByRole('button', { name: /^Draw pile,/ }).tap()
        await expect(this.hand.locator('.card--drawn')).toBeVisible()
        const { payload } = await this.snapshot()
        expect(payload.turn.drawnCard).toBeTruthy()
        return payload.turn.drawnCard!
    }

    async discardDrawn() {
        await this.hand.locator('.card--drawn').tap()
        await this.page.getByRole('button', { name: /discard selected card/ }).tap()
        await expect(this.hand.locator('.card--drawn')).toHaveCount(0)
    }

    async place(row = 0, drawn = false) {
        const card = this.hand.locator(drawn ? '.card--drawn' : '[aria-label^="Letter "]').first()
        await card.tap()
        const slot = this.page.locator('[aria-label="Your word board"] [data-row-index="' + row + '"][data-slot-index="0"]')
        await slot.tap()
        await expect(slot).toHaveAttribute('aria-label', /contains letter/)
    }

    async leave() {
        await button(this.page, 'Leave game').last().click()
        await button(this.confirm, 'Leave game').click()
        await expect(this.page).toHaveURL(/15173\/$/)
        await expect.poll(() => this.saved()).toBeNull()
    }
}

type Pair = { alice: Player; bob: Player }
type Game = Pair & { charlie: Player }
type Table = {
    player: (name: string) => Promise<Player>
    lobby: (count: 1 | 2 | 3) => Promise<Player[]>
    start: (players: Player[]) => Promise<void>
    friends(count: 2): Promise<Pair>
    friends(count?: 3): Promise<Game>
    bot: () => Promise<Player>
}

export const test = serverTest.extend<{ table: Table }>({
    table: async ({ browser, baseURL, backend }, provide) => {
        const participants: Player[] = []
        async function player(name: string) {
            const context = await browser.newContext({ baseURL, hasTouch: true, reducedMotion: 'reduce' })
            // Keep the real socket. Tests use it to simulate a lost connection
            // and request private snapshots through the existing protocol.
            await context.addInitScript(api => {
                Object.assign(window, { wordDashAPI: api, wordDashWS: api.replace(/^http/, 'ws') })
                window.WebSocket = new Proxy(window.WebSocket, {
                    construct(target, args) {
                        const socket = Reflect.construct(target, args) as WebSocket
                        if (new URL(socket.url).pathname === '/ws') {
                            (window as MatchWindow).matchSocket = socket
                        }
                        return socket
                    },
                })
            }, backend.api)
            const participant = new Player(await context.newPage(), name, backend.api)
            participants.push(participant)
            return participant
        }
        async function lobby(count: 1 | 2 | 3) {
            const alice = await player('Alice')
            await alice.page.goto('/')
            if (count === 1) await button(alice.page, 'VS Computer').click()
            await alice.enter(true)
            const seats = [alice]
            for (const name of ['Bob', 'Charlie'].slice(0, count - 1)) {
                const guest = await player(name)
                await guest.page.goto(alice.invite)
                await guest.enter(false)
                await expect(alice.page.locator('strong[title="' + name + '"]')).toBeVisible()
                seats.push(guest)
            }
            return seats
        }
        async function start(seats: Player[]) {
            const firstFrame = seats[0].snapshots.length
            await button(seats[0].page, 'Start game').click()
            await expect.poll(() => seats[0].snapshots.length).toBeGreaterThan(firstFrame)
            await Promise.all(seats.map(p => p.ready()))
            const { meta, payload } = seats[0].latest
            expect(meta.turn?.durationMs).toBe(clock.turn)
            expect(payload.disconnectBudgetMs).toBe(clock.allowance)
            expect(payload.emptyWindowMs).toBe(payload.mode === 'bot' ? clock.bot : clock.empty)
        }
        async function friends(count: 2): Promise<Pair>
        async function friends(count?: 3): Promise<Game>
        async function friends(count: 2 | 3 = 3): Promise<Pair | Game> {
            const seats = await lobby(count)
            await start(seats)
            const [alice, bob, charlie] = seats
            return count === 2 ? { alice, bob } : { alice, bob, charlie }
        }
        try {
            await provide({
                player, lobby, start,
                friends,
                async bot() {
                    const seats = await lobby(1)
                    await start(seats)
                    return seats[0]
                },
            })
        } finally {
            await Promise.all(participants.map(p => p.page.context().close()))
        }
    },
})
