import { expect } from 'playwright/test'
import { clock, expiryPoll, production } from './timing'
import { button, test } from './players'

test('a bot game freezes while disconnected and each interruption gets a fresh window', async ({ table }) => {
    const host = await table.bot()
    const card = await host.draw()
    const original = host.latest.meta.turn!
    const pauseMs = production ? 7000 : 2500
    await host.away()
    await host.waitBelow(clock.bot - pauseMs)
    await host.resume()
    const first = host.latest
    expect(first.payload.turn.drawnCard).toEqual(card)
    // Measure the actual deadline extension. Page startup time before
    // the draw already consumed part of the turn.
    expect(first.meta.turn!.sequence).toBe(original.sequence)
    expect(first.meta.turn!.endsAtMs - original.endsAtMs).toBeGreaterThanOrEqual(pauseMs)
    await expect(host.page.getByText(/disconnection time left/)).toHaveCount(0)
    await host.away()
    expect((await host.status()).remainingMs!).toBeGreaterThan(clock.bot - (production ? 4000 : 1500))
    await host.resume()
    expect(host.latest.payload.turn).toEqual(first.payload.turn)
    await button(host.page, 'Leave game').click()
    await expect(host.confirm).toContainText('all progress will be lost')
    await button(host.confirm, 'Leave game').click()
    await expect(host.page).toHaveURL(/15173\/$/)
    expect((await host.status()).exists).toBe(false)
})

test('an abandoned bot room expires @slow', async ({ table }) => {
    const host = await table.bot()
    await host.away()
    await expect.poll(async () => (await host.status()).exists, expiryPoll).toBe(false)
    await host.page.goto('/game')
    await expect(host.page.getByText('This room has closed.')).toBeVisible()
    expect(await host.saved()).toBeNull()
})

test.describe('Redis restart @redis', () => {
    test.use({ redis: true })

    test('restore private hands, placed letters, piles, turn and consumed time', async ({ table, backend }) => {
        const { alice, bob } = await table.friends(2)
        await alice.draw()
        await alice.discardDrawn()
        await bob.turn('Bob')
        await bob.draw()
        await bob.place()
        await alice.away()
        await alice.waitBelow(clock.allowance - (production ? 4000 : 750))
        await alice.resume()
        await expect(bob.pause).toHaveCount(0)
        const before = await Promise.all([alice.snapshot(), bob.snapshot()])
        const counts = [alice.snapshots.length, bob.snapshots.length]
        await backend.restart()
        for (const [index, player] of [alice, bob].entries()) {
            await expect.poll(() => player.snapshots.length, { timeout: 25000 }).toBeGreaterThan(counts[index])
            await expect(player.pause).toHaveCount(0)
            await player.ready()
        }
        for (const [index, player] of [alice, bob].entries()) {
            const after = await player.snapshot()
            const prior = before[index]
            expect(after.payload.matchId).toBe(prior.payload.matchId)
            expect(after.payload.turn).toEqual(prior.payload.turn)
            expect(after.payload.drawPileCount).toBe(prior.payload.drawPileCount)
            expect(after.payload.discardPileTop).toEqual(prior.payload.discardPileTop)
            expect(after.payload.players[index].hand).toEqual(prior.payload.players[index].hand)
            expect(after.payload.players[1 - index].hand).toBeUndefined()
            expect(after.payload.players.map(p => p.wordBoard)).toEqual(prior.payload.players.map(p => p.wordBoard))
            expect(after.payload.players[0].offlineUsedMs!).toBeGreaterThanOrEqual(prior.payload.players[0].offlineUsedMs!)
            expect(after.meta.turn!.sequence).toBe(prior.meta.turn!.sequence)
            const drift = (after.meta.turn!.endsAtMs - after.meta.serverNowMs)
                - (prior.meta.turn!.endsAtMs - prior.meta.serverNowMs)
            expect(Math.abs(drift)).toBeLessThan(7000)
        }
        await bob.discardDrawn()
        await alice.turn('Alice')
        expect((await alice.snapshot()).meta.turn!.sequence).toBe(before[0].meta.turn!.sequence + 1)
    })

    test('restart recovers a paused bot game with its original turn', async ({ table, backend }) => {
        const host = await table.bot()
        const card = await host.draw()
        await host.away()
        await backend.restart()
        await host.resume()
        expect(host.latest.payload.turn.drawnCard).toEqual(card)
        expect(host.latest.payload.paused).toBe(false)
        await host.discardDrawn()
        await expect(host.board).toHaveAttribute('data-turn-owner', 'opponent')
        await expect(host.board).toHaveAttribute('data-turn-owner', 'local', { timeout: clock.turn + 10000 })
    })

    test('startup expires empty games and invite lookups without a returning browser @slow', async ({ table, backend }) => {
        const { alice, bob } = await table.friends(2)
        const bot = await table.bot()
        await Promise.all([alice.away(), bob.away(), bot.away()])
        await backend.restart()
        const invite = backend.api + '/invites/' + alice.seat.inviteToken
        expect((await alice.page.request.get(invite)).status()).toBe(200)
        for (const p of [alice, bot]) {
            expect((await p.status()).remainingMs!).toBeGreaterThan((p === bot ? clock.bot : clock.empty) * 0.75)
        }
        await Promise.all([alice, bot].map(p => expect.poll(async () => (await p.status()).exists, expiryPoll).toBe(false)))
        expect((await alice.page.request.get(invite)).status()).toBe(404)
    })
})

test('a friends room and its invite expire after the shared recovery window @slow', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    await Promise.all([alice.away(), bob.away()])
    const started = Date.now()
    await expect.poll(async () => (await alice.status()).exists, expiryPoll).toBe(false)
    expect(Date.now() - started).toBeGreaterThan(clock.empty - (production ? 5000 : 1000))
    await bob.page.goto(alice.invite)
    await expect(bob.page.getByRole('alert')).toContainText('no longer exists')
})
