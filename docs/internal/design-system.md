# Word Dash design system

Run `npm run storybook` from `frontend/`. Open **WordDash → Design system**.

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

See [hand controls](hand-controls.md), [room sessions](room-sessions.md), [room modes](room-modes.md) and [match recovery](match-recovery.md) for the behaviour behind the examples.
