# Maintenance details

Read this reference for thresholds and tuning, schedule management, launchd and
sudoers repair, cleanup records, or uninstall behavior. The scripts directory is
canonical; install copies the guard to `~/.local/bin/` and generates the
per-user `com.<user>.vpk-system-clean` LaunchAgent.

## Detection thresholds and guards

The top of `scripts/vpk-system-clean.sh` defines:

- `NEXT_CPU_HOT` (150): sustained CPU percentage that marks `next-server` hot.
- `KILL_RUNAWAY_NEXT` (1): set to 0 to report without restarting CPU runaways.
- `NEXT_MEM_MAX_GB` (6): `vmmap` physical-footprint threshold for a bloated
  server candidate. Healthy Next 16.3 servers are generally low single-digit
  GB; a busy compile may peak higher, so the script settles and requires idle
  CPU on its second sample.
- `NEXT_MEM_IDLE_CPU_MAX` (20): a bloated candidate's cumulative CPU time
  (`ps -o time=`) is read at the start and end of `NEXT_MEM_SETTLE_SECS`; it
  counts as idle when that true window average is below the limit. `ps %cpu`
  is a decaying average: an idle main-checkout server read 7-10% there while
  its real 30-second average was 1.5%.
- `KILL_BLOATED_NEXT` (1): set to 0 to report memory candidates only.
- Pressure mode (values provisional): entered when swap in use reaches
  `PRESSURE_SWAP_USED_GB` (16) or `kern.memorystatus_vm_pressure_level`
  reaches `PRESSURE_LEVEL_MIN` (4, critical; level 2 "warn" is common on a
  healthy machine). It sets the bloat limit to `PRESSURE_NEXT_MEM_MAX_GB` (4),
  the idle-CPU limit to `PRESSURE_NEXT_MEM_IDLE_CPU_MAX` (50), and asks the
  Codex probe for `PRESSURE_IDLE_HOURS` (6). In the band only pressure mode
  adds (4 GB up to the normal 6 GB) a server is restarted only when its
  worktree shows no live task: not the primary checkout, no guarded tool
  process with its cwd there, and for a Codex worktree a probe verdict of
  `idle`. Every run logs its mode, and each `next-server` and stack it keeps
  with the reason. Install adds a second LaunchAgent,
  `com.<user>.vpk-system-clean.pressure`, that runs the sweep with
  `--pressure-check` every 300 seconds; that exits at once unless the machine
  is under pressure, and skips a run within `PRESSURE_COOLDOWN_SECS` (900) of
  the last pressure run unless swap grew by `PRESSURE_REGROWTH_GB` (4) since
  (state in `~/.config/vpk-system-clean/pressure-last-run`). `--print-mode`
  prints the mode only.
- `NEXT_MAX_GB` (3): minimum `.next` cache size for deletion, and only while no
  dev server uses that cache.
- `ALMD_CPU_HOT` (50): CPU floor across all three samples.
- `ALMD_MIN_AGE_SECS` (900): protects the first 15 minutes after `almd` starts.
- `KILL_RUNAWAY_ALMD` (1): set to 0 for report-only behavior.
- `FSEVENTS_MAX_MB` (2048): RSS threshold for restarting `fseventsd`.
- `IDLE_STACK_MIN_AGE_SECS` (1800): leftover `vpk-dev-*` stacks younger than
  30 minutes are treated as still warming and are not stopped.
- `KILL_IDLE_STACKS` (1): set to 0 to report idle leftover stacks without
  stopping them. The primary checkout (`vpk-dev-main`, resolved from Git),
  attached sessions, and worktrees that still have a process named exactly
  `claude`, `caffeinate`, `lazygit`, `cursor-agent`, or `codex` whose cwd is
  that directory are always kept. A Codex Desktop worktree is stopped only
  when the installed `codex-thread-recency.js` beside the sweep returns `idle`
  for that worktree
  (threads whose cwd is its root or a directory under it).
  Worktree folder names are ignored.
- `IDLE_HOURS` (24 hours) and `PRESSURE_IDLE_HOURS` (6 hours under memory
  pressure), the owner's thresholds, at the top of
  `.agents/skills/vpk-system-clean/scripts/codex-thread-recency.js`: a Codex
  worktree is idle once every
  thread whose cwd is that worktree or a directory under it was last active
  at least this long ago. "Last active" is the newer of the thread's
  `updated_at_ms` and its rollout file's mtime (the column can lag the
  rollout by minutes during a turn). The probe opens Codex's newest
  `state_N.sqlite` read-only, so rows still in the write-ahead log are read and
  the database is never changed; SQLite may create the `-shm`/`-wal` sidecars
  if they are absent. No matching thread, a missing database, an unrecognised
  schema, or a `node` without `node:sqlite` (Node 22.5+) returns `unknown`,
  which keeps the stack and logs the reason. Install copies the probe next to
  the installed sweep.

- `ORPHAN_BROWSER_MAX_AGE_SECS` (7200), `ORPHAN_BROWSER_ACTIVE_CPU` (5),
  `KILL_ORPHAN_BROWSERS` (1): reaps unrecorded `agent-browser/bin/agent-browser-*`
  daemons (`ppid == 1`) that are at least 2 hours old, idle (`%cpu` below 5% on
  daemon and children), and strictly headless (any child Chrome/Chromium lacking
  `--headless` is kept so visible user browsers are never closed).
- `ORPHAN_WRAPPER_MIN_AGE_SECS` (1800), `KILL_ORPHAN_WRAPPERS` (1): reaps
  orphaned `node scripts/dev-frontend.js` / `node scripts/dev-backend.js`
  wrappers whose parent is PID 1, that are at least 30 minutes old, and that
  have zero live child processes.
- `ORPHAN_PREVIEW_MIN_AGE_SECS` (7200), `PRESSURE_ORPHAN_PREVIEW_MIN_AGE_SECS`
  (3600), `KILL_ORPHAN_PREVIEWS` (1): reaps orphaned VPK Protobox / Butter
  preview servers and relays (`scripts/butter-live-preview.mjs`,
  `vite preview --base /prototypes/butter/`, and Protobox `vite-relay.mjs` /
  `relay.mjs` relays). Keeps any server whose port appears in
  `.env.development.local` (`VPK_BUTTER_V2_LIVE_PORT`,
  `VPK_BUTTER_V2_RUNTIME_ORIGIN`, `VPK_BUTTER_CLONE_LIVE_PORTS`) in the primary
  checkout or any active worktree, any server younger than the age threshold,
  or any server with an `ESTABLISHED` TCP connection.

Do not replace the Next memory measure with `ps` RSS. The observed arm64
`MAP_JIT` leak lives in JIT/native mappings: an 11.1 GB physical-footprint
process was visible as roughly 0.19 GB RSS.

To tune, edit the canonical script values, review the guard interaction, then
rerun install so the installed copy matches source:

```bash
zsh scripts/install.sh
zsh scripts/status.sh
```

If a legitimate compile is repeatedly restarted, raise `NEXT_CPU_HOT` or set
`KILL_RUNAWAY_NEXT=0` and rely on doctor-driven remediation. If an agent
worktree is stopped while still warming up, raise `IDLE_STACK_MIN_AGE_SECS`
or set `KILL_IDLE_STACKS=0`. Do not weaken the resampling, idle-state,
executable-path, cache-liveness, tool-process-cwd, or artifact guards.

## Schedule

`scripts/schedule.sh` persists configuration to
`~/.config/vpk-system-clean/schedule.env` and reapplies install:

```bash
zsh scripts/schedule.sh 03:30
zsh scripts/schedule.sh every 6h
zsh scripts/schedule.sh show
```

Intervals have a 10-minute minimum. A frequent interval such as `every 2h` may
catch recurring runaway servers sooner than a nightly job. Confirm the saved and
live schedule with `show` and then `scripts/status.sh`.

## Install and launchd repair

`scripts/install.sh` is idempotent. It copies the canonical sweep, generates and
validates the plist for the current user, honors the saved schedule, reloads the
LaunchAgent, and checks the `fseventsd` sudoers rule. The generated LaunchAgent
stores the repository root as its working directory and `VPK_REPO_ROOT`, so the
installed script does not depend on the checkout directory name.

```bash
zsh scripts/install.sh
zsh scripts/status.sh
```

The skill itself never runs `sudo`. When the rule is missing, install prints the
commands for the user. The rule must whitelist exactly:

```text
/usr/bin/pkill -x fseventsd
```

This least-privilege command lets the scheduled sweep restart only the named
daemon, which macOS respawns. Without the rule, a bloated daemon is logged and
skipped. A user may run `sudo pkill -x fseventsd` for an immediate one-off reset,
then follow install's printed repair commands and confirm with status.

If launchd is absent or stale, use install rather than manually composing a
plist. Verify the generated agent, loaded schedule, installed script, log path,
and sudoers result through `scripts/status.sh`.

## Records and log inspection

`scripts/records.sh` aggregates total runs, servers restarted, caches removed,
approximate GB reclaimed, orphaned tmux sessions stopped, idle leftover stacks
stopped, `almd` resets, `fseventsd` resets, orphaned previews/wrappers/browsers
stopped, and the last eight runs.

```bash
zsh scripts/records.sh
zsh scripts/records.sh --removed
zsh scripts/records.sh --raw
```

Use `--removed` for each cache path and `--raw` for the full log. The scheduled
log lives at `~/Library/Logs/vpk-system-clean.log`. A successful sweep may have
no stdout; status and records are the authoritative inspection surfaces when the
user asks for deeper proof.

## What the sweep is allowed to affect

The sweep may act on sustained-hot or settled-bloated `next-server`, its
`next dev` parent, leftover unattached `vpk-dev-*` stacks (through the
worktree launcher on the private socket, or SIGINT and an exact session stop
on tmux's legacy default socket), qualifying inactive `.next` caches, orphaned
unattached `vpk-dev-*` tmux sessions on their discovered socket, old
sustained-hot exact `/usr/local/bin/almd`, over-threshold `fseventsd` with
the sudoers guard, agent browsers that `control-vpk` recorded whose owner
session is gone or that sat unused for 2 hours (through
`pnpm control-vpk cleanup --orphaned-browsers`), unrecorded stale headless
`agent-browser` daemons (`ppid 1`, >= 2h old, idle, strictly headless),
childless `ppid 1` `dev-frontend.js`/`dev-backend.js` wrappers (>= 30m old),
and idle orphaned Protobox/Butter preview servers and relays whose port is not
configured in `.env.development.local` and that have no active TCP connections.

It never targets `artifacts/**`, active build caches, attached tmux sessions,
the primary checkout, worktrees with a matching tool-process cwd, the
Portless proxy, other worktrees' routes, `atlassian-otel-collector`, Jamf,
osquery, Apple `ecosystem*` services, or merely similar process names. The sweep
resolves the primary checkout from `VPK_REPO_ROOT` or the current Git checkout,
then enumerates registered worktrees through `git worktree list`.

The idle-stack pass additionally keeps a Codex Desktop worktree unless the
thread-recency probe finds every thread for its cwd idle. Other sweep guards,
such as proven runaway or bloated `next-server`, still apply to their servers.

## Uninstall

Preview first:

```bash
zsh scripts/uninstall.sh --dry-run
zsh scripts/uninstall.sh
zsh scripts/uninstall.sh --logs
```

Uninstall removes the generated LaunchAgent/plist, installed local script, and
schedule configuration. Logs remain unless `--logs` is passed. It cannot remove
the root-owned sudoers rule; it prints the explicit user command for that
separate action. It also does not remove the skill source directory from which
it runs.
