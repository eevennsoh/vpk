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

After refreshing, recheck the branch and SHA and verify the actual served state through [the preview](setup-preview.md#check-what-the-user-sees). Compare a failing native suite against the previous revision or upstream when source manifests already disagree. Keep an upstream failure distinct from a local change.

## Publish the personal branch

Do this first for either `--ship` mode. Resolve the requested scope from the current task and review the staged, unstaged, untracked and committed changes in the registered personal checkout. Stage and commit the in-scope edits, using separate hunks when a file also contains unrelated work. Reuse in-scope commits already in the branch history. Record the change commit SHAs in order before integrating incoming work so the team step can carry the same changes.

Run the native project's focused tests and pre-flight. Review the entire outgoing range against the freshly fetched personal remote ref. Preserve unrelated work and resolve any ambiguity about older outgoing commits before publishing.

Set `reviewed_head` to the full SHA of the reviewed personal branch tip. Verify that the remote tip is an ancestor before pushing. If the verified remote tip already matches, skip the push. Otherwise, publish to the exact branch and verify it on the configured native remote:

```bash
git -C "$checkout" push "$remote" "${reviewed_head}:refs/heads/${personal_branch}"
git -C "$checkout" ls-remote --exit-code "$remote" "refs/heads/$personal_branch"
```

Match the returned ref and SHA to the reviewed commit before starting team delivery. If the remote advanced, confirm that it contains the change commits and recheck the shipping scope before proceeding. A rejected non-fast-forward push calls for a fresh fetch and reconciliation. Use a regular push after verifying ancestry. Preserve the existing commits if resolving the divergence requires a decision.

## Ship to the team as a commit

After verifying the personal push, confirm that the native repository permits direct team pushes. Refresh a clean checkout of the team branch and use its current remote tip as the integration base. Check which recorded changes are already present, then apply only the remaining change commits in order. Use `git cherry-pick -x` for provenance when the branches carry different history. Use the recorded change commits even when the personal push tip is a synchronization merge. If the entire change is already on the team branch, verify it there and report the existing team SHA.

Compare the resulting team patch with the reviewed personal changes and run the native checks for the integration. Fetch the team branch immediately before pushing and verify that its remote tip is an ancestor of the team candidate. If the team tip advances, reconcile against the newer tip before retrying. Use the same SHA-pinned push and remote verification with the team checkout, team remote, reviewed team SHA and full team ref. If a protection or required review gate rejects the direct push, preserve the prepared commit and report the rejection. Use the PR path when the user selects it.

## Ship to the team as a PR

After verifying the personal push, use the native repository's PR workflow with the registered personal branch as source and the resolved team branch as destination. Review the full PR diff against the current team branch so the PR carries the agreed scope. If the requested changes are already on the team branch, report that verified result. Otherwise, reuse a matching open PR or create one ready for review, and keep the reusable personal branch open. Verify the PR URL, branch pair and source SHA. Continue to a merge when the user explicitly requests one, following the native merge gates.

## Report delivery

Report each published native branch and its verified SHA. For `--ship as pr`, include the PR URL and state. If the team step stops after personal publication, give the completed personal result and the specific team blocker. If VPK is serving a different checkout or static build, choose the requested branch and verify the updated runtime before describing the preview as current.
