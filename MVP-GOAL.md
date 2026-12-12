# Word Dash MVP — Disconnects, forfeits and recovery

Implement the following changes in the Go backend and React frontend. Follow
AGENTS.md. Update the applicable docs/internal files. Do not write or edit
tests. Do not run tests, builds, lint, type checks or manual verification.
The user will verify the changes. Do not commit or deploy. Finish with a
summary of changes, assumptions and remaining risks.

## Scope

Apply these rules to active matches. Preserve existing waiting lobby and
finished game behaviour except where this goal explicitly changes it.
Exclude maintenance mode, spectators, waiting lists, general room expiry,
new host transfer rules and unrelated UI or infrastructure work.

## Player sessions and invites

- Treat a lost connection as temporary. This includes a reload, closing a
  tab, switching apps or losing the network if the socket closes.
- A seated player can resume the same match until they forfeit or it ends.
  Reject new players during play. Tell them the game is in progress and
  they can try again when the lobby reopens. Offer Retry and Go home.
- A forfeit is final for that match. Invalidate the seat on the server.
  Reject stale connections, actions and attempts to resume that seat.
  Preserve the original invite for the lifetime of the room. Anyone,
  including a player who forfeited, can request a new seat when the lobby
  reopens. Apply the usual admission rules. Do not ban a name or device.

## Leaving a game

- Add Leave game to the active game screen. Replace Cancel on the home
  page automatic reconnection prompt with Leave game. Use the same
  confirmation for both actions and for browser Back or the Android back
  gesture when the browser exposes that navigation to the app.
- Use “Leave game?” with Stay and Leave game. For friends, explain that
  the player forfeits and cannot return until the next game. For bots,
  explain that the game will end and all progress will be lost.
- Pause the home page automatic rejoin countdown while the dialog is open.
  Stay rejoins immediately from home or keeps the player in the game.
  The dialog does not pause server timers. Preserve temporary disconnect
  behaviour for refreshes, tab closure and app switching.
- On confirmation, request a server-side forfeit. Support this from home
  without requiring a live game socket. Make retries safe. Clear only the
  matching saved session after the server confirms the forfeit or confirms
  that the session no longer exists. Return home. On failure, retain the
  session, show an error and offer Retry.

## Forfeit outcomes

- Apply the same rules to explicit and automatic forfeits. In a bot game,
  delete the room immediately and stop all timers and bot actions.
- In a friends game, if the departing player owns the turn and has drawn
  a card, use the existing timeout logic to discard that card exactly
  once. Otherwise leave the discard pile unchanged. Remove the player's
  board and all remaining cards from play for the rest of the match.
  Notify the remaining players.
- If only one participant remains after forfeits, end the match, stop
  timers and declare that participant the winner. Explain on the victory
  screen that all opponents left. Allow the winner to return to the lobby.
  A temporary disconnection alone never awards a win.
- Otherwise, if the turn owner forfeited, give the next eligible player
  a full turn, subject to the pause rules. If another player forfeited,
  preserve the active turn and its deadline unless play pauses or ends.

## Friends game clocks

Use server time for all decisions. Keep the following clocks separate.

1. Each player gets 120 cumulative seconds of disconnected time per
   match. Deduct time only while that player is offline and at least one
   human is connected. Reconnecting stops the deduction. It does not
   replenish time. At zero, automatically forfeit the player. Reset the
   allowance for a new match.
2. While play continues, give a disconnected turn owner up to 15 seconds
   to return, capped by the original turn deadline. If they return in
   time, keep the original deadline. Otherwise apply normal timeout and
   auto-discard rules. Skip their subsequent turns while offline.
3. With one connected human and opponents still in the match, pause
   immediately. Block gameplay actions. Freeze the turn clock and any
   active grace period, including when the turn owner's disconnect
   triggers the pause. Individual offline allowances continue to run.
   Show who is missing and the time until automatic forfeit. Resume with
   the frozen durations when at least two humans are connected. Cancel
   the grace period if the turn owner returned. Never grant extra turn
   time beyond the duration of the pause.
4. With no humans connected, freeze gameplay, grace periods and individual
   allowances. Start a shared 120-second room countdown. Delete the room
   if nobody returns. On the first return, cancel that countdown and
   resume deductions for absent players from their saved balances. Apply
   the one-player pause rule until play can resume or the match ends.

## Bot games

Pause immediately when the human disconnects. Freeze the turn timer and
suspend all bot actions. Give the human a fresh 120 seconds on each
disconnect. Resume the saved game and turn time on reconnection. Delete
the room if the countdown expires. No cumulative allowance applies.

## Connection experience

- Show disconnected players and their individual time left in MM:SS on
  their player previews. Remove the indicators on reconnection. Keep
  controls and countdowns legible on mobile.
- On connection loss, preserve the visible board, disable gameplay and
  show a non-dismissible overlay with connection status, an estimated
  countdown based on the latest server information and a Retry button.
  If the deadline is unknown, show status without inventing a deadline.
- Retry automatically with increasing delays capped at five seconds.
  Retry immediately on network recovery or return to the foreground.
  Prevent duplicate connections and retries after confirmed departure.
- On recovery, synchronise the full authoritative state before enabling
  play. Remove the overlay. In friends games only, briefly show the
  player's remaining disconnection allowance after reconnection.
- Never infer a forfeit from a local countdown. If the server confirms
  expiry, explain the reason when known, clear the matching saved session
  and offer a way home.

## Backend recovery and consistency

- Persist the state needed to recover active matches in Redis. On backend
  restart, recover those matches without waiting for a client to connect.
  Mark humans offline, freeze play and bots, preserve remaining turn and
  grace time where available, and retain individual allowance balances.
  Start the two-minute recovery window and apply the normal reconnection
  rules for each mode. Keep local in-memory operation working. It cannot
  restore matches across a process restart.
- Use the existing room state, timer and connection mechanisms where
  practical. Handle dropped sockets, replacement connections, stale timer
  callbacks and concurrent departures without duplicate discards, wins
  or turn advances. Stop obsolete timers and bot work on pause, expiry,
  match end or room deletion as applicable. Remove invite lookups when
  deleting rooms.
- Document changes to session handling, API and WebSocket messages,
  timer behaviour, restart recovery and any limitations. Use the smallest
  compatible implementation for unspecified details. Do not expand the
  goal to resolve deferred product decisions.
