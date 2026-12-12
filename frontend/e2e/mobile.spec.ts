import { clock, production } from './timing'
import { expect } from 'playwright/test'
import { button, test } from './players'

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

test('reload restores the board and browser Back requires confirmation', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    await alice.draw()
    await alice.place()
    const before = await alice.snapshot()
    await alice.page.reload()
    await alice.ready()
    const after = await alice.snapshot()
    expect(after.payload.players[0].wordBoard).toEqual(before.payload.players[0].wordBoard)
    expect(after.payload.turn).toEqual(before.payload.turn)
    await alice.page.evaluate(() => history.back())
    await expect(alice.confirm).toBeVisible()
    await button(alice.confirm, 'Stay').tap()
    await expect(alice.page).toHaveURL(/\/game$/)
    await alice.page.evaluate(() => history.back())
    await button(alice.confirm, 'Leave game').tap()
    await expect(bob.over).toContainText('Bob wins!')
})

test('offline overlay retains the board, blocks play and recovers on network return', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    const page = alice.page
    const card = await alice.draw()
    const hand = page.locator('[aria-label="Your hand"] .card--drawn')
    // Keep reconnect attempts offline even if Chromium bypasses its
    // network emulation for WebSocket upgrades.
    let offline = true
    await page.routeWebSocket(/\/ws\?/, socket => {
        if (offline) void socket.close()
        else socket.connectToServer()
    })
    await page.context().setOffline(true)
    // Chromium can keep a pre-existing WebSocket alive in offline mode.
    await page.evaluate(() => (window as Window & { matchSocket?: WebSocket }).matchSocket?.close())
    await expect(alice.lost).toBeVisible()
    await expect(alice.lost).toContainText(/Estimated time left · \d\d:\d\d/)
    await expect(hand).toBeVisible()
    await expect(page.locator('main.page-game__main')).toHaveAttribute('inert', '')
    await page.keyboard.press('Escape')
    await expect(alice.lost).toBeVisible()
    await expect(button(alice.lost, 'Retry')).toBeInViewport()
    await button(alice.lost, 'Retry').tap()
    await expect(bob.pause).toBeVisible()
    await expect.poll(async () => {
        const response = await bob.page.request.get(alice.endpoint + '/session?recovery=1&playerId=' + alice.seat.playerId)
        return (await response.json()).remainingMs
    }, { timeout: 28000 }).toBeLessThan(clock.allowance - (production ? 20000 : 1500))
    offline = false
    await page.context().setOffline(false)
    await alice.ready()
    await expect(bob.pause).toHaveCount(0)
    await expect(page.getByText(/Reconnected.*disconnection time left/)).toBeVisible()
    await expect(page.locator('main.page-game__main')).not.toHaveAttribute('inert', '')
    expect((await alice.snapshot()).payload.turn.drawnCard).toEqual(card)
})

test('a replacement tab keeps the seat when the old socket closes', async ({ table }) => {
    const { alice, bob } = await table.friends(2)
    const replacement = await alice.page.context().newPage()
    await replacement.goto('/game')
    await expect(replacement.locator('.game-board')).toBeVisible()
    await expect(alice.page.getByText('This game is open in another tab.')).toBeVisible()
    await alice.page.close()
    await replacement.getByRole('button', { name: /^Draw pile,/ }).tap()
    await expect(replacement.locator('.player-hand .card--drawn')).toBeVisible()
    expect((await bob.snapshot()).payload.paused).toBe(false)
})
