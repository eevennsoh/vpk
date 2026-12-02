#!/usr/bin/env python3
"""Report stash entries whose changes are already in both default refs."""

import argparse
import json
import subprocess


def git(*args):
    result = subprocess.run(
        ["git", "--no-optional-locks", *args], check=True, stdout=subprocess.PIPE
    )
    return result.stdout


def tree(oid):
    entries = {}
    for entry in git("ls-tree", "-rz", oid).split(b"\0"):
        if entry:
            metadata, path = entry.split(b"\t", 1)
            entries[path] = metadata
    return entries


def changed_paths(before, after):
    return {path for path in before.keys() | after.keys() if before.get(path) != after.get(path)}


def on_default(base, default):
    result = subprocess.run(["git", "merge-base", "--is-ancestor", base, default])
    if result.returncode not in (0, 1):
        result.check_returncode()
    return result.returncode == 0


def stash_blocker(oid, defaults, trees):
    parents = git("show", "-s", "--format=%P", oid).decode().split()
    if len(parents) == 3:
        return "contains untracked or ignored files"
    if len(parents) != 2:
        return "unrecognized stash commit"
    base, index = parents
    if git("show", "-s", "--format=%P", index).decode().split() != [base]:
        return "unrecognized stash index parent"
    if not all(on_default(base, default) for default in defaults):
        return "base is outside the default branch history"
    base_tree, index_tree, final_tree = tree(base), tree(index), tree(oid)
    staged_paths = changed_paths(base_tree, index_tree)
    paths = staged_paths | changed_paths(base_tree, final_tree)
    if any(final_tree.get(path) != default.get(path) for default in trees for path in paths):
        return "final changes differ from a default branch tree"
    if any(index_tree.get(path) != default.get(path) for default in trees for path in staged_paths):
        return "staged changes differ from a default branch tree"
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("default_branch", help="verified origin default branch name")
    args = parser.parse_args()
    refs = (f"refs/heads/{args.default_branch}", f"refs/remotes/origin/{args.default_branch}")
    defaults = [git("rev-parse", "--verify", ref + "^{commit}").decode().strip() for ref in refs]
    trees = [tree(oid) for oid in defaults]
    entries = []
    for line in git("stash", "list", "--format=%gd %H").decode().splitlines():
        selector, oid = line.split()
        blocker = stash_blocker(oid, defaults, trees)
        entries.append({"selector": selector, "oid": oid, "redundant": blocker is None, "blocker": blocker})
    print(json.dumps({"defaults": dict(zip(refs, defaults)), "stashes": entries}, indent=2))


if __name__ == "__main__":
    main()
