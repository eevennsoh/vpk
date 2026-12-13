# Add a native component preview

`vpk-protobox --add` connects a VPK catalog entry or example to the requested live Protobox view. The native checkout owns the design, data, and interactions. VPK owns the route, preview frame, and registration. Read [Integration architecture](integration-architecture.md) for the live-first runtime hierarchy, single-server reuse rule, and serving-checkout rules.

## Resolve the source and destination

1. Use the project's saved connection and native dev server for the requested branch. Default to the registered personal worktree. For a first connection, [save the branch and worktree details](../SKILL.md#connect-a-vpk-preview) as part of `--add` so future pulls can resolve the same source. Identify the exact native route, variant, and initial view from the user's link or description. Inspect the rendered view and its source before wiring the preview.
2. For an existing VPK entry, add a named example using its category registry. Use the primary Preview when the user asks for a new default. For a new entry, run `pnpm run catalog:add-plan -- <category>/<slug>` and follow the [catalog playbook](../../../docs/playbooks/add-component-demo.md).

## Wire the live native view

1. Open the requested view through its native entry point. Use a native route or presentation option when the component lives inside a larger screen. Preserve its providers, theme, initial state, and interactions. Reuse one running dev server for views from the same checkout.
2. Use [VPK's same-origin local connection](setup-preview.md#wire-the-vpk-route) to load the dev view inside the existing catalog frame. Set the initial view in the frame URL. Confirm that both inline and fullscreen open that view. [Butter's catalog resolver](../../../../components/projects/butter-v2/catalog-preview.server.ts) is the example for Work Item, Board, and List.
3. [Register the live routes](setup-preview.md#register-harvested-component-previews) in `components/projects/<vpk-slug>/protobox.json` with `"live": true`. Give each component its own entry. Add variant fragments or queries when they identify an example. Add a saved-build script and directory if the route also needs a shareable or offline snapshot, following [Butter's build script](../../../../scripts/build-butter-preview.mjs). If the native project only supports saved builds, record that limitation and register its build.

## Verify the connection

1. [Verify the catalog entry and fullscreen](setup-preview.md#check-what-the-user-sees). Confirm the embedded frame loads from the dev server and replay the requested interaction. Save and restore a small reversible local change to prove it reaches the open view. If the dev server requires a browser reload for that file, verify the reload reads the saved source and report that behavior.
2. Run the [refresh command](branch-sync.md#pull-team-changes) to confirm the new routes are registered and the normal path skips snapshot builds for them. Report their VPK links and the serving native branch, revision, and local edits.
3. If the entry registers a saved build, [build its snapshot](setup-preview.md#build-saved-snapshots) in the checkout that shows VPK to the user and verify the route in its saved mode. Do this again in the main checkout after the change merges, because a snapshot built in a worktree does not reach it. Report the snapshot's revision, or say that the entry has no snapshot yet.

A request can be as short as `vpk-protobox --add the Work Item from Project Butter v2 as a Jira Work Item variant`.
