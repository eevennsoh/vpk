# Set up a connected preview

## Resolve the native runtime

1. Find the registered worktree and read the source repo's `AGENTS.md`, project instructions, and native workspace skill when available. In the Atlassian prototyping monorepo that skill is called `prototype-workspace`. Reuse Protobox's preview for the selected branch. The supported `protobox://open-preview` action accepts a `branch` query parameter. Build its URL with `URLSearchParams` and pass the URL as a single argument to the app opener.
2. Verify the server's working directory against the requested checkout. Use the URL reported by Protobox or its launcher. For an existing listener, check the process and cwd with `lsof` or the local equivalent. Then inspect the response. A Vite dev page serves `@vite/client` and source modules. A `vite preview` process can serve an older build from the same checkout.
3. Resolve the native application entry and asset base from its router and emitted module URLs. A gallery may mount several prototypes under `/prototypes/<native-slug>/…`. Butter's Board entry is `/prototypes/butter/teamwork/jira/full-butter`. If the native Vite server emits root-relative module URLs outside the VPK mount, use a native dev server with the matching base path. A standalone export may enter through `index.html` and a hash route. Preserve the router's native query and fragment order.
4. If Protobox is unavailable or the preview stalls, diagnose the owning process and follow the native workspace skill's standalone fallback. Start the repo-directed launcher in the intended checkout on a free loopback port. Keep that server's pid, cwd, and port for later verification. Repair missing dependencies with the native package manager and the project's lockfile policy. Butter needed `yarn install --immutable` after a pull.

Butter's native Portal adapter recognizes optimized `@atlaskit_portal.js` files under `node_modules/.vite/deps/` inside the native repository. If an alternate cache produces `Unknown native Portal entry`, restore the default cache path and restart the native dev server.

## Switch the connected preview

1. Revalidate the saved connection and resolve the selected branch role to its actual native branch and worktree. Use that checkout's current source. If the request includes remote updates, [refresh the selected checkout](branch-sync.md#refresh-the-selected-checkout) first.
2. [Resolve the live native runtime](#resolve-the-native-runtime) for that checkout. Point the existing VPK route at it using the project's local runtime setting. Update the relay upstream when the connection uses one, and restart only the affected VPK instance if its rewrite configuration changed.
3. Reload the same VPK route and [verify the served frame](#check-what-the-user-sees) against the selected worktree. Update the saved connection with the verified runtime and report the VPK URL, actual branch, HEAD, and dirty state.

## Wire the VPK route

- For a new VPK route, run `pnpm run catalog:add-plan -- projects/<vpk-slug>` and follow the current [catalog playbook](../../../docs/playbooks/add-component-demo.md). Add the route and catalog metadata using that plan. Share the workspace renderer across the project route and any relevant catalog entry points. Run the plan's generated-file commands.
- Inspect `app/butter-v2/page.tsx`, `components/projects/butter-v2/workspace.tsx`, `lib/butter-v2-runtime.ts`, and `next.config.ts` for the working reference. Extend the tested runtime helpers where a second consumer can share them. Give each native project a distinct route or asset namespace and a local runtime setting such as `VPK_BUTTER_V2_RUNTIME_ORIGIN`. Keep the port and branch choice in ignored local configuration.
- Use the same-origin, development-only path for a trusted local runtime. Preserve VPK's loopback origin and request host checks. Route the project's verified asset prefixes as well as its entry document. For example, Butter also serves picker assets under `/__butter-deliver-agent-picker`. Map just the needed prefixes and keep the offline and static-export behavior usable without the local server. Restart only the affected VPK dev instance after changing its runtime or rewrite configuration.
- If Grab marks the trusted iframe before hydration, inspect the iframe-specific handling in Butter's workspace. Keep any hydration handling on the affected element and exercise Grab inside the frame.

## Recover Vite module requests

Try the direct connection first. If a Vite import fails in the VPK iframe, inspect the request emitted by the compiled module and compare its content type and response against the native server. For example, a request for an SVG with `?import&url` should return a JavaScript module exporting a URL. Next rewrites can turn bare Vite flags such as `?import`, `?raw`, and `?url` into empty values such as `?url=`. The relay restores those flags and preserves valued parameters, encoded values, and parameter order.

Run the [relay helper](../scripts/vite-relay.mjs) in its own session with a working directory outside the VPK worktree. VPK's stop command cleans up listeners whose working directory is inside that worktree. Set `native_origin` and `native_mount` from the verified preview URL and asset base. Add a `--prefix` for each additional asset prefix VPK rewrites.

```bash
vpk_root="$(git rev-parse --show-toplevel)"
(
  cd "${TMPDIR:-/tmp}" || exit 1
  exec node "$vpk_root/.agents/skills/vpk-protobox/scripts/vite-relay.mjs" \
    --upstream "$native_origin" \
    --prefix "$native_mount"
)
```

The helper listens on IPv4 loopback and prints its actual origin. Use that origin plus the native entry path as the VPK runtime setting. Use `--port` when the local setup already reserves a free port for the relay. After restarting VPK, check that the relay is still listening and repeat the failing module request through VPK. The relay forwards HTTP. Reload after source changes when the hot-reload connection is unavailable.

## Check what the user sees

- Open the exact VPK route and verify the real interaction inside its frame. Confirm the frame URL, a project-specific UI marker, and the entry or module requests. Use [vpk-verify](../../vpk-verify/SKILL.md). After a Next.js host edit, follow the repo's `next-dev-loop` too. A VPK shell capture can miss a healthy iframe. Inspect the iframe directly and report whether the embedded interaction was verified.
- For a live runtime, confirm the dev module entry and serving worktree, then reload and verify a visible change from that checkout when one is available. Vite may optimize dependencies and reload during the first visit to a view. If a view times out, compare the native and embedded browser results and retry after optimization settles.
- When switching Butter's runtime, verify the Board, rendered List rows, a work-item deep link, and Grab targeting inside the frame. When checking a loading-screen fix, observe startup before the first app render and through a reload.
- For a built runtime, build from the selected revision into ignored output and verify that both the native preview and VPK serve the new entry and assets. Use the project's build config, asset base, router, and heap requirements. [The Butter verification recipe](../../vpk-verify/features/butter-v2.md) documents its gallery build.
- Check the catalog entry if onboarding created one, the native route if debugging a relay, and the offline fallback if the VPK wrapper changed. Include the observed branch, revision, frame URL, and one concrete visible result in the handoff.
