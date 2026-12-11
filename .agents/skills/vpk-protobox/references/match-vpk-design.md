# Match a VPK design in the native source

`vpk-protobox --match` implements a design that already exists in VPK inside the native prototype. VPK is the reference. The native checkout stays the only owner of the prototype's code, so nothing is kept in step between the two repositories afterwards.

## Resolve the reference and the target

1. Resolve the VPK reference the user names: a component, block, or route. Find its source with `pnpm control-vpk where <path|slug>` and open its rendered route. Read the component, the states it renders, and the tokens it uses ([token catalog](../../vpk-design/references/tokens.md)).
2. Resolve the native target in the registered personal checkout. Find the file that renders the matching surface by searching for distinctive text or a class seen in the live preview. Verify that checkout's branch, HEAD, and dirty state as in [Identify the project](../SKILL.md#identify-the-project).
3. When the user names only one side, find its counterpart from the visible surface and state the pair before editing.

## Translate the design

- Carry over what the viewer sees: layout, spacing, type, color, radius, elevation, copy, motion timing and easing, and each state the reference renders (hover, focus, pressed, disabled, empty, loading).
- Write it the way the native project already writes UI. Follow its `AGENTS.md`, component primitives, styling approach, and file layout. Leave Tailwind class strings, shadcn primitives, `@/` imports, and VPK helpers in VPK.
- Map each VPK semantic class to the ADS token behind it. `app/shadcn-theme.css` shows the `--ds-*` variable for a class such as `bg-surface-raised`. Use that token in the form the native project uses.
- Reuse a native component that already does the job, and change only the target surface. Keep native data, fixtures, and behavior unless the user asks to change them.
- Treat the VPK reference as read-only in this mode.

## Compare side by side

1. Keep the [live preview connected](setup-preview.md#check-hot-reload) so each saved edit appears in the frame without a build.
2. Open the VPK reference route and the native surface in the connected VPK preview at the same viewport and theme. Compare computed sizes, spacing, colors, and fonts on the matching elements, then screenshot both. Exercise each state that was carried over.
3. Report the reference and target pair, what now matches, any deliberate difference and the native constraint behind it, the native files changed, and the checkout's branch, HEAD, and dirty state. Deliver the change with [`--ship`](../SKILL.md#ship-native-changes) when the user asks.

When the VPK design changes later, run `--match` again for that pair.
