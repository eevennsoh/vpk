# Project Butter v2

Project Butter v2 opens Full Butter inside VPK. The local preview uses the registered personal checkout's live server when configured. Its catalog preview includes a native VPK List for trying summary edits.

## Sub-features

- `butter-v2-workspace` opens the complete local Board, List, and Work Item flow inside the project page.
- `butter-v2-board-drag` moves a work item between Board columns inside the Full Butter frame.
- `butter-v2-previews` opens Team Butter and My Butter when their local preview URLs are configured.
- `butter-v2-list-summary` reveals the edit action on row hover or keyboard focus and lets you edit the summary.

## How to get to it (user POV)

- Open `/butter-v2` directly.
- In the Projects catalog, open the Project Butter v2 preview at `/preview/projects/butter-v2` to try the List.

### State entry

- Set `item` in the `/butter-v2` query to open a work item directly. The `role=member` query opens the workspace in its member mode.

## Driving it with control-vpk

Preconditions:

- `pnpm control-vpk doctor` reports a healthy frontend for this worktree.

- Open `/butter-v2` with `pnpm control-vpk open-target /butter-v2`. Confirm the Full Butter frame renders Board, then switch to List and open a work item. The outer page stays on `/butter-v2`.
- Open `/preview/projects/butter-v2` to verify the native List.
- Hover the first summary or tab into its row. Confirm that the edit action appears and the summary has room again after the pointer and focus leave.
- Activate the edit action, change the summary and press Enter. Confirm the row displays the edited text.
- Run `pnpm control-vpk capture /butter-v2` for the light-theme screenshot and accessibility results.
- Run `VPK_BUTTER_V2_E2E=1 pnpm exec playwright test tests/projects/butter-v2.spec.ts --grep 'moves a Board work item'` to drag R1S-14 from Backlog to Planning inside the frame and verify its new column. Set `PLAYWRIGHT_BASE_URL` to the verified VPK origin when another checkout serves the reported URL.
- Run `VPK_BUTTER_V2_E2E=1 pnpm exec playwright test tests/projects/butter-v2.spec.ts` to verify Grab can target a Board card, switch views, and open a Work Item deep link inside the local frame.
- Run `VPK_BUTTER_LIVE_E2E=1 pnpm exec playwright test tests/projects/butter-v2-catalog.spec.ts --grep 'live Butter catalog'` to verify the Board and List block previews open their named tabs on the live server.

## Gotchas

- For local edits, use the [Butter live preview setup](../../vpk-protobox/references/setup-preview.md#butter-live-previews). The first visit can take longer while the dev server prepares dependencies.
- To make a saved snapshot with the Jira gallery theme and styles, build from the Atlassian checkout with `VITE_BIFROST_VERSION='' NODE_OPTIONS=--max-old-space-size=12288 yarn workspace @prototyping/gallery exec vite build --base /prototypes/butter/ --outDir <private-build-directory>`.
- Serve that build with `yarn workspace @prototyping/gallery exec vite preview --base /prototypes/butter/ --outDir <private-build-directory> --host 127.0.0.1 --port <port> --strictPort`. Set `VPK_BUTTER_V2_RUNTIME_ORIGIN` in `.env.development.local` to `http://127.0.0.1:<port>/prototypes/butter/teamwork/jira/full-butter` to use the gallery route. Use a loopback origin alone for a standalone hash-router build.
- Restart VPK after changing the relay origin so Next reloads its rewrites. The development server relays `/prototypes/butter` for local requests, so Grab can inspect the frame on VPK's own origin.
- Keep saved build output outside tracked VPK files. When using a saved gallery, opening `/butter-v2` starts the configured gallery build on demand. **Try again** appears if startup fails.
