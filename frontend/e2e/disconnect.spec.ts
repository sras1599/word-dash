import { clock, expiryPoll, production } from './timing'
import { expect } from 'playwright/test'
import { button, test } from './players'

test('an early reconnect cancels grace without resetting the original turn', async ({ table }) => {
    const { alice, bob } = await table.friends()
    const original = (await bob.snapshot()).meta.turn!
    await alice.away()
    const grace = await bob.snapshot()
    expect(grace.meta.turn!.endsAtMs - grace.meta.serverNowMs).toBeGreaterThan(clock.grace * 0.5)
    expect(grace.meta.turn!.endsAtMs - grace.meta.serverNowMs).toBeLessThanOrEqual(clock.grace)
    await expect(bob.page.getByRole('article', { name: /^Alice,/ })).toContainText(/Offline \d\d:\d\d/)
    await alice.resume()
    await expect(alice.page.getByText(/Reconnected.*disconnection time/)).toBeVisible()
    expect((await bob.snapshot()).meta.turn).toEqual(original)
    await expect(bob.page.getByRole('article', { name: /^Alice,/ })).not.toContainText('Offline')
})

test('grace expiry discards the drawn card and later turns skip the absent seat', async ({ table }) => {
    const { alice, bob, charlie } = await table.friends()
    const drawn = await alice.draw()
    await alice.away()
    const start = Date.now()
    await bob.turn('Bob', clock.grace + 5000)
    expect(Date.now() - start).toBeGreaterThan(clock.grace * 0.6)
    expect((await bob.snapshot()).payload.discardPileTop).toEqual(drawn)
    await bob.draw()
    await bob.discardDrawn()
    await charlie.turn('Charlie')
    await charlie.draw()
    await charlie.discardDrawn()
    await bob.turn('Bob')
    expect((await bob.snapshot()).meta.turn?.sequence).toBe(5)
})

test('a pause freezes an already running grace period', async ({ table }) => {
    const { alice, bob, charlie } = await table.friends()
    await alice.away()
    await alice.waitBelow(clock.allowance - clock.grace / 4)
    await charlie.away()
    await expect(bob.pause).toBeVisible()
    const frozen = (await bob.snapshot()).payload.frozenMs!
    expect(frozen).toBeGreaterThan(clock.grace / 5)
    expect(frozen).toBeLessThanOrEqual(clock.grace * 0.75)
    await charlie.waitBelow(clock.allowance - (production ? 4000 : 750))
    expect((await bob.snapshot()).payload.frozenMs).toBe(frozen)
    await charlie.resume()
    const resumed = await bob.snapshot()
    expect(resumed.payload.paused).toBe(false)
    const remaining = resumed.meta.turn!.endsAtMs - resumed.meta.serverNowMs
    expect(remaining).toBeGreaterThan(Math.max(0, frozen - (production ? 3000 : 900)))
    expect(remaining).toBeLessThanOrEqual(frozen)
    await bob.turn('Bob', frozen + 5000)
})

test('a two-player pause blocks server actions and preserves the turn', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    await bob.away()
    await expect(alice.pause).toContainText(/Bob · \d\d:\d\d/)
    await expect(alice.page.locator('main.page-game__main')).toHaveAttribute('inert', '')
    const paused = await alice.snapshot()
    await alice.send('game:draw_card', { source: 'draw' })
    await alice.send('game:place_card', { cardId: paused.payload.players[0].hand![0].id, rowIndex: 0, slotIndex: 0 })
    await bob.waitBelow(clock.allowance - (production ? 4000 : 1000))
    expect((await alice.snapshot()).payload).toEqual(paused.payload)
    await bob.resume()
    await expect(alice.pause).toHaveCount(0)
    const resumed = await alice.snapshot()
    expect(resumed.meta.turn!.sequence).toBe(paused.meta.turn!.sequence)
    const remaining = resumed.meta.turn!.endsAtMs - resumed.meta.serverNowMs
    expect(remaining).toBeGreaterThan(paused.payload.frozenMs! - (production ? 3000 : 900))
    expect(remaining).toBeLessThanOrEqual(paused.payload.frozenMs!)
    await alice.draw()
})

test('everyone offline freezes individual balances until the first return', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    await bob.away()
    await bob.waitBelow(clock.allowance - (production ? 4000 : 1000))
    const balance = (await bob.status()).remainingMs!
    await alice.away()
    await alice.waitBelow(clock.empty - (production ? 5000 : 2000))
    await alice.resume()
    await expect(alice.pause).toBeVisible()
    const left = (await bob.status()).remainingMs!
    expect(left).toBeGreaterThan(balance - (production ? 3000 : 1500))
    expect(left).toBeLessThanOrEqual(balance)
    await bob.resume()
    await expect(alice.pause).toHaveCount(0)
    await alice.turn('Alice')
})

test('repeated absences consume one allowance and expiry awards the opponent a win @slow', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    await bob.away()
    await bob.waitBelow(clock.allowance * 0.75, clock.allowance / 4 + 5000)
    await bob.resume()
    await expect(alice.pause).toHaveCount(0)
    await bob.away()
    expect((await bob.status()).remainingMs!).toBeLessThan(clock.allowance * 0.75)
    await expect(alice.over).toContainText('Alice wins!', { timeout: clock.allowance * 0.75 + (production ? 8000 : 1500) })
    expect((await bob.status()).inRoom).toBe(false)
    await button(alice.over, 'Return to lobby').click()
    await expect(alice.page).toHaveURL(/\/lobby$/)
})

test('third player expires without ending a live match @slow', async ({ table }) => {
    const { alice, charlie } = await table.friends()
    await charlie.away()
    await expect(alice.page.getByRole('article', { name: /^Charlie,/ })).toContainText('Offline')
    await expect.poll(async () => (await charlie.status()).inRoom, expiryPoll).toBe(false)
    const { payload } = await alice.snapshot()
    expect(payload.phase).toBe('playing')
    expect(payload.players.map(p => p.name)).toEqual(['Alice', 'Bob'])
})

