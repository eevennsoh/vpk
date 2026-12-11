# Preview a Protobox project

## Open a native branch preview

1. Select the registered personal checkout for `branch` or the canonical team checkout for `main`. Use its current source. [Refresh the checkout](branch-sync.md#refresh-the-selected-checkout) first if the user also asks for remote updates.
2. [Find the live native server](#resolve-the-native-runtime) for that checkout and use its actual origin and entry path.
3. Open the native URL in a new browser tab and verify that it renders the intended prototype. Report the clickable URL and the serving checkout's repository, exact branch, short HEAD, and dirty state together in the final reply.

## Verify a hosted preview

1. Open the exact reported URL, including its query and fragment. Identify the deployed build from release metadata or by matching served asset fingerprints to a published build. Check the native Git ref for the revision the preview should serve.
2. For Bifrost, check the **Deploy Bifrost branch preview** step in the branch pipeline for the intended commit. After upload, reload the same URL and replay the reported interaction. Report the served build and observed behavior.
3. If the interaction fails only when hosted, inspect the asset the browser actually loads for it. A fresh entry can still load a cached secondary bundle. When fixing a reused asset URL, put the coupled JS, CSS, and chunks under a content-versioned path that preserves their relative imports. Verify the affected asset and interaction on the shared URL.

## Publish the latest hosted build

1. Resolve the existing hosted URL and branch. Read the full target SHA from the native remote with `git ls-remote --exit-code "$remote" "refs/heads/$branch"`. Compare it with the build served at that URL. If they match, go directly to final verification.
2. Find the deployment for that branch and SHA. Follow a matching deployment that is queued or running. Let older uploads to the same URL settle before starting a replacement. For Bifrost, track **Deploy Bifrost branch preview** through asset upload.
3. If the matching deployment is missing, failed, or left the shared URL stale, check available deployment logs and use the native repository's supported recovery or deployment command. Recheck the remote tip before dispatch and preserve the existing preview's environment and target. For Bitbucket repositories that define `deploy-bifrost-preview`, run that custom pipeline with the verified workspace, repository, branch, and SHA.

   ```bash
   TWG_AGENT_DEFAULTS=1 twg bitbucket pipeline run \
     --workspace "$workspace" --repo "$repo" \
     --branch "$branch" --commit "$target_sha" --custom deploy-bifrost-preview
   ```

4. Wait for any needed upload to finish, then [verify the hosted preview](#verify-a-hosted-preview). Confirm the intended build and the reported interaction on the same URL. Recheck the remote branch tip before reporting success and follow the newer commit if the branch advanced. For a repeated publish failure, use a documented recovery when available. Report the exact blocker, target SHA, served build, and deployment link if publication remains blocked.

## Resolve the native runtime

1. Read the native repository's `AGENTS.md`, project instructions, and workspace skill when available. In the Atlassian prototyping monorepo that skill is `prototype-workspace`. Check any native URL the user supplied and any running Protobox preview for the selected checkout before starting a server.
2. Reuse a live server after verifying that it serves the selected checkout. Check the listener process and working directory with `lsof` or the local equivalent, then inspect its response. A Vite dev page serves `@vite/client` and source modules. A `vite preview` process serves a built snapshot.
3. If you need to start a server, use Protobox's `protobox://open-preview` action with the resolved `branch` query parameter. Build the URL with `URLSearchParams` and pass it as a single argument to the app opener. If Protobox is unavailable or the preview stalls, diagnose the server and follow the native workspace skill's standalone fallback. Launch from the selected checkout on a free loopback port. Use the URL the launcher reports and verify the new listener. Follow the native package manager and lockfile policy if dependencies need repair.
4. Resolve the native entry and asset base from the router and emitted module URLs. A gallery may mount prototypes under `/prototypes/<native-slug>/…`. Preserve the native path, query, and fragment. For a VPK connection, match the native server base to the VPK mount if root-relative module URLs fall outside it.

Butter's native Portal adapter recognizes optimized `@atlaskit_portal.js` files under `node_modules/.vite/deps/` inside the native repository. VPK's Butter runner uses a separate cache with that layout so it can run alongside other native previews. If you see `Unknown native Portal entry`, verify the cache path and its Portal entry before restarting.

## Switch the connected preview

Use this workflow for an explicit request to change the checkout behind a VPK route.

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
- Run the [Butter v2 Board drag test](../../vpk-verify/features/butter-v2.md#driving-it-with-control-vpk) after refreshing its connected preview from team main. When switching its runtime, also verify rendered List rows, a work-item deep link, and Grab targeting inside the frame. When checking a loading-screen fix, observe startup before the first app render and through a reload.
- Check the catalog entry if onboarding created one, the native route if debugging a relay, and the offline fallback if the VPK wrapper changed. Include the observed branch, revision, frame URL, and one concrete visible result in the handoff.

## Refresh a built preview

1. Verify the selected checkout's Git SHA and working tree status. Resolve the listener's command, working directory, and build directory. A healthy `vite preview` can keep serving its old output after Git advances or the saved connection changes.
2. Reuse a build only when it matches that source, including any local edits. Otherwise build into a new revision-specific directory under ignored output. Use the project's build config, asset base, and router. Prefer saving the build under the checkout that serves the VPK URL so it survives cleanup of a temporary worktree. Keep the previous build and connection available until verification passes.
3. Point the connection at the verified build directory and replace the old preview listener if it serves a different directory. Restart only the affected VPK instance if its rewrites change. Confirm that both the native entry and the actual embedded frame serve the expected build by checking release metadata or comparing their versioned entry module with the built entry. Then run the interaction check inside the frame.

For Butter, follow [the gallery build recipe](../../vpk-verify/features/butter-v2.md#gotchas). Save the absolute `buildDirectory`, `buildRevision`, and `buildIncludesUncommittedEdits` in `output/protobox/butter-v2/connection.json`. With the same runtime URL, VPK can start the saved gallery build on the existing port after that preview listener stops. A different VPK checkout can use `VPK_BUTTER_V2_CONNECTION_FILE` to share the record when its `VPK_BUTTER_V2_RUNTIME_ORIGIN` matches `nativeEntryUrl`.

## Register harvested component previews

Register each local native preview in `components/projects/<vpk-slug>/harvested-previews.json`. A live registration has `name`, `"live": true`, and `routes` with the actual VPK URLs. Include the project, catalog, standalone, and gallery entries that share the connection. Add `directory` and `script` if that view also publishes a saved snapshot. Legacy saved-build-only entries use their build script on a normal refresh. Follow [Butter's registration](../../../../components/projects/butter-v2/harvested-previews.json).

The normal refresh lists live routes for verification. For a requested saved snapshot, run `pnpm run refresh:protobox-previews <vpk-slug> <personal-checkout> --saved`. The build script takes the checkout path as its first argument, writes the versioned entry under `output/protobox/<vpk-slug>/<directory>/builds/<buildId>/index.html`, and publishes `latest.json` only after success.

## Butter live previews

Use the registered personal checkout for VPK. Keep a free loopback port in `VPK_BUTTER_V2_LIVE_PORT` in this VPK worktree's ignored `.env.development.local` (reuse the existing port if configured). With that setting, VPK starts the native dev server when needed. The Work Item and Agent activity gallery share the Work Item entry, Board and List each open on their named view, and Project Butter v2 uses the same server. Keep the saved-build configuration available for fallback.

Verify every affected catalog or project route and its fullscreen view. The iframe should serve the same-origin `/prototypes/butter/` runtime and its `@vite/client` module. Check the named Board or List tab, a Work Item, and the actual changed behavior. After a cold start or Vite config restart, wait for dependency preparation to finish and retry the live route. Choose a saved snapshot explicitly with `?previewRuntime=saved` on a Butter block catalog or standalone preview when checking offline behavior.

## Compare team and VPK behavior

Check the working team preview's served revision against the fetched team tip. Then check what the configured VPK frame serves against the synced checkout. Refresh a stale frame and replay the reported interaction. If it still differs, inspect the affected source on the team and selected revisions, then try the same interaction directly in the selected native runtime and in VPK. This locates the failure in the prototype source or the frame and its asset routing before making a code change.
