// Compare observed deadlines to these independent expectations. Production
// runs leave the server's settings unset so a changed default is visible.
export const production = process.env.E2E_TIMING === 'production'

export const clock = production
    ? { turn: 90000, grace: 15000, allowance: 120000, empty: 120000, bot: 120000 }
    : { turn: 10000, grace: 2000, allowance: 8000, empty: 8000, bot: 8000 }

export const expiryPoll = {
    timeout: Math.max(clock.empty, clock.bot, clock.allowance) + 10000,
    intervals: [production ? 2000 : 250],
}

export const timingEnv = {
    TURN_DURATION_MS: production ? '' : String(clock.turn),
    MIN_TURN_DURATION_MS: production ? '' : String(clock.turn),
    TURN_GRACE_MS: production ? '' : String(clock.grace),
    DISCONNECT_BUDGET_MS: production ? '' : String(clock.allowance),
    EMPTY_ROOM_MS: production ? '' : String(clock.empty),
    BOT_RECOVERY_MS: production ? '' : String(clock.bot),
}
