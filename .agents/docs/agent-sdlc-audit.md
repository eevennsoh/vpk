# VPK agent SDLC audit

This audit compares VPK at [`68ad95885`](https://github.com/eevennsoh/vpk/tree/68ad958857542005ac4a444ba3e155265ccfb856) on December 15, 2026 with the five practices in the [agent SDLC article](https://grok.com/news/reinvent-the-sdlc-around-superintelligence). It covers product UI, backend contracts, CLI tools, and scheduled jobs. The counts and runtime observations describe the audited revision. Schedule observations describe one local installation.

VPK has established correction and review workflows. The biggest opportunity is to make critical behavior across the repository verifiable through checks that developers, CI, and scheduled agents can all run.

| Practice | Where VPK stands | Main gap |
| --- | --- | --- |
| Shape the code agents inherit | Shared APIs and regression checks carry lessons into later changes. | Inherited suppressions and source-only tests still conceal some behavior gaps. |
| Give agents tools to inspect outcomes | VPK can drive mapped browser routes and collect screenshots, accessibility results, and traces. | A passing feature-map validator can coexist with a broken runtime recipe. Coverage spans 11 of 22 projects. |
| Verify complex flows more rigorously | Streaming and realtime suites check selected invariants and finite transitions. | The audit found no dedicated model checker or proof gate. |
| Ground guidance in enforceable constraints | Scheduled jobs examine recurring corrections, maintain skills, and check generated instructions. | Most skill evaluations measure activation. Few measure whether following the skill improves the result. |
| Close the feedback loop | Scheduled Codex jobs reproduce failures and can carry routine fixes through review, merge, and hosted CI. | The audit found no scheduled handoff that replays a product report against the deployed version. |

## Shape the code agents inherit

The [correction ladder](playbooks/push-corrections-down-the-ladder.md) sends recurring problems to the narrowest owner that can prevent them. The shared [Motion provider](../../app/providers.tsx#L14) gives components a common reduced-motion policy. The [correction job](../automations/correction-ladder.toml) checks existing guards before proposing a change.

At the audited revision, the [ESLint ledger](../../eslint-suppressions.json) held 17,777 suppressed occurrences across 859 files and 19 rule IDs. The broad `no-restricted-syntax` rule accounted for 16,339. A separate scan of tracked JS, TS, and Python source, excluding public assets and generated deliverables, counted 54 inline lint-disable directives and three `@ts-expect-error` directives. One of the three guards an intentional [negative type test](../../components/ui-charts/projection-line.type.test.ts#L12). The [suppression check](../../scripts/verify-eslint-suppressions.js#L22) bars growth for existing rules while allowing a baseline for newly introduced rules. To introduce a rule with zero inherited violations, start with a defined ownership boundary, clear that scope, then consider widening it.

Three concrete cleanup candidates:

- The [admin disclosure test](../../components/projects/admin/components/admin-expandable-controls.source.test.js#L9) counts JSX strings. Exercise click and keyboard activation and assert the resulting accessible state and visible content. The audit counted 319 files named `*.source.test.*`. Assess each suite according to the behavior it protects.
- The [static-serving caller](../../backend/server.js#L99) suppresses a missing options type for `expressImpl`. Declare the required option at the [registration boundary](../../backend/lib/static-export-serving.js#L258), remove the suppression, and run the existing static-delivery suite.
- A [documented Accordion selector](../skills/vpk-verify/features/open-component-doc.md#L28) can drift independently of the component. Keep the route assertion in a runnable browser check and link the recipe to that check.

The performance-baseline timeout fix shows the correction loop in practice. The CLI accepted durations its timer could not honor. In the scheduled reproduction, a request for 2,147,483,648 ms ran with a 1 ms timeout. The fix validates both flag forms before I/O, and its regression test failed before the fix. [Original timer change](https://github.com/eevennsoh/vpk/commit/464fe6f79) · [PR #2519](https://github.com/eevennsoh/vpk/pull/2519)

## Verify critical behavior across VPK

The [feature map](../skills/vpk-verify/features/README.md#L71) covered 15 features, 61 sub-features, and 22 entry routes for 11 of 22 projects. The structural check passed, but the live Accordion route rendered a landmark named `Catalog breadcrumb` and the recipe's exact `Breadcrumb` selector matched zero elements. Separately, a December 9 verification-maintenance run recorded a browser startup failure while the application servers were healthy. Track missing coverage, stale recipes, and startup failures separately so each can reach its owner. [Landmark change](https://github.com/eevennsoh/vpk/commit/da47fa4e7) · [Verification maintenance](../automations/verification-maintenance.toml)

For Butter v1, the audited board capture had zero console or page errors and zero application accessibility violations. A follow-up interaction lost its browser session. A separate Playwright run reached Accept description, then recorded one distinct intermediate position where the existing motion contract requires two. That single timing sample leaves the cause open. Replay the same viewport and build before assigning the failure to product behavior or tooling. [Butter route recipe](../skills/vpk-verify/features/butter-v1.md#L19) · [Motion test](../../tests/blocks/jira-suggestion-text-interaction.spec.ts#L97) · [Performance playbook](playbooks/improve-ui-performance.md#L5)

Start with an inventory of critical workflows and contracts across all four areas. For each, record the owner, entry point, existing runnable check, and expected evidence. Put the first batch through existing runners:

| Area | Representative check | Evidence |
| --- | --- | --- |
| Product UI | Run the catalog breadcrumb journey and replay a Butter interaction on its exact route. | Browser assertions for the active route and observable state, plus a trace for motion. |
| Backend | Generate Rovo replies and replay them across stream partitions. | Output and stored-text assertions with the seed and minimized input for failures. |
| CLI | Replay the original invalid timeout invocation against a loopback fixture. | Exit status, expected and actual output, and proof the invocation fails before I/O. |
| Scheduled jobs | Exercise main-health with a slow successful response, a real check failure, and an unavailable service. | A distinct verdict for each case and enough timing detail to locate the failed lookup. |

Where practical, use the same check in the responsible scheduled job and CI. Measure coverage against the inventory of critical behavior. Track environmental failures and retries separately from product regressions.

## Verify complex flows more rigorously

**Rovo streaming fences.** The existing suite tries every two-way split of selected replies and 20 seeded partitions. Generate the replies as well as the chunk boundaries. For well-formed inputs, compare streamed output with a whole-message implementation and require byte-for-byte stored text. Give malformed or interrupted inputs explicit expectations and retain minimized failures as fixtures. A November experiment recorded 159 unexpected differences across 200,000 generated delta sequences. That number applies to the historical experiment. [Streaming tests](../../backend/chat/rovo-text-output-fence.test.js#L53) · [Hardening record](hardening-record.md#L76)

**Realtime sessions and pending responses.** A read-only traversal covered five reachable states and all 20 state/event pairs in the session reducer. It confirmed that close is terminal and that a late session-created event cannot return a refreshing session to ready. Compose the response reducer with a fake transport and interleave create, completion, refresh, forced requests, and close. Check one active response and at-most-once consumption of pending work. Consider a bounded TLA+ model if the transport interleavings exceed a practical exhaustive JavaScript check. [Session reducer](../../backend/lib/openai-realtime-session-machine.js#L25) · [Session tests](../../backend/lib/openai-realtime-session-machine.test.js#L13)

## Check which instructions improve outcomes

The audit structurally checked 227 tracked Markdown instruction and reference files. Validators passed for all 21 skills, three agent definitions, and the Cursor mirrors. Three relative links in generated Cursor instructions resolve from the wrong directory. The generator copies Markdown to a deeper directory, and the parity check accepts the copied body. Rewrite generated links at the source and verify their destinations. [Cursor generator](../../scripts/generate-cursor-rules.js#L24) · [Performance reference in the generated mirror](../rules/cursor/component-architecture.mdc#L142) · [Motion references in the generated mirror](../rules/cursor/motion-decisions.mdc#L17)

All 21 skills had trigger fixtures at the audited revision. The `vpk-html` evaluation also recorded one scenario that improved and one that tied when comparing outputs with and without the skill. Extend that method to the React 19 reminder on context/ref tasks and the copied selector table on browser tasks. Keep lint, source guards, and corrected executable checks active. Vary only the instruction under study and compare first-pass correctness, retries, elapsed time, and usable evidence across three matched fresh runs per condition. Evaluate the results without knowing which condition produced them. [Skill-health schedule](../automations/skill-health.toml) · [Output evaluation](../skills/vpk-html/evals/README.md#L36)

## Close the feedback loop

The audited local installation had 20 active definitions, including 15 producers. It recorded 122 cron runs across 19 jobs during December 8–14 local time, including 30 runs of the merge job. Counts include housekeeping runs and count executions regardless of their outcome. On December 14 the interface-contract job opened [PR #2519](https://github.com/eevennsoh/vpk/pull/2519). The merge job independently reproduced the failure, ran 59 focused tests against the proposed revision, and waited for hosted checks and review. [CI passed on the resulting main commit](https://github.com/eevennsoh/vpk/actions/runs/49217903821). Sensitive changes follow the human approval requirements in the [merge policy](../automations/automation-merge.toml).

Two concrete operating gaps:

- **Main health.** The five-second GitHub lookup returned `unknown` four consecutive weekdays, December 7–10. It classified red on December 11 and green on December 14. Measure the slow calls and give the scheduled path a bounded retry if needed. Keep the interactive check responsive. [Health deadline](../skills/vpk-git-ship/scripts/main-health.js#L178)
- **Schedule drift.** Nineteen of 20 installed jobs matched the tracked portable fields. The cleanup job differed in name, prompt, and cadence. Git specified Sunday at 22:00 and the installed job ran every six hours. Extend the existing checker to report portable field differences and explicit local overrides without rewriting installed jobs. [Tracked cleanup schedule](../automations/worktree-sweep.toml#L7) · [Producer validator](../../scripts/verify-saved-producer-automations.mjs#L66)

For the next relevant performance CLI fix, replay the original faulty invocation against a loopback fixture from the merge commit. Store the SHA, expected and actual outcomes, and a pass, fail, or unavailable verdict with the merge record. A failed replay gives main-health a concrete starting point. For code deployed to a service, run the analogous behavior check against the deployed revision and link it to the originating report. [Hosted CI](../../.github/workflows/ci.yml) · [Deployment verification](../skills/vpk-deploy/SKILL.md#L234)

## Proposed sequence

1. **Start repo-wide verification coverage.** Inventory critical behaviors in all four areas and run the first batch through existing tooling. Include the confirmed Accordion failure as one browser case. A fresh session should find one catalog breadcrumb, follow Components home, and fail if either contract breaks.
2. **Make scheduled health and schedule drift observable.** Validate the health verdicts on slow success, real failure, and outage. Make the read-only schedule checker identify a seeded cadence mismatch by job and field.
3. **Convert source assertions in one component family.** Start with admin disclosures and require the rendered test to fail when the toggle breaks. Remove the old regex assertions once behavior is covered.
4. **Increase verification depth for Rovo and realtime.** Land generated stream cases with replayable seeds first, then test response and session transitions together through a fake transport.
5. **Add one replay after merge, then after deployment.** Prove the loop with an internal CLI fix and carry the same evidence format into a deployed product surface.

These are proposed changes. The audit ran 36 focused tests across stream fencing, session state, and the suppression check. All passed. The separate Butter motion replay recorded the timing failure described above.
