# Codex automation definitions

Tracked copies of VPK's scheduled Codex jobs (decision D12 in `.agents/docs/hardening-record.md`). The installed jobs live outside the repo at `~/.codex/automations/<id>/automation.toml`; Codex reads only those.

Each file here holds the portable fields: `id`, `kind`, `name`, `prompt`, `status`, `rrule`, `model`, `reasoning_effort` and `execution_environment`. To install one, copy it to `~/.codex/automations/<id>/automation.toml` and append the machine fields `target`, `cwds`, `created_at` and `updated_at` (copy them from an existing job). The repo is public: never put a token or credential in a definition.

- A job that opens pull requests starts its prompt with "Invoke `$vpk-scheduled-automation`" and is listed in `EXPECTED_PRODUCER_AUTOMATION_IDS` in `scripts/verify-saved-producer-automations.mjs`; `node scripts/verify-saved-producer-automations.mjs` checks the installed copies.
- `automation-merge` handles scheduled merges and narrow repairs. It runs `scripts/automation-merge.mjs` first for PRs in the strict D11 file allowlist. That script requires `automerge:allowed`, a clean Codex signal on the current head, and the VPK Git Ship gate. Producers select `automerge:allowed` or `risk:needs-human` with the eligibility script's `--policy` mode.
- The job reviews remaining routine, owner-authored automation PRs and can merge them after examining the exact-head diff and validation evidence. It can also review a low-risk PR directly when Codex auto-review is unavailable. Sensitive changes still require current-head approval from a human maintainer other than the author. Both paths require passing `CI / PR checks`, clear reviews, and an expected-head merge through `merge-remote.js`. The job runs locally with the owner's GitHub credentials so merges trigger push workflows on `main`. [Automation merge definition](automation-merge.toml)
- Use the latest model of each family (for example `gpt-6.2-sol`, `gpt-6-luna`).
- New drafts are installed with `status = "PAUSED"` until the owner activates them; keep the tracked `status` equal to the installed one. All 20 jobs here are `ACTIVE` as of 20 Nov 2026.
- `standup-summary` is a heartbeat job: its installed copy also has `target_thread_id`, a machine-specific field that is not tracked.
