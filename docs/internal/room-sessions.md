# Room invites and sessions

See [active match recovery](match-recovery.md) for the forfeit API, socket messages,
clock rules and startup recovery.

The client creates rooms with `POST /rooms`. A successful response gives the client
the room code and the player ID. In a friends room, the response gives the invite
token, and the lobby sends the same token to every seated player in `lobby:state`.
Bot rooms have no invite link. See [Room modes and match restart](room-modes.md).

An invite link opens `/i/:token`. The web server serves the client HTML with
static preview tags. The share sheet and clipboard use the same message, with
the current player's name and the invite link. The link carries the display name
in the optional `inviter` query parameter. The waiting invite page uses it to
show “{name} invited you to a Word Dash!” The invite token controls room lookup
and joining. If the name is unavailable, the share message and the waiting invite
page use “You're invited to a Word Dash!”

The client calls `GET /invites/{token}` to
get the room phase. This response includes only the phase. The client calls
`POST /invites/{token}/join` with the player's name to join a waiting room.
The server returns the same session fields as it does when it creates a room.
Names are trimmed and must be unique in the room. The comparison is case-sensitive.
The legacy room-code join endpoint uses the same checks for names and the room phase.

A join during play returns `409 GAME_IN_PROGRESS`. A join after the game ends
or with an unknown invite returns `404 ROOM_NOT_FOUND`. A valid link can be
used again once the host reopens the lobby. The room store reserves
the room code and invite token together. When it deletes a room, it also deletes
the invite lookup. At startup, the Redis store assigns tokens to older rooms.
If an older room has an expiry time, its invite lookup uses the same expiry time.

The client keeps the session in browser storage. It opens WebSockets with the room
code and player ID while the address bar shows `/lobby` or `/game`. The home page
calls `GET /rooms/{roomCode}/session?playerId={playerId}` to check if the player can
rejoin an active game. The result contains the room phase and membership status.
If the room is gone, the result gives `exists: false`, `phase: null`, and `inRoom: false`.

The lobby Back button and logo return the player home. Browser Back follows
the previous history entry. In a bot lobby or a one-player friends lobby, these
actions skip confirmation. The client also skips the browser warning on tab
close, reload, or navigation away from the site in these lobbies.

When other human players are present, in-app navigation requires confirmation.
The host sees a message that the next player in join order will become the host.
Tab close, reload, and navigation away from the site use the browser warning
when available. In-app departures send `lobby:leave` before closing the socket.
The server deletes the room when the last human leaves.
When the server detects a waiting player's socket disconnect, the roster shows the
player as disconnected. The seat stays for five seconds to allow reconnection.
Start requires at least two players and a connection from every human on the roster.
The server rejects a start during that grace period with `PLAYERS_OFFLINE`.
An unconnected reservation gets the same grace period when it appears in the
lobby roster or blocks a start.
During play, tab close, reload, and navigation away from the site use the browser's
warning when available. Closing the socket retains the seat until the
player returns, forfeits, or the room expires. A player who confirms Leave
game forfeits the current match.

After a friends game, the host can send `lobby:restart`. The server clears the finished
round, keeps the connected players and room settings, and sends `lobby:restarted`
to move the players back to the lobby.
