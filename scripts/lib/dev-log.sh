#!/usr/bin/env bash
# Sourced by dev-tmux-plain.sh and dev-tmux.sh after REPO_ROOT is set.
#
# A dev session's pane output is copied to output/logs/<worktree>/dev.log, so a dev-server
# error can be read without attaching. One previous run is kept as dev.previous.log.
DEV_LOG_DIR="${VPK_DEV_LOG_DIR:-$REPO_ROOT/output/logs/$(basename "$REPO_ROOT")}"
DEV_LOG_FILE="$DEV_LOG_DIR/dev.log"
# scripts/lib/dev-log-filter.js masks secret-shaped values and keeps the file under this size.
DEV_LOG_MAX_BYTES="${VPK_DEV_LOG_MAX_BYTES:-20971520}"

# Starts this run's log and keeps the last run's.
dev_log_begin() {
	mkdir -p "$DEV_LOG_DIR"
	if [[ -f "$DEV_LOG_FILE" ]]; then
		mv -f "$DEV_LOG_FILE" "$DEV_LOG_DIR/dev.previous.log"
	fi
}

# The command for `tmux pipe-pane -o`. pipe-pane copies what the pane prints without changing
# the command it runs; the filter masks secrets and caps the file. Absolute paths: the tmux
# server's PATH may be another worktree's.
dev_log_pipe_command() {
	local node_bin
	node_bin="$(command -v node)"
	printf "'%s' '%s' --out '%s' --max-bytes '%s'" \
		"$node_bin" "$REPO_ROOT/scripts/lib/dev-log-filter.js" "$DEV_LOG_FILE" "$DEV_LOG_MAX_BYTES"
}
