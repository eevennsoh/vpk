# Cleanup evidence

Use this walkthrough to prove a worktree or branch has landed before removing
it. Evidence must cover committed history, uncommitted files, PR ownership,
registration, and process ownership; no single signal proves all five.

## Establish repository truth

Run from the surviving persistent checkout and verify the default-branch ref:

```bash
git status --short --branch
git worktree list --porcelain
git remote show origin
git symbolic-ref refs/remotes/origin/HEAD
git ls-remote --heads origin <default-branch>
gh pr list --state open --limit 1000 \
  --json number,headRefName,headRefOid,baseRefName,state
```

Record the default branch and its current remote head, current worktree,
candidate path, candidate branch or detached HEAD, and candidate head SHA. A
target is ineligible if it is current, owns the default branch, or is not a
registered worktree with inspectable Git metadata. If the local default ref
trails the remote head, fetch the remote commit and use the refreshed remote ref
as the landing baseline. Do not move a checked-out local branch ref or switch
an active checkout merely to make the local default ref current.

Use `git branch -vv` to spot missing upstreams, and `clean-candidates` to decide
landing. A missing upstream does not prove the local head landed. `git worktree list --porcelain` tells you which branches cannot be
deleted until their owning worktree is detached or removed.

## Review landed local branches

Save the full report and print the landed branches separately. `candidates`
covers immediate removals. A branch in `retained` may still be removable after
reflog recovery or same-commit detachment.

```bash
cleanup_report=$(mktemp "${TMPDIR:-/tmp}/vpk-git-clean.XXXXXX")
pnpm run clean-candidates -- --fetch --json > "$cleanup_report" &&
  jq -e '.fetch == "ok" and .prsRead == true and .processCheck == "ok"' "$cleanup_report" &&
  jq -c '
    .defaultBranch as $default
    | (.candidates[], .retained[])
    | select(.branch != null and .branch != $default and .evidence.landed == true)
    | {branch, worktree, head: .evidence.head, proof: .evidence.proof,
       exactHead: .evidence.exactHead, cleanable, blockers}
  ' "$cleanup_report"
```

Review each row in scope, including those with `cleanable: false`:

- **Unused branch (`worktree: null`):** check registration and open PRs by name
  and head SHA. When the only blocker is a known reflog-only count, use the
  skill's reflog recovery procedure. Read the complete branch reflog with
  `git log -g --format=%H refs/heads/<branch>`. A tip with commits outside the
  kept refs needs an exact recovery tag. `git rev-list --count <tip> --not
  --branches --tags` checks the local kept refs without relying on stale
  remote-tracking refs. Re-run the fetched report after preserving the tips
  and require the blocker to clear before deleting the branch.
- **Branch in a worktree:** inspect the entry's `staleness.reasons` as well as
  its blockers. If the directory must stay, use the
  [retained-worktree checks](retain-worktrees.md). The age cutoff, ignored
  files and preserved local edits can prevent directory removal while leaving
  same-commit detachment available for an idle, conclusively owned checkout.

Keep any row whose landing, ownership, or recovery proof is incomplete. In
the final fetched report, account for every landed local branch through a
verified deletion or a specific blocker.

## Prove the working tree is empty

Use porcelain with untracked files enabled:

```bash
git --no-optional-locks -C <worktree> status --short --branch --untracked-files=all
git --no-optional-locks -C <worktree> status --porcelain=v1 --untracked-files=all
```

Any output from the second command is user work. Capture the exact path,
branch or detached state, and file list. Keep the directory using
[retained worktrees](retain-worktrees.md), unless every changed file qualifies
for the backed-up superseded tracked-edit exception. A merged PR proves only
committed work.

## Prove committed work landed

Run the report and read the target's entry; do not re-derive landing
by hand:

```bash
pnpm run clean-candidates -- --fetch --json
```

`ship-status` shows where one branch is on its way to main; it does not apply
the cleanup blockers, so its `main-synced` is not "removable". Use
`clean-candidates` plus the skill's narrow stopped-stack and backed-up
superseded tracked-edit exceptions.

"Proven landed" is defined once, in `scripts/lib/branch-landing.js`
(`provenLanded`): the head is an ancestor of `origin/<default>` (`ancestry`); or
a PR merged into `<default>` carried every local commit (`merged-pr`; squash and
rebase merges); or merging the head into `origin/<default>` changes nothing
(`content`: `git merge-tree --write-tree` gives `origin/<default>`'s own tree).
The content proof is git's three-way text merge with attributes read from the
empty tree (not the checkout or a commit), the global and system attribute
files off, `merge.default=text` and no renormalization. What cannot be switched
off for one command makes it unknown: an `$GIT_COMMON_DIR/info/attributes` that
sets anything, or a `merge.<name>.driver` defined in any config scope (git looks
drivers up by name before its built-in ones). Unlike
`git cherry` it sees whitespace and merge commits, but it is a merge, not an
identity check: when the target already holds the head's changes together with
later edits near them, the merge is clean and the head counts as landed. Commits past a merged PR's head are not landed. A read that failed makes the answer `unknown`, which is
never removable. `evidence.proof` names the proof and, for a merged PR,
`evidence.landedBy` its number and `evidence.exactHead` whether the local tip
equals the PR's recorded head.

The report's `main-synced` status also requires the local `<default>` to hold
the landing commit; `merged` means "sync main first". `exactHead: true` is
still required to delete a `merged-pr` branch (below). Do not create no-op merges or fake
ancestry to turn an uncertain target into an eligible one.

## Reconcile PR and remote branch state

For a merged PR whose source branch remains:

1. Capture `headRefName`, `headRefOid`, `baseRefName`, state, and merge time.
2. Query open PRs by both branch name and candidate head SHA.
3. Delete the remote branch only when the PR is merged and neither query finds
   active ownership.
4. Check the remote directly:

   ```bash
   git ls-remote --heads origin <branch>
   ```

5. Only after the command returns no ref may a stale tracking ref be removed:

   ```bash
   git update-ref -d refs/remotes/origin/<branch>
   ```

Delete a local branch only when it is unused by every registered worktree, and
only with the head the report saw as the expected value
(`git update-ref -d refs/heads/<branch> <evidence.head>`), so a commit added
since the report fails the delete instead of being lost. If it is still checked
out, [detach it at the same commit](retain-worktrees.md) to keep the files,
or remove the worktree through the directory-removal checks in the skill.
Recheck branch ownership and delete the ref. A
content-proven head needs an exact recovery tag first, as in the skill. A
non-exact merged-PR proof and patch equivalence alone do not permit deletion.

For an unmerged PR, do nothing from an ambiguous cleanup request. Confirm the
user wants abandonment, then inspect unpushed commits, dependent PRs, active
worktrees, and local files before `gh pr close <number> --delete-branch`.

## Prove process ownership

After Git and PR checks, inspect cwd owners at or inside the exact worktree path
and the worktree's recorded dev ports/listeners. Run process checks after
`git -C <worktree>` validation, not in parallel with it, to avoid counting your
own transient Git processes:

```bash
lsof -d cwd -Fpcn
```

Match each `n` path exactly to the candidate or a descendant. Record PID,
command, and cwd for matches. An exact-path repository dev listener may be
stopped after all Git and PR checks pass; recheck afterward. Preserve an
interactive shell, editor, agent, or unknown owner. Prefer the repo's
cwd-scoped listener helper documented in `../SKILL.md`.

`lsof +D <worktree>` may help resolve suspicious open-file ownership, but it is
not the mandatory process proof: dependency-heavy worktrees can make it time
out. If the cwd scan and exact listener/port checks complete with no owner, an
optional recursive-scan timeout alone does not make the worktree ineligible.
If either targeted check fails or leaves ownership unclear, retain the path.

For a port-file fallback, collect candidate ports before deleting the directory:

```bash
cat <worktree>/.dev-frontend-port <worktree>/.dev-backend-port 2>/dev/null
cat <worktree>/.dev-rovo-port 2>/dev/null
grep -oE '[0-9]+' <worktree>/.dev-rovo-ports 2>/dev/null
lsof -ti:<port> -sTCP:LISTEN
lsof -a -d cwd -p <pid> -Fn
```

The `n` line must exactly equal the candidate path. Skip listeners owned by any
other cwd. Send SIGTERM, recheck ownership and liveness, and use SIGKILL only on
the same PID if it persists.

## Removal proof record

Before each removal, retain a compact evidence record:

```text
path: <absolute worktree path>
head: <branch-or-detached> <sha>
clean: yes
current/default: no/no
landed proof: ancestry | merged PR #N | content
open PR by branch/head: none
process proof: cwd and port checks clear | exact-path dev PIDs stopped
action: git worktree remove <path>, then git update-ref -d refs/heads/<branch> <sha>
```

After removal, re-run the worktree inventory and dry-run prune. Report stale
admin metadata, tracking refs, dirty state, or any mismatch instead of widening
the cleanup scope.
