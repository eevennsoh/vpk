# Protobox-to-VPK Integration Architecture & Rules

Use this reference when designing a new Protobox integration in VPK, harvesting a component or view, setting up an iterative clone, or troubleshooting slow previews.

## 1. Ownership & Source-of-Truth Contract

Keep the boundary strict across every project, component, view, design match, and clone:

| Layer | Owner | Lives in | Never do |
| --- | --- | --- | --- |
| Prototype code, fixtures, mocks, assets, design primitives | Native Protobox repository | Native Git worktree (personal, team, or clone branch) | Copy native source into VPK or import VPK Tailwind/shadcn/`@/` helpers into native code |
| VPK routes, catalog entries, iframe wrapper, runtime wiring | VPK host repository | `app/`, `components/projects/<vpk-slug>/`, `lib/`, `next.config.ts` | Re-implement native behavior in VPK when a live preview can render the native view |
| Tracked project link manifest (public) | VPK host repository | `components/projects/<vpk-slug>/protobox.json` | Commit local paths, ports, remotes, or secrets into `protobox.json` |
| Machine-local runtime state (gitignored) | Serving VPK checkout | `output/protobox/<vpk-slug>/` (`connection.json`, `clones.json`, `builds/`) and `.env.development.local` | Assume ignored state travels across Git worktrees or PR merges |

## 2. Core Rule: Live HMR First, Saved Snapshots Last

**Never run static production builds inside an iterative edit loop** — whether iterating on the personal checkout, a harvested component/view, or a `--clone` worktree.

- Production snapshots (e.g., `pnpm run protobox:clone build`, `pnpm run build:butter-work-item`, `pnpm run refresh:protobox-previews --saved`) take **3–4 minutes and up to 12 GB RAM** per build in large monorepos like Butter.
- Running a static build after every small UI tweak destroys iteration speed and causes severe memory pressure.
- **Required edit loop:**
  1. Serve the edited native worktree through a **live Vite dev server with HMR** (`<1s` feedback on save).
  2. Verify logic with fast targeted native unit tests (`node --test ...`) — never use a full production bundle as a syntax/type check.
  3. Batch iterative visual/UX changes against the live HMR URL until the user approves the result.
  4. Run **one** saved snapshot build at the end (when the user signs off, asks to publish into an offline/saved VPK route, or finishes a `--pull` sync on a saved-build surface).

## 3. Runtime Tier Decision Matrix & Fallback Hierarchy

Every Protobox surface embedded in VPK follows the same three-tier fallback ladder:

1. **Tier 1 — Live HMR dev runtime (default for local editing):** Same-origin dev-only proxy (or direct loopback live Vite URL for temporary clone iteration). Edits hot-reload in `<1s` with zero rebuilds.
2. **Tier 2 — Versioned saved snapshot (offline / fallback / static review):** Built into `output/protobox/<vpk-slug>/<dir>/builds/<buildId>/index.html` and promoted atomically via `latest.json` only after the build succeeds, so a failed build never breaks the last working preview. Explicit opt-in on live routes via `?previewRuntime=saved`.
3. **Tier 3 — Local fixture or explicit diagnostic:** When neither a live server nor a saved build exists (e.g., fresh clone of VPK or static production export), render a clean local fixture or an actionable frame message naming the missing setup/build command.

| Surface type | During active iteration | When handing off / comparing in VPK | Fallback when dev server is off |
| --- | --- | --- | --- |
| Linked project (`/butter-v2`) | Connected VPK live HMR runtime | Same connected VPK route | Saved gallery build or start-preview action |
| Harvested component or view (`jira-work-item`, `jira-kanban`, `jira-list`) | Reuse the **same** live dev server via native route or view-adapter query param | Same connected VPK route + optional `--saved` snapshot | Versioned saved snapshot (`builds/<buildId>/`) |
| Exploratory clone (`--clone`) | Dedicated live Vite dev server on a free loopback port (direct live URL, instant HMR) | One `protobox:clone build` at the end -> VPK `?clone=<slug>` route | Saved clone build (or local fixture if unregistered) |
| Long-lived embedded clone (e.g., `/butter-v1`'s `v1-agent-activity` surface) | Dedicated live Vite dev server wired via `VPK_BUTTER_CLONE_LIVE_PORTS="<slug>=<port>"` under `/prototypes/butter-clone/<slug>/` | Saved snapshot refreshed at milestones (`?previewRuntime=saved` to compare) | Versioned saved clone build |

## 4. Technical Rules for Clean VPK Integration

### One Live Server per Active Worktree
- Never spin up one dev server per harvested component/view from the same checkout.
- Run **one** Vite dev server per active worktree and expose individual views through native routes or a lightweight presentation query parameter + Vite view plugin (e.g., `?preview=work-item` or `?vpk-view=board`, as in `scripts/butter-view-preview-plugin.mjs`).
- Before starting any server, check for an existing listener serving that exact worktree (`lsof`, ready-file PID/directory check, and HTTP probe) and reuse it.

### Isolate Concurrent Worktrees (Port, Cache, and Process Lifetime)
When running a clone worktree's live server alongside the personal checkout's live server:
- **Port:** Pick an unused IPv4 loopback port (`127.0.0.1`) that does not collide with the personal server or VPK ports.
- **Vite cache:** Scope `cacheDir` per port/worktree (e.g., `node_modules/.vpk-butter-<port>/node_modules/.vite`) while preserving any native directory layout expectations (Butter's Portal adapter requires optimized `@atlaskit_portal.js` under `.../node_modules/.vite/deps/`).
- **Process lifetime:** Launch detached in its own session (e.g., tmux or detached runner) with working directory **outside** the VPK worktree so `pnpm run dev:tmux:stop` does not accidentally kill it.
- **Memory & heap:** Large Protobox monorepos (like Butter) can exceed Node's default 4 GB V8 heap during initial Vite warmup and dependency optimization. Launch the live server with `NODE_OPTIONS="--max-old-space-size=8192"` so cold startup succeeds cleanly.
- **Cleanup:** Stop temporary clone live servers once the final snapshot is built so they don't hold gigabytes of RAM across sessions.

### Same-Origin Local Proxy, Query Flags, and HMR WebSockets
When embedding a live native dev server inside a VPK route:
- **Loopback security boundary:** Gate dev rewrites and proxy routes on `NODE_ENV === "development"` plus strict loopback checks on `host`, `x-forwarded-host`, `origin`, and `sec-fetch-site` (reuse `lib/butter-v2-runtime.ts` helpers rather than inventing ad-hoc regexes).
- **Mount & auxiliary prefixes:** Rewrite both the primary mount prefix (e.g., `/prototypes/butter/:path*`) and every verified auxiliary asset prefix (e.g., `/__butter-deliver-agent-picker/:path*`).
- **Bare Vite query flags:** Next.js rewrites serialize bare Vite flags (`?import`, `?raw`, `?url`) into empty values (`?url=`), breaking SVG/asset module imports. Restore them either in the live server middleware (`scripts/butter-live-preview.mjs`) or via `scripts/vite-relay.mjs`.
- **HMR WebSocket survival:** Next.js redirects paths ending in `/`, which breaks WebSocket upgrades on `<mount>/`. Configure a non-trailing-slash `server.hmr.path` (e.g., `updates`) or route through `vite-relay.mjs` (which rewrites `/@vite/client`'s `socketHost` to `<mount>/__vite-relay-hmr`). Verify live HMR once per session before iterating.

### VPK Worktree vs. Serving Checkout Discipline
- Always verify **which VPK checkout serves the user's browser URL** (for example, `https://vpk.localhost` is normally served by the persistent main checkout, not an agent's temporary git worktree).
- Ignored state (`output/protobox/<vpk-slug>/connection.json`, `clones.json`, saved `builds/`, and `.env.development.local`) is **checkout-local**.
- Run `protobox:clone`, component snapshot scripts (e.g., `pnpm run build:butter-work-item`), and `refresh:protobox-previews --saved` in the serving checkout so the user's browser sees the update immediately, and re-run snapshot builds in the main checkout after a PR merges if a new preview was added in a worktree.

### Resource & Memory Hygiene
- Run heavy monorepo commands (`yarn install` in a new clone, or production snapshot builds) **one at a time**, never concurrently.
- Check system memory pressure before starting extra dev servers or builds; stop unused clone dev servers when done.

## 5. Design-to-Native Parity Rules (`--match`)

When translating a VPK component, block, or interaction into a native Protobox surface (personal branch or clone):
1. **Inspect both sides before editing:** Read the VPK reference source + tokens (`app/shadcn-theme.css`, `.agents/skills/vpk-design/references/tokens.md`) and locate the exact native owning component.
2. **Translate visual and behavioral intent into native idioms:** Match layout, spacing, typography, semantic tokens (`token('...')` / `--ds-*`), icon sizes (e.g., Atlaskit `size="small"` 12×12 vs. default 16×16), elevation, and motion timing using the native repo's primitives (`@atlaskit/*`, Compiled/CSS).
3. **Never miss interactive states:** Explicitly verify hover tooltips (use the native Tooltip component — never leave unstyled raw text or missing tooltips), scroll physics (`overscroll-behavior: contain` / no unwanted bounce), focus rings, empty/placeholder states (ensure placeholders stay non-editable and don't clash with chips/mentions), and stable layout geometry across state transitions (e.g., composer width/height before vs. after selecting an option).
4. **Verify live side-by-side:** Open the VPK reference and the live HMR native preview at matching viewport and theme, exercise every interactive state, and fix mismatches immediately via HMR before doing any final snapshot build.

## 6. Integration Checklist for Future Protobox Additions

Use this checklist whenever bringing a new Protobox project, view, component, or variant into VPK:

- [ ] **Identify repos & branches:** Confirm native remote, personal branch/worktree, team branch/worktree, and which VPK checkout serves the user.
- [ ] **Confirm clone scope (single component vs. whole project):** For `--clone`, verify whether the user wants a single component (`--component <directory>`, `scope: ["<directory>"]`, isolated component surface with no outer app chrome) or the whole project (no `--component`, `scope: "project"`, full app shell). Ask if unspecified.
- [ ] **Record tracked manifest:** Create/update `components/projects/<vpk-slug>/protobox.json` with `name`, `native` (`projectPath`, `teamBranch`), `live: true`, `routes`, `previews[]`, and `clone` metadata (no secrets or machine paths).
- [ ] **Save local connection:** Record worktrees, runtime mode, and entry URLs in gitignored `output/protobox/<vpk-slug>/connection.json` and local port/origin env vars in `.env.development.local`.
- [ ] **Wire live HMR first:** Connect one live dev server per worktree through same-origin loopback-guarded rewrites; expose component views via native routes or view-adapter query params; verify bare Vite flags, HMR WebSocket, and that single-component surfaces stay isolated (no leaked outer app chrome) under clone-scoped URL bases.
- [ ] **Wire graceful fallback:** Add versioned saved-snapshot support (`builds/<buildId>/` + atomic `latest.json`) only where offline/fallback/clone sharing is needed, plus a clean local fixture or diagnostic fallback.
- [ ] **Iterate live, snapshot last:** Verify HMR (`<1s`), run fast native unit tests during edits, and run the expensive snapshot build once at sign-off.
- [ ] **Verify with `pnpm run list:protobox-links`:** Confirm every project route, component preview, and clone appears with accurate scope, revision, and dirty status.
