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

When authorized to push the native change, record the approved source commit SHAs before integrating incoming work. Stage and commit any remaining reviewed changes in the registered personal checkout. Reuse reviewed commits already in its history. Run that project's focused tests and pre-flight. Review the entire outgoing commit range against the fresh personal remote ref. Every commit in that range can land when the ref moves, including older local work.

Set `reviewed_head` to the full SHA of the reviewed personal branch tip. Publish it to the exact branch and check the configured native remote:

```bash
git -C "$checkout" push "$remote" "${reviewed_head}:refs/heads/${personal_branch}"
git -C "$checkout" ls-remote --exit-code "$remote" "refs/heads/$personal_branch"
```

Match the returned ref and SHA to the reviewed commit. If the remote advanced, confirm that it contains the commit before reporting it landed. A rejected non-fast-forward push calls for a fresh fetch and reconciliation. Use a regular push after verifying ancestry. Preserve the existing commits if resolving the divergence requires a decision.

## Integrate the reviewed change on the team branch

For a PR, use the native repo's PR workflow with the resolved personal branch as source and the resolved team branch as target. The VPK repo has its own shipping workflow.

When the current request explicitly authorizes a direct team push and the project permits it, finish the personal push first. Refresh the clean team checkout and check whether the exact change is already present. Apply the approved source SHAs recorded before syncing. A `git cherry-pick -x` keeps provenance when the two branches carry different history. The personal push tip may be a merge commit. Compare the landed patch with the personal patch, run focused checks in the team checkout, and verify that the current remote team tip is an ancestor of the commit to publish. Use the same push and remote verification with the reviewed team commit and full team ref. Honor an enforced review gate or protection rejection and report the preserved local commit and remaining step.

After any push, report the native branch and SHA for each destination. If VPK is serving a different checkout or static build, choose the requested branch and verify the updated runtime before describing the preview as current.
