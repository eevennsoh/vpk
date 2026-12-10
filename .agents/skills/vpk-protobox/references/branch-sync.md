# Sync the Protobox source

## Inspect before moving a branch

Read the native project instructions and collaboration registry. Use the worktree that already owns each branch. Start with the checkout, live remote, and requested mode. In the commands below, set `checkout`, `remote`, `team_branch`, and `personal_branch` from those verified values.

```bash
git -C "$checkout" remote get-url "$remote"
git -C "$checkout" worktree list --porcelain
git -C "$checkout" branch --show-current
git -C "$checkout" status --short --branch
git -C "$checkout" rev-parse --git-common-dir
git -C "$checkout" fetch "$remote" "$team_branch" "$personal_branch"
```

Fetch only the branches needed for the operation. If the team and personal branches use different remotes, use each branch's configured remote when fetching, comparing, and publishing. If the personal branch does not exist yet, use the native repo's workspace and contributor setup. Use the project's configured transport. For Bitbucket, prefer the authenticated SSH remote and its supported SSH-over-443 endpoint when ordinary SSH is blocked.

Protobox can update remote-tracking refs concurrently. A ref-lock error that reports a changed expected tip warrants one exact-branch retry and a fresh comparison. A permission error on `FETCH_HEAD`, `ORIG_HEAD`, `index.lock`, or SSH files is separate. The Git directory can live outside the writable worktree. Retry the exact required operation with the sandbox authorization mechanism.

## Refresh the selected checkout

Set `branch` to the verified branch checked out in `checkout` and compare it to its remote-tracking ref:

```bash
git -C "$checkout" rev-list --left-right --count "HEAD...refs/remotes/$remote/$branch"
```

The first count is local-only commits. The second is remote-only commits. When the checkout is clean and only behind, fast-forward that branch with `git merge --ff-only`. Preserve dirty or divergent work. A request to update the team preview can use the team checkout while local edits remain in the personal checkout.

To bring team changes into an existing personal branch, first account for its remote tip and local edits. Inspect the incoming changes from the team branch. Fast-forward when possible or integrate with an ordinary merge when permitted by the project workflow. Resolve overlaps from both sides' intent and run the affected native checks. Keep history and unrelated work intact.

After refreshing, recheck the branch and SHA. Verify the served revision in the preview the user requested. Compare a failing native suite against the previous revision or upstream when source manifests already disagree. Keep an upstream failure distinct from a local change.

## Pull team changes

1. Resolve both worktrees and the VPK preview source from the verified project connection. [Fetch both branches](#inspect-before-moving-a-branch) and pin their full SHAs for this run. Set `team_tip` to the fetched team SHA.
2. Fast-forward the clean team checkout to the fetched team tip when needed. In the registered personal checkout, integrate any incoming personal commits first, then the fetched team tip. Use the [branch refresh procedure](#refresh-the-selected-checkout) to preserve local work and resolve overlaps. Verify the team checkout's HEAD matches the fetched team SHA and run `git merge-base --is-ancestor "$team_tip" HEAD` in the personal checkout to confirm it includes that tip. Record the resulting personal SHA and status.
3. Refresh VPK from its configured checkout. A team preview uses the fetched team revision and a personal preview uses the integrated personal checkout. Reload a live runtime and verify the serving worktree. For a built runtime, follow [Refresh a built preview](setup-preview.md#refresh-a-built-preview) to verify the build the running preview serves. Check the runtime even when both branches were already current.
4. From the VPK checkout, run `pnpm run refresh:protobox-previews "$vpk_slug" "$personal_checkout"` with the verified project slug and the personal worktree from step 2. Run this on every `--pull`, including pulls that leave both branches current or whose project preview fails to start. It discovers every [registered harvested preview build](setup-preview.md#register-harvested-component-previews) for the project, reuses matching clean builds, and rebuilds missing or stale ones from the personal checkout. Complete this refresh as part of the pull. If a build fails, keep its previous snapshot and continue checking the other previews.
5. [Verify the configured VPK route](setup-preview.md#check-what-the-user-sees) and the harvested routes printed by the refresh command. Confirm each frame serves its reported build revision, then replay the affected interaction. When the team and embedded behavior differ, [trace the discrepancy](setup-preview.md#compare-team-and-vpk-behavior) before editing the prototype. Save the verified project revision and URLs in the project connection. Report the fetched team SHA, the resulting personal SHA, and the revisions served by the project and harvested previews. If a checkout or build is blocked, report what remains stale and complete the parts that can proceed independently.

## Publish the personal branch

Start either `--ship` mode in the registered personal checkout. Review staged, unstaged and untracked changes, as well as commits already on the personal branch. Unless the user names a narrower scope, include all pending project changes, including earlier edits, tests, assets and shared host changes required by the prototype. Exclude unrelated work, ignored output and secrets. Commit the eligible saved edits before merging, using separate hunks for mixed files. Keep unrelated working changes intact.

Integrate the latest remote personal tip if it has incoming commits. Then merge the freshly fetched team tip into the personal branch. Fast-forward where possible and use an ordinary merge for divergent histories. Resolve overlaps using both sides' intent. Review the complete diff from the team tip to the resulting personal tip and confirm it includes the eligible changes. Inspect the outgoing personal history for unrelated commits before publishing. If the branch cannot carry the requested scope as-is, preserve it and report the conflicting work. Run the affected native tests and pre-flight on the integrated result.

Set `reviewed_head` to the full SHA of the reviewed personal branch tip. Verify that the remote tip is an ancestor before pushing. If the verified remote tip already matches, skip the push. Otherwise, publish to the exact branch and verify it on the configured native remote:

```bash
git -C "$checkout" push "$remote" "${reviewed_head}:refs/heads/${personal_branch}"
git -C "$checkout" ls-remote --exit-code "$remote" "refs/heads/$personal_branch"
```

Match the returned ref and SHA to the reviewed commit before starting team delivery. If the remote advances or rejects the push as non-fast-forward, fetch again, reconcile on the personal branch and verify the new tip. Use regular pushes to preserve published history.

## Ship to the team as a commit

After verifying the personal push, confirm that the native repository permits direct team pushes. Fetch the team branch again before preparing the landing commit. If it advanced, merge the new tip on the personal branch and repeat review, validation and personal push verification. If the team branch already has the same tree, report its verified SHA and skip the team push.

Verify that the team tip is an ancestor of the verified personal tip. Prepare one merge commit with the team tip as its first parent and the verified personal tip as its second parent. Verify that the merge commit has the exact tree of the personal tip, then push it by SHA to the full team ref with a regular push. This delivers every reviewed edit and keeps the team branch's history intact.

Verify the team SHA with `git ls-remote`. Fast-forward the clean team checkout to that revision when verifying a live team preview. If the push races with another update, retry through the personal branch. If branch protection rejects the direct push, report the rejection and the verified personal SHA. Use the PR path when the user selects it.

## Ship to the team as a PR

1. After verifying the personal push, use the native repository's PR workflow with the registered personal branch as source and the resolved team branch as destination. Review the full diff against the current team branch. If the requested changes are already on the team branch, report that verified result. Otherwise, reuse a matching open PR or create one ready for review. Verify the PR URL, branch pair, and source SHA. If creation is uncertain, check that branch pair before retrying.
2. If the Bitbucket connector is blocked by a workspace IP allowlist, use a supported client with the user's existing access. For Atlassian repositories, use the local authenticated `twg` client when available and confirm command arguments with its help.
3. For an explicit merge request, refresh the PR state, source SHA, and destination. Revalidate a changed source tip before merging. Follow the native merge requirements and check Bitbucket's mergeability result for required checks and advisories. Preserve the reusable personal branch when merging.
4. Read back the merged PR, fetch the team branch, and verify that its landing commit is reachable from the fetched tip. Fast-forward the clean team checkout when present. For a hosted preview delivery, [verify the published build](setup-preview.md#verify-a-hosted-preview).

## Report delivery

Report each published native branch and its verified SHA. For `--ship as pr`, include the PR URL and state. For a merged PR, include the landing SHA and the team checkout sync result. If the team step stops after personal publication, give the completed personal result and the specific team blocker. If the user also requests a branch preview, open and verify the [live native preview](setup-preview.md#open-a-native-branch-preview) for that branch.
