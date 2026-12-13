---
name: vpk-git-clean
description: "Clean up VPK local branches, worktrees, stashes, and stale refs. Use for vpk-git-clean, old or merged local branches still showing, worktree cleanup, prune stale refs, or clean up Git stashes. Preserve worktree files and work that has not landed. Close abandoned PRs only on explicit request."
metadata:
  validation_command: git status --short
---

# VPK Git Clean

Use this skill for VPK housekeeping after work has landed. Remove redundant
local branches even when their worktrees must stay. Report the exact blockers
for remaining branches, worktree directories, and stashes.

## When to use

Accept a PR number, branch, worktree path, or a broad landed-work scope. A bare
`vpk-git-clean` requests a repository-wide cleanup, including eligible branches
that are checked out in idle worktrees with files to retain, and stashes proven
redundant on the default branch. A branch-only or stash-only request limits the
scope accordingly. Old rows in a Git UI are clues: use the exact local refs,
not the displayed age or upstream marker. Execute the safe set and re-scan.
Inventory only for an audit, dry run, or list of candidates.

Run from the surviving persistent checkout and use the verified default-branch
ref as the landing baseline. Do not switch another task's checkout merely to
make cleanup convenient. If the current checkout is itself a candidate, clean
other eligible targets and report that one for a later run.

Do not use this to ship changes (`vpk-git-ship`), discard uncertain local
work, or clean Symphony issue state managed by `vpk-symphony`.

## Hard invariants

- Prove landing before deletion with `pnpm run clean-candidates -- --fetch --json`
  (it removes nothing and writes no local branch, worktree, index or config;
  with `--fetch` it updates remote-tracking refs; the header of
  `scripts/clean-candidates.js` says exactly what it writes). Run it outside the
  Claude sandbox: inside it `.env*` files cannot be read, so every worktree with
  env files is retained (safe, but nothing is cleaned). "Proven landed" is defined once, in
  `scripts/lib/branch-landing.js`; do not re-derive it by hand. Directory deletion requires `main-synced` and no blockers or an
  applicable step 2 exception. For local branch deletion with the directory
  retained, use [retained worktrees](references/retain-worktrees.md).
  An `upstream gone` marker proves only remote branch deletion.
- Uncommitted or untracked files are user work, regardless of whether the
  branch merged. Preserve the files in their checkout by default. Deleting a
  directory with tracked changes requires the backed-up superseded-edit
  exception in step 2. Untracked files are always retained.
- Never remove or switch the current/default worktree, an open-PR head, an
  ambiguous path, or a worktree with an unresolved interactive process owner.
- Remove eligible worktrees with plain `git worktree remove`, then delete their
  source branches. A branch may be deleted only when its report says
  `proof: "ancestry"`, `proof: "merged-pr"` with `exactHead: true` (the
  local tip is the head SHA of a merged PR into the default branch), or
  `proof: "content"` with its exact head preserved in a local recovery tag
  (step 2). No open PR may own its name or SHA, and no worktree may own the
  branch. Patch equivalence alone is not a landing proof.
  Delete with the report's head as the expected value (step 6), so a commit
  added since the report is never deleted; record the SHA and PR first. A
  branch-name match or `git branch -d` alone is no proof (with an upstream set,
  `-d` deletes a branch merged only into its upstream). Use same-commit detachment to keep
  an eligible idle worktree. Force-removal is limited to step 2's verified,
  backed-up superseded tracked edits. An explicitly named unlanded branch
  can be removed locally after the owner confirms that specific deletion
  and its tip and otherwise-unreachable history are protected by recovery
  refs. A broad cleanup request does not authorize it.
- Stop only exact-path repository dev processes after the Git and PR checks
  pass. Preserve interactive shells, editors, other agents, and any process
  whose ownership or purpose remains unclear. Never use global
  `tmux kill-server` or `portless prune`.
- A running preview does not by itself require retaining a landed branch.
  When its worktree stays, [prove the service can survive same-commit
  detachment](references/retain-worktrees.md) and keep it running; otherwise
  retain the branch or stop only a specifically authorized, isolated service.
- Do not reset, restore, clean, stash, fake ancestry, create commits, or use
  raw filesystem deletion to make a candidate removable.

GitHub PR records are not deleted. "Delete the PR after merge" means delete its
merged source branch and local worktree/refs. Close an unmerged PR with
`gh pr close --delete-branch` only after explicit abandonment confirmation.

## Inventory

Start with the [landed branch review](references/evidence.md#review-landed-local-branches).
It reads the full fetched report from disk so a long `retained` list stays
visible. An empty `candidates` list never ends a cleanup run by itself.

```bash
git status --short --branch
git branch -vv
git worktree list --porcelain
git remote show origin
git symbolic-ref refs/remotes/origin/HEAD
git ls-remote --heads origin <default-branch>
gh auth status
gh pr list --state open --limit 1000 \
  --json number,headRefName,headRefOid,baseRefName,state
gh api repos/:owner/:repo \
  --jq '{full_name,delete_branch_on_merge,default_branch,private}'
```

The same report lists stale worktrees (`stale`: no branch activity and no
process for `--stale-days`, default 7, each with why it is or is not safe; a
process check that could not run is never safe) and every `index.lock` with its
holders (`indexLocks`). It removes nothing except, with
`--remove-stale-locks`, an `index.lock` no process holds that is older than
`--lock-min-age-minutes` (default 30), never in the persistent main checkout.
A stale worktree is still removed only through the workflow below.

Treat `git worktree list --porcelain` and local Git refs as authoritative, even
when a Git UI shows stale counts after a failed fetch. Query merged PRs for
non-ancestor candidates by exact branch and head SHA rather than relying on a
truncated repository-wide PR list. If the open-PR list reaches its limit, page
further before deleting refs. If injected-token auth fails while keyring auth
exists, retry read-only GitHub commands with
`/usr/bin/env -u GITHUB_TOKEN gh ...`.

## Workflow

1. Establish the current worktree and default branch, then enumerate local
   branches and registered worktrees. Match every checked-out branch to its
   owning worktree. Classify `upstream gone` separately from landed work.
2. Review every landed local branch in scope from both report lists. First
   resolve recoverable reflog blockers on unused branches and delete eligible
   refs. For a landed branch still checked out in a worktree, decide whether its
   directory can go or its files should stay.
   If directory removal is blocked, or the request is branch-only, use
   [retained worktrees](references/retain-worktrees.md) to remove the local branch
   without losing the checkout. For directory removal use `cleanable: true`
   targets or the narrowly verified stopped-stack
   and superseded tracked-edit exceptions below. The report checks committed
   landing, tracked/untracked/skip-worktree/assume-unchanged changes, ignored
   content outside its regenerable list, half-done operations, reflog-only
   commits, the remote branch tip, every PR on the branch (by name; forks
   excluded), and current/default/locked/shared worktrees (the full list is in
   the header of `scripts/clean-candidates.js`). Recheck exact-path processes,
   session ownership and open PRs by head SHA as in [evidence.md](references/evidence.md).
   A detached worktree is a target of its own: it is cleanable only by
   ancestry or content (it has no PR) and only with no reflog-only commits.
   Resolve recoverable blockers before asking the owner:

   - **Reflog-only history:** for a landed target blocked only by reflog history,
     a missing worktree, or independently verified stopped-stack metadata, retain
     each otherwise-unreachable branch/HEAD reflog tip and per-worktree ref as
     an exact local `refs/tags/rescue/vpk-git-clean/<full-oid>` ref. For missing
     worktrees use the report's `rescue` OIDs. Create refs with an expected empty
     old value; accept an existing tag only if it points to that same OID. Never
     invent commits or ancestry. Re-run the fetched report and require the
     reflog blocker to clear or `removeSafe: true` before removal. Keep unknown,
     truncated, or unreadable reflogs. Record the tag-to-branch mapping in a
     mode-0600 manifest under a mode-0700 directory in the common Git directory;
     report its path and the recovery refs.
   - **Environment files:** immediately before removal, compare each listed
     regular file silently (`cmp -s`) with the same relative path in the
     surviving persistent checkout; require that counterpart to be a regular
     non-symlink file. An exact duplicate is recoverable there and needs no
     separate confirmation. Never print file contents or hashes. If any file
     differs, is missing, or cannot be compared, show all such paths together
     and wait for the owner to authorize their removal. Do all other safe work
     first. Do not infer consent for a different list from an earlier answer.
   - **Stopped stack metadata:** an ignored `.dev-stack.json` may be disregarded
     only after verifying the record belongs to that exact checkout, its
     recorded tmux session is absent, its service processes and exact-path cwd
     owners are gone, and recorded ports have no listener owned by that path.
     An old `starting` phase alone is not proof of activity or of safety. Require
     the report's staleness age to be known and past its configured threshold.
     Only the record and recursively empty ignored directories may remain as report
     blockers; `.dev-stack.json.lock`, unknown processes, unreadable records,
     symlinks and other ignored files remain blockers. Run the fetched report
     again and recheck all facts immediately before plain worktree removal.
   - **Uncommitted or unlanded work:** compare the actual diff, commits, PRs and
     current main code and tests; identify what is incorporated or superseded.
     A patch-equivalent historical commit or a merged PR with later local
     commits is not proof that the current behavior contains those changes.
     For a branch whose head is an ancestor of both local and remote main, and
     whose entire tracked diff is demonstrably superseded by current code and
     tests, preserve an exact binary patch and base commit in a private
     directory under the common Git directory. Require no staged,
     untracked, hidden or `artifacts/**` changes; no other ignored content
     except the checked environment and stopped-stack cases above; and no
     active or unclear owner. All report blockers other than the verified dirty
     edits and stopped-stack metadata must first be resolved, including reflog
     history, unfinished operations, locked or shared ownership, remote tips,
     and unreadable facts. Require the report's staleness age to be known and
     past its configured threshold. Create the backup directory with mode 0700 and
     patch/manifest with mode 0600, tag the base commit, and verify the patch
     applies to that base using an isolated temporary index. Recheck that the
     worktree status, environment comparison, diff and head still match the
     backup and the process check is clear immediately before using
     `git worktree remove --force`. Record the evidence and backup paths. If
     any hunk is uncertain, keep the worktree and explain why. Preserve local
     conversation data and all `artifacts/**`; never remove artifacts without
     the user's explicit path-specific instruction.

   Use `git --no-optional-locks -C <worktree> ...` for read-only inspection so
   `git status` does not refresh the index and make an idle worktree look new.
   Preserve actual recent activity and live or unclear process ownership.
   Prune stale remote-tracking refs (`git fetch --prune origin`) only before
   running the report, and run it again after any prune; the report counts a
   remote-tracking ref as keeping a commit only after a successful `--fetch`
   and only while its branch still exists on origin.
   The age threshold governs automatic directory deletion. A branch with
   proven landing may be removed sooner after the same-commit checks pass.
   A branch detached to preserve its directory in this run stays preserved
   for the rest of the run, even if it becomes a detached candidate.
3. For an eligible worktree with an exact-path dev stack, stop that stack before
   removal. From the surviving checkout, prefer the tested
   cwd-scoped helper:

   ```bash
   node -e 'require("./scripts/lib/worktree-listener-cleanup").cleanupListeningProcessesForWorktree({ worktreePath: process.argv[1], logger: console }).then((s) => console.log(JSON.stringify(s)))' <worktree>
   ```

   Record `matchedPids`, `signalledCount`, `gracefulCount`, and
   `forceKilledCount`. It matches TCP listeners and the Rovo supervisor by the
   target cwd, so another checkout's stack remains untouched.
4. If the helper is unavailable, read `.dev-frontend-port`,
   `.dev-backend-port`, `.dev-rovo-port`, and `.dev-rovo-ports` before removal.
   Stop a listener only after `lsof -a -d cwd -p <pid> -Fn` reports the exact
   candidate path. Send TERM, recheck, then KILL only the same surviving PID.
5. Immediately before removal, run the report again and require the target to
   be still `cleanable: true`, or satisfy only the independently verified
   stopped-stack metadata or backed-up superseded tracked-edit exceptions in
   step 2, with the same `head` and `ignoredEnvFiles`; the
   report applies the ignored-files rule, which plain `git status` does not (it
   never shows ignored files created since). Then recheck PR ownership and
   exact-path process state. Remove a registered, clean, landed, process-safe
   worktree with plain `git worktree remove <path>`. Only the backed-up
   superseded tracked-edit exception permits `--force`. Inside herdr (`HERDR_ENV=1`), first
   read `open_workspace_id` for that path from `herdr worktree list --cwd <repo>`
   and close it with `herdr workspace close <id>` (never `--group`); skip if the
   workspace hosts a live agent and report it instead. Inside Rex (`REX_BLOCK`
   set, not herdr), take the task's session ID from
   `output/remote-<lane>/<worktree directory name>/rex-session`; without that
   file, use the one session in `rex ls --json` labelled with the worktree's
   directory name, and skip and report when several share the label. Skip and
   report it as live when that artifact directory's `live-runs/` holds any
   `.json` entry, or when `rex block call -s <session_id> -b <block> process`
   shows a block whose cwd is outside that worktree or whose foreground is
   neither a shell nor a `bash …pane.sh` runner (a runner with no `live-runs`
   entry is the finished hold). Otherwise `rex kill <session_id>`, by ID and
   never by label, and never the caller's session (`.session_id` of
   `rex window ls -s "$REX_BLOCK" --json`). A registered worktree
   whose directory is gone is in the report's `missingWorktrees`: remove that
   entry alone with `git worktree remove <path>`, and only when it says
   `removeSafe: true` and it is not locked. Never run `git worktree prune`,
   which drops every stale entry at once, with the only reference to a
   detached worktree's commits. For `removeSafe: false`, preserve the report's
   rescue OIDs as in step 2 and re-run the report; if it remains false or is
   unknown, retain it with the rescue commands.
6. Recheck that no worktree uses the branch (`git worktree list --porcelain`),
   then delete the local ref with the head the report saw as its expected
   value; it fails instead of deleting a commit added since the report:

   ```bash
   git update-ref -d refs/heads/<branch> <evidence.head>
   ```

   If it fails, or the proof changed, retain the branch, rerun the report, and
   report why.
7. Delete a merged remote source branch only when the report, run with
   `--fetch`, says `"fetch": "ok"` and `remoteSafeToDelete: true` for it
   (`origin/<branch>` has nothing the landed local branch lacks), and no open PR
   uses its name or head commit. Delete it with a lease on the tip the report
   saw, so a push made since the report is not deleted:

   ```bash
   git push --force-with-lease=refs/heads/<branch>:<evidence.remoteTip> origin :refs/heads/<branch>
   ```

   A `stale info` rejection means someone pushed after the report: keep the
   branch and rerun the report. After remote deletion, prove
   `git ls-remote --heads` is empty before removing a stale local tracking ref
   with `git update-ref -d`.
8. For broad cleanup or a stash-specific request, use the
   [stash workflow](references/stashes.md). It inventories by object ID,
   proves redundancy against both default refs, and keeps recoverable copies.

Portless routes left by a removed stack may be removed one alias at a time with
`portless alias --remove <name>`. Global pruning can kill a different worktree
that reused the port, so it is outside this per-worktree flow.

Repeat the landed branch review after each batch until each remaining landed
branch has a specific blocker and no in-scope worktree is removable. Concurrent
tasks may create or activate paths mid-sweep; record those changes as blockers.
Recheck transient Git or shell activity before concluding that a path is busy.
If LazyGit still shows deleted refs, use the current Git refs to verify removal
and refresh the branch panel with `R` (Shift+R with the default binding).

## Validation

```bash
git status --short --branch
git worktree list --porcelain
git worktree prune --dry-run --verbose
git branch -vv
git branch -r -v
git ls-remote --heads origin <deleted-branch>
```

Report deleted local refs, detached or removed worktrees, dropped and retained
stashes, recovery manifests, remote changes, and exact blockers. Give the live
local branch count, the number of landed branches still checked out, and the
number of unused landed branches. List processes or ports stopped when applicable.
