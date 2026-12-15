# Room modes and match restart

A room has a fixed mode. Send `POST /rooms` with `name` to create a friends room, or add `"mode": "bot"` and a `botCount` of 1 to 3. Friends rooms accept only a zero or omitted `botCount` and get an invite token. The server adds bots after the human host and sets each bot to Medium difficulty.

Lobby and game snapshots include `mode`. Player entries include `isBot` and include `botDifficulty` for bots. In a bot room, room lookup and WebSocket access require the host's player ID. The client passes this ID as `playerId` on the room lookup. Join requests return `403 BOT_ROOM_JOIN_FORBIDDEN` for bot rooms.

In the Players panel, press anywhere on a bot card to advance from Easy to Medium to Hard and back to Easy. With the card's difficulty control in focus, press Enter or Space. With two or more bots, **All bots** changes every bot at once. **Mixed** indicates that the bots have different levels.

While a bot room is waiting, the host can send `lobby:bot_difficulty_changed` with a `difficulty` of `easy`, `medium`, or `hard`. An optional `playerId` selects one bot. Without it, the change applies to all bots. The server broadcasts a fresh `lobby:state`. All seats count toward the 98-card deal limit.

## Lobby settings

The host sends `lobby:settings_changed` with the word lengths and `turnDurationMs`. The timer controls allow 30 seconds to 3 minutes. The client skips timer updates when the duration stays the same. A change to word lengths still sends both settings.

The **Custom** tab opens with an editable text field. The host enters one or more whole numbers from 1 to 98. Separate multiple lengths with commas. Select **Apply** or press Enter to save. Escape clears the draft and restores the value the field showed before editing.

Guests see a read-only summary of the active difficulty, word lengths and turn time. Each number in the list gives the length of one word. The host can browse difficulty tabs on desktop and mobile. The room keeps its word lengths until the host applies a preset or a custom choice. A filled dot appears beside the room's difficulty when another tab is open. In a friends room, the host and guests can select any empty seat to share the room link. Bot rooms show passive **Empty** cards. When the room is ready, guests see the name of the host who can start the game above the settings summary.

The server reports a duration outside its configured limits with `INVALID_TURN_DURATION`. An empty word list produces `INVALID_WORD_LENGTHS`. An invalid bot difficulty request produces `INVALID_BOT_DIFFICULTY`. The lobby shows a general error for `INVALID_PAYLOAD` because this code does not identify the setting.

Hosts and guests can read game tips in a centred strip below both lobby panels. Each visit starts with the tip about building words and winning during another player's turn. Tips repeat after the last one and advance every 8 seconds. The messages crossfade. With reduced motion, tips change without animation.

## Play Again

The host can send `lobby:restart` after a match finishes.

- In a friends room, the server keeps the settings and connected players. It sends `lobby:restarted`, then `lobby:state`. Clients use the current connection when they return to the lobby.
- In a bot room, the server keeps the settings, the same bots, and their difficulties. It deals a fresh deck and sends a personalized `game:state` with a new `matchId`. The client resets its turn clock and board controls for the new match.

## Bot play

The server builds the bot dictionary index at startup. Each bot plans from its own cards and the public table state. Bots use the same draw, board edit, discard, and win transitions as human players. The server sends a private draw only to the player who drew it.

| Difficulty | Pause between cards on its own turn | First placement on another player's turn | Word choice |
| --- | --- | --- | --- |
| Easy | 2–3 seconds | 12–20 seconds | Builds one row at a time from a list of 3,000 common words. |
| Medium | 1.5–2.5 seconds | 8–14 seconds | Plans across rows from a list of 10,000 common words. Keeps completed words in place during placement. |
| Hard | 1–2 seconds | 5–8.5 seconds | Uses the full dictionary and can rearrange completed words. Tries up to 64 word combinations per search. |

Bots pause longer after they complete a word. The pause between placements is also longer on another player's turn. The room's turn timer applies to bots. If a custom word length is missing from a bot's list, the bot uses the next larger list that has words of that length.

The common word lists use the English frequency data from FrequencyWords by hermitdave, based on OpenSubtitles 2018. The bundled list removes the counts and keeps the first 10,000 entries that use only letters `a` through `z` and occur in the game dictionary. It uses the CC BY-SA 4.0 license. [FrequencyWords](https://github.com/hermitdave/FrequencyWords), [OpenSubtitles 2018](https://opus.nlpl.eu/OpenSubtitles2018/corpus/version/OpenSubtitles), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

A bot can place cards during any live turn. Each placement can win the match. Bot planning occurs outside the room lock. Before each action, the server checks that the match, turn, and bot board still match the planning snapshot. When a match ends, the server cancels its bot routines. If the host leaves a waiting bot room, the server removes the room. A disconnect in a waiting lobby uses the five-second grace period. During play the game pauses for up to two minutes per interruption. An explicit forfeit deletes the bot room. After a win the server keeps the seat for reconnection. See [active match recovery](match-recovery.md).
