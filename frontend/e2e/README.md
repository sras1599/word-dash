# Word Dash browser scenarios

Run commands from `frontend/`. Use the project's Node and Go toolchains
and the locked frontend dependencies. The runner uses the existing
`playwright/test` entry point and the configured Chromium executable
at `/usr/bin/chromium`. The restart scenarios need Redis 7 or later
with `redis-server` on PATH or Docker access for `redis:7-alpine`.

| Command | Selection |
| --- | --- |
| `npm run e2e` | All scenarios with short timers and four workers |
| `npm run e2e:quick` | Short timers, excluding the slow and Redis scenarios |
| `npm run e2e:production` | All scenarios with normal server defaults, on the local test servers |
| `npm run e2e -- --workers=2` | Limit parallelism on smaller machines |
| `npm run e2e -- e2e/forfeit.spec.ts` | Leave, retry, stale seats and invitation reuse |
| `npm run e2e -- --grep @redis` | Backend restart with isolated Redis |
| `npm run e2e -- --grep @slow` | Expiry scenarios |
| `npm run e2e:headed` | Show browser windows |
| `npm run e2e:ui` | Select scenarios in Playwright UI |
| `npm run e2e:report` | Open the last HTML report |

## Timing and isolation

| Server clock | Short | Production |
| --- | ---: | ---: |
| Turn | 10 s | 90 s |
| Turn grace | 2 s | 15 s |
| Cumulative allowance | 8 s | 120 s |
| Empty friends room | 8 s | 120 s |
| Bot recovery | 8 s | 120 s |

The suite measures real server time. Set `E2E_TIMING=production` to use
normal timings with any command. The home page keeps its three-second
countdown in both profiles. A short run can be sensitive to CPU load.
Reduce the worker count if browser startup takes most of a grace period.

Keep port 15173 free for Vite. Playwright builds the Go binary once per
run. Each worker starts its own in-memory server on a free port and
creates fresh rooms and browser contexts for each test. The Vite test
configuration reads the worker's API and WebSocket origins from the
browser context. Redis tests each get a dedicated Go process and a
temporary Redis instance. A restart keeps that test's port and database.

The Go server uses its normal all-interface bind. Run the suite on a trusted
machine. Tests override REDIS_URL. No development server or existing
Redis database is needed.

Each player has an independent browser context. Actions use the visible
controls. Some assertions request a private game snapshot over the current
socket to compare card IDs, clocks and turn sequences. Traces, screenshots, video and server logs can contain session data.
Keep the generated reports private.

## Device coverage

The mobile scenarios use a touch-enabled Chromium viewport. They exercise
browser history, a reload, loss of a socket, offline retries and recovery.
On an Android phone, also try the system back gesture, switching apps,
locking the screen and switching between Wi-Fi and mobile data. Browser
emulation cannot reproduce Android process suspension or radio handover.
