#!/usr/bin/env bash

set -euo pipefail

# Lightweight tmux launcher for the plain dev stack (frontend + backend via
# `pnpm run dev`, no Rovo Serve pool), run THROUGH `portless run` so each
# worktree gets a stable .localhost URL. Companion to scripts/dev-tmux.sh, which
# owns the heavier `rovo:tmux:*` 8-pane session.
#
# Why this exists separately:
#   - It only needs `pnpm run dev`, so it has none of the Rovo billing/port-pool
#     prerequisites of dev-tmux.sh.
#   - It runs on a private tmux socket, which keeps the dev server alive across
#     terminal/session boundaries without touching the user's default server.

REPO_ROOT="$(pwd)"
FRONTEND_PORT_FILE=".dev-frontend-port"
BACKEND_PORT_FILE=".dev-backend-port"
SOCKET="${VPK_TMUX_SOCKET:-vpk-dev}"
# The session's pane output is copied here, so a dev-server error can be read
# without attaching. One previous run is kept as dev.previous.log.
DEV_LOG_DIR="${VPK_DEV_LOG_DIR:-$REPO_ROOT/output/logs/$(basename "$REPO_ROOT")}"
DEV_LOG_FILE="$DEV_LOG_DIR/dev.log"
# scripts/lib/dev-log-filter.js masks secret-shaped values and keeps the file under this size.
DEV_LOG_MAX_BYTES="${VPK_DEV_LOG_MAX_BYTES:-20971520}"

# Resolve a tmux binary: an explicit override first, then common install
# locations, then a PATH lookup.
resolve_tmux() {
	local candidate
	for candidate in "${VPK_TMUX_BIN:-}" /opt/homebrew/bin/tmux /usr/local/bin/tmux /usr/bin/tmux; do
		if [[ -n "$candidate" && -x "$candidate" ]]; then
			printf '%s' "$candidate"
			return 0
		fi
	done

	local path_tmux
	path_tmux="$(command -v tmux 2>/dev/null || true)"
	if [[ -n "$path_tmux" ]]; then
		printf '%s' "$path_tmux"
		return 0
	fi

	return 1
}

TMUX_BIN="$(resolve_tmux || true)"
if [[ -z "$TMUX_BIN" ]]; then
	echo "No standalone tmux binary found." >&2
	echo "Install tmux (e.g. 'brew install tmux') or set VPK_TMUX_BIN to its path." >&2
	exit 1
fi

# All tmux invocations go through the private socket so we never touch a managed
# server. Session targets use tmux's exact form ("=name", "=name:" for a pane): a bare name
# also matches another session whose name it prefixes (vpk-dev-feat would hit vpk-dev-feat-2).
tm() {
	"$TMUX_BIN" -L "$SOCKET" "$@"
}

# Per-worktree session name so parallel worktrees don't collide on one socket. Derived in one
# place, scripts/lib/dev-tmux-session.js (VPK_DEV_TMUX_SESSION / _PREFIX override it).
resolve_session_name() {
	node scripts/lib/dev-tmux-session.js plain
}

# Select a worktree-safe port before Portless registers its route. Detached
# worktrees also get an explicit name from scripts/lib/worktree-ports.js.
resolve_portless_args() {
	node - <<'NODE'
const { getPortlessRunArgs, getPortInfo } = require("./scripts/lib/worktree-ports");
const { findAvailableWorktreePort } = require("./scripts/lib/dev-port-selection");
async function main() {
	const fixedPort = process.env.PORTLESS_APP_PORT;
	const basePort = Number(fixedPort || process.env.PORT || getPortInfo().frontendBase);
	if (!Number.isInteger(basePort) || basePort < 1 || basePort > 65535) {
		throw new Error("Frontend port must be an integer from 1 to 65535.");
	}
	const port = await findAvailableWorktreePort(basePort, fixedPort ? { maxTries: 1 } : {});
	process.stdout.write([...getPortlessRunArgs(), "--app-port", String(port)].join(" "));
}
main().catch((error) => {
	console.error(error.message);
	process.exitCode = 1;
});
NODE
}

# Print the worktree's stable Portless URL by matching the running frontend port
# against ~/.portless/routes.json via the shared helper (skips stale routes).
resolve_portless_url() {
	node - <<'NODE'
const fs = require("node:fs");
const path = require("node:path");
const { loadPortlessRoutes, findPortlessUrl } = require("./scripts/lib/portless-routes");
try {
	const port = fs.readFileSync(path.join(process.cwd(), ".dev-frontend-port"), "utf8").trim();
	const url = findPortlessUrl(loadPortlessRoutes(), port);
	if (url) process.stdout.write(url);
} catch {
	// Best effort — no URL line if portless isn't routing this worktree.
}
NODE
}

check_workspace_deps() {
	node scripts/check-workspace-deps.js --command "pnpm run dev:tmux:start" portless concurrently next express --bin portless --bin concurrently
}

SESSION_NAME="$(resolve_session_name)"
REPO_ROOT_PHYSICAL="$(pwd -P)"
FORCE_START=0
AUTO_STOP=1
# `stop --force` only: VPK_DEV_FORCE (a start over budget) never forces a stop.
FORCE_STOP=0
JSON_OUTPUT=0

# Waits are whole numbers, checked before anything starts: seconds for the start, ms for the
# stop's drain.
is_whole_number() { [[ "$1" =~ ^[0-9]+$ ]]; }
START_WAIT_SECONDS="${VPK_DEV_TMUX_WAIT:-90}"
STOP_WAIT_MS="${VPK_DEV_STOP_WAIT_MS:-12000}"
if ! is_whole_number "$START_WAIT_SECONDS"; then
	echo "VPK_DEV_TMUX_WAIT must be a whole number of seconds, got '$START_WAIT_SECONDS'." >&2
	exit 2
fi
if ! is_whole_number "$STOP_WAIT_MS"; then
	echo "VPK_DEV_STOP_WAIT_MS must be a whole number of milliseconds, got '$STOP_WAIT_MS'." >&2
	exit 2
fi
# stop removes the next dev output by default (stop --keep-dev-output skips it).
CLEAN_DEV_OUTPUT=1
# start exits with this when the stack does not become ready (scripts/lib/dev-stack-state.js).
EXIT_NOT_READY=5

# .dev-stack.json records the phase, the session and the service processes; status is derived
# from it plus what is alive (scripts/lib/dev-stack-state.js).
stack_state() {
	VPK_TMUX_BIN="$TMUX_BIN" node "$REPO_ROOT/scripts/lib/dev-stack-state.js" "$@" --worktree "$REPO_ROOT" --socket "$SOCKET" --session "$SESSION_NAME"
}

# One stack per worktree: sessions are matched to this worktree by their start directory, not
# by name. A name follows the branch (or the directory when HEAD is detached), so a renamed or
# newly checked-out branch would otherwise start a second session and next-server beside the
# first.
# A session started through a symlink matches by its physical path.
path_is_this_worktree() {
	local spath="$1" physical
	physical="$(cd "$spath" 2>/dev/null && pwd -P || true)"
	[[ "$spath" == "$REPO_ROOT" || "$spath" == "$REPO_ROOT_PHYSICAL" || "$physical" == "$REPO_ROOT_PHYSICAL" ]]
}

sessions_for_worktree() {
	local name spath
	tm list-sessions -F '#{session_name}|#{session_path}' 2>/dev/null | while IFS='|' read -r name spath; do
		[[ -n "$name" ]] || continue
		if path_is_this_worktree "$spath"; then
			printf '%s\n' "$name"
		fi
	done
}

# The start directory tmux reports for session $1, or nothing.
session_path_of() {
	local name spath
	while IFS='|' read -r name spath; do
		if [[ "$name" == "$1" ]]; then
			printf '%s\n' "$spath"
			return 0
		fi
	done < <(tm list-sessions -F '#{session_name}|#{session_path}' 2>/dev/null || true)
	return 0
}

# Two checkouts can derive the same session name on the shared socket (branches `vpk/foo` and
# `vpk-foo`, or the main checkouts of two clones). A session of this name started in another
# directory belongs to that checkout's stack: nothing here may Ctrl-C, kill or adopt it.
FOREIGN_SESSION=""
FOREIGN_SESSION_PATH=""

# Use an existing session for this worktree even when it carries another name.
adopt_worktree_session() {
	local name spath
	if tm has-session -t "=$SESSION_NAME" 2>/dev/null; then
		spath="$(session_path_of "$SESSION_NAME")"
		if [[ -z "$spath" ]] || path_is_this_worktree "$spath"; then
			return 0
		fi
		FOREIGN_SESSION="$SESSION_NAME"
		FOREIGN_SESSION_PATH="$spath"
	fi
	while IFS= read -r name; do
		[[ -n "$name" ]] || continue
		echo "Adopting tmux session '$name' for this worktree (this checkout would name it '$SESSION_NAME')."
		SESSION_NAME="$name"
		FOREIGN_SESSION=""
		return 0
	done < <(sessions_for_worktree)
	if [[ -n "$FOREIGN_SESSION" ]]; then
		echo "tmux session '$FOREIGN_SESSION' (socket: $SOCKET) belongs to $FOREIGN_SESSION_PATH, not this worktree; leaving it alone." >&2
	fi
	return 0
}

# This worktree's session exists (never a same-named session of another checkout).
own_session_exists() {
	[[ -z "$FOREIGN_SESSION" ]] && tm has-session -t "=$SESSION_NAME" 2>/dev/null
}

stop_named_session() {
	local name="$1" recorded="${2:-}"
	# Send Ctrl-C first so `portless run` runs its own SIGINT cleanup and removes THIS worktree's
	# route from ~/.portless/routes.json before the session is killed. (tmux kill-session sends
	# SIGHUP, which portless does not trap, so the route would otherwise linger until a manual
	# prune.) This is scoped to this worktree, unlike the global `portless prune`.
	tm send-keys -t "=$name:" C-c 2>/dev/null || true
	# The recorded service processes get time to drain after Ctrl-C (the backend takes up to
	# 10 s), then SIGTERM and SIGKILL, before the session is killed.
	if [[ "$recorded" == "recorded" ]]; then
		stack_state stop-recorded --wait-ms "$STOP_WAIT_MS" || true
	fi
	sleep 1
	tm kill-session -t "=$name" 2>/dev/null || true
	echo "Stopped tmux session '$name' (socket: $SOCKET)."
}

# Stop every other session whose start directory is this worktree.
stop_duplicate_sessions() {
	local name
	while IFS= read -r name; do
		[[ -n "$name" && "$name" != "$SESSION_NAME" ]] || continue
		echo "Stopping duplicate tmux session '$name' for this worktree."
		stop_named_session "$name"
	done < <(sessions_for_worktree)
}

# Machine-wide budget before a new stack starts (scripts/lib/dev-stack-budget.js).
check_stack_budget() {
	local args=(check --worktree "$REPO_ROOT")
	if [[ "$FORCE_START" == "1" ]]; then
		args+=(--force)
	fi
	if [[ "$AUTO_STOP" == "0" ]]; then
		args+=(--no-auto-stop)
	fi
	VPK_TMUX_BIN="$TMUX_BIN" node scripts/lib/dev-stack-budget.js "${args[@]}"
}

# Seed .env.local the same way the non-tmux launchers do, preferring the main
# worktree's copy and falling back to the example file.
seed_env_local() {
	node - <<'NODE'
const { ensureEnvLocalExists } = require("./scripts/lib/env-local");
const result = ensureEnvLocalExists({ cwd: process.cwd() });
if (result.createdFrom === "main-worktree") {
	console.log(`[dev:tmux] Created .env.local from main worktree: ${result.mainWorktreePath}`);
} else if (result.createdFrom === "example") {
	console.log("[dev:tmux] Created .env.local from .env.local.example");
}
NODE
}

read_port() {
	if [[ -f "$1" ]]; then
		tr -d '[:space:]' <"$1"
	fi
	return 0
}

port_is_listening() {
	local port="$1"
	[[ -n "$port" ]] && lsof -nP -iTCP:"$port" -sTCP:LISTEN >/dev/null 2>&1
}

session_frontend_is_listening() {
	local port
	port="$(read_port "$FRONTEND_PORT_FILE")"
	port_is_listening "$port"
}

print_endpoints() {
	local fe="$1" be url
	be="$(read_port "$BACKEND_PORT_FILE")"
	url="$(resolve_portless_url)"
	echo ""
	if [[ -n "$url" ]]; then
		echo "  🌐 Portless: $url"
	fi
	if [[ -n "$fe" ]]; then
		echo "  ▲ Frontend: http://localhost:$fe"
	fi
	if [[ -n "$be" ]]; then
		echo "  ⚙ Backend:  http://localhost:$be"
	fi
	echo ""
}

print_controls() {
	echo "  Logs:        $DEV_LOG_FILE"
	echo "  Attach:      $TMUX_BIN -L $SOCKET attach -t =$SESSION_NAME   (detach: Ctrl-b then d)"
	echo "               pnpm run dev:tmux:attach"
	echo "  Stop:        pnpm run dev:tmux:stop"
}

# A start that fails after creating its session (a tmux or state command failing) stops that
# session through the normal stop path. Exit 5 (not ready in the wait) is left running on
# purpose: the stack may still come up, its log says why it did not, and `control-vpk launch`
# keeps waiting on it; `pnpm run dev:tmux:stop` ends it.
CREATED_SESSION=""
stop_session_created_by_failed_start() {
	local status=$?
	if [[ "$status" -ne 0 && "$status" -ne "$EXIT_NOT_READY" && -n "$CREATED_SESSION" ]]; then
		set +e
		echo "Start failed (exit $status); stopping the session it created, '$CREATED_SESSION'." >&2
		SESSION_NAME="$CREATED_SESSION"
		stop_session
	fi
}

launch_session() {
	check_workspace_deps
	# Clear stale port files so the readiness wait doesn't latch onto a dead
	# port from a previous run.
	rm -f "$FRONTEND_PORT_FILE" "$BACKEND_PORT_FILE"
	stack_state phase seeding-env
	seed_env_local
	local portless_args
	portless_args="$(resolve_portless_args)"
	tm new-session -d -s "$SESSION_NAME" -c "$REPO_ROOT" -e "CODEX_THREAD_ID=${CODEX_THREAD_ID:-}"
	CREATED_SESSION="$SESSION_NAME"
	trap stop_session_created_by_failed_start EXIT
	mkdir -p "$DEV_LOG_DIR"
	[[ -f "$DEV_LOG_FILE" ]] && mv -f "$DEV_LOG_FILE" "$DEV_LOG_DIR/dev.previous.log"
	# pipe-pane copies what the pane prints without changing the command it runs; the
	# filter masks secrets and caps the file. Absolute paths: the tmux server's PATH may
	# be another worktree's.
	local node_bin
	node_bin="$(command -v node)"
	tm pipe-pane -t "=$SESSION_NAME:" -o "'$node_bin' '$REPO_ROOT/scripts/lib/dev-log-filter.js' --out '$DEV_LOG_FILE' --max-bytes '$DEV_LOG_MAX_BYTES'"
	# Launch the dev stack THROUGH portless so this worktree gets a stable
	# .localhost URL. `portless run` with no command runs the package.json
	# "dev" script (frontend + backend); ${portless_args} pins the selected port
	# and adds `--name <dir>` only when HEAD is detached.
	tm send-keys -t "=$SESSION_NAME:" "cd \"$REPO_ROOT\" && CI=true pnpm exec portless run ${portless_args}" C-m
	stack_state phase starting
	echo "Started tmux session '$SESSION_NAME' (socket: $SOCKET)."
}

start_session() {
	adopt_worktree_session
	if [[ -n "$FOREIGN_SESSION" ]]; then
		echo "Cannot start: the session name '$FOREIGN_SESSION' is taken by the stack in $FOREIGN_SESSION_PATH." >&2
		echo "Start this worktree under another name: VPK_DEV_TMUX_SESSION=<name> pnpm run dev:tmux:start" >&2
		exit 1
	fi
	stop_duplicate_sessions
	if own_session_exists; then
		if session_frontend_is_listening; then
			echo "Session '$SESSION_NAME' already running (socket: $SOCKET)."
		else
			echo "Session '$SESSION_NAME' exists but has no listening frontend port. Restarting it..."
			stop_session
			check_stack_budget || exit $?
			launch_session
		fi
	else
		check_stack_budget || exit $?
		launch_session
	fi

	echo "Waiting for the frontend and backend to come up..."
	# One deadline for the whole start. Ready means the frontend and backend both listen in this
	# worktree and their recorded processes are alive.
	if ! stack_state wait-ready --timeout-ms "$(( START_WAIT_SECONDS * 1000 ))"; then
		echo "The dev stack is not ready — check the logs, or run: pnpm run dev:tmux:status"
		print_controls
		exit "$EXIT_NOT_READY"
	fi
	local port
	port="$(read_port "$FRONTEND_PORT_FILE")"
	print_endpoints "$port"
	print_controls
	# The URL to open is the last line, so a caller (or an agent) can take it with `tail -1`.
	local final_url=""
	if [[ -n "${port:-}" ]]; then
		final_url="$(resolve_portless_url)"
		if [[ -z "$final_url" ]]; then
			final_url="http://localhost:$port"
		fi
		echo "$final_url"
	fi
}

stop_session() {
	adopt_worktree_session
	stack_state phase stopping || true
	if own_session_exists; then
		stop_named_session "$SESSION_NAME" recorded
	else
		echo "No tmux session '$SESSION_NAME' on socket '$SOCKET'."
		# Processes recorded for a session that is gone are orphans: end them without waiting.
		stack_state stop-recorded --wait-ms 0 || true
	fi
	stop_duplicate_sessions
	# Backstop: stop any listener still bound to this exact worktree (cwd-scoped,
	# never touches other worktrees). Best-effort: never fail the stop.
	node ./scripts/cleanup-worktree-listeners.js || true
	rm -f "$FRONTEND_PORT_FILE" "$BACKEND_PORT_FILE"
	stack_state phase stopped || true
}

# Before `stop` only (a restart inside `start` is this worktree's own): a stop another worktree or
# automation requests names itself in VPK_DEV_STOP_BY (and VPK_DEV_STOP_FROM, where it runs), and is
# refused while this stack is in use (an agent process here, or recent activity) unless forced.
# Every stop is logged with who asked to $DEV_LOG_DIR/dev-stops.log
# (scripts/lib/dev-stack-activity.js).
# Only a refusal (exit 6) blocks a direct stop; if the guard itself fails, a stop this worktree's
# own user runs goes ahead, and one another worktree or automation requested does not.
EXIT_STOP_REFUSED=6
guard_stop() {
	local args=(stop-guard --worktree "$REPO_ROOT" --session "$SESSION_NAME" --log-dir "$DEV_LOG_DIR")
	if [[ "$FORCE_STOP" == "1" ]]; then
		args+=(--force)
	fi
	local status=0
	node "$REPO_ROOT/scripts/lib/dev-stack-activity.js" "${args[@]}" || status=$?
	if [[ "$status" -eq 0 || "$status" -eq "$EXIT_STOP_REFUSED" || -n "${VPK_DEV_STOP_BY:-}" ]]; then
		return "$status"
	fi
	echo "[dev:tmux] The stop guard failed (exit $status); stopping anyway, since this is this worktree's own stop." >&2
	return 0
}

# After `stop` only (a restart inside `start` keeps it): drop this worktree's next dev output (it
# grows about a GiB an hour and Next prunes it only at a later start), keeping the Turbopack cache
# so the next start stays warm. The clean refuses while any dev server could still be serving it.
clean_dev_output() {
	if [[ "$CLEAN_DEV_OUTPUT" == "1" ]]; then
		node "$REPO_ROOT/scripts/lib/next-dev-output.js" clean --worktree "$REPO_ROOT" --socket "$SOCKET" --session "$SESSION_NAME" || true
	fi
}

attach_session() {
	adopt_worktree_session
	if own_session_exists; then
		exec "$TMUX_BIN" -L "$SOCKET" attach -t "=$SESSION_NAME"
	fi
	echo "No tmux session '$SESSION_NAME' on socket '$SOCKET'. Start it with: pnpm run dev:tmux:start"
	exit 1
}

status_session() {
	if [[ "$JSON_OUTPUT" == "1" ]]; then
		# stdout carries only the JSON report.
		adopt_worktree_session >&2
	else
		adopt_worktree_session
	fi
	if [[ "$JSON_OUTPUT" == "1" ]]; then
		stack_state status --json
		return
	fi
	echo "Session: $SESSION_NAME"
	echo "Socket:  $SOCKET"
	echo "tmux:    $TMUX_BIN"
	# State is derived from the stack record, the session and the listening ports, not from the
	# session's existence alone.
	stack_state status
	if own_session_exists; then
		tm list-panes -t "=$SESSION_NAME:" -F "  pane #{pane_index}: #{pane_current_command}"
	fi
}

usage() {
	echo "Usage: $0 [start|stop|attach|status]"
	echo ""
	echo "Runs the plain dev stack (pnpm run dev) through portless in a detached"
	echo "tmux session on a private socket, kept alive independently of the"
	echo "launching terminal. Prints the worktree's stable .localhost URL."
	echo ""
	echo "Commands:"
	echo "  start   Start (or report) the session, then print the Portless URL + ports (default)."
	echo "          One session per worktree path: a session started under another name is adopted,"
	echo "          extra ones are stopped. A new stack checks the machine-wide budget first;"
	echo "          Over the stack count it first auto-stops the fewest idle linked worktree stacks of"
	echo "          this repo that gets it under budget (never the main checkout, a Codex worktree,"
	echo "          another repo's server, or a stack in use), printing one line per stop."
	echo "          start --no-auto-stop (or VPK_DEV_NO_AUTO_STOP=1) refuses instead of stopping;"
	echo "          start --force (or VPK_DEV_FORCE=1) starts over budget and stops nothing."
	echo "  attach  Attach to the running session (Ctrl-b then d to detach)"
	echo "          Exits $EXIT_NOT_READY unless the frontend and backend both become ready (VPK_DEV_TMUX_WAIT seconds)."
	echo "  stop    Ctrl-C the session, let the recorded service processes drain, then end what is left"
	echo "          A stop requested from another worktree or by automation (VPK_DEV_STOP_BY) is refused"
	echo "          while the stack is in use; stop --force overrides. Every stop is logged to dev-stops.log"
	echo "          Then removes .next/dev/static and .next/dev/server and keeps the cache; stop --keep-dev-output skips that"
	echo "  status  Show the derived stack state (status --json for the full record)"
	echo ""
	echo "Environment overrides:"
	echo "  VPK_TMUX_BIN               Path to the tmux binary to use"
	echo "  VPK_TMUX_SOCKET            Private socket name (default: vpk-dev)"
	echo "  VPK_DEV_TMUX_SESSION       Exact session name override"
	echo "  VPK_DEV_TMUX_SESSION_PREFIX Prefix for the auto session name (default: vpk-dev)"
	echo "  VPK_DEV_NO_AUTO_STOP=1     Never auto-stop idle stacks when over budget (same as --no-auto-stop)"
}

command="${1:-start}"
if [[ "$command" == "--" ]]; then
	shift
	command="${1:-start}"
fi
[[ $# -gt 0 ]] && shift
for arg in "$@"; do
	case "$arg" in
		--force)
			FORCE_START=1
			FORCE_STOP=1
			;;
		--json) JSON_OUTPUT=1 ;;
		--no-auto-stop) AUTO_STOP=0 ;;
		--keep-dev-output) CLEAN_DEV_OUTPUT=0 ;;
		--) ;;
		*)
			echo "Unknown option: $arg"
			usage
			exit 1
			;;
	esac
done
if [[ "${VPK_DEV_FORCE:-0}" == "1" ]]; then
	FORCE_START=1
fi

case "$command" in
	start) start_session ;;
	stop)
		guard_stop || exit $?
		stop_session
		clean_dev_output
		;;
	attach) attach_session ;;
	status) status_session ;;
	-h | --help | help) usage ;;
	*)
		echo "Unknown command: $command"
		usage
		exit 1
		;;
esac
