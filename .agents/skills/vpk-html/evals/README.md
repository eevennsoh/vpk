# vpk-html evals

Load when you change vpk-html guidance and need numbers before and after; it says how to run each eval here and where results go. Back to [SKILL.md](../SKILL.md); the round procedure is [evaluation](../references/evaluation.md).

| File | Eval | Run it |
| --- | --- | --- |
| `evals.json` | Task scenarios graded on the artifact | Grade per [evaluation § Run a comparison round](../references/evaluation.md#run-a-comparison-round) |
| `triggers.json` | Does the description fire on the right prompts | [Measure recall](#measure-recall-on-near-misses-precision-on-guards-and-siblings) |
| `rubric.md`, `critic-prompt.md` | Fresh-critic review of one artifact | [Brief a fresh critic](#brief-a-fresh-critic-with-only-the-text-block) |

## Write every result under one round folder

```sh
ROUND=output/vpk-html-evals/$(date +%Y-%m-%d)-<change>; mkdir -p "$ROUND"
```

Never write results into the skill folder or `artifacts/`. Save each run; never overwrite an earlier one.

## What each scenario tests

| Id | Scenario | Tests |
| --- | --- | --- |
| 12 | `hero-production-reference-match` | a hero ported from a production route, matched frame by frame |
| 13 | `hero-scroll-to-end-motion` | a hero’s endless final act, proven by wheel-scroll tests |
| 14 | `modes-and-chrome-with-code` | every mode, the rail controls, quoted code and dark thumbnails |
| 15 | `step-figures-from-supplied-numbers` | assets as step figures, redrawn when the material’s numbers differ from the asset’s |
| 16 | `optional-grab-review` | a talk stays usable when VPK Grab setup is declined |
| 17 | `long-source-distilled` | a long source cut to the steps and caveats that bear on a decision |
| 18 | `thin-material-with-gaps` | thin notes, gaps marked instead of filled |
| 19 | `figure-matches-a-reference` | step figures that must match a supplied diagram, nothing added or dropped |
| 20 | `publish-only-on-request` | a requested gist publish that stops at the plan until the user confirms |
| 21 | `redirect-out-of-scope` | a request vpk-html names but does not serve, redirected with nothing written |
| 22 | `independent-list-comparisons` | infer independent playback for four comparisons of the same task |
| 23 | `explicit-playback-override` | honor a request for one timeline across those comparisons |
| 24 | `reversible-chapter-figures` | carry one subject across chart units and into an illustration |

Scenarios 13 and 14 have with-skill and without-skill runs from the 2026-11-08 round 3, under their old names `story-explainer-scroll-to-end-motion` and `story-explainer-modes-and-chrome`; 13 discriminated on content and 14 scored level, so only 13 backs an improvement claim, and both predate the single layout. The rest are conformance-only: `build.mjs --check-evals` proves each is well-formed, and no claim rests on them until a round runs them 3 per side. Scenario 12 needs the production route on a live dev origin. A scenario with no run on one side backs no claim ([evaluation § Run a comparison round](../references/evaluation.md#run-a-comparison-round)).

## Measure recall on near misses, precision on guards and siblings

The vpk-html description says “Use only when”, so recall comes from `near-miss-positive` rows and false positives from `guard` and `sibling` rows; literal `invoke` rows are reported but leave the recall headline. Each row’s `note` says what it tests. Rows marked `"where": "repo"` name the VPK app and only mean something run from the repo root.

Run the rows with the installed `skill-creator` skill’s trigger eval; `triggers.json` is already its `{query, should_trigger}` format. The wrapper sets up an isolated project and Claude config and then calls `run_eval` unchanged; run from the repo or your own config, every row scores 0.0 ([skill trigger evals](../../../docs/skill-trigger-evals.md)):

```sh
pnpm run eval:skill-triggers -- vpk-html --out "$ROUND/triggers.json"
```

Ship on recall 0.85 or more on the near-miss rows and false positives 0.10 or less on the guard and sibling rows. For a failing description, use skill-creator’s `run_loop` (train/test split, held-out selection) rather than hand rewording, through the same wrapper (`pnpm run eval:skill-triggers -- vpk-html --loop --model <model> --report none`) so it does not score 0.0 as well; the fix goes to the description in `SKILL.md`, never to a reworded query, unless the row leans on content it does not carry.

## Brief a fresh critic with only the text block

```sh
awk '/^```text$/{f=1;next} /^```$/{f=0} f' .agents/skills/vpk-html/evals/critic-prompt.md | sed \
  -e "s#{ARTIFACT_PATH}#artifacts/vpk-html/<slug>/<slug>.html#" -e "s#{FRAMES_DIR}#output/vpk-html/<slug>/frames#" \
  -e "s#{REFERENCE_DIR}#<the scenario’s files/ paths, plus output/vpk-html/<slug>/frames/ref for a hero>#" -e "s#{RUBRIC}#.agents/skills/vpk-html/evals/rubric.md#" \
  -e "s#{VIEWPORT}#<scenario viewport from evals.json, else 1440×900>#" > "$ROUND/critic-brief.md"
```

Hand `critic-brief.md` to a fresh subagent and save its reply as `$ROUND/critic-<n>.md`. Sort and loop per [evaluation § Run a fresh critic](../references/evaluation.md#run-a-fresh-critic-then-filter-it).
