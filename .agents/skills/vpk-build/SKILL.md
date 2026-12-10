---
name: vpk-build
description: Extract a VPK route into a standalone, minimal Next.js app with traced imports, source-compatible paths, and Micros-ready scaffolding. Use when asked to invoke vpk-build, extract a route, create a standalone prototype, or hand a VPK route off as an independently deployable app.
metadata:
  validation_command: node --test .agents/skills/vpk-build/scripts/*.test.js
---

# VPK build

Turn one `app/<route>` surface into a sibling Next.js project whose source tree
mirrors VPK, whose dependencies come from the traced import graph, and whose
deployment handoff is compatible with `vpk-deploy`.

## When to use

Use this skill when a route needs its own URL, repository-sized deliverable, or
independent deployment. Keep work in VPK while composing across routes or
depending on shared runtime infrastructure that has no explicit export plan.
This workflow extracts one route at a time and does not invent replacement
backend behavior.

## Hard invariants

- Run the trace before scaffolding and inspect every warning or decision point.
- Record the selected source Git SHA and clean/dirty state before tracing; recheck them before copying and deployment. Preserve work that appears after the selection.
- The trace plan records the source SHA before walking files, and scaffolding
  rejects a different HEAD before writing. If the checkout changes branch after
  staging, use the reviewed staged files and their provenance for that release.
  A dirty tree can change without a new SHA; review its contents before copying.
- For an existing Git checkout or configured deployment, scaffold into a disposable staging directory and review file contents before refreshing the target. Preserve its credentials, descriptor, README, Git state, and backend launcher.
- Present the read-only plan and resolve missing source/runtime choices before
  writing. Carry forward authorization for the same target and runtime contract;
  an explicit refresh request does not need another confirmation.
- Preserve repo-relative source paths and copy source files verbatim where
  possible; put extraction-specific behavior in the target harness.
- Preserve the selected design's components, icons, assets, theme scopes, and
  interaction states. Do not substitute lookalike UI or Unicode for source
  icons. Verify [source-to-extract UI parity](references/extraction-guide.md#source-to-extract-ui-parity)
  before claiming the extract is complete; a resting screenshot is insufficient.
- Copy the full `public/` tree initially because runtime data can reference untraced assets. Prune only when the user requests it, using the reviewed asset-audit workflow below. Referenced artwork is a design choice, not an unused asset.
- Preserve optional UI loading boundaries. Fix shared runtime/interaction hot
  paths in VPK source; extraction reports and packages the selected behavior.
- Resolve `catalog:` against the source `pnpm-workspace.yaml` catalog when
  writing the target `package.json`. The sibling is not a pnpm workspace.
- Copy the source token-free `.npmrc` so `@atlassian/*` registry routing works.
- Always keep `shadcn` (dep + CSS), like `tw-animate-css`. Never strip its
  import; rewrite `@import "shadcn/tailwind.css"` to
  `@import "../node_modules/shadcn/dist/tailwind.css";`.
- Copy every local `cssImports` path and local `@import "./…"` files from the
  generated `globals.css`.
- Copy ambient `types/*.d.ts`, sibling `*.d.ts` next to copied `.js`, a
  minimal `next-env.d.ts` (no `.next/dev` imports), and
  `types/jsx-namespace.d.ts` for React 19 `JSX.Element`.
- Import `getThemeStyles` from `@atlaskit/tokens/get-theme-styles`. Skip
  providers whose required props are not children-only
  (`WorkItemModalProvider` at minimum).
- Load both light and dark token styles with
  `getThemeStyles({ ...THEME_STATE, colorMode: "auto" })`, while keeping the
  document's initial color mode separate. Inverse subtrees need the opposite
  stylesheet even when the page starts light. Apply this generated-layout
  contract when refreshing existing targets as well as new scaffolds.
- Carry VPK's fallback and light/dark SVG favicon links into the generated
  layout; the full `public/website/` asset tree supplies their files.
- Set `allowedDevOrigins: ["127.0.2.2", "localhost"]` in generated
  `next.config`. Preview via `http://localhost:3001`.
- Do not treat a successful static build as proof that API, SSE, WebSocket,
  realtime, AI, voice, or scripted-tour behavior works.
- After `verify-target.sh`, inspect computed layout in a real viewport, not
  only an accessibility snapshot (for example, Jira header tabs must be
  `flex-direction: column` when `data-horizontal`).
- Do not create fake local API shims unless the user explicitly requests a mock.
- Keep reduced-motion preference snapshots identical on the server and during initial hydration. The scaffold routes copied Motion `useReducedMotion` imports through a generated hydration-safe adapter and records those harness adaptations in provenance.
- Never move or delete `.next` while its dev server is running. Stop that preview before rebuilding or clearing its cache.
- Keep the script filenames and paths in this skill. Encode extraction-contract
  fixes in those scripts and their tests, not as one-off target edits.

## Interface

```text
/vpk-build /<route>                 # target: sibling vpk-<route>
/vpk-build /<route> <custom-name>   # custom target directory
```

Read [extraction guide](references/extraction-guide.md) for route discovery,
backend-backed export requirements, generated CSS/runtime behavior, failure
diagnosis, ports, and the deployment handoff.

## Workflow

### 1. Plan (read-only)

Trace the route and write the plan under the skill-local cache:

```bash
node .agents/skills/vpk-build/scripts/trace-imports.mjs <route-path> \
  --out .agents/skills/vpk-build/.cache/<route-slug>.plan.json
```

Review file, package, asset, backend-route, runtime `/api/*` fetch, dynamic-import,
cross-route-link, and skipped-dispatcher findings. A plan can report live API
fetches while `backendRouteCount` is zero; select the backend-backed contract
when those calls belong to the exported route. Stop for a decision when:

- backend routes are present but no backend-backed export was requested;
- a dynamic import is not statically resolvable;
- dependencies or graph edges remain unresolved;
- the plan would trim live VPK behavior to a static presentation shell.

For an intentional Studio/chat/Rovo/wiki/realtime export, use the full
backend-backed contract in [extraction guide](references/extraction-guide.md).
Show the plan summary, resolve decision points, and continue within the user's
authorized scope.

If the skill cache is not writable, place the plan in a writable task directory.
When cleanup can remove temporary or ignored files, keep the selection and
verification logs outside that cleanup scope; check the original process handle
and actual artifacts before repeating a vanished build.

### 2. Scaffold and copy

```bash
node .agents/skills/vpk-build/scripts/scaffold-target.mjs \
  .agents/skills/vpk-build/.cache/<route-slug>.plan.json \
  [--target <custom-dir>] [--backend-backed] [--force]
```

The script creates the sibling project, preserves repo-relative paths, copies
planned source plus `public`, local CSS, ambient `.d.ts`, and `.npmrc`, resolves
`catalog:` versions, rewrites the route entry to its direct demo import,
generates the provider/layout harness (skipping unsafe providers), keeps
always-on `shadcn` CSS, adapts browser-only motion preference imports, includes
the optional asset-audit script, adds the Micros scaffold, initializes Git, and wires
only the approved setup and deploy skills.

Static scaffold inputs live under [scaffold references](references/scaffold/).
Micros templates live under [Micros references](references/micros/). Do not edit
the source route to compensate for an extraction-only concern.

### Refresh an existing sibling

The scaffold rejects `--force` for an existing Git checkout or configured
service. Generate the latest plan in a disposable staging directory, compare
bytes/file contents with the sibling, then copy reviewed source and harness
changes. Preserve `.deploy.local`, `service-descriptor.yml`, the sibling README,
`.dockerignore`, Git metadata, and local overrides. The staged
`scripts/dev-backend-backed.mjs` points at the staging path; keep or regenerate
the launcher for the actual sibling path. Review backend changes separately and
preserve the target's reviewed asset policy. See [extraction guide](references/extraction-guide.md).

For recurring releases, follow [fast refresh](references/fast-refresh.md).
Use `plan-target-refresh.mjs` with the previous verified VPK source SHA to plan
and apply only reviewed file changes. It includes copied CSS/types/assets,
preserves local overrides and configured harness files, and rejects overlapping
edits or changed file bytes after review. When the verified baseline Git commit
is available, a previous full staging tree is not needed.

### 3. Verify the target

Include the same clean-checkout startup a colleague will use in handoff proof.
For a frontend-only preview, complete `pnpm install`, then start
`pnpm exec next dev -p 3001` and open `/`. This does not start the backend;
use `pnpm dev` when the route needs its backend-backed runtime.
Check fresh loads with both normal and reduced motion. Persistent hydration
warnings are failures, even when the page appears usable. Diagnose the full log:
pnpm 11 can launch a nested install before `run`/`exec`, while a React hydration
log identifies a rendering problem. See the extraction guide's failure table.
Stop the preview and restore minimal `next-env.d.ts` before export verification.

Choose one verification mode. For the backend-backed deployment harness:

```bash
.agents/skills/vpk-build/scripts/verify-target.sh <target-dir> --export
```

The default command selects `build:export` when available and otherwise runs the
minimal static scaffold's `build`, which already exports. `--export` explicitly
selects the canonical wrapper. Both modes run install, typecheck, one build,
require `out/index.html`, prepare gzip/Brotli once, and verify an export
inventory in the extracted project. The report under `output/export-inventory.json`
lists HTML-referenced Next.js JS/CSS/fonts and largest assets separately from
all packaged files. Missing referenced assets fail verification. These are file
sizes, not browser transfer or latency measurements. Preserve approved assets
and dynamic-import boundaries; use the trace for dependency provenance and
profile the real route before pruning or changing optional surfaces. Resolve
failures at their owner: dependency versions in target `package.json`, missing
graph edges in the plan/trace, source parity in copied files, and CSS/runtime
setup in the generated harness. If a copied CSS file exists and the bundler
still cannot resolve it, stop its dev server, clear the target `.next` cache and rebuild. Then run
the extracted app at `http://localhost:3001` and verify the real route, assets,
console, computed layout (not only an a11y snapshot), and every required
interaction.

Backend-backed extracts must also prove the source backend starts, API proxies
work, `/api/realtime/ws-url` resolves correctly, WebSocket upgrades succeed,
and copied behavior remains source-compatible. For an extracted localhost
preview, run:

```bash
node .agents/skills/vpk-deploy/scripts/verify-wss.mjs \
  http://localhost:3001 --discovery --allow-tokenless-dev
```

This verifies the target's URL discovery and upgrade proxy. The deployed HTTPS
check requires a scoped token; follow `vpk-deploy` for that proof.

### Optional asset reduction

When requested, use [asset reduction](references/extraction-guide.md#optional-asset-reduction)
for a read-only inventory and checksum-guarded deletion. The scaffold includes
`audit-public-assets.mjs`; it never prunes automatically. Keep runtime directories,
compiled iframe/kit bundles, fonts, avatars and source-derived companions.
Remove referenced artwork only with the user's design authorization, after
migrating every loader, preload and fallback. Rebuild and repeat affected states.
Preserve intentional asset and hydration overrides during later refreshes.

### 4. Hand off deployment

After verification passes, keep `output/release-receipt.json` with the selected
source. The verifier snapshots inputs after installation and before typecheck/export,
then compares them before creating a receipt. Edits during verification reject
the receipt. It hashes build inputs (including environment files), selected
public build variables, prepared export files, and the inventory. Cache/type
outputs and credential-only deployment configuration are excluded. It records
the extraction SHA from `.vpk-source.json`; legacy checkouts are labelled with
their actual checkout revision instead of claiming a VPK source revision.

Enter the sibling project and invoke
`vpk-deploy` for the initial deploy. Subsequent deployments use `pnpm run deploy:micros` once
`.deploy.local` exists. Use the full backend deployment shape for any app with
live API, SSE, or WebSocket dependencies.

Both deployment shapes carry the canonical static-serving modules and
`scripts/prepare-static-export.mjs`. Build verification reports original and codec bytes separately and prepares
one export for receipt consumption; deployment verifies actual delivery. Keep development
compilation/Fast Refresh measurements separate from warm UI interactions and
production load measurements. Use the shared
[UI performance workflow](../../docs/playbooks/improve-ui-performance.md) for
repeatable baseline/treatment conditions and keep/neutral/revert decisions.

For a chained build/deploy, consume the verifier's receipt:

```bash
pnpm run deploy:micros <version> --receipt output/release-receipt.json --mode=cutover
```

Deployment rejects changed source, dependency, harness, environment, assets or
export bytes before registry/Micros mutation. It consumes the prepared export
without rebuilding or recompressing it. Standalone deployments without a receipt
still build their own export. A receipt is local verification evidence, not an
approval to deploy or proof of browser behavior.

Use [the browser verifier](../vpk-deploy/references/guide-deployment.md#functional-and-browser-evidence)
for first paint, route marker, fonts and viewport smokes; keep the route-specific
interaction regression matrix. Read packaging measurements before changing
codec or dependency policy. Preserve approved assets and optional runtime
capabilities; unclassified dependencies are not proven unused.

## Validation

When changing this skill's documentation or extraction contract, run:

```bash
node --test .agents/skills/vpk-build/scripts/*.test.js
```

For an actual extraction, the required proof is a passing `verify-target.sh`
run plus live browser verification of the extracted route, including computed
layout in a headed/narrow viewport. Successful typecheck/build can still hide
missing `shadcn` variants.
Compare the selected source and extract in equivalent relevant interaction
states using the parity checklist in the extraction guide. Record computed
theme colors and rendered icon evidence alongside screenshots; report any
remaining differences explicitly instead of claiming design parity.

After stopping a target `next dev` preview, compare its ignored `next-env.d.ts`
with the scaffold's minimal version and restore it if Next added a `.next/dev`
reference. That reference can break a later standalone typecheck.

## Scripts and references

- [trace-imports.mjs](scripts/trace-imports.mjs): deterministic TypeScript
  import walker and catalog-dispatcher resolver.
- [scaffold-target.mjs](scripts/scaffold-target.mjs): plan-driven copier and
  target generator.
- [scaffold-motion.mjs](scripts/scaffold-motion.mjs): generated hydration-safe
  motion adapter and import migration.
- [audit-public-assets.mjs](scripts/audit-public-assets.mjs): optional asset
  inventory and reviewed deletion.
- [verify-target.sh](scripts/verify-target.sh): install/typecheck/build gate.
- [plan-target-refresh.mjs](scripts/plan-target-refresh.mjs): Git-baseline file
  comparison and checksum-guarded source refresh.
- [fast-refresh.md](references/fast-refresh.md): recurring release sequence,
  export reuse, and focused browser handoff.
- [extraction-guide.md](references/extraction-guide.md): detailed contracts and
  troubleshooting.
- [scaffold/](references/scaffold/): target project templates.
- [micros/](references/micros/): minimal Micros deployment scaffold.
