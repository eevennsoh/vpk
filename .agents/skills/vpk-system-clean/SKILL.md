---
name: vpk-system-clean
description: "Diagnose and remediate VPK local-dev CPU, memory, disk, and leftover worktree-port pressure, or manage its scheduled maintenance. Use when the user says \"vpk-system-clean\", \"next-server eating CPU / at 400%\", \"Mac is slow or loud\", \"fseventsd\", \"clean .next caches / free space\", \"kill unused ports\", or \"idle worktree stacks\"."
validation_command: zsh scripts/status.sh
---

# vpk-system-clean

Use this skill to diagnose and safely remediate recurring VPK development-Mac
pressure: sustained-hot or memory-bloated `next-server`/Turbopack processes,
oversized idle `.next` caches, leftover unattached worktree port stacks,
orphaned worktree tmux sessions, orphaned Protobox/Butter preview servers,
orphaned `dev-frontend`/`dev-backend` wrappers, stale headless `agent-browser`
daemons, sustained-hot exact-path Atlassian `almd`, and ballooned `fseventsd`.

## When to use

Use it for live diagnosis, an immediate cleanup sweep, maintenance status or
records, scheduling, install/repair, tuning, or uninstall. For a vague "machine
is slow" request, start with status and act only on what it flags. Do not use it
for arbitrary process killing, repository cleanup, or generated-artifact removal.

## Hard invariants

- The files under `scripts/` are canonical. Run or reference them in place; do
  not substitute hand-written cleanup commands when a script owns the operation.
- Protect `artifacts/**`: never inspect, modify, or delete it in this flow. The
  only repository data eligible for scheduled deletion is a qualifying `.next`
  cache chosen by the canonical script while no dev server uses it.
- Target only exact guarded processes: the selected `next-server` and parent,
  exact `/usr/local/bin/almd`, `vpk-dev-*` sessions, stale headless
  `agent-browser` daemons (`ppid 1`), childless `ppid 1` `dev-frontend.js` /
  `dev-backend.js` wrappers, unconfigured idle Protobox/Butter preview servers
  and relays, and `fseventsd` when its sudoers guard exists. Do not broaden
  names or paths.
- Do not run global `portless prune`; it may kill another worktree after port
  reuse. The cleanup never touches the long-lived Portless `:443` proxy. Idle
  private-socket stacks are stopped through that worktree's own
  `dev-tmux-plain.sh stop` so Portless drops only this route. Legacy sessions
  on tmux's default socket get SIGINT and an exact session stop.
- A leftover stack is in use, and kept, while an agent process has its cwd
  there or its dev log, stack record or git index was written in the last 30
  minutes (`scripts/lib/dev-stack-activity.js`, which `install.sh` copies next
  to the sweep; rerun `install.sh` after it changes). The stop script refuses a
  stop the sweep requests for a stack in use and logs every stop to that
  worktree's `output/logs/<worktree>/dev-stops.log`.
- The skill does not run `sudo`. Missing sudoers support is reported for the
  user to repair deliberately.

## Route the request

Run skill scripts from this directory with `zsh`; run `pnpm ports` from the
repository root:

| Intent | Command |
| --- | --- |
| Diagnose a hot dev server | `scripts/doctor.sh` |
| Restart proven runaway dev servers | `scripts/doctor.sh --kill` |
| One line on swap, stacks and what to stop | `scripts/doctor.sh --brief` (`pnpm run mem --brief`) |
| Inspect setup, processes, caches, sessions, or logs | `scripts/status.sh` |
| Inventory VPK worktree localhost ports | `pnpm ports once` |
| Stop one confirmed idle private-socket stack | `pnpm ports kill <unique worktree identifier>` |
| Run the installed scheduled sweep now | `~/.local/bin/vpk-system-clean.sh` |
| Inspect cleanup history | `scripts/records.sh` |
| Change or inspect schedule | `scripts/schedule.sh ...` |
| Install or repair launchd/sudoers guidance | `scripts/install.sh` |
| Preview or remove the setup | `scripts/uninstall.sh --dry-run` / `scripts/uninstall.sh` |

For a bare interactive `vpk-system-clean` request, run the installed sweep,
then inspect the remaining worktree ports and complete the task-aware manual
pass below. The scheduled automation and an explicit request to run only the
installed script stop after the sweep and its proof; they stop a Codex Desktop
worktree's stack only when the read-only thread-recency probe finds every
thread for that cwd idle.

For thresholds, schedules, record formats, launchd/sudoers repair, tuning, and
uninstall details, read [maintenance.md](references/maintenance.md).

## Doctor workflow

1. Run `zsh scripts/doctor.sh`. It reports each `next-server` with CPU,
   `vmmap` physical footprint, port, and worktree; `pnpm run mem` exposes the
   same diagnostic from the repo root.
2. A sustained CPU breach is different from a bursty compile. Kill only after
   the doctor's recheck, using `zsh scripts/doctor.sh --kill` when the user asked
   for remediation.
3. The kill path stops the runaway server and its `next dev` parent so it can
   restart cleanly. Tell the user to relaunch with `pnpm run dev:tmux:start` for
   a stable worktree Portless URL, or the appropriate `pnpm run dev`/`rovo`
   command otherwise.

## Unused worktree ports

The unattended sweep closes eligible idle `vpk-dev-*` stacks, including Codex
Desktop worktrees whose threads the recency probe finds idle. For a
ports-only request, or after a bare interactive full sweep, use `pnpm ports once`
and `scripts/status.sh` to screen the remaining live stacks. Complete this
manual pass for each candidate:

1. Keep the primary checkout, attached sessions, stacks under the 30-minute
   grace window, and worktrees with a guarded tool process whose cwd is there.
2. For a Codex Desktop worktree, read the verdict `scripts/status.sh` prints
   (or run `node ~/.local/bin/codex-thread-recency.js --cwd <worktree>`, adding
   `--pressure` when `status.sh` reports pressure mode). The probe reads
   Codex's local state database read-only and matches threads whose cwd is the
   worktree or a directory under it. Keep the stack unless the verdict is
   `idle` (every thread last active at least 24 hours ago, or 6 hours under
   memory pressure; `IDLE_HOURS` and `PRESSURE_IDLE_HOURS` in the probe);
   `active`, `recent`, and `unknown` (no matching
   thread, missing database, or unrecognised schema) all mean keep. When
   `mcp__codex_app__read_thread` is available, also confirm an idle thread's
   last turn completed.
3. Confirm each live frontend/backend listener's cwd is that worktree. A stale
   port file can name a port now owned by another worktree; do not stop that
   row as a separate server.
4. Stop a confirmed unused private-socket stack with the exact `pnpm ports
   kill <identifier>` printed by `pnpm ports once`, one target at a time. If
   its identifier no longer matches, refresh the inventory and verify its
   ports rather than using raw process kills. Rerun `pnpm ports once` and
   verify the selected listeners and tmux session are gone.

If `pnpm ports kill` reports a legacy default-socket session, leave that
ports-only stop unchanged; the full sweep owns its exact SIGINT/session-stop
path.

## Full sweep

Run the installed copy so manual and scheduled behavior match:

```bash
zsh ~/.local/bin/vpk-system-clean.sh
```

The sweep samples sustained-hot `next-server` and rechecks memory-bloated but
idle servers (true CPU average over a settle window). Under memory pressure (swap or
the kernel pressure level past its limits) it uses lower limits, and a
separate LaunchAgent runs it every five minutes while pressure lasts. It stops eligible unattached `vpk-dev-*` stacks and their worktree
routes, deletes only oversized inactive `.next` caches, stops unattached
tmux sessions whose worktree path is gone, reaps stale unrecorded headless
`agent-browser` daemons, childless `ppid 1` `dev-frontend`/`dev-backend`
wrappers, and idle orphaned Protobox/Butter preview servers whose port is not
configured in any live worktree's `.env.development.local`. It also samples old exact-path
`almd` before TERM and guarded KILL, and restarts oversized `fseventsd` only
  when the least-privilege sudoers rule exists.

Silent exit zero is a valid successful run. Wait for a quiet running command
to finish. For a bare interactive invocation, continue with the documented
task-aware worktree-port pass above; do not improvise other remediation. For a
script-only handoff, report status, the log path
`~/Library/Logs/vpk-system-clean.log`, and only actionable warnings.

## Safety notes

- Memory decisions use `vmmap` physical footprint, not `ps` RSS; arm64 JIT/native
  mappings make RSS undercount the observed leak dramatically.
- A busy warmup can briefly use high CPU or memory, so the scripts resample and
  require idle state where appropriate.
- The `almd` guard verifies executable path, minimum age, and sustained CPU. A
  similarly named shell or Atlassian service remains untouched.
- Orphaned tmux sessions are killed through the same socket that listed them and
  only when their worktree path is gone and the session is unattached.
- Idle leftover stacks (path still exists, ports still bound) are stopped only
  when unattached, older than the grace window, not the primary checkout, and
  with no process named exactly `claude`, `caffeinate`, `lazygit`,
  `cursor-agent`, or `codex` whose cwd is that worktree. Worktree names are
  not part of this check. A Codex Desktop worktree is stopped only when the
  thread-recency probe returns `idle`: its most recently active thread was
  last active at least 24 hours ago, or 6 hours under memory pressure. The probe opens Codex's database
  read-only and never changes it; SQLite may create its `-shm`/`-wal` sidecars.
- Unrecorded `agent-browser` daemons are stopped only when `ppid == 1`, older
  than `ORPHAN_BROWSER_MAX_AGE_SECS` (2h), idle (`%cpu < 5`), and strictly
  headless (any child Chrome/Chromium without `--headless` is kept).
- Orphaned `node scripts/dev-frontend.js` / `dev-backend.js` wrappers are
  stopped only when `ppid == 1`, older than 30 minutes, and with zero live
  child processes.
- Orphaned Protobox/Butter preview servers (`butter-live-preview.mjs`,
  `vite preview --base /prototypes/butter/`, and Protobox `relay.mjs` /
  `vite-relay.mjs` relays) are kept whenever their port is wired
  in the main checkout's or any active worktree's `.env.development.local`,
  they are younger than the idle threshold (2h normal / 1h under pressure), or
  they have an active `ESTABLISHED` TCP connection.
- If sandbox permissions block a cache or log path, report the exact failure;
  do not attempt alternate deletion, permission repair, or schedule changes.

## Validation and proof

```bash
zsh scripts/status.sh
zsh scripts/records.sh
```

Use status for launchd/sudoers state, `fseventsd`, live Next servers, tmux
sessions, idle-stack candidates, and cache sizes. Use records or the log for
runs, servers restarted, caches removed, space reclaimed, idle stack/session/
almd/fseventsd resets, and warnings.
For an interactive cleanup, also verify each manually stopped worktree's
listeners and tmux session. Report only the operation requested and its
evidence; do not widen a script-only run into configuration changes.
