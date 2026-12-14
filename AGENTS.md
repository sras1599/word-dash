# Repository Guidelines

## Project Structure & Module Organization

Word Dash is split into two applications:

- `backend/` contains the Go server: entry points in `cmd/server`, handlers in `api/`, configuration in `config/`, and domain/storage code in `internal/`.
- `frontend/` contains the React, TypeScript, and Vite client: pages in `src/pages`, reusable UI in `src/components`, shared clients in `src/lib`, and static files in `public/`.
- `docs/internal/` documents architecture, protocols, game behavior, and UI. Update it when changing contracts or workflows.
- `docker-compose.yml` provides the optional local Redis service.

## Build, Test, and Development Commands

For manual use, run commands from the applicable application directory:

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

## Coding Style & Naming Conventions

Format Go with `gofmt`; use lowercase package names, exported `PascalCase` identifiers, and descriptive error wrapping. Frontend code follows ESLint’s TypeScript, React Hooks, and Storybook rules. Use `PascalCase` for components and directories (`Card/Card.tsx`), `camelCase` for functions and variables, and colocate `.css` and `.stories.tsx` files. Preserve nearby formatting.

## Frontend Design System

Before changing the UI, read [the maintenance guide](docs/internal/design-system.md) and the relevant reference pages in `frontend/src/design-system/`. Identify the affected components, tokens, states and screens.

- Reuse existing components and tokens. Change a shared visual role in `frontend/src/index.css` and shared behaviour or appearance in the component that owns it.
- Keep layout and geometry local. Use a component variant for a distinct reusable state. Avoid page overrides of shared appearance. Document intentional exceptions and their reasons.
- Preserve keyboard access, accessible labels, visible feedback, responsive layouts and reduced motion support.
- Include applicable Storybook updates in the same change. Document new components, variants and states with examples that render the application components. Update guidance when a design decision changes. Use MDX for examples that would otherwise require editing a test.
- In the handoff, state what changed in the design system or why the existing reference still applies. List the affected screens and states for the user to verify.

## User Verification

Do not write or edit tests. Do not test or verify your changes. This includes builds, lint checks, type checks, and manual checks. When you finish a task, tell the user what changed. The user will verify the changes.

## Commit & Pull Request Guidelines

Recent commits use imperative prefixes such as `fix:`, `ui:`, `docs:`, `chore:`, and `dev:`; scoped forms like `chore (ui):` also appear. Keep commits focused. Pull requests should explain behavior, note API or configuration changes, link issues, and include UI screenshots.

## Configuration & Security

The backend works in memory when `REDIS_URL` is unset. REST, health checks, and WebSockets share `PORT` (default `8080`). Common variables include `PORT`, `REDIS_URL`, `CORS_ORIGIN`, `TURN_DURATION_MS`, and `DEFAULT_WORD_LENGTHS`; the frontend uses `VITE_API_URL` and `VITE_WS_URL`. Never commit credentials or local environment files.
