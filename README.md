# Word Dash

Race your friends or play against bots in this multiplayer word game. Use your
letter cards to fill each row on your board with a valid word. **You can win
even during another player's turn.**

[Play Word Dash](https://word-dash.rasmalai.dev)

## How to play

Each player gets a hand of letter cards. All players have the same target word
lengths. Each row on your board holds one word.

1. On your turn, take one card from the draw pile or the discard pile.
2. Arrange your cards to make words. You can move cards at any time, even while
   another player takes a turn.
3. To end your turn, discard one card from your hand or board.

The first player to fill every row with a valid word wins immediately.

For example, if the host sets the word lengths to `3, 4`, you need a
three-letter word and a four-letter word. If you already have **CAT** in the
first row and the letters **S**, **T**, **A**, and **R** in your hand, you can
place **STAR** in the second row and win without waiting for your turn.

## Start a game

- **Play with friends.** Enter your name and select **Create lobby**. Select an
  empty seat to share the invitation link. Your friends can open the link,
  enter their names, and select **Join lobby**.
- **Play against bots.** Choose one to three bots. In the lobby, select a bot
  card to change its difficulty. The levels are Easy, Medium, and Hard.

The host sets the word lengths and the turn timer, then starts the game.
Choose a preset or select **Custom** and enter the length of each word,
separated by commas. The timer can range from 30 seconds to 3 minutes.
If time runs out after you draw, the game discards the card you drew.

## Controls

| Input | Action |
| --- | --- |
| Mouse | Drag a card to an empty slot. To discard a card, drag it to the discard pile. |
| Touch | Tap a card, then tap an empty slot or the discard pile. |
| Keyboard | Press `Shift+B` to select the board. Use the arrow keys to move between slots. |

## Run Word Dash locally

The frontend uses React, TypeScript, and Vite. The Go server handles API
requests and sends live game updates over WebSockets. By default, the server
keeps game data in memory. Redis is optional.

Install Go 1.26.1, Make, and Node.js 24 with npm. Open two terminals in the
repository root.

In the first terminal, start the Go server on port `8080`.

```sh
cd backend
make run
```

In the second terminal, install the frontend dependencies and start Vite.

```sh
cd frontend
npm ci
npm run dev
```

Open the local URL that Vite prints, usually <http://localhost:5173>.
Vite forwards API requests and WebSocket connections to the Go server.

See the [local development guide](docs/internal/local-development.md) for
network play, Redis setup, and environment variables.

## License and credits

Word Dash uses the [MIT License](LICENSE).

The common word lists for bots use data from
[FrequencyWords](https://github.com/hermitdave/FrequencyWords), based on
OpenSubtitles 2018. The lists use the
[CC BY-SA 4.0 license](https://creativecommons.org/licenses/by-sa/4.0/).
See [Bot play](docs/internal/room-modes.md#bot-play) for details about the
source data and how the lists were filtered.
