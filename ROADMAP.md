# Word Dash roadmap

## Spectator mode for friends games

**Status** — Planned for after the MVP.

Let friends who arrive late watch the current game and join the next one
through the original invite link.

### MVP decision

- Keep the invite link valid for the lifetime of the room.
- During play, tell new arrivals that a game is in progress. They can try
  again when the host returns to the lobby. Do not add a waiting list.
- A disconnected player can resume their existing seat. A player who
  forfeits cannot resume that game or enter it as a new player.
- When the lobby reopens, anyone with the link can request a seat,
  including a player who forfeited the previous game.

### Proposed spectator experience

1. Open the invite link during play and select **Watch game**.
2. See the current public board, player names, active turn and time left.
   Receive live updates and see the result when the game ends.
3. When the host returns to the lobby, select **Join lobby** to request
   a seat. Apply the usual name and capacity checks. Watching a game
   does not reserve a seat.
4. If the room closes, show a message and a way to return home.

### Proposed rules

- Give spectators read-only access. The server must reject attempts to
  play cards, change settings, start a game or restart a match.
- Send only public information. Exclude private hands, private draws,
  deck order and player credentials from all spectator messages.
- Spectators do not count toward player limits, receive cards, take turns
  or inherit host privileges. Their presence must not keep an abandoned
  game running.
- If a spectator reconnects, send the current public state. If a seated
  player reconnects, preserve their seat and offer to resume play.

### Open questions

- Can a player watch the rest of a game after forfeiting?
- Can the host disable spectator access or remove a spectator?
- Can players see who is watching? Must spectators enter a name?
- How many spectators can watch one room at a time?

See [room invites and sessions](docs/internal/room-sessions.md) and
[match restart behaviour](docs/internal/room-modes.md).

## Maintenance mode for planned deployments

**Status** — Planned for after the MVP. Use CATAN Universe as the design
reference. The main requirement is that players can finish active games.

### Proposed sequence

1. Announce maintenance. Explain that current games can finish and that
   players cannot start another game until maintenance ends.
2. Block new games and rematches on the server, including bot games.
   Keep active games running. Allow seated players to reconnect under
   the usual rules. Keep the usual timeouts and abandoned room cleanup.
3. Show the operator how many games remain. Wait until the last game
   ends before taking the service offline. Waiting lobbies and finished
   games do not delay deployment.
4. Show a maintenance screen during deployment. Restore access when
   the operator ends maintenance.

### Open questions

- Can players create or join waiting lobbies before the service goes offline?
- Should waiting lobbies and invite links survive the deployment?
- How should the operator schedule, cancel or end maintenance?
