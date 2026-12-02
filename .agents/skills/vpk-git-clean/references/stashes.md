# Stash cleanup

Stashes are shared by linked worktrees. Run the read-only report from the
persistent checkout after a successful fetch and default-branch verification.

```bash
python3 .agents/skills/vpk-git-clean/scripts/stash-candidates.py main
```

Pass the verified default branch if it differs from `main`. The report
lists stash selectors and full object IDs without patch contents. It checks
the base, staged and final snapshots against both local and remote default
branches by path, Git mode, and object ID. It retains entries with a third
parent (untracked or ignored files), stash bases outside the default history,
and changes that are missing from either default ref. Age, message, an
upstream deletion, and an empty tracked diff alone do not prove redundancy.

A generic cleanup can drop entries the report marks redundant. Keep every
other stash unless the user explicitly names it and authorizes removing its
list entry after archival. A bare `--dry-run` or audit performs no writes.

1. Before deleting any stash entry, record the current ordered stash IDs
   and create verified recovery tags for every distinct ID in that snapshot.
   Use `refs/tags/rescue/vpk-git-clean/<full-oid>` with expected-empty ref
   creation. A stash tag preserves its index and any untracked parent too.
   Store the selector, ID, decision, and tag in a mode-0600 manifest under a
   mode-0700 directory in the common Git directory.
2. Work one entry at a time, with no other stash writer active. Rerun the
   report immediately before each drop. Resolve the target ID to its current
   selector and recheck the full ordered IDs immediately before
   `git stash drop 'stash@{N}'`. Stash numbers move after each deletion.
   For repeated IDs, verify which occurrence the request covers and keep
   ambiguous entries.
3. Check that the ordered ID list changed by exactly the intended entry.
   On any unexpected change stop, report the known recovery tags, and keep
   remaining entries. After the batch rerun the report. Never use
   `git stash clear` for cleanup or apply a stash in a user's worktree to
   test redundancy.

A recovered stash can be inspected with `git stash show <recovery-tag>`,
or returned to the list with `git stash store <recovery-tag>`.
