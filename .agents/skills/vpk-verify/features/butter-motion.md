# Project Butter Motion

Project Butter Motion is a gallery of Jira interaction studies. Its first scene presents the expanded unlinked agent sessions column beside the Payments SDK Kanban columns.

## Sub-features

- `butter-motion-drag-drop` opens the expanded session column and Kanban board for drag-and-drop interactions.
- `butter-motion-list` opens the standalone List gallery scene.

## How to get to it (user POV)

- Open `/butter-motion` directly or open the Project Butter Motion preview at `/preview/projects/butter-motion`.
- Use the gallery tiles to select `Board` or `List`.

## Driving it with control-vpk

Preconditions:

- `pnpm control-vpk doctor` reports `"ok": true` for this worktree.

- **Open Board.** Run `pnpm control-vpk open-target /butter-motion`. Confirm the `Board` gallery tile is selected, the expanded `Unlink sessions` region is visible beside the Kanban columns, and Jira navigation and board header controls are absent.
- **Switch to the list.** Run `pnpm control-vpk browser find role button click --name "Select List"`, then `pnpm control-vpk browser snapshot -i --compact`. Confirm list rows are visible.
- **Return to Board.** Run `pnpm control-vpk browser find role button click --name "Select Board"`, then `pnpm control-vpk browser snapshot -i --compact`. Confirm the session column is expanded and the board columns are visible.
- **Capture proof.** Run `pnpm control-vpk capture /butter-motion --wait-text "Unlinked agent sessions"` for the light-theme screenshot, accessibility snapshot, console, and accessibility results.
- **Cleanup.** Run `pnpm control-vpk cleanup` after verification.

## Gotchas

- The session count changes while the demo runs; check the `Unlink sessions` label rather than an exact count.
- Opening Rovo chat and sending a message require a healthy backend and are outside this recipe.
