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

## Manual commands

Run each command from the repository root.

```bash
docker compose up -d redis       # Start Redis on port 6379
cd backend && make run           # Run REST and WebSockets on :8080
cd backend && make build         # Build backend/bin/server
cd backend && make test          # Run all Go tests
cd backend && make lint          # Run golangci-lint
cd frontend && npm ci            # Install locked frontend dependencies
cd frontend && npm run dev       # Start Vite on :5173
cd frontend && npm run build     # Type-check and create production assets
cd frontend && npm run lint      # Run ESLint
cd frontend && npm run storybook # Browse component stories on :6006
cd frontend && npx vitest run    # Run Storybook browser tests
```

## Configuration

The backend works in memory when `REDIS_URL` is unset. REST, health checks, and WebSockets share `PORT` (default `8080`). Common variables include `PORT`, `REDIS_URL`, `CORS_ORIGIN`, `TURN_DURATION_MS`, and `DEFAULT_WORD_LENGTHS`; the frontend uses `VITE_API_URL` and `VITE_WS_URL`.
