# Set up a connected preview

## Resolve the native runtime

1. Find the registered worktree and read the source repo's `AGENTS.md`, project instructions, and native workspace skill when available. In the Atlassian prototyping monorepo that skill is called `prototype-workspace`. Reuse Protobox's preview for the selected branch. The supported `protobox://open-preview` action accepts a `branch` query parameter. Build its URL with `URLSearchParams` and pass the URL as a single argument to the app opener.
2. Verify the server's working directory against the requested checkout. Use the URL reported by Protobox or its launcher. For an existing listener, check the process and cwd with `lsof` or the local equivalent. A preview launch request, an open port, and a familiar page title can each point at the wrong checkout.
3. Resolve the native application entry and asset base from its route and build config. A gallery may mount several prototypes under `/prototypes/<native-slug>/…`. Butter's Board entry is `/prototypes/butter/teamwork/jira/full-butter`. A standalone export may enter through `index.html` and a hash route. Preserve the router's native query and fragment order.
4. If Protobox is unavailable or the preview stalls, diagnose the owning process and follow the native workspace skill's standalone fallback. Start the repo-directed launcher in the intended checkout on a free loopback port. Keep that server's pid, cwd, and port for later verification. Repair missing installed dependencies with the native package manager and the project's lockfile policy. Butter needed `yarn install --immutable` after a pull. If its native Portal plugin rejects an optimized cache outside the checkout, use a fresh Vite cache under the checkout's ignored `node_modules`.

## Wire the VPK route

- Run `pnpm run catalog:add-plan -- projects/<vpk-slug>` and follow the current [catalog playbook](../../../docs/playbooks/add-component-demo.md). Add the route and catalog metadata using that plan. Share the workspace renderer across the project route and any relevant catalog entry points. Run the plan's generated-file commands.
- Inspect `app/butter-v2/page.tsx`, `components/projects/butter-v2/workspace.tsx`, `lib/butter-v2-runtime.ts`, and `next.config.ts` for the working reference. Extend the tested runtime helpers where a second consumer can share them. Give each native project a distinct route or asset namespace and a local runtime setting such as `VPK_BUTTER_V2_RUNTIME_ORIGIN`. Keep the port and branch choice in ignored local configuration.
- Use the same-origin, development-only path for a trusted local runtime. Preserve VPK's loopback origin and request host checks. Route the project's verified asset prefixes as well as its entry document. For example, Butter also serves picker assets under `/__butter-deliver-agent-picker`. Map just the needed prefixes and keep the offline and static-export behavior usable without the local server. Restart only the affected VPK dev instance after changing its runtime or rewrite configuration.
- If Grab marks the trusted iframe before hydration, inspect the iframe-specific handling in Butter's workspace. Keep any hydration handling on the affected element and exercise Grab inside the frame.

## Recover Vite module requests

Try the direct connection first. If a Vite import fails in the VPK iframe, inspect the request emitted by the compiled module and compare its content type and response against the native server. The displayed image and its JavaScript import can use different query flags. Next rewrites can turn bare Vite flags such as `?import`, `?raw`, and `?url` into empty values such as `?url=`. The relay restores those flags and preserves valued parameters, encoded values, and parameter order.

Run the [relay helper](../scripts/vite-relay.mjs) from the VPK root. Set `native_origin` and `native_mount` from the verified preview URL and asset base. Add a `--prefix` for each additional asset prefix VPK rewrites:

```bash
node .agents/skills/vpk-protobox/scripts/vite-relay.mjs \
  --upstream "$native_origin" \
  --prefix "$native_mount"
```

The helper listens on IPv4 loopback and prints its actual origin. Use that origin plus the native entry path as the VPK runtime setting. Use `--port` when the local setup already reserves a free port for the relay. The helper forwards HTTP requests. Reload the VPK page after source changes when its dev WebSocket is unavailable. Keep a relay needed across turns in the worktree's existing dev session or another task-owned session.

## Check what the user sees

- Open the exact VPK route and verify the real interaction inside its frame. Confirm the frame URL, a project-specific UI marker, and the entry or module requests. Use [vpk-verify](../../vpk-verify/SKILL.md). After a Next.js host edit, follow the repo's `next-dev-loop` too. A VPK shell capture can miss a healthy iframe. Inspect the iframe directly and report whether the embedded interaction was verified.
- For a live runtime, match the serving process to the worktree and observe the requested state after a reload. For a built runtime, build from the selected revision into ignored output and verify that both the native preview and VPK serve the new entry and assets. Do this before browser acceptance. Use the project's build config, asset base, router, and heap requirements. [The Butter verification recipe](../../vpk-verify/features/butter-v2.md) documents its gallery build.
- Check the catalog entry if onboarding created one, the native route if debugging a relay, and the offline fallback if the VPK wrapper changed. Include the observed branch, revision, frame URL, and one concrete visible result in the handoff.
