# VPK agent SDLC audit and implementation plan

**Start with the Accordion breadcrumb.** An agent can follow VPK’s instructions exactly, pass the feature-map check, and still miss a working link. Make that journey executable, then prove a frequently changed Butter interaction. Measure whether a fresh agent can reach the right state, detect a deliberately broken case, and return evidence another person can inspect.

This plan applies [Grok’s SDLC article](https://grok.com/news/reinvent-the-sdlc-around-superintelligence) to VPK. The December 15, 2026 audit at [`68ad95885`](https://github.com/eevennsoh/vpk/tree/68ad958857542005ac4a444ba3e155265ccfb856) passed 36 focused tests. The review at [`7511ab0a8`](https://github.com/eevennsoh/vpk/tree/7511ab0a8) rechecked the repository, drove Accordion and replayed the CLI failure. Schedule figures describe one installation during the original audit. The implementation work below is proposed.

## 1. Remove the examples agents copy

Use the [correction ladder](playbooks/push-corrections-down-the-ladder.md). Remove the misleading example or fix the API first. Enforce precise constraints with types and CI, verify outcomes at runtime and reserve prose for judgment.

The [ESLint ledger](../../eslint-suppressions.json) contains **17,777 occurrences in 859 files across 19 rules**, including 16,339 under `no-restricted-syntax`. The original source scan found 54 inline lint disables and three `@ts-expect-error` directives. One is a [negative type test](../../components/ui-charts/projection-line.type.test.ts#L12). Deleting it indiscriminately would weaken that test.

The [ratchet](../../scripts/verify-eslint-suppressions.js#L22) compares totals per rule and allows an initial baseline for a new rule. It can miss a new exception offset by a removal elsewhere. **For any new rule in this plan**, first run it across its full intended scope, migrate every violation, then enable it as an error in CI with zero suppressions. Split the cleanup into earlier changes if needed. Leave unrelated baselines alone.

| Example to remove | Change at the owner | Evidence that would catch a regression |
| --- | --- | --- |
| Duplicated component-doc selectors | Give the [recipe](../skills/vpk-verify/features/open-component-doc.md#L28) one executable journey and drop the [second lookup table entry](../skills/vpk-verify/SKILL.md#L99). | The browser detects either a missing landmark or a link to the wrong destination. |
| [Untyped static-serving options](../../backend/server.js#L99) | Declare required `expressImpl` and `publicPath` in [registerStaticExportServing](../../backend/lib/static-export-serving.js#L258), retain the injectable dependencies and remove the caller’s suppression. | Typecheck rejects an omitted required option. The [static delivery suite](../../backend/lib/static-export-serving.test.js) still passes. |
| [Admin disclosure regexes](../../components/projects/admin/components/admin-expandable-controls.source.test.js#L9) | Render both sidebar controls and an audit-log row with [renderComponent](../../scripts/lib/render-component.js). Exercise click and keyboard, then retire the string assertions. | Disconnecting a toggle fails the test even with identical JSX attributes. Check accessible name, expanded state and visible details in both directions. |
| Relative links copied into a deeper directory | Resolve links in the [Cursor generator](../../scripts/generate-cursor-rules.js#L24) before emitting mirrors. | An incorrect destination fails even when the generated text matches the generator. |

Of 319 tracked `*.source.test.*` files, prioritize those that would pass with a disconnected handler. Keep structural tests for structural contracts.

## 2. Make one journey reproducible from a clean checkout

`pnpm run verify:vpk-feature-map` passed for 15 features, 61 sub-features and 22 entry routes across 11 of 22 projects. The [validator](../skills/vpk-verify/scripts/verify-feature-map.js) checks structure and routes. It never clicks a link. A December 9 [maintenance run](../automations/verification-maintenance.toml) also reported a browser startup failure with healthy servers. Report missing coverage, stale instructions, unavailable tooling and product failures separately.

### First case · Accordion to Projects

[Change da47fa4e7](https://github.com/eevennsoh/vpk/commit/da47fa4e7) distinguished the [catalog landmark](../../components/website/component-doc/components/doc-hero.tsx#L32) from the inline Breadcrumb demo. The [rendered test](../../components/website/component-doc/components/doc-hero.behavior.test.js#L25) protects unique names. Both copies of the driving instructions kept the old name.

On a fresh development stack at 1280 × 720, the documented selector matched **zero** home links. The `Catalog breadcrumb` contained **one**. Clicking its `Components` link reached `/` with Projects selected. The initial capture recorded zero console errors, page errors or application accessibility violations. This isolates a recipe defect. Preserve the accessible distinction.

Reproduce from the repository root after `pnpm install` with agent-browser available. Require `doctor` to report `ok: true` for this checkout. The two counts should be 0 and 1 at the reviewed revision. Replace this dated command sequence with a link to the executable check when it lands.

```sh
pnpm control-vpk launch
pnpm control-vpk doctor
pnpm control-vpk capture /components/ui/accordion --id open-component-doc --wait-text "Import"
pnpm control-vpk browser snapshot -c -d 10 > output/agent-browser/vpk-verify/open-component-doc/doc.aria.txt
pnpm control-vpk browser get count "nav[aria-label='Breadcrumb'] a[href='/']"
pnpm control-vpk browser get count "nav[aria-label='Catalog breadcrumb'] a[href='/']"
pnpm control-vpk browser click "nav[aria-label='Catalog breadcrumb'] a[href='/']"
pnpm control-vpk browser wait "#home-category-tab-projects"
pnpm control-vpk browser get url
pnpm control-vpk browser get attr "#home-category-tab-projects" aria-selected
pnpm control-vpk browser snapshot -c -d 8 > output/agent-browser/vpk-verify/open-component-doc/home.aria.txt
pnpm control-vpk cleanup --browser
```

Add one `@smoke` spec under `tests/components/` using [appUrl](../../tests/helpers/origin.ts). Assert the direct path, level-one Accordion heading (there is also a level-three Accordion), Import heading, unique named navigation, link name and href, then the resulting URL and selected tab. Point the recipe to the runnable check and remove the copied selectors. Keep the separate `/ui` card-entry check independent.

Prove it fails against the old locator and a wrong destination in separate temporary runs. Restore the correct behavior and rerun from a fresh session. Keep the capture manifest, screenshot and before/after accessibility snapshots in `output/agent-browser/vpk-verify/open-component-doc/`. Verify discovery by [the smoke runner](../../scripts/run-playwright-smoke.mjs) and run against the [CI static export](../../.github/workflows/ci.yml#L150). A successful dev capture proves only the development path.

### High-churn case · Butter suggestion review

Seven of the 100 most recent non-merge commits at `7511ab0a8` touched `components/projects/butter-v1/`. The [recipe](../skills/vpk-verify/features/butter-v1.md#L19) covers Board and List. The initial board capture passed. A later interaction lost the session. Separately, the [motion test](../../tests/blocks/jira-suggestion-text-interaction.spec.ts#L97) saw one distinct intermediate position on Accept description where it requires two. The cause remains open.

After launch and doctor, use `pnpm control-vpk open-target /butter-v1` and confirm Jira Design and Board. Choose **Select AI suggestions → Review suggestions → Accept description → Undo description**. Save the changed and restored states before recapturing the route, which reloads it. Repeat with the existing instrumented test on the same build.

```sh
pnpm exec playwright test tests/blocks/jira-suggestion-text-interaction.spec.ts --grep "accepting and undoing" --trace on --retries=0 --repeat-each=3 --workers=1
```

Keep the spec’s 1911 × 1130 viewport and normal motion. The command collects traces. Extend the spec to attach its frame samples with timestamps per action under `output/playwright/` before assertions run. Compare travel, distinct intermediate positions and content offset across attempts. Investigate sparse samples before changing the animation, threshold or smoke suite.

## 3. Use deeper checks where state makes examples insufficient

Keep ordinary CRUD, disclosures and navigation on type, rendered and browser checks. Two backend cases merit deeper testing.

**Rovo streamed replies.** The [suite](../../backend/chat/rovo-text-output-fence.test.js#L53) already tries every two-way split and 20 seeded partitions of selected replies. A [November experiment](hardening-record.md#L76) found 159 unintended differences in 200,000 generated sequences involving malformed fences. That historical comparison does not establish today’s failure rate.

Generate replies from labeled visible text, ordinary code, spec and media segments. Derive expected visible text from those labels and paragraph rules independently of the production splitter. Vary chunk boundaries and require identical visible output, no hidden payload in any emitted delta, and exact stored input. Specify interrupted and malformed cases separately before scoring them. Keep a bounded deterministic set in the unit suite. Print the seed, smallest failing reply and split offsets, then save each confirmed counterexample as a regression fixture.

**Realtime voice.** The original traversal covered five [session states](../../backend/lib/openai-realtime-session-machine.js#L25) and 20 state/event pairs. The [transport](../../backend/lib/openai-realtime.js#L955) also schedules responses. Extend the [fake transport tests](../../backend/lib/openai-realtime.test.js#L609) with bounded sequences of request, creation, forced request, completion, interruption, refresh and close. Assert on outgoing messages. An active response holds new requests, forced intent survives coalescing, pending work runs at most once, and close stays terminal even after late events. Keep the shortest failing sequence. Show the user’s speaking, waiting, interruption and reconnect states as a statechart alongside the event trace. Consider TLA+ only if consequential orderings remain impractical to explore in JavaScript.

## 4. Test whether instructions improve outcomes

The original audit checked 227 Markdown instructions and references. Validators passed for 21 skills, three agent definitions and the Cursor mirrors. Three playbook links still break in [component architecture](../rules/cursor/component-architecture.mdc#L142) and [motion decisions](../rules/cursor/motion-decisions.mdc#L17). The mirrors sit one directory deeper. Extend the [generator tests](../../scripts/generate-cursor-rules.test.js) to compare resolved targets with the canonical files, preserve fragments and external links, regenerate all mirrors and run `pnpm run verify:cursor-rules`. Keep `--check` read-only.

All 21 skills had trigger fixtures. The [vpk-html comparison](../skills/vpk-html/evals/README.md#L36) found one improvement and one tie in an earlier layout. Triggering a skill says little about task success. Run these two small experiments separately.

| Remove only this guidance in the trial | Matched tasks | What to score |
| --- | --- | --- |
| React 19 reminder in [AGENTS.md](../../AGENTS.md) | Add a context consumer and expose a ref through a wrapper. | Correct behavior, lint and typecheck on the first attempt, then retries to green. |
| Remaining selector table in [vpk-verify](../skills/vpk-verify/SKILL.md) | Return to Projects from Accordion and clear a sidebar search. Give both groups the same corrected recipes. | Correct route, resulting state, usable evidence and recovery attempts. |

Use three fresh paired runs per task at the same revision, model and budget. Keep the mechanical checks active. Alternate order and score outputs blind. Record elapsed time and retries. Cut duplicate guidance only if every pair preserves correctness and evidence without a recurring cost. Retain useful guidance and repeat mixed results before deciding. Keep prose for judgment such as whether a trace answers the original question.

## 5. Close one feedback loop on the performance CLI

The original installation recorded 122 runs across 19 jobs during December 8–14, including 30 merge runs. For [PR #2519](https://github.com/eevennsoh/vpk/pull/2519), the merge job independently reproduced the bug and ran 59 focused tests. [Main CI passed](https://github.com/eevennsoh/vpk/actions/runs/49217903821). The [timer change](https://github.com/eevennsoh/vpk/commit/464fe6f79) left a parser accepting delays the runtime could not honor. The [fix](../../scripts/collect-perf-baseline.js#L98) routes both flag forms through the same bounded parser.

**Replay result.** On Node 24.14.1, the review ran each revision’s CLI against a temporary one-route baseline and a loopback HTTP server. Both spellings of `--request-timeout-ms` produced the same result for 2,147,483,648 ms.

| Revision | Exit | Requests | Distinguishing observation |
| --- | --- | --- | --- |
| Pre-merge main `b355cec69` | 1 | 0 | `TimeoutOverflowWarning` from the runtime |
| Merge `d62dad725` and review `7511ab0a8` | 1 | 0 | `Invalid request timeout` with the supported range and no output file |
| Valid control at all three revisions, 2,000 ms | 0 | 1 | Baseline file written |

Exit status and request count alone would have accepted the broken version. Make this a repeatable process-level test beside the [parser and loopback tests](../../scripts/collect-perf-baseline.test.js#L110). Also supply a missing input path with the invalid flag to prove validation precedes file access.

1. **Reproduce and repair.** The [interface-contract job](../automations/interface-contract-audit.toml) records the failing invocation, fixture and expected result. Put the regression in the existing unit suite. Preserve the [independent review and approval policy](../automations/automation-merge.toml).
2. **Check the release.** For this internal script, the merged revision is the release boundary. Reuse the named test in [push CI](../../.github/workflows/ci.yml#L148). Link the exact merge SHA, originating report, case result, expected and observed outcomes and run URL in the merge record. A green aggregate without evidence the case ran leaves its verdict unavailable.
3. **Act on the result.** A confirmed mismatch goes back to the owner with the failing fixture. For unavailable evidence, record the failed step and retry within the job’s budget. Keep the case open until verified. On recurrence, remove the example or fix the shared API, then rerun the same case. Expand to a service only when the [deployed revision](../skills/vpk-deploy/SKILL.md#L234) and a safe product probe can be tied to the original report.

### Operational follow-ups outside the pilot

- [Main health](../skills/vpk-git-ship/scripts/main-health.js#L178) returned unknown on December 7–10, red on December 11 and green on December 14. [Transient retries and deadline tests](../skills/vpk-git-ship/scripts/main-health.test.js#L246) already exist. Measure each lookup against the five-second deadline using slow success, known failure and outage fixtures before changing the scheduled budget. Preserve the interactive deadline.
- One of 20 installed jobs differed from Git. The [cleanup job](../automations/worktree-sweep.toml#L7) ran every six hours instead of Sunday at 22:00 and differed in name and prompt. It is outside the [15-producer checker](../../scripts/verify-saved-producer-automations.mjs). Compare portable fields separately and read-only, distinguish explicit overrides and test a seeded cadence mismatch. Never assume the installed schedule is wrong.

## Proposed sequence

Take one row per review. Before editing, name the evidence and demonstrate that the check can fail for the intended reason. Afterward, cold-start any changed tooling, run the focused check and `pnpm run check`, then use `pnpm run ci:pr` and the relevant hosted jobs before merging.

| Order | Change | Why now and when to stop |
| --- | --- | --- |
| 1 | **Accordion journey** | A confirmed failure with a working UI. One fresh run proves the destination, two negative controls fail and both stale instructions are gone. |
| 2 | **Cursor link generation** | One generator fixes three broken references. All local mirror links reach their canonical targets and a second generation makes no changes. |
| 3 | **Performance CLI replay** | The historical failure is reproducible. The same case distinguishes both revisions and the merge record shows a case-specific verdict. |
| 4 | **Butter accept and undo** | Frequent changes and uncertain timing warrant better evidence. Return three comparable traces and frame samples, or identify the exact blocker. Decide on a product fix separately. |
| 5 | **Rovo fence properties** | Historical failures justify broader inputs. Replay a seed, demonstrate detection of a leaked segment, and retain the minimized case in CI. |
