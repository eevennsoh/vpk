---
name: vpk-protobox
description: Connect a Protobox project to VPK with a live native preview. Use for onboarding, verifying or refreshing a served revision, switching personal and team previews with --preview, syncing native branches, or publishing changes with --ship.
metadata:
  validation_command: node --test .agents/skills/vpk-protobox/scripts/vite-relay.test.mjs
---

# VPK Protobox

Use the same native checkout for Protobox editing and the VPK preview. Reload a live preview to see saved changes, including uncommitted edits, without a manual build. The project's Git repository owns the application, fixtures, and assets. VPK owns the route, catalog entry, and preview connection.

## Identify the project

- Resolve the native repository, prototype directory, and VPK slug and route. Start with the saved project connection, the user's links, and the native repository's worktree list and collaboration rules.
- Resolve and verify the registered personal branch and canonical team branch, including each worktree and remote. Both `--preview` and `--ship` use these project-specific roles.
- Verify each checkout's remote, current branch, HEAD, and dirty state before editing or syncing. A VPK worktree and a Protobox worktree are separate repositories even when the VPK page shows the prototype.
- Use the registered personal checkout for a working preview and the team checkout to review merged changes. Honor a specifically requested branch or worktree. Follow the source repo's workspace instructions and dependency tooling. VPK uses pnpm.

## Set up or diagnose the preview

Read [Setup and verification](references/setup-preview.md) for onboarding a new route, switching its runtime, or debugging a stale or blank frame. It covers the Protobox lifecycle, catalog wiring, same-origin asset routes, and the optional Vite relay.

Save the working connection under ignored `output/protobox/<vpk-slug>/connection.json` when setting up a project or changing its runtime. Record the native remote and project path, both branch/worktree pairs, the runtime mode and selected checkout, the native and VPK entry URLs, and the relay origin if used. Revalidate that information before reuse. Put local runtime settings in the VPK checkout's ignored env files.

## Preview native changes

| Invocation | VPK preview source |
| --- | --- |
| `vpk-protobox --preview branch` | The project's registered personal checkout, including saved local edits. |
| `vpk-protobox --preview main` | The project's canonical team checkout. |

Use [Setup and verification](references/setup-preview.md#switch-the-connected-preview) to select the live runtime, reload the existing VPK route, and verify which checkout it serves.

## Sync the source

Read [Branch sync](references/branch-sync.md) when the user asks to bring in remote changes, push the personal branch, or integrate changes into the team branch. Remote edits appear after they reach the selected local checkout. To make a change from VPK, edit the native source and verify it in the connected preview. Publish only to the explicitly authorized destination. Use the native repository's review or direct-landing workflow for team integration and the VPK shipping skills for changes to the VPK host itself.

## Ship native changes

Both modes publish and verify the project's registered personal branch before delivering to its canonical team branch.

| Invocation | Team delivery |
| --- | --- |
| `vpk-protobox --ship as commit` | Apply the reviewed changes to the team branch and push directly when the native repository permits it. |
| `vpk-protobox --ship as pr` | Open or update a ready-for-review PR from the personal branch into the team branch. |

Use [Branch sync](references/branch-sync.md#publish-the-personal-branch) for the two steps. Each invocation authorizes the selected delivery path. If the user supplies a bare `--ship`, ask which mode they want before publishing.

## Report the result

Give the working VPK URL and the browser check that exercised the requested surface. For a live runtime, report the selected branch, HEAD, and dirty state. For a built preview, report the revision used to build it. Confirm the remote SHA separately after a push.
