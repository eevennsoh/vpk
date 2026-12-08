---
name: vpk-protobox
description: Connect a Protobox project to VPK with a live native preview. Use when onboarding a Protobox branch into the VPK catalog, checking which revision VPK serves, pulling project updates into the preview, or pushing source edits from that preview back to the personal or team branch.
metadata:
  validation_command: node --test .agents/skills/vpk-protobox/scripts/vite-relay.test.mjs
---

# VPK Protobox

Use the same native checkout for Protobox editing and the VPK preview. The project's Git repository owns the application, fixtures, and assets. VPK owns the route, catalog entry, and preview connection. Git moves native changes between local and remote branches on request.

## Identify the project

- Resolve the native repository, prototype directory, team branch, registered personal branch, and the VPK slug and route. Start from the user's links, the source repository's worktree list, and its collaboration rules. Use the resolved branch names and remotes as inputs. Butter's `jira/butter/main` and `jira/butter/esoh` illustrate the team and personal roles.
- Verify each checkout's remote, current branch, HEAD, and dirty state before editing or syncing. A VPK worktree and a Protobox worktree are separate repositories even when the VPK page shows the prototype.
- Use the team checkout for a team preview and the personal checkout to preview edits. Honor a specifically requested branch or worktree. Follow the source repo's workspace instructions and dependency tooling. VPK uses pnpm.

## Set up or diagnose the preview

Read [Setup and verification](references/setup-preview.md) for onboarding a new route, switching its runtime, or debugging a stale or blank frame. It covers the Protobox lifecycle, catalog wiring, same-origin asset routes, and the optional Vite relay.

Save the working connection under ignored `output/protobox/<vpk-slug>/connection.json` when setting up a project. Record the native remote and project path, both branch/worktree pairs, the selected runtime checkout, and the native and VPK entry URLs. Revalidate that information before reuse. Put local runtime settings in the VPK checkout's ignored env files.

## Sync the source

Read [Branch sync](references/branch-sync.md) when the user asks for the latest source, a personal-branch push, or team integration. A refresh brings the requested native branch into the selected checkout and verifies that the VPK frame serves it. To make a change from VPK, edit the native source, verify it in the connected preview, then publish the requested commits to the explicitly authorized destination. Use the native repository's review or direct-landing workflow for team integration. Use the VPK shipping skills for changes to the VPK host itself.

## Report the result

Give the working VPK URL, the native branch and revision actually served, and the browser check that exercised the requested surface. Include dirty state for a live checkout and the verified remote commits for any pushes. A native remote branch tip, a VPK commit, and the revision loaded in the frame each need their own evidence.
