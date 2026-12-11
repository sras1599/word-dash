# Room modes and match restart

A room has a fixed mode. Send `POST /rooms` with `name` to create a friends room, or add `"mode": "bot"` and a `botCount` of 1 to 3. Friends rooms accept only a zero or omitted `botCount` and get an invite token. The server adds bots after the human host and sets each bot to Medium difficulty.

Lobby and game snapshots include `mode`. Player entries include `isBot` and include `botDifficulty` for bots. In a bot room, room lookup and WebSocket access require the host's player ID. The client passes this ID as `playerId` on the room lookup. Join requests return `403 BOT_ROOM_JOIN_FORBIDDEN` for bot rooms.

While a bot room is waiting, the host can send `lobby:bot_difficulty_changed` with a `difficulty` of `easy`, `medium`, or `hard`. An optional `playerId` selects one bot. Without it, the change applies to all bots. The server broadcasts a fresh `lobby:state`. All seats count toward the 98-card deal limit.

## Play Again

The host can send `lobby:restart` after a match finishes.

- In a friends room, the server keeps the settings and connected players. It sends `lobby:restarted`, then `lobby:state`. Clients use the current connection when they return to the lobby.
- In a bot room, the server keeps the settings, the same bots, and their difficulties. It deals a fresh deck and sends a personalized `game:state` with a new `matchId`. The client resets its turn clock and board controls for the new match.

## Bot play

The server builds the bot dictionary index at startup. Each bot plans from its own cards and the public table state. Bots use the same draw, board edit, discard, and win transitions as human players. The server sends a private draw only to the player who drew it.

A bot can place cards during any live turn. Each placement can win the match. Bot planning occurs outside the room lock. Before each action, the server checks that the match, turn, and bot board still match the planning snapshot. When a match ends, the server cancels its bot routines. If the host leaves a waiting bot room, the server removes the room. An unexpected disconnect uses the five-second lobby grace period. During play and after a win, the server keeps the host's seat for reconnection.
