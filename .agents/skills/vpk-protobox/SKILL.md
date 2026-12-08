---
name: vpk-protobox
description: Connect a Protobox project to VPK with a live native preview. Use when onboarding a Protobox branch into the VPK catalog, checking which revision VPK serves, pulling project updates into the preview, or pushing source edits from that preview back to the personal or team branch.
metadata:
  validation_command: node --test .agents/skills/vpk-protobox/scripts/vite-relay.test.mjs
---

# VPK Protobox

Use the same native checkout for Protobox editing and the VPK preview. Reload a live preview to see saved changes, including uncommitted edits, without a manual build. The project's Git repository owns the application, fixtures, and assets. VPK owns the route, catalog entry, and preview connection.

## Identify the project

- Resolve the native repository, prototype directory, team branch, registered personal branch, and the VPK slug and route. Start from the user's links, the source repository's worktree list, and its collaboration rules. Use the resolved branch names and remotes as inputs. Butter's `jira/butter/main` and `jira/butter/esoh` illustrate the team and personal roles.
- Verify each checkout's remote, current branch, HEAD, and dirty state before editing or syncing. A VPK worktree and a Protobox worktree are separate repositories even when the VPK page shows the prototype.
- Use the registered personal checkout for a working preview and the team checkout to review merged changes. Honor a specifically requested branch or worktree. Follow the source repo's workspace instructions and dependency tooling. VPK uses pnpm.

## Set up or diagnose the preview

Read [Setup and verification](references/setup-preview.md) for onboarding a new route, switching its runtime, or debugging a stale or blank frame. It covers the Protobox lifecycle, catalog wiring, same-origin asset routes, and the optional Vite relay.

Save the working connection under ignored `output/protobox/<vpk-slug>/connection.json` when setting up a project or changing its runtime. Record the native remote and project path, both branch/worktree pairs, the runtime mode and selected checkout, the native and VPK entry URLs, and the relay origin if used. Revalidate that information before reuse. Put local runtime settings in the VPK checkout's ignored env files.

## Sync the source

Read [Branch sync](references/branch-sync.md) when the user asks to bring in remote changes, push the personal branch, or integrate changes into the team branch. Remote edits appear after they reach the selected local checkout. To make a change from VPK, edit the native source and verify it in the connected preview. Publish only to the explicitly authorized destination. Use the native repository's review or direct-landing workflow for team integration and the VPK shipping skills for changes to the VPK host itself.

## Report the result

Give the working VPK URL and the browser check that exercised the requested surface. For a live runtime, report the selected branch, HEAD, and dirty state. For a built preview, report the revision used to build it. Confirm the remote SHA separately after a push.
