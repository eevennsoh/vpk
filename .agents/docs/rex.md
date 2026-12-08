# Rex Terminal Topology

VPK agents may run inside the [Rex](https://www.superlogical.com/rex/docs)
terminal, which sets `REX_BLOCK` in every pane it opens. Rex organizes
terminals into sessions, windows (tabs), and blocks (panes), and exposes them
through the `rex` CLI. The global `rex` skill owns the CLI contract
(`rex skill show`); this page covers the VPK conventions on top of it.

The shared contract for visible runs — `scripts/agent-surface.js`, its files
(`<script>.exit`, `<script>.start`, `runs.jsonl`, `<script>.pane.sh`), the
live-runs registry and its lock, waiting, `--no-wait`, `--timeout-ms`, and
naming — is in [herdr.md](herdr.md#run-a-script-in-a-visible-surface). This
page lists only what Rex does differently.

## Which terminal

`--surface auto` picks herdr when `HERDR_ENV=1`, else Rex when `REX_BLOCK` is
set, else inline. herdr wins when both are present: herdr running inside a
Rex pane is the multiplexer the caller's pane actually sits in. Pass
`--surface rex` to force Rex. Outside both, every recipe runs inline.

## Topology Conventions

| Work | Rex surface | herdr equivalent |
| --- | --- | --- |
| Writing task in its own git worktree (`--worktree`) | a **session** labelled `--label`, cwd = the worktree; later runs reuse the session the task recorded | the worktree's sidebar workspace |
| Several workers on one task (`--group`) | one **window** labelled with the group in the caller's session, one **block** per run (`rex split`) | one tab, one pane per worker |
| One-off worker, consult, or API handoff | a new **window** labelled `--label` in the caller's session | a new tab |

Every window and split passes `--focus=false`; `rex new` never asks an app to
show the session, so nothing takes focus. In a reused task session the run
splits into the window labelled `--group` (else `--label`) when there is
one, and otherwise opens a new window with that label; the session's first
block is never reused. A split goes beside the window's last block, to the
right when that block is wide and below when it is tall (`rex block call
size`).

Rex labels are not unique, so the task's session is kept by ID: the run that
creates it writes the ID to `rex-session` in the task's artifact directory,
and later runs use that session while it lives. A recorded session that is
gone is replaced by a new one. Only a task with no record yet looks for a
session by its label, and then records the one it found. Two first runs of
one task take turns under `live-runs.place.lock`, so they share one session.

The wrapper resolves the caller's session from `REX_BLOCK` (a block ID names
the session that holds it), so a planner pane that moves keeps working. It
watches a run by the run's own block ID for the same reason: a tab moved to
another session mid-run is still found.
`rex new` needs no main checkout, so a separate git dir or a bare repository
is not refused as it is under herdr.

## Launch and lifecycle

- Every `rex` call the wrapper makes passes Rex's `--timeout 3000ms` and is
  killed after 3 s, as under herdr. A hung Rex fails the launch with
  `rex <command> timed out after 3000ms`.
- The runner is typed into the new block's shell with `rex send --submit`;
  `VPK_REX_BIN` overrides the `rex` binary (tests use it).
- The block names itself after the label (`rex block rename`, detached) and
  closes itself with `rex block close "$REX_BLOCK"` after writing the exit
  file. Rex drops a window with its last block, so a single-run window goes
  too. The first block of a task session the run just created never closes
  (closing it would close the session); it holds at
  `Press Enter for a shell.`.
- Liveness is `rex block inspect`; a block that no longer exists before its
  exit file is written fails the wait, and a timed-out check is not a close.
- A missing or broken `rex` cannot change a run's exit status once it has
  started: every in-pane call is backgrounded or comes after the exit file.

## Status (Program Status Protocol)

Rex shows program status from OSC 7501 escape sequences
([spec](https://www.superlogical.com/rex/docs/build/program-status.md)).
Each run block prints `state=working:app=vpk-worker:title=<base64 label>` as
its script starts. Rex drops a `working` record when the block's process
exits or its shell prompt returns, so the record goes with the run.

A block's status can only be written by a process attached to its terminal:
`program_status` is read-only and `write`/`input` only type input, so there
is no Rex call that sets another block's status. The task session's first
block therefore relays the task state itself:

1. Every run's `task-state start|end --surface rex --label <name>` call
   updates the live-runs registry under `live-runs.lock`, exactly as under
   herdr, and writes the resulting report to `live-runs.status` in the task's
   artifact directory (`<seq> <OSC 7501 body>`, replaced atomically).
2. The held first block runs a background relay that rereads that file once
   a second and prints each new report to its own terminal, plus once more
   just before `Press Enter for a shell.`. Reports written before the block
   started are never shown.
3. The relay stops when the hold ends. After the user presses Enter the
   block is their shell, and later runs leave it alone (as under herdr).

| Phase | First block shows | Message |
| --- | --- | --- |
| Any run in the session starts | `working` | `working · run-2.sh` |
| A run ends while another is live | `working` | `working · <newest live run>` |
| The last live run exits 0 | `done` | `done · run-2.sh` |
| The last live run exits non-zero | `error` | `failed · exit 1` |

### Differences from herdr

- Final states are `done` and `error`, not herdr's `idle` and `blocked`: Rex
  drops `blocked` at the next shell prompt, while `done` and `error` survive
  both process exit and the prompt. The task's last state therefore stays
  visible after the user presses Enter, which herdr cannot do (it falls back
  to `unknown`).
- Status changes from other runs reach the first block within about a
  second (the relay's poll), not immediately.
- There is no agent name: Rex has no `herdr agent wait` equivalent, so block
  on a run with the wrapper's exit status or `<script>.exit`
  (`rex wait <block>` also returns when the block closes).
- A one-off run's first JSON line has `session_id: null` (it opens a window
  in the caller's session without looking the session up); `--group` and task
  runs carry the session ID. The IDs are `session_id`, `window_id`, and
  `block_id` instead of herdr's `workspace_id`, `tab_id`, and `pane_id`.

## Inspect and Clean Up

```bash
rex ls --json                                  # sessions (a task's ID is in its rex-session file)
rex window ls -s "$REX_BLOCK" --json           # windows in the caller's session
rex block call -s <session> -b <block> program_status
rex capture -s <session> -b <block> --trim --unwrap
```

Close only what you created, and only when the user asked or the surface held
a finished background run: `rex block close`, `rex window close`, or
`rex kill <session_id>` for a task session (by ID, never by label). Never close, rename, or send input to
`$REX_BLOCK`, its window, or its session, and never stop the Rex server.
Removing a git worktree does not close its task session; `vpk-git-clean`
closes it before `git worktree remove`.

## Not provided on Rex

The herdr `vpk-worktree` plugin (warm-up on `worktree.created`) has no Rex
counterpart in the repo. Rex has no worktree event; an equivalent would be a
user `init.lua` script (or one run with `rex do`) with a
`rex.on("session_created", …)` handler (see
[Lua events](https://www.superlogical.com/rex/docs/automate/lua-events.md))
that checks the new session's cwd belongs to this repo (git common dir),
copies missing ignored `.env*` files without overwriting, and opens an
unfocused warm-up window running `pnpm install --prefer-offline`. That lives
in user config outside the repo.
