# Word Dash design system

For user review, run `npm run storybook` from `frontend/`. Open **WordDash → Design system**.

| Question | Reference |
| --- | --- |
| What should a player notice first? | Principles |
| Which colour, type, spacing, edge, motion or layer should I use? | Foundations |
| Which control and state should I use? | Shared components |
| How do I distinguish selection, a legal move and a warning? | Game components |
| What happens when a player joins, leaves or loses a connection? | Patterns |
| How does a full screen look at another viewport size? | Screen reference and Production screens |

The root values in `frontend/src/index.css` apply to the app, portals and Storybook. Use a role such as `--wd-text-danger` in a component. Keep layout rules beside the component. The Party shell owns the background and loads motion features. The game uses a still backdrop. Keep the lobby Back button and logo.

Use Button for the action and TactileButton for sound. Use Panel for the surface and GamePanel for game layout. Use SegmentedControl for a choice and SegmentedToggle for the Party selection sound and animation. Use the native disabled state for an unavailable option or button.

The reference pages live in `frontend/src/design-system/`. Use MDX for guidance and examples. Production screens use mock data and an in-memory router. A full layout can show a saved seat, a network interruption or a result without a live server. The mock rooms do not implement gameplay. Existing stories with play functions also serve as tests.

## Maintain the design system

Before editing, identify what the player should see or do differently. Read the relevant reference pages and trace the component or token to its consumers. Include temporary states, compact previews and dialogs where applicable.

### Choose where to make the change

| Scope | Implementation | Reference to update |
| --- | --- | --- |
| A shared visual role changes | Change its `--wd-*` token in `index.css`. Choose tokens by purpose. Two roles can share a colour today and change independently later. | `Foundations.mdx` if the role, value shown in prose or usage guidance changes |
| All uses of a component change | Edit the component and its colocated CSS. | `SharedComponents.mdx` or `GameComponents.mdx` if usage, states or examples change |
| One use needs a distinct reusable treatment | Add a named variant or state to the component. Keep the existing default for other consumers. | Show both treatments and explain when to choose each one. |
| One screen needs different spacing or placement | Keep the layout in that screen. Explain any exception to a shared rule. | `ScreenReference.mdx` if the layout guidance or available previews change |
| A player flow changes | Update the components that own the interaction and the applicable workflow in `docs/internal/`. | `Patterns.mdx` and any affected screen examples |

### Add a component or token

1. Look for a component with the same purpose. Compose existing controls first. Create a component when it has a distinct responsibility.
2. Use existing roles for text, surfaces, borders, feedback and motion. If a shared role is missing, name it by purpose and define it once. Keep one-off geometry and artwork local.
3. Define the applicable states, including selected, disabled, pending and error states. Preserve keyboard operation, accessible names and reduced motion. Pair colour with another cue when players need to distinguish states.
4. Add a usage example to the relevant MDX page. Import the production component and use `Examples.tsx` for interactive examples. Show how it behaves in a narrow layout when space affects the design.

### Example — Change the appearance of a completed word

First decide whether the change applies to the local board, opponent previews, winning words or all three.

- For the local valid letter face, change `--wd-word-valid`. Changing the underlying mint palette value would also affect unrelated artwork.
- For the row treatment, edit `components/WordRow/WordRow.css`. The playable board colours the faces. The opponent preview colours the tray. Consider the compact result separately.
- For a completion animation, edit `WordRow.tsx`. Keep pending rows neutral and preserve the reduced-motion path. A visual change does not require a change to word validation.
- The Word board example renders the real component. If the existing example already shows the new appearance and the guidance remains accurate, no MDX edit is necessary. If the meaning or treatment changes, update `GameComponents.mdx` and add any missing example in the same change.

### Retire a component, variant or token

Identify all consumers, including Storybook examples, SVG artwork and animation code. Move them to the replacement. Remove the old exports, styles, aliases and guidance together. If a test still depends on the old interface, leave that dependency intact and identify it in the handoff. Agents must not edit tests.

### Hand off for user verification

Describe the visible change, the affected screens and any intentional exceptions. Name the Storybook examples to review. For a completed word, include valid, invalid and pending rows, selected and drawn cards, the opponent preview and the match result. The user performs all verification under [the repository instructions](../../AGENTS.md).

See [hand controls](hand-controls.md), [room sessions](room-sessions.md), [room modes](room-modes.md) and [match recovery](match-recovery.md) for the behaviour behind the examples.
