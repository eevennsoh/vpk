# Add a native component preview

`vpk-protobox --add` creates a VPK catalog entry or example backed by a build of the requested Protobox view. The native checkout owns the design, data, and interactions. VPK owns the route, preview frame, and build registration.

## Resolve the source and destination

1. Use the project's saved connection and build from the requested native branch. Default to the registered personal worktree when no branch is specified. For a first connection, [save the branch and worktree details](../SKILL.md#connect-a-vpk-preview) as part of `--add` so future pulls can resolve the same source. Resolve the exact native route, variant, and state from the user's link or description. Inspect the rendered view and its source before wiring the preview.
2. For an existing VPK entry, add a named example using its category registry. Use the primary Preview when the user asks for a new default. For a new entry, run `pnpm run catalog:add-plan -- <category>/<slug>` and follow the [catalog playbook](../../../docs/playbooks/add-component-demo.md).

## Wire the native build

1. Open the requested view through its native entry point. Use a scoped native route or presentation option when the component lives inside a larger screen. Keep its providers, theme initialization, and interactions intact. Use the project's standalone build entry for a view that belongs outside the gallery inspector and feedback shell.
2. Reuse an existing build when it exposes the scoped view. Otherwise use the native project's build toolchain to generate a preview under ignored `output/protobox/`. Serve the saved files through VPK's loopback-only development routing. For an implementation reference, follow [Butter's catalog preview](../../../../components/projects/butter-v2/catalog-preview.tsx) and its [build script](../../../../scripts/build-butter-preview.mjs).
3. [Register the build and its VPK routes](setup-preview.md#register-harvested-component-previews) in `components/projects/<vpk-slug>/protobox.json`. Give each component its own entry. A component that comes from an existing build repeats that build's `directory` and `script`. Record the route's variant query or fragment if it identifies an example inside an existing catalog page.

## Build and verify

1. From the VPK checkout, run the new registration's package script with the verified native checkout path as its first argument. Build shared artifacts once for all their routes. [Verify the catalog entry and the fullscreen route](setup-preview.md#check-what-the-user-sees), checking the served build revision, one distinctive native element, and the interaction the user requested. Report the VPK preview links, the native branch and revision, and whether the build includes saved local edits.
2. Future [`--pull` runs](branch-sync.md#pull-team-changes) integrate team changes into the personal checkout and run the same refresh step for the project and all registered builds. For Butter, the Work Item preview picks up `jira/butter/main` changes after they arrive in `jira/butter/esoh`.

A request can be as short as `vpk-protobox --add the Work Item from Project Butter v2 as a Jira Work Item variant`.
