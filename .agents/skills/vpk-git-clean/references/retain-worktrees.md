# Remove the branch and keep the worktree

Use this path for a landed branch when removing its worktree would discard
files, require waiting for the directory's age threshold, or exceed a
branch-only request. Same-commit detachment changes the name recorded in
`HEAD` while leaving the checkout and its files in place. Use the approval
flow for an explicitly named unlanded branch in the skill.

1. From the persistent checkout, run the fetched cleanup report. Accept
   `evidence.landed: true` with ancestry, an exact merged PR head, or content
   proof. A `dirty` status can mask landing and sync, so also verify that the
   proof holds for both default refs. For ancestry, check the target SHA
   against both refs. For a merged PR, check its merge commit against both
   refs. For content proof, require the two default refs to match. Recheck
   open PRs by branch name and head SHA. A remote branch that has advanced
   can stay as-is during local cleanup.
2. Verify the canonical path, sole worktree owner, current branch and expected
   head, and readable Git metadata. Skip the current/default checkout, locked
   or shared registrations, an in-progress Git operation, or uncertain
   ownership. For a broken registration whose directory still exists, skip
   normal checkout commands. If its admin record unambiguously points to that
   directory's missing `.git` file and the admin HEAD and index are readable,
   you may use the metadata-only procedure below. Preserve the directory.
3. Save the exact branch tip and otherwise-unreachable branch reflog tips as
   recovery tags. Use expected-empty ref creation, verify any existing tag,
   and record the original branch, SHA, tag, and worktree path in a private
   recovery manifest. Preserve each tip before deleting any ref that keeps it
   reachable. A missing or truncated reflog blocks branch deletion.
4. Capture the worktree's NUL-delimited porcelain status, staged and unstaged
   binary diffs, and untracked and ignored paths before changing HEAD. Keep
   those snapshots private. Back up tracked edits as a binary patch with a
   base SHA when present. Do not read or print secrets. Check the exact cwd
   and dev listeners after Git commands finish. Recheck short-lived Git and
   shell processes for a bounded interval. Proceed only after they clear.
   Retain an active shell, editor, agent, or unclear owner. A non-interactive
   preview service can stay running during same-commit detachment only if its
   owner is known and its completed session, actual command, source, child
   processes and dependencies establish that it does not depend on this
   checkout's branch name. Record each process's PID, start time, full command,
   cwd, session and listener, and a working service probe where possible; if a
   probe already fails, record the baseline instead of treating it as healthy.
   Recheck the exact process set and identities immediately before and after
   detachment and before branch deletion, and recheck the probe afterward. A
   new or unclassified process, uncertain branch dependency, changed process
   identity, or degraded probe keeps the branch. Never stop a shared service
   or another checkout's process just to remove a branch name.

   The report's activity timestamp can come from an index refresh or commit.
   For recent agent work, check the owning session's last turn and confirm it
   finished. Use the exact path to identify the session, including worktrees
   created by a completed turn running from another checkout. An old missing or
   interrupted transcript that only mentioned the path does not alone prove an
   active owner: check current sessions and exact-path processes. Retain the
   branch whenever a current interactive owner remains unresolved.
5. Recheck the branch, expected SHA, status snapshot, and open PR ownership.
   Run `git -C <path> -c core.hooksPath=/dev/null switch --detach
   --no-recurse-submodules <expected-sha>` with the same SHA as the current
   HEAD. Verify the resulting detached state, SHA, status, diffs, and path
   inventory. If anything changed, stop before branch deletion and report it.
6. Confirm no worktree owns the branch, then delete only the local branch with
   `git update-ref -d refs/heads/<branch> <expected-sha>`. Confirm the branch
   is gone and the kept worktree still has the original SHA and snapshots.
   Record that directory as retained for the whole cleanup run.

For the broken-registration case, use explicit `--git-dir=<admin-dir>` and
`--work-tree=<registered-path>` for inspection. Immediately recheck that the
admin HEAD is a symbolic ref to the expected branch and resolves to the
expected SHA. Then use
`git --git-dir=<admin-dir> --work-tree=<registered-path> update-ref --no-deref HEAD <expected-sha> <expected-sha>`.
This updates only the registration's HEAD. Verify Git lists the registration
as detached and the directory's status and path inventory stayed the same.
Keep the broken registration if any identity, content, or ownership check
fails. Keep the directory and registration as-is after successful detachment.
