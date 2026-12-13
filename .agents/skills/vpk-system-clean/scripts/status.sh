#!/bin/zsh
# status.sh — one-glance, read-only health check for vpk-system-clean.
set -u
setopt NULL_GLOB

LABEL="com.$(id -un).vpk-system-clean"
LOG="$HOME/Library/Logs/vpk-system-clean.log"
SUDOERS="/etc/sudoers.d/vpk-system-clean"
NEXT_CPU_HOT=150
ALMD_CPU_HOT=50
ALMD_PATH="/usr/local/bin/almd"
IDLE_STACK_MIN_AGE_SECS=1800
CODEX_RECENCY_PROBE="${0:A:h}/codex-thread-recency.js"

resolve_repo_root() {
	local root
	if [[ -n "${VPK_REPO_ROOT:-}" ]]; then
		print -r -- "$VPK_REPO_ROOT"
		return 0
	fi
	root=$(git rev-parse --show-toplevel 2>/dev/null) || return 1
	print -r -- "$root"
}

MAIN_WORKTREE=$(resolve_repo_root) || {
	print -u2 -- "status: run from the repository or set VPK_REPO_ROOT"
	exit 1
}

NEXT_DIRS=( "$MAIN_WORKTREE/.next" )
for worktree_root in ${(f)"$(git -C "$MAIN_WORKTREE" worktree list --porcelain 2>/dev/null | sed -n 's/^worktree //p')"}; do
	NEXT_DIRS+=( "$worktree_root/.next" )
done

print -- "── memory pressure ──"
mode_line=$(VPK_REPO_ROOT="$MAIN_WORKTREE" zsh "${0:A:h}/vpk-system-clean.sh" --print-mode 2>/dev/null)
mode_line=${mode_line:-"unknown|could not read the sweep's mode"}
probe_pressure_flag=()
if [[ "${mode_line%%|*}" == "pressure" ]]; then
	probe_pressure_flag=( --pressure )
	print -- "⚠ pressure mode: ${mode_line#*|} — the sweep uses its lower limits"
else
	print -- "${mode_line%%|*}: ${mode_line#*|}"
fi

print -- "\n── dev servers (next-server) ──"
np=( ${(f)"$(pgrep -f 'next-server' 2>/dev/null)"} )
if (( ${#np} )); then
	for p in $np; do
		c=$(ps -o %cpu= -p "$p" 2>/dev/null | tr -d ' '); c=${c:-0}
		flag=""; (( ${c%%.*} >= NEXT_CPU_HOT )) && flag="  ⚠ HOT — runaway; see doctor.sh --kill"
		print -- "pid $p  ${c}% CPU$flag"
	done
else
	print -- "(none running)"
fi

print -- "\n── Atlassian local monitoring (almd) ──"
ap=( ${(f)"$(pgrep -x almd 2>/dev/null)"} )
if (( ${#ap} )); then
	for p in $ap; do
		c=$(ps -o %cpu= -p "$p" 2>/dev/null | tr -d ' '); c=${c:-0}
		age=$(ps -o etime= -p "$p" 2>/dev/null | tr -d ' '); age=${age:-?}
		exe=$(lsof -a -d txt -p "$p" -Fn 2>/dev/null | sed -n 's/^n//p' | head -1)
		flag=""
		if [[ "$exe" != "$ALMD_PATH" ]]; then
			flag="  ⚠ unexpected executable: ${exe:-unknown}; sweep will keep it"
		elif (( ${c%%.*} >= ALMD_CPU_HOT )); then
			flag="  ⚠ hot candidate — sweep verifies age + 3 sustained samples"
		fi
		print -- "pid $p  ${c}% CPU  age $age$flag"
	done
else
	print -- "(not running; its LaunchAgent retries every 5 minutes)"
fi

print -- "\n── launchd agent ──"
if launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then
	sched=$(launchctl print "gui/$(id -u)/$LABEL" 2>/dev/null | grep -iE "next firing|run interval" | head -1 | sed 's/^[[:space:]]*//')
	print -- "loaded ✓   ${sched:-(scheduled)}"
else
	print -- "NOT loaded ✗   (run install.sh to fix)"
fi
if launchctl print "gui/$(id -u)/$LABEL.pressure" >/dev/null 2>&1; then
	print -- "pressure check loaded ✓"
else
	print -- "pressure check NOT loaded ✗   (run install.sh to add it)"
fi

print -- "\n── sudoers (fseventsd auto-reset) ──"
[[ -f "$SUDOERS" ]] && print -- "present ✓" || print -- "missing ✗   (fseventsd reset disabled until added)"

print -- "\n── fseventsd ──"
fp=$(pgrep -x fseventsd | head -1)
if [[ -n "$fp" ]]; then
	mb=$(ps -o rss= -p "$fp" 2>/dev/null | awk '{print int($1/1024)}')
	flag=""; (( ${mb:-0} > 2048 )) && flag="  ⚠ over 2GB — a reset would help"
	print -- "RSS ${mb}MB$flag"
fi

print -- "\n── tmux dev sessions (vpk-dev-*) ──"
if command -v tmux >/dev/null 2>&1; then
	any=0
	now_epoch=$(date +%s)
	for socket in default vpk-dev; do
		if [[ "$socket" == "default" ]]; then
			rows=( ${(f)"$(tmux list-sessions -F '#{session_name}|#{session_path}|#{session_attached}|#{session_created}' 2>/dev/null)"} )
		else
			rows=( ${(f)"$(tmux -L "$socket" list-sessions -F '#{session_name}|#{session_path}|#{session_attached}|#{session_created}' 2>/dev/null)"} )
		fi
		for row in $rows; do
			sname="${row%%|*}"; rest="${row#*|}"
			spath="${rest%%|*}"; rest="${rest#*|}"
			sattached="${rest%%|*}"; screated="${rest##*|}"
			[[ "$sname" == vpk-dev-* ]] || continue
			any=1
			att=""; [[ "$sattached" == 1 ]] && att=" (attached)"
			age=""
			if [[ -n "$screated" && "$screated" != "0" ]]; then
				age="  age $(( (now_epoch - screated) / 60 ))m"
			fi
			if [[ -z "$spath" || ! -d "$spath" ]]; then
				flag="  ⚠ orphaned — worktree gone; sweep will kill it"
				[[ "$sattached" == 1 ]] && flag="  ⚠ orphaned but attached — sweep keeps it"
				print -- "${sname}${att}${age}  ${spath:-?}  [$socket]$flag"
				continue
			fi
			flag=""
			if [[ "$sattached" == 1 || "$sname" == "vpk-dev-main" || "$spath" == "$MAIN_WORKTREE" ]]; then
				flag=""
			elif [[ -n "$screated" && "$screated" != "0" ]] && (( now_epoch - screated >= IDLE_STACK_MIN_AGE_SECS )); then
				if [[ "$spath" == "$HOME/.codex/worktrees/"* || ( -n "${CODEX_HOME:-}" && "$spath" == "$CODEX_HOME/worktrees/"* ) ]]; then
					recency=""
					[[ -f "$CODEX_RECENCY_PROBE" ]] && recency=$(node "$CODEX_RECENCY_PROBE" --cwd "$spath" $probe_pressure_flag 2>/dev/null | head -1)
					[[ "$recency" == *"|"*"|"*"|"* ]] || recency="unknown|-|-|thread-recency probe unavailable"
					verdict="${recency%%|*}"; probe_rest="${recency#*|}"; newest="${probe_rest%%|*}"; reason="${recency##*|}"
					[[ "$newest" == <-> ]] && newest="newest $(( newest / 3600 ))h old; " || newest=""
					if [[ "$verdict" == "idle" ]]; then
						flag="  ⚠ Codex threads idle (${newest}${reason}) — sweep stops if no tool process has cwd here"
					else
						flag="  Codex threads ${verdict} (${newest}${reason}) — sweep keeps"
					fi
				else
					flag="  ⚠ idle candidate — sweep stops if no tool process has cwd here"
				fi
			fi
			print -- "${sname}${att}${age}  $spath  [$socket]$flag"
		done
	done
	(( any == 0 )) && print -- "(none running)"
else
	print -- "(tmux not installed)"
fi

print -- "\n── orphaned helpers ──"
_ab_count=$(pgrep -f 'agent-browser/bin/agent-browser-' 2>/dev/null | wc -l | tr -d ' ')
_wrap_count=$(ps -eo ppid=,command= 2>/dev/null | awk '$1 == 1 && $2 ~ /(^|\/)node$/ && $3 ~ /^scripts\/dev-(frontend|backend)\.js$/ && NF == 3 { c++ } END { print c+0 }')
_prev_count=$(ps -eo command= 2>/dev/null | grep -E 'scripts/butter-live-preview\.mjs |vite(\.js)? preview .*--base /prototypes/butter/|scripts/vite-relay\.mjs|output/butter-v2-preview/relay\.mjs' | grep -vE 'tmux|yarn|grep' | wc -l | tr -d ' ')
print -- "Protobox previews: ${_prev_count}  |  ppid-1 dev wrappers: ${_wrap_count}  |  agent-browser daemons: ${_ab_count}"

print -- "\n── .next caches ──"
any=0
for nx in ${(u)NEXT_DIRS}; do
	[[ -d "$nx" ]] || continue
	any=1
	gb=$(du -sg "$nx" 2>/dev/null | awk '{print $1}')
	flag=""; (( ${gb:-0} >= 3 )) && flag="  ⚠ over threshold"
	print -- "${gb}G  $nx$flag"
done
(( any == 0 )) && print -- "(none on disk)"

print -- "\n── recent log (last 12 lines) ──"
[[ -f "$LOG" ]] && tail -n 12 "$LOG" || print -- "(no log yet — never run)"
