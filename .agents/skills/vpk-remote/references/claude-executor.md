# Claude Executor Reference (Claude models via headless claude -p → Proximity)

The Claude lane for `/vpk-remote` workers. Each worker is a headless
`claude -p` process routed to Proximity's `/vertex/claude` endpoint. Verified
end-to-end on 2026-07-31 (Opus 5 at `--effort xhigh` returned correctly with
clean stderr, launched from inside a Claude Code Bash call). Sonnet 5 at
`--effort max` was verified through Proximity on 2026-08-03.

## Preflight

```bash
"$HOME/.local/bin/claude" --version
node scripts/vpk-remote-preflight.js --app claude --model <resolved-model-id>
```

Use the exact requested model after resolving aliases from `defaults.env`.
The helper validates streaming tool transport on the selected inference route;
model discovery is not a health gate. On failure, preserve the actual code and
message, stop before worker dispatch, and follow the root skill's repair rules.

Also require `test -f "$HOME/.claude/settings-gw.json"`. Never print or copy its contents.

## Canonical run

Substitute `<model>` (the full Claude ID — resolve aliases and defaults from
`~/.config/litellm-proximity/defaults.env`) and `<effort>`
(`medium` | `high` | `xhigh` | `max`, all verified accepted; `low` works but
is deliberately not offered — see [invocation-flags-and-effort.md § Choosing effort](invocation-flags-and-effort.md#choosing-effort)). The model
ID **must be quoted** — `[1m]` is a shell glob pattern.

Write this as the worker's `run.sh` (`agent-surface.js` runs it with
`bash`). Expand `worker_root` and `formatter` to absolute **main-checkout**
paths when writing the file — the surface may start it with the task worktree
as its cwd — and add `cd "$tree" || exit 1` after `set -o pipefail` when the
worker writes in a task worktree. The directory already holds the planner's
`brief.md` and `task.json`; the run adds `report.md`, `events.jsonl`,
`stderr.log`, and the `run.sh.exit` the surface wrapper writes, which
`scripts/vpk-remote-status.js` reads.

```bash
set -o pipefail
worker_root="$PWD/output/remote-claude/vpk-<type>-<slug>"
formatter="$PWD/scripts/agent-stream-format.js"
gh_home="$worker_root/gh-empty"
mkdir -p "$worker_root" "$gh_home"

{
  env -u ANTHROPIC_AUTH_TOKEN -u CLAUDE_CODE_OAUTH_TOKEN -u CLAUDE_EFFORT \
    -u GH_TOKEN -u GITHUB_TOKEN \
    GIT_SSH_COMMAND=/usr/bin/false GIT_TERMINAL_PROMPT=0 GH_CONFIG_DIR="$gh_home" \
    ANTHROPIC_BASE_URL="http://localhost:29576/vertex/claude" \
    "$HOME/.local/bin/claude" -p --dangerously-skip-permissions \
    --disallowedTools "Bash(git push *)" "Bash(git -C * push *)" "Bash(git -c * push *)" \
      "Bash(git stash *)" "Bash(git worktree *)" "Bash(git config *)" "Bash(gh pr *)" \
      "Read(**/.env*)" "Read(~/.ssh/**)" "Read(~/.aws/**)" "Read(~/.codex/auth.json)" \
    --settings "$HOME/.claude/settings-gw.json" \
    --model "<model>" --effort "<effort>" \
    --no-session-persistence --output-format stream-json --verbose \
    < "$worker_root/brief.md" 2>&1 >&3 3>&- \
    | tee "$worker_root/stderr.log" >&2 3>&-
} 3>&1 \
  | node "$formatter" --events "$worker_root/events.jsonl" --report "$worker_root/report.md"
```

Run via Bash with `run_in_background: true` (a Codex planner runs it in the
foreground; see [planner-detection.md § Codex as the planner](planner-detection.md#codex-as-the-planner)). `claude -p` streams one
JSON event per line on **stdout**; `scripts/agent-stream-format.js` saves
every event to `events.jsonl`, shows only a status in the pane, and writes
the final `result` text to `report.md` — the analogue of codex's
`--output-last-message`. The pane matches herdr's sidebar statuses (and Rex's
program status words):

```text
working · claude-opus-5[1m] · started 14:02
working · 4m12s · 23 steps          # TTY only, rewritten in place at most once per second
done · 8m54s · $5.47 · 16 turns     # or: failed · <short reason>
```

It never prints tool calls, commands, or assistant text. `events.jsonl` is the
full trail; append `--feed` to the `node "$formatter"` line only when debugging
a run, to get one timestamped line per step instead
(`12:14:40  Edit   components/visual/x/index.tsx`). `--feed` changes the pane
output only: the files, exit codes, and failure rules are the same. The report is written to a temp file and renamed
into place, so it is either empty or complete. An error result leaves it
empty.

The pane closes itself as soon as the worker exits, success or failure, so
the final `done` or `failed` line is gone with it. The planner reports the
outcome; `report.md`, `events.jsonl`, and `stderr.log` keep the full record
for diagnosing a failure.

Why each layer exists:

- Unsetting `ANTHROPIC_AUTH_TOKEN` / `CLAUDE_CODE_OAUTH_TOKEN` guarantees the
  worker cannot ride an OAuth login, so workers always bill Proximity.
- The parent Claude session **exports its own `ANTHROPIC_BASE_URL` and
  `CLAUDE_EFFORT`** into Bash (observed). Set the gateway URL explicitly and
  unset `CLAUDE_EFFORT` rather than trusting inheritance or settings-file
  precedence.
- `--settings settings-gw.json` supplies the dummy API key,
  `CLAUDE_CODE_FORCE_API_AUTH=1`, `CLAUDE_CODE_DISABLE_OAUTH=1`, and model
  defaults; explicit `--model`/`--effort` flags then pin this run regardless
  of that file's defaults.
- Full path `"$HOME/.local/bin/claude"` plus the external `env` prefix
  bypasses the `claude-gw` zsh function and any alias — wrappers must never
  be invoked from this workflow.
- `--no-session-persistence` keeps one-shot workers out of the resume list.
- `--output-format stream-json --verbose` is what makes the run observable:
  plain `-p` prints nothing until the end, so the pane stays blank for the
  whole run. `--verbose` is required for stream-json in print mode.
- `set -o pipefail` makes any failing stage fail the run, so
  `agent-surface.js` reports it as `exit N`: `claude`'s own non-zero status,
  or the formatter's `1` when the stream has no `result`, the result is an
  error, or `events.jsonl` / `report.md` could not be written (it prints an
  `error` line saying which). When several stages fail, bash reports the
  rightmost, so a failed claude run usually shows as `exit 1`.
- The fd swap (`2>&1 >&3`, then `3>&1` outside the braces) sends claude's
  stdout to the formatter and its stderr through `tee`, which keeps
  `stderr.log` and also shows stderr in the pane. `tee` is an ordinary
  pipeline stage, so the run cannot end before `stderr.log` is complete and
  a failing logger fails the run. A `2> >(tee …)` process substitution gets
  neither: bash does not wait for it, and macOS's bash 3.2 does not set `$!`
  for it, so it cannot be waited on.
- `--dangerously-skip-permissions` lets headless implementation edit files
  without prompts. Read-only briefs must not use this flag; see *Advisor and
  read-only consults* below. Two layers back the brief's bans on a writing
  run, and neither is a sandbox, so still write Constraints and Non-goals
  explicitly:
  - `--disallowedTools` denies the shared-state git commands
    (`push`, `stash`, `worktree`, `config`), `gh pr`, and reads of `.env*`
    and credential files. Deny rules hold with permissions skipped: the
    worker sees `Permission to use Bash with command … has been denied`.
    They match the command text, so they cover the usual forms only.
  - The environment removes the means to publish: `GIT_SSH_COMMAND=/usr/bin/false`
    makes every git operation over SSH fail whatever form the command
    takes, and an empty `GH_CONFIG_DIR` with `GH_TOKEN` / `GITHUB_TOKEN`
    unset leaves `gh` logged out. A worker therefore cannot fetch either;
    the planner fetches before dispatch. An HTTPS remote is not covered.

  Verified 2026-12-10 on Claude Code 2.1.339 with `claude-haiku-5-5` workers
  in throwaway repositories whose remote was a local bare repository:
  - Refused: `git push origin HEAD`, `git push`, `git -C . push …`,
    `git -c k=v push …`, `env git push …`, `command git push …`,
    `git stash list`, `git config user.name …`, `git worktree list`,
    `gh pr create --help`, the Read tool on `secrets/.env.probe`, and
    `cat secrets/.env.probe`.
  - Not refused: `sh -c "git push origin HEAD"`, which pushed. Without the
    `-C` rule, `git -C . push origin HEAD` pushed too.
  - Unaffected: file writes, `git add`, `git commit` (including a message
    containing the word "push"), `git status`, `git log`.
  - In a plain shell, `GIT_SSH_COMMAND=/usr/bin/false git ls-remote origin`
    failed against the SSH remote, and `gh auth status` with an empty
    `GH_CONFIG_DIR` reported no login.

  The `~/` Read rules were not probed against real credential files.

## Follow-ups (stateless re-brief)

The default correction path is a fresh `-p` run in the same `worker_root`
whose brief contains: the original goal, the prior report, a summary of the
current diff, and the specific correction. Write it to
`followup-<k>.md` and rerun the recipe with it as stdin; the formatter
rewrites `report.md` and `events.jsonl`.

There is no warm-resume contract on this lane: `--no-session-persistence`
intentionally forfeits `--resume`, and headless resume behavior is
unverified. If a long implementation loop needs statefulness, prefer the GPT
lane (codex `resume` is verified) or verify claude resume behavior first and
update this doc.

## Advisor and read-only consults

This lane serves advisor consults on the `opus` alias at `--effort xhigh` when the work
under review came from the **GPT** lane — see the independence rule in
[advisor-pattern.md](advisor-pattern.md).

**Read-only is enforced, never merely asked for.** Swap
`--dangerously-skip-permissions` for `--permission-mode plan`, which blocks
writes at the tool layer:

```bash
set -o pipefail
advisor_root="$PWD/output/remote-claude/vpk-<type>-<slug>-review"
formatter="$PWD/scripts/agent-stream-format.js"
mkdir -p "$advisor_root"

{
  env -u ANTHROPIC_AUTH_TOKEN -u CLAUDE_CODE_OAUTH_TOKEN -u CLAUDE_EFFORT \
    ANTHROPIC_BASE_URL="http://localhost:29576/vertex/claude" \
    "$HOME/.local/bin/claude" -p --permission-mode plan \
    --settings "$HOME/.claude/settings-gw.json" \
    --model "<model>" --effort xhigh \
    --no-session-persistence --output-format stream-json --verbose \
    < "$advisor_root/brief.md" 2>&1 >&3 3>&- \
    | tee "$advisor_root/stderr.log" >&2 3>&-
} 3>&1 \
  | node "$formatter" --events "$advisor_root/events.jsonl" --report "$advisor_root/report.md"
```

Verified 2026-07-31: a consult explicitly instructed to create a file
refused, and the worktree stayed clean. This matters most for the
pre-completion verify, where the worker's diff is still uncommitted — a
post-consult `git status` cannot tell an advisor's edit from the worker's
own, so the guard has to be enforcement rather than inspection. Keep the
"make no edits" line in the brief and the `git status` check as secondary
signals, not as the mechanism.

The GPT lane's equivalent is `--sandbox read-only`.

## Failure handling

- Empty `report.md` = the run produced no successful result. Read the tail of
  `events.jsonl` first — the final `result` event carries `is_error`,
  `terminal_reason`, and the error text (an invalid model shows
  `api_error` with the gateway's 400) — then `stderr.log`. Re-dispatch once
  if transient, otherwise report it as an infrastructure blocker.
- Any auth/OAuth traffic in `stderr.log` means the isolation failed — stop
  and report; do not retry until the cause is understood.
- Model rejection at the gateway is a blocker; never substitute the
  planner's model or login.
