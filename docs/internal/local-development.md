# Play Word Dash over the local network

Run `make run` from `backend/` to start Go on port `8080`. In a different
terminal, run `npm run dev -- --host` from `frontend/`. On a phone connected to
the same network, open the Network URL that Vite prints. Vite can use any
available frontend port.

The browser sends REST requests under `/api` and opens the WebSocket at
`/realtime/ws` on the Vite host and port. Vite removes the prefix and forwards
the request to Go at `127.0.0.1:8080`. This setup uses the same origin for the
page and the REST requests.

The Vite proxy applies during frontend development. `VITE_API_URL` and
`VITE_WS_URL` override the frontend defaults when set. To use the proxy,
remove local overrides and restart Vite.

On a touch screen, tap a card in your hand or on the board. Then tap an empty
slot to place the card there. A tap on an empty slot with no selected card has
no effect. With a mouse, click a slot to select it. With a keyboard, press
`Shift+B` to select the board and use the arrow keys to move between slots.
