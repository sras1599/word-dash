# Word Dash

The user verifies changes. Report what changed. Do not write or edit tests. Do not test or verify changes, including builds, lint, type checks and manual checks.

Never commit credentials or local environment files. See [local development](docs/internal/local-development.md) for manual commands, ports, Redis and environment variables.

Match nearby formatting. Update `docs/internal/` when contracts or workflows change.

- Go (`backend/`) — entry in `cmd/server`, handlers in `api/`, settings in `config/`, domain and storage in `internal/`. Use `gofmt`, lowercase packages, PascalCase exports and descriptive error wrapping.
- React, TypeScript and Vite (`frontend/`) — use `src/{pages,components,lib}` for pages, shared UI and clients respectively. Static files go in `public/`. Follow TypeScript, React Hooks and Storybook ESLint rules. Use PascalCase for components and directories, camelCase for functions and variables. Keep CSS and stories beside components.

## UI changes

Before editing, read the [design system guide](docs/internal/design-system.md) and relevant pages in `frontend/src/design-system/`. Identify affected components, tokens, screens and states.

- Follow the guide for reuse, shared roles, component variants and local layout. Avoid page overrides of shared styles. Document exceptions and reasons.
- Preserve keyboard access, accessible labels, visible feedback, responsive layouts and reduced motion.
- Include applicable Storybook updates with the change. Show new components, variants and states with production components. Update guidance when decisions change. Use MDX if a story edit would change a test.
- Report design system changes or explain why the reference still applies. List screens and states for user verification.

## Contributions

Use focused, imperative commits (e.g. `fix:`, `ui:`, `docs:`, `chore:`, `dev:`). PRs should explain behavior, API and configuration changes, link issues and include UI screenshots.
