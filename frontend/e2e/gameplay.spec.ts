import { clock, production } from './timing'
import { expect } from 'playwright/test'
import { button, test } from './players'

test('draw, place, remove and discard a card, then draw it from the discard pile', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    const drawn = await alice.draw()
    await alice.place(0, true)
    const board = (await bob.snapshot()).payload.players[0]
    expect(board.hand).toBeUndefined()
    expect(board.wordBoard.rows[0].slots[0].card).toEqual(drawn)
    await button(alice.page, 'Clear word row 1').click()
    await alice.discardDrawn()
    await bob.turn('Bob')
    await bob.page.getByRole('button', { name: /^Discard pile, top card/ }).tap()
    await expect(bob.hand.locator('.card--drawn')).toBeVisible()
    const { payload } = await bob.snapshot()
    expect(payload.turn.drawnCard).toEqual(drawn)
    expect(payload.discardPileTop).toBeNull()
})

for (const count of [1, 2] as const) {
    test('win a ' + (count === 1 ? 'bot' : 'friends') + ' match by completing words and play again', async ({ table }) => {
        const seats = await table.lobby(count)
        const [host, guest] = seats
        // All letters in the embedded dictionary are valid one-letter words.
        // Two rows make a deterministic win possible with any shuffled deck.
        await button(host.page, 'Edit custom word lengths').click()
        await host.page.getByLabel('Custom word lengths, separated by commas').fill('1,1')
        await button(host.page, 'Apply custom word lengths').click()
        await expect(button(host.page, 'Custom: 1, 1')).toHaveAttribute('aria-pressed', 'true')
        await table.start(seats)
        const first = host.latest.payload.matchId!
        if (guest) {
            await guest.away()
            await guest.waitBelow(clock.allowance - (production ? 3000 : 750))
            await guest.resume()
            await expect(host.pause).toHaveCount(0)
            expect((await host.snapshot()).payload.players[1].offlineUsedMs).toBeGreaterThan(production ? 2000 : 500)
        }
        await host.place(0)
        await host.place(1)
        for (const p of seats) {
            await expect(p.over).toContainText('Alice wins!')
            await expect(p.over).not.toContainText('All other players left')
        }
        await button(host.over, 'Play Again').click()
        if (guest) {
            await expect(guest.page).toHaveURL(/\/lobby$/)
            await table.start(seats)
        }
        await expect.poll(() => host.latest.payload.matchId).toBe(first + 1)
        await expect(host.over).toHaveCount(0)
        expect(host.latest.payload.players[0].hand).toHaveLength(2)
        if (guest) expect(host.latest.payload.players[1].offlineUsedMs).toBe(0)
        expect(host.latest.payload.players[0].wordBoard.allComplete).toBe(false)
    })
}

test.describe('turn deadlines', () => {
    test('an ordinary timeout advances the turn and auto-discards once', async ({ table }) => {
        const { alice, bob } = await table.friends(2)
        const drawn = await alice.draw()
        await bob.turn('Bob', clock.turn + 6000)
        const state = await bob.snapshot()
        expect(state.payload.discardPileTop).toEqual(drawn)
        expect(state.meta.turn?.sequence).toBe(2)
    })

    test('the grace period cannot extend a shorter original turn', async ({ table }) => {
        const { alice, bob } = await table.friends()
        const { meta } = await bob.snapshot()
        const original = meta.turn!
        // Use the server clock to enter the final part of the turn without
        // requesting snapshots throughout a full production turn.
        const wait = original.endsAtMs - meta.serverNowMs - clock.grace * 0.85
        await new Promise(resolve => setTimeout(resolve, Math.max(0, wait)))
        await alice.away()
        const grace = await bob.snapshot()
        expect(grace.meta.turn?.endsAtMs).toBe(original.endsAtMs)
        expect(grace.meta.turn!.endsAtMs - grace.meta.serverNowMs).toBeLessThan(clock.grace)
        await bob.turn('Bob', clock.grace + 3000)
    })
})
