# Active match recovery

These rules apply during play. See [room sessions](room-sessions.md) for waiting
rooms and [room modes](room-modes.md) for restarts.

## Leave or reconnect

Reloading, closing a tab or switching apps may interrupt the socket. These
actions do not request a forfeit. The server uses WebSocket pings to detect
silent failures. The allowance starts when the server detects the loss.
A replacement connection takes the seat. The old socket receives close code
4001 when possible. Its later actions and close event cannot change the seat.

Use **Leave game** on the game screen or the home page rejoin prompt to
forfeit. Browser Back opens the same confirmation when the router receives
the navigation. A full page exit can only use the browser warning. **Stay**
resumes the game or immediately rejoins from home. Opening the dialog stops
the home page countdown only. The server clocks continue.

Room creation and join responses include a private `leaveToken`. Keep it
with the saved session. Player lists do not include this value. Sessions
created before this change have an empty token. They still depend on the
existing player ID until the player obtains a new seat. The token protects
the forfeit request. It does not change WebSocket authentication.

`GET /rooms/{roomCode}/session?playerId={playerId}&recovery=1` adds `mode` and `matchId`.
When the player is offline during play, `remainingMs` estimates the time
to individual forfeit or, when everyone is offline, room deletion.

Send `POST /rooms/{roomCode}/forfeit` with a JSON body containing `playerId`,
`matchId` and `leaveToken`. This also works without a socket. The server
returns 204 on success or if the room or seat is already gone. A wrong
token returns 403. A different match or phase returns 409 to protect the
next game. After a failure retain the session and offer Retry. Clear only
the matching local session after confirmation. Socket close code 4002
also confirms that the server removed the seat. Stop reconnect attempts
and return home when this code arrives.

## Server clocks

During the last ten seconds of a local turn after a draw, the client marks
the drawn card with a red gradient and a warning badge. The timer names the
letter at risk. Motion starts at five seconds and increases at two seconds.
The client plays a tick at three, two and one seconds unless sound is muted.
Reduced motion keeps the warning static. The server resolves the timeout.
The client shows the card moving to the pile when the discard arrives.
If the player is dragging that card, the client cancels the drag and starts
the animation at the drag position. A drag of another card continues.

- In a friends match each human starts with 120 seconds of offline time.
  Deduct elapsed time while at least one human remains connected. Retain
  the balance across reconnects and reset it on the next deal.
- When the turn owner disconnects, use the earlier of the normal deadline
  and 15 seconds from disconnection. An early return cancels the grace
  deadline. On timeout apply the usual discard or skip. Skip offline
  players on subsequent turns.
- One connected human with opponents still seated pauses a friends game.
  Freeze the turn and any active grace period. Block moves. Resume both
  clocks with the saved durations once two humans are connected. Cancel
  grace if the owner has returned.
- With no connected humans, also freeze individual allowances. Delete the
  room and invite after 120 seconds with no return. The first return
  cancels the room deadline and restarts charges for absent players.
- When the human leaves a bot game temporarily, freeze the turn and stop
  bot work. Each interruption gets a fresh 120 seconds. On return, resume
  the turn and restart bot planning. On expiry or explicit forfeit,
  delete the room.

## Resolution

At zero individual balance, apply the same rules as an explicit forfeit.
Discard the active player's drawn card once, even if it is on the board.
Remove all other cards of the departing player from circulation. Give
the next eligible player a full turn if the owner left. Otherwise keep
the current turn. Apply the pause rules as needed.

If one participant remains, end the match and show that all opponents
left. The winner can return to the waiting lobby. A lost connection alone
does not award a win. The existing first-seat host rule still applies.
The departed player cannot resume that match. The original invite works
again for everyone when the lobby reopens.

## Messages and client behaviour

- Personalised `game:state` snapshots carry `paused`, `frozenMs` and
  `forfeitWin`. Each player has `offlineUsedMs` and `offlineSinceMs`.
  A zero start time means the individual clock is stopped. Subtract
  time since the start and prior usage from `disconnectBudgetMs`. Use
  `meta.serverNowMs` to account for clock differences. During play
  `meta.turn.endsAtMs` includes the grace limit. During pause use
  `frozenMs` instead.
- `game:forfeited` identifies the departed player by `playerId` and `name`.
  The next snapshot contains the remaining roster, discard pile and any
  victory. A full snapshot replaces pending optimistic moves.
- `connection:heartbeat` lets the browser detect a stale socket. Keep
  the board visible and disable play until a full snapshot arrives.
  Retry automatically with delays up to five seconds. Retry on network
  recovery and foreground return. The player can also select Retry.
  An estimated countdown cannot confirm expiry. Wait for the server.
- After a friends reconnect, show the remaining allowance briefly.
  The private player snapshot includes `interrupted` after a connection
  loss, even when no time was charged. Bots have no cumulative allowance.

## Process restart

Run one backend process per Redis room set. At startup Redis resets human
connections and preserves bots. The server schedules the shared two-minute
window for each active room before serving traffic. No returning browser
is needed for cleanup. Active rooms use persisted deadlines and periodic
checkpoints. Recovery can restore some elapsed time since the last save
(normally up to five seconds). Older records without a checkpoint use
startup time. The in-memory store loses rooms on process exit.

Maintenance mode, spectators and general lobby expiry are outside this change.

## Timer configuration

The backend reads durations in milliseconds at process startup. The
[Playwright suite](../../frontend/e2e/README.md) sets shorter values only
for the servers it launches. Use the same configuration when restoring
persisted rooms. A changed budget applies to previously recorded usage.

| Variable | Default | Purpose |
| --- | ---: | --- |
| TURN_DURATION_MS | 90000 | Initial turn duration |
| MIN_TURN_DURATION_MS | 30000 | Minimum bot turn and accepted lobby setting |
| TURN_GRACE_MS | 15000 | Maximum time to wait for an offline turn owner |
| DISCONNECT_BUDGET_MS | 120000 | Cumulative allowance per friends match |
| EMPTY_ROOM_MS | 120000 | Recovery window with no connected friends |
| BOT_RECOVERY_MS | 120000 | Recovery window for each bot game interruption |

The four recovery durations accept positive values up to 86400000 ms.
Invalid settings use the defaults. The minimum turn setting can lower
the usual 30-second minimum for short automated runs. The lobby timer
editor allows 30 seconds to 3 minutes. New rooms cap the initial turn duration at 180000 ms.

A personalised `game:state` includes `disconnectBudgetMs` and
`emptyWindowMs`. The latter reflects the room mode. Use these values
for countdowns. Older servers omit both fields, so the client falls back
to 120000 ms.
