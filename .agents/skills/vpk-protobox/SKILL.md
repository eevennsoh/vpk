---
name: vpk-protobox
description: Connect Protobox projects to VPK, troubleshoot previews and hot reload, add synced native component or design previews with --add, implement a VPK design in the native source with --match, list every linked project and component with --list, copy a project or one component into a side branch for variants with --clone, open native branches with --preview, sync team changes with --pull, ship native changes with --ship, and update hosted previews with --publish.
metadata:
  validation_command: node --test .agents/skills/vpk-protobox/scripts/vite-relay.test.mjs scripts/refresh-protobox-previews.test.mjs scripts/list-protobox-links.test.mjs scripts/protobox-clone.test.mjs lib/protobox-clones.test.mjs
---

# VPK Protobox

The native Git repository owns the prototype source, fixtures, and assets. VPK owns its route, catalog entry, and preview connection.

## Integration principles (non-negotiable)

Read [Integration architecture and rules](references/integration-architecture.md) before onboarding a new Protobox project, adding component/view previews, matching a VPK design, or starting an iterative clone session.

- **Live HMR first, saved snapshots last:** Never put static production builds (`protobox:clone build`, `build:butter-work-item`, `refresh:protobox-previews --saved`) inside an iterative edit loop. Production builds take 3–4 minutes and up to 12 GB RAM; always iterate against a live Vite dev server (`<1s` HMR) and build the saved snapshot once at the end when the user signs off or asks to update the saved VPK route.
- **One live dev server per active worktree:** Reuse a single Vite dev server for a checkout's project route and all of its harvested component/view previews (selecting views via native route or query param). When running a clone worktree concurrently alongside the personal checkout, isolate its loopback port and Vite `cacheDir`, run it detached outside the VPK worktree, and stop it once the final snapshot is built.
- **Fallback hierarchy:** Prefer live HMR runtime -> versioned saved snapshot (`builds/<buildId>/` promoted atomically via `latest.json`) -> local fixture or explicit diagnostic message.
- **Serving-checkout discipline:** Machine-local Protobox state (`output/protobox/<vpk-slug>/connection.json`, `clones.json`, saved `builds/`, `.env.development.local`) is gitignored and lives per VPK checkout — always run clone/snapshot commands in the VPK checkout that serves the user's browser URL.

## Identify the project

- Resolve the native repository, prototype directory, and VPK slug and route. Start with the saved project connection, the user's links, and the native repository's worktree list and collaboration rules. For a VPK route, match it in a project's [link record](#list-linked-projects-and-components), `components/projects/*/protobox.json`, and use the owning project directory as the VPK slug.
- Resolve and verify the registered personal branch and canonical team branch, including each worktree and remote. All modes use these project-specific roles.
- Verify each checkout's remote, current branch, HEAD, and dirty state before editing or syncing. A VPK worktree and a Protobox worktree are separate repositories even when the VPK page shows the prototype.
- Use the registered personal checkout for a working preview and the team checkout to review merged changes. Honor a specifically requested branch or worktree. Follow the source repo's workspace instructions and dependency tooling. VPK uses pnpm.

## List linked projects and components

Use `vpk-protobox --list` to show everything VPK takes from Protobox. Run `pnpm run list:protobox-links` from the VPK checkout (`-- --json` for structured output) and relay its result: each linked project with its routes, each component preview with its routes and build script, each [clone](#clone-a-project-or-component) with its branch and routes, and the branch and build this machine currently serves.

Each project's tracked `components/projects/<vpk-slug>/protobox.json` is the system of record. It holds the project's name, native project path and team branch, its own VPK routes, and its component previews. Create it when [connecting a project](#connect-a-vpk-preview) and add to it on every [`--add`](#add-a-component-or-design-preview), so the list stays complete. Keep the native remote, worktree paths, and ports in the ignored connection file.

## Preview native changes

| Invocation | Native preview source |
| --- | --- |
| `vpk-protobox --preview branch` | The project's registered personal checkout, including saved local edits. |
| `vpk-protobox --preview main` | The project's canonical team checkout. |

Open the selected checkout's [live native URL in a new browser tab](references/setup-preview.md#open-a-native-branch-preview). Resolve the branch name, server origin, and entry path from the project. Confirm that a saved change reaches the open preview. When hot updates are unavailable, reload the live preview to read the saved source.

In the final reply, put the full clickable native preview URL together with the native repository and exact Git branch. Read the branch and short HEAD from the checkout serving that URL and say whether it includes uncommitted edits.

For a shared hosted link, [verify the deployed build and the reported interaction](references/setup-preview.md#verify-a-hosted-preview).

## Connect a VPK preview

Read [Preview setup and verification](references/setup-preview.md) for onboarding a route or debugging a stale or blank frame. Follow [Switch the connected preview](references/setup-preview.md#switch-the-connected-preview) when the user explicitly asks to change the checkout VPK serves.

Use the live personal checkout for local editing. When onboarding a project, [record its link](references/setup-preview.md#record-the-project-link) so `--list` shows it. [Register each component's live VPK routes](references/setup-preview.md#register-harvested-component-previews) in the same record, including their starting views. Register a saved build alongside a live route when it is needed for sharing or offline use.

Save the working connection under ignored `output/protobox/<vpk-slug>/connection.json` when setting up a project or changing its VPK runtime. Record the native remote and project path, both branch/worktree pairs, the runtime mode and selected checkout, the native and VPK entry URLs, the relay origin if used, and the hosted preview URL for each branch (`hostedPreviews`). Revalidate that information before reuse. Put local runtime settings in the VPK checkout's ignored env files.

## Add a component or design preview

Use `vpk-protobox --add` with the Protobox component, view, or design state to bring into VPK. Accept a native preview URL, a named view, or a target identified from the conversation. Follow [Add a native component preview](references/add-component-preview.md) to connect the VPK entry to the native dev server, register the live route, and verify that a save reaches it. When the entry also registers a saved build, build its snapshot in the checkout that shows VPK and verify the saved route. Future pulls use the same connection.

## Iterate on native changes

Edit the native source in the target checkout (registered personal checkout or clone worktree) and verify against a **live HMR dev server** so every saved edit appears in `<1s` with zero rebuilds. [Check hot reload](references/setup-preview.md#check-hot-reload) once per session, before the first edit. Use fast targeted native unit tests (`node --test ...`) to check logic during iteration — never trigger a full production build between edits.

Component previews registered as live follow the personal checkout's single dev server. Saved snapshots are strictly the offline/fallback artifact (and the final publication step for `?clone=<slug>` routes): [build snapshots](references/setup-preview.md#build-saved-snapshots) only after adding a component, after syncing a saved-only surface, or once at the end of an iterative round when the user is ready.

## Match a VPK design

Use `vpk-protobox --match` when a VPK component, block, or route is the design the native prototype should follow. Follow [Match a VPK design in the native source](references/match-vpk-design.md) to implement it in the target native checkout in the native project's own idiom and compare the two side by side over live HMR. The native checkout remains the only owner of the prototype's code.

## Clone a project or component

Use `vpk-protobox --clone` when the user wants a copy to change without touching the personal or team branch: a variant, a fork, another direction for the content, layout, interaction, motion, or UI. Name what to copy and a short clone name. Follow [Clone a project or component](references/clone.md).

**Distinguish single-component vs. whole-project clone up front** (the user will usually specify which one they want; if it is ambiguous, ask before creating or wiring the clone):

| Scope | Create command | `clones.json` `scope` | What VPK renders |
| --- | --- | --- | --- |
| **Single component** (e.g., Work Item, Board, List) | `pnpm run protobox:clone create <vpk-slug> <clone-slug> --component <directory>` | `["<directory>"]` | **Only the isolated component** on its component routes or host slot (e.g., `surface="work-item"` with no app top nav, left sidebar, or surrounding project/board chrome). |
| **Whole project** | `pnpm run protobox:clone create <vpk-slug> <clone-slug>` | `"project"` | The full project route (full app chrome and views, `surface="project"`) plus every component route. |

A native clone worktree always holds the whole prototype repo, so scope enforcement lives in VPK's clone registry, route resolver, and live/saved entry URL. When setting up a **single-component clone**, always wire the component's isolated surface/query (never the whole-project shell) and verify in a browser screenshot that only the cloned component renders.

**During active iteration, run a dedicated live Vite HMR server on a free loopback port against the clone worktree** so edits update in `<1s` without rebuilding. Only run `pnpm run protobox:clone build <vpk-slug> <clone-slug>` once the iterative edits are approved (or when updating the saved `?clone=<clone-slug>` fallback). A clone never merges into the team branch; the user adopts a clone by merging it into the personal branch.

## Pull team changes

Use `vpk-protobox --pull` for the current project, with its name or slug when needed. Follow [Pull team changes](references/branch-sync.md#pull-team-changes) to bring the latest canonical team tip into the registered personal branch. Then [bring each clone up to date](references/clone.md#keep-clones-current). Keep live previews connected to that worktree and verify the registered routes after sync. Refresh saved snapshots when explicitly requested or when a route has a saved-build-only registration. Keep the sync local. Use `--ship` or an explicitly requested push to send commits to the remote.

For a standalone branch refresh, follow [Refresh the selected checkout](references/branch-sync.md#refresh-the-selected-checkout). To make a change from VPK, edit the native source and verify it in the connected preview. Use the VPK shipping skills for changes to the VPK host itself.

## Ship native changes

Both modes ship all pending changes for the selected project unless the user narrows the scope. Commit the saved changes on the project's registered personal branch, merge in the latest team branch there, then push and verify the personal tip before team delivery.

| Invocation | Team delivery |
| --- | --- |
| `vpk-protobox --ship commit` or `--ship as commit` | Land the verified personal tree on the team branch with one direct merge commit. |
| `vpk-protobox --ship pr` or `--ship as pr` | Open or update a ready-for-review PR from the verified personal branch into the team branch. |

Use [Branch sync](references/branch-sync.md#publish-the-personal-branch) for both modes. Mode names are case-insensitive. A request to push as a PR selects PR mode. When the user also requests a merge, [verify and land the PR](references/branch-sync.md#ship-to-the-team-as-a-pr). If the user supplies a bare `--ship`, ask which mode they want before publishing.

Both modes end by [refreshing the hosted previews](references/branch-sync.md#refresh-the-hosted-previews) recorded in the connection file's `hostedPreviews`: the personal and team branches' Bifrost previews. Wait for each pushed branch's **Deploy Bifrost branch preview** step, then check the shipped change on its URL before reporting.

## Publish the hosted preview

Use `vpk-protobox --publish` to bring the existing hosted preview up to the current remote branch tip. Use the branch named by the user or verified from their shared link. Otherwise use the canonical team branch. Complete any requested ship and merge first. Follow [Publish the latest hosted build](references/setup-preview.md#publish-the-latest-hosted-build) through verification on the shared URL.

## Report the result

For preview work, give the URL and the browser check that exercised the requested surface. For `--preview`, give the native URL. For a connected preview, give the VPK URL. Report the selected branch, HEAD, and dirty state for live previews, or the served build revision for built previews. Confirm the remote SHA after a push.
