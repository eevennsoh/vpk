# Clone a project or component

A clone is a side branch of the prototype for trying another direction: different content, layout, interaction, motion, or a new UI. It is cut from the registered personal branch, lives in its own native worktree, and never merges into the team branch. VPK shows it on the existing routes with `?clone=<clone-slug>`.

A native branch always holds the whole prototype. What the user chooses is what VPK shows from it — **always confirm or honor whether the user wants a single-component clone or a whole-project clone** before creating, embedding, or wiring live HMR:

| Scope | Create command | `clones.json` `scope` | VPK routes & embed surface | What must render in the frame |
| --- | --- | --- | --- | --- |
| **Whole project** | `pnpm run protobox:clone create <vpk-slug> <clone-slug>` | `"project"` | Project route (e.g., `/butter-v2?clone=<slug>`, `surface="project"`) plus every component route. | Full native app shell (top nav, sidebar, project views) on the project route; isolated component on each component route. |
| **Single component** | `pnpm run protobox:clone create <vpk-slug> <clone-slug> --component <directory>` | `["<directory>"]` | Only that component's catalog/preview routes and any VPK host slot embedding that component (e.g., `resolveButterCatalogPreview("jira-work-item", ...)` -> `surface="work-item"`). Repeat `--component` only if the user asks for multiple components. | **Only the isolated component** — never the full project shell, app top nav, left sidebar, or surrounding board/project view. |

`<directory>` is the component's `directory` in the project's `protobox.json` (for Butter v2: `work-item`, `board`, `list`); `pnpm run list:protobox-links` prints them. Add `--name "<label>"` for a readable name.

### Setup rules by clone scope

- **Single-component clone (`--component <directory>`):**
  1. Pass `--component <directory>` when creating the clone so `clones.json` records `"scope": ["<directory>"]` and VPK rejects accidental project-route loads with a clear scope error.
  2. When embedding in a VPK project tab or gallery slot (like `/butter-v1`'s `Agent activity` slot), resolve it through the **component** preview resolver (`resolveButterCatalogPreview("<component-slug>", ...)` / `getButterCloneFrameSrc(slug, "<surface>", params)` with `surface` set to the component kind such as `"work-item"`, `"board"`, or `"list"` — never `"project"`).
  3. Point both the live HMR URL and saved snapshot URL at the component's isolated entry route/query (for Butter Work Item: `?item=R1S-14&preview=work-item`; for Board/List: `?vpk-view=board` or `?vpk-view=list`).
  4. **Verify isolation in the browser:** Confirm that no outer project chrome (Jira top nav, left sidebar, full board behind the component) leaks into the frame — especially when mounted under a clone-scoped live base (`/prototypes/<project>-clone/<slug>/`), where native code reading raw `window.location.pathname` or dropping query params can silently fall back to the whole project.
- **Whole-project clone (no `--component`):**
  1. Omit `--component` so `clones.json` records `"scope": "project"`.
  2. Open/embed via the project route (`/<vpk-slug>?clone=<slug>`, `surface="project"`, with `feedback=off` on Butter) so the full native app shell renders cleanly, and note that all component routes also accept `?clone=<slug>`.
  3. **Verify full project in the browser:** Confirm the full app chrome and primary project view load cleanly with live HMR connected.

## Create the clone

1. Run every clone command in the checkout that shows VPK, normally the main checkout. Its ignored `output/protobox/<vpk-slug>/clones.json` lists the clones and their saved builds sit beside it, so another checkout doesn't see them.
2. Check the registered personal checkout first. The clone starts from its last commit. Uncommitted edits stay behind, and the command says so. Commit them first when the user wants them in the clone.
3. Run the create command in the background. It adds the branch `<team>/<prototype>-<clone-slug>/<user>`, a worktree beside the personal one, and the registry entry, then installs dependencies in the clone with the record's `clone.install` command. The install is the slow step: a Butter clone took 33 minutes on a busy machine. Create one clone at a time. Pass `--branch <name>` when the personal branch is not `<team>/<prototype>/<user>`, and `--from <checkout>` to copy another checkout.
4. A project needs a `clone` entry in its `protobox.json` before its first clone: `script` is the package script that builds one clone by slug, `install` is the native install command, and `skipRoutes` lists recorded routes that can't show a clone.

## Edit and show the clone

Always split clone work into two phases so iteration stays instant (`<1s` HMR) and expensive 3–4 minute production builds never block editing. See [Integration architecture](integration-architecture.md#2-core-rule-live-hmr-first-saved-snapshots-last) for the full rules.

### Phase 1 — Iterate with live HMR (zero builds)

1. Edit the clone in its own worktree, following the native repository's rules. The personal checkout and its live preview stay untouched.
2. Start (or reuse) a dedicated live Vite dev server against the clone's worktree on a free loopback port, using the project's live launcher so it gets an isolated port-scoped Vite `cacheDir` (preserving native cache layouts like Butter's Portal adapter) and runs detached outside the VPK worktree:
   - For Butter clones, launch `NODE_OPTIONS="--max-old-space-size=8192" node <serving-vpk-root>/scripts/butter-live-preview.mjs <clone-worktree>/services/gallery <free-port> /prototypes/butter/ <ready-file>` in a detached session (e.g., `tmux -L vpk-dev new-session -d -s butter-clone-<slug>-live ...`). Setting an 8 GB V8 heap avoids a 4 GB OOM during cold Vite warmup.
   - Give the user the direct clickable live URL matching the clone's scope:
     - **Single-component clone** — open the isolated component entry, never the full project shell (for Butter Work Item: `http://127.0.0.1:<port>/prototypes/butter/teamwork/jira/full-butter?item=R1S-14&preview=work-item`; for Board/List: `?vpk-view=board` or `?vpk-view=list`).
     - **Whole-project clone** — open the full project entry (`http://127.0.0.1:<port>/prototypes/butter/teamwork/jira/full-butter?feedback=off`).
3. Verify HMR once and run fast native unit tests (`node --test ...`) as you iterate. Do **not** run `protobox:clone build` between iterative edits.

### Phase 2 — Build the saved VPK snapshot once when ready

1. Only after the user is satisfied with the live preview (or explicitly asks to update the embedded `?clone=<clone-slug>` VPK route), run `pnpm run protobox:clone build <vpk-slug> <clone-slug>` in the VPK checkout that serves the user (normally the main checkout). It builds the clone's worktree as it stands, including uncommitted edits. A Butter build takes 3 to 4 minutes and up to 12 GB of memory, so run it in the background and one at a time.
2. Open a route from `pnpm run list:protobox-links` with `?clone=<clone-slug>`. One build serves the project and all of its cloned components. The frame names the reason when the clone is unknown, has no build, or wasn't cloned for that component.
3. Compare by opening the same VPK route with and without `?clone=`.
4. Stop the temporary clone live Vite server once the final snapshot is verified and iteration is done so it frees memory.

### When a clone needs live HMR inside VPK itself

If a clone becomes a long-lived embedded surface on a VPK route (such as `/butter-v1`'s default `v1-agent-activity` single-component clone, or a full-project clone on `/butter-v2?clone=<slug>`) and the user wants instant `<1s` updates inside the VPK frame itself rather than a direct loopback URL:

1. Add `VPK_BUTTER_CLONE_LIVE_PORTS="<slug>=<free-port>"` (comma-separated for multiple clones, e.g. `v1-agent-activity=61860`) to the serving VPK checkout's gitignored `.env.development.local` and restart Next.js so `next.config.ts` registers the loopback-guarded `/prototypes/butter-clone/<slug>/:path*` rewrite.
2. VPK automatically launches `scripts/butter-live-preview.mjs` against the clone's registered `worktree` in `clones.json` (with an 8 GB heap, scoped `BrowserRouter` basename, isolated saved-view storage key, and clone-scoped `/__butter-deliver-agent-picker/` assets so it never collides with `/butter-v2`), or reuses an already-running server on that port and base.
3. Match the embedded frame's `surface` to the clone's scope (`"work-item"`, `"board"`, or `"list"` for a single-component clone; `"project"` for a whole-project clone) and verify visually in the browser that a single-component clone renders **only** the isolated component without outer project chrome.
4. Passing `?previewRuntime=saved` (or stopping/unconfiguring the live port) falls back seamlessly to the saved clone snapshot in `output/protobox/butter-v2/clone-<slug>/`.

## Keep clones current

After [pulling team changes](branch-sync.md#pull-team-changes) into the personal branch, run `pnpm run protobox:clone sync <vpk-slug>` (add a clone slug for one). It merges the personal branch into each clone locally. A clone with uncommitted edits is skipped, and a conflicted merge is left in the clone's worktree: resolve it there in favor of what the clone is trying, keeping the incoming team behavior everywhere else. Rebuild a clone that received a merge.

## Promote or drop a clone

- Keep clones off the team branch. `--ship` delivers the personal branch only. Push a clone branch only when the user asks, for a backup or to share the branch, and never open a PR from it into the team branch.
- To adopt a clone, merge its branch into the registered personal branch when the user asks, verify the connected preview, then ship as usual. To adopt part of it, bring those commits or files over instead.
- When a clone is finished, run `pnpm run protobox:clone remove <vpk-slug> <clone-slug>`. It forgets the clone in VPK and deletes its saved builds. The native branch and worktree stay; remove them with `git worktree remove <worktree>` and `git branch -D <branch>` only when the user confirms that exact branch.

## Report

Give the clone's name, branch and short HEAD, whether the build includes uncommitted edits, and the VPK routes that open it.
