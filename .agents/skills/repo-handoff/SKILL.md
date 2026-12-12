---
name: repo-handoff
description: Produce a complete, dense technical brief of a repository so another agent without repo access can reason accurately about it. Use when handing off context to another LLM or agent, generating an architecture/mechanics spec, onboarding an agent for UX/code review, planning features externally, or when asked to explain how a repo works end to end.
---

# Repo Handoff

Generate a self-contained markdown brief that lets a receiving agent with zero repository access accurately predict system behavior, edge cases, and constraints.

## When to Use

- Passing a codebase to another agent for feature design, UX review, debugging, or critique
- Turning an existing repo into a single authoritative spec
- Summarizing mechanics, rules, or architecture before a major refactor

## Workflow

1. **Inspect source code directly.** Do not trust READMEs, comments, or filenames alone; report what is actually implemented.
2. **Set scope before writing.** For small-to-medium single-purpose repos, cover the whole repo in one brief. For large repos or monorepos, do not flatten everything into a shallow summary:
   - If the user's goal targets one service, package, or subsystem, brief only that slice and list external boundaries it touches.
   - If no slice is given, emit a shallow repo map (packages/services, responsibilities, shared contracts, inter-service dependencies) and offer separate per-module briefs.
3. **Identify repo type and downstream goal.** Keep the 8-section spine, but adapt sections 3-5 using the Repo-Type Adaptations table below and concentrate depth on what matters for the receiving agent's task (e.g., state machines and rules for a game; contracts for a library; routes and UI states for a UX review).
4. **Write the brief using the template below.** Save it to `/tmp/<repo-name>-handoff.md`. If that file already exists, choose an unused filename in `/tmp`. Omit sections only when genuinely not applicable (note why in one line).
5. **Run the self-check before finishing.** Ask: "Given only this document, could a capable agent predict what happens on both normal and edge-case inputs without guessing?" Patch any ambiguity.
6. **Report completion.** Tell the user the brief is ready and give its file path. Keep the brief and its summary out of chat.

## Output Template

### 1. System Overview

- 2-3 sentences: what the software does, who uses it, and where it runs.
- Tech stack (include versions only when they affect behavior or compatibility).
- Scope note (if this brief covers a subset of a larger repo, name what is excluded).

### 2. Architecture & Ownership

- High-level layout of key modules/directories and what each owns.
- Skip boilerplate, lockfiles, assets, and generated directories.

### 3. State & Data Model

- Core entities, schemas, or types.
- Source of truth for each piece of state, its lifecycle, and persistence layer.
- Sync boundaries (e.g., client vs. server authority, caching, offline behavior).

### 4. Core Flows, Rules & Mechanics

- Deterministic step-by-step logic for primary user/system flows.
- State transitions, scoring/business formulas, timers, retries, validation rules, and exact constants or thresholds.
- Prefer tables or compact state-transition lists over prose.

### 5. Interfaces & Contracts

- Routes/screens, API endpoints, WebSocket/event payloads, or CLI flags with exact inputs, outputs, and error states.

### 6. Invariants & Implicit Assumptions

- Conditions that must always hold true, ordering dependencies, and coupling that will silently break if changed.

### 7. Known Gaps, Debt & Gotchas

- Stubbed or partial features, hardcoded values, workarounds, platform quirks, and any drift between docs and code.

### 8. Run & Verify

- Exact commands to install, run locally, build, and test.
- Required environment variables (names and purpose only, never values).

## Repo-Type Adaptations (Sections 3-5)

Default to the template above for applications (games, web apps, APIs, CLIs, bots). For other repo types, remap sections 3-5 as follows:

| Repo Type | Section 3 (State / Data) | Section 4 (Flows / Logic) | Section 5 (Interfaces) |
| --- | --- | --- | --- |
| **Library / SDK** | Core types, config options, defaults, mutable internal state | Key execution paths, lifecycle hooks, extension points, side effects | Exported public API surface, signatures, errors, compatibility guarantees |
| **Infra / IaC** | Managed resources, state backend, environment diffs (dev/stage/prod) | Provisioning/apply order, promotion flow, scaling and failover behavior, blast radius | Inputs/variables, outputs, exposed endpoints, IAM/network boundaries |
| **Data / ML Pipeline** | Sources, sinks, input/output schemas, produced artifacts/models | DAG/stage order, transforms, schedules, retries, sources of non-determinism | Trigger mechanisms, downstream consumers, SLAs, quality checks |
| **UI-Heavy / Static** | Content sources, client/URL state, theme/design tokens | Navigation flow, responsive breakpoints, interactive/empty/error states | Routes, component props (if reusable), external embeds/APIs (note that visuals need screenshots alongside this brief) |

## Authoring Rules

- **Be concrete, not descriptive.** State exact limits, payloads, status codes, and conditions. Cut vague adjectives like "clean," "fast," or "intuitive."
- **Separate actual from intended.** Explicitly label anything that is planned, disabled, or partially wired up.
- **Anchor non-obvious logic.** Cite relative file paths (e.g., `src/engine/scoring.ts`) next to subtle rules so follow-up prompts can target the right file.
- **Avoid code dumps.** Summarize behavior precisely; include a short snippet only when a type definition, payload, or formula is clearer in code than in prose.
- **Never leak secrets.** Redact tokens, keys, credentials, and private URLs.
- **Flag unknowns.** If behavior depends on an external service, uninspected binary, or missing config, state that explicitly instead of guessing.
