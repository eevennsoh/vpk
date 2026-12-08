# Contract, content IR, and definition of done

Owner of the contract, the content IR sidecar, the question budget, the figure-engine question and the definition of done for [SKILL.md](../SKILL.md). Load when you lock the contract in Phase A, or write the closing reply.

Contents: [Lock five contract fields before any HTML](#lock-five-contract-fields-before-any-html) · [Question budget](#question-budget) · [Figure engine](#figure-engine) · [Content IR](#content-ir) · [Each kind of request locks its own brief fields](#each-kind-of-request-locks-its-own-brief-fields) · [After two rounds on one element, show variants](#after-two-rounds-on-one-element-show-variants) · [Definition of done](#definition-of-done)

The content IR records the contract and the supplied facts beside the artifact, so a check can prove the page kept them.

Credits: the contract and definition-of-done wording are adapted from kami (MIT).

## Lock five contract fields before any HTML

| # | Field | Value |
|---|---|---|
| 1 | **Reader job** | The 30-second quick read and the deeper audit |
| 2 | **Formats** | Always `html`; optionally `pdf`, `github`, `artifacts`, `gist`, `mp4` |
| 3 | **Length or page-weight target** | Plus the review viewport (default 1440×900, the eval viewport) |
| 4 | **Figures** | Step figures (which assets, which inline) or a hero, and for authored technical figures the **engine** (see Figure engine) |
| 5 | **Verification commands** | The commands you will run and report |

State the contract to the user in one line, then continue:

> Contract: decide the 50% rollout in 30 s, audit latency/error/capacity · HTML + PDF · 5 steps at 1440×900 · step figures: line-chart asset, 2 inline bar charts, flowchart asset · checks: placeholders, verify, check-html, check-content, four-mode captures.

## Question budget

Ask at most one compact question, and only when two or more of purpose, audience, hard constraints or success cannot be inferred, when the figure engine is open, or when a product-UI or animation port has neither a production video nor a production route to capture from ([verification § 2](verification.md#reference-is-a-live-route)). When both are open, ask for both in that one question. **Asking ends the turn**: wait for the answer before drafting figures. When you ask, end the message with the rest of the contract as one line in the usual format (all five fields, including the length/viewport target and the verification commands), with the engine marked open. When nothing needs asking, state the contract and continue; adjust if the user pushes back.

| Open at contract lock | → Your turn |
|---|---|
| Nothing, or only one of purpose, audience, constraints, success | → state the contract line and keep going |
| Two or more of purpose, audience, constraints, success | → one compact question, then stop |
| The figure engine, technical figures planned | → the engine question from Figure engine, then stop |
| A product-UI or animation port with neither a production video nor a production route | → ask for the video; with the engine also open, both in one question |

With nobody to ask (evals, automation), a missing video never stalls the run: use the supplied route, or failing that the supplied source, as the reference, list “no production video” under **Not verified** in the [Definition of done](#definition-of-done) and continue.

## Figure engine

This section holds the only copy of the engine question. Ask it when the plan includes technical figures you will author (a hero, or new iso-kit drawings) and the user has not named an engine. Assets, data charts and diagrams never trigger it. A story shows one figure kind, a hero or step figures, and `buildStory()` throws on both, so offer two options:

- **iso kit** (default): light isometric drawings built from a JSON brief, each one a step figure, as many as the steps need. In a story each drawing is a still at its rest pose ([illustrations § Iso drawings as step figures](illustrations.md#iso-drawings-as-step-figures)).
- **anatomy hero**: the one figure the story is built around, a detailed drawing of a real machine whose one small model drives its motion and live numbers over time, at the Hero tier of [figure engines](figure-engines.md) when the figure needs it. There is no part or size cap. A story carries one hero.

When you ask, say which planned figure each option would draw and what the others become. With the anatomy hero the hero is the only figure, so what the other planned figures would show moves into the steps’ text.

With nobody to ask (evals, automation), use the iso kit: write `figure_engine: "iso-kit"` and `figure_engine_source: "default"` in the brief, and list the choice in `assumptions` and under **Not verified** in the [Definition of done](#definition-of-done). Exception: a hero defaults to `anatomy-hero` (`figure_engine_source: "default"`), because only the hero module takes `model({ time })`.

**Engine record.** The brief’s `figure_engine` names the story’s figure kind: `anatomy-hero` for a hero, `iso-kit` for step figures that include a drawing built from an iso brief, `none` for step figures that are only assets and inline SVG. A hero story also records `anatomy-hero` in the `vpk-figure-engine` meta, which the hero builder inserts; its root carries `data-vpk-engine="anatomy-hero"`, `data-vpk-figure="<id>"` (`^[a-z][a-z0-9-]{0,39}$`) and `data-vpk-camera="45 30"`. Step figures are stills inside one `story-figures` root with no engine root, so a step-figure story has no meta. `--check-content` compares the brief with the HTML (B9). Changing the figure kind in a later round re-locks the contract: update the brief, the build file and the one-line contract together. The meta values, including the library-only ones, live in [figure engines](figure-engines.md).

## Content IR

### Sidecar

Every new story gets `artifacts/vpk-html/<slug>/<slug>.content.json`, written at contract lock:

```json
{
	"type": "document",
	"lang": "en",
	"brief": { "reader_job": { "quick_read": "…", "deep_audit": "…" }, "formats": ["html"], "acceptance_checks": ["…"] },
	"content": { "title": "…", "facts": [{ "label": "…", "value": "…" }] }
}
```

- Only `type`, `lang`, `brief` and `content` are allowed; `content` is optional, so a brief-only sidecar is a valid contract record.
- `type` is a stem of `references/schemas/*.json`: `document`.
- `lang` is a language tag such as `en` or `en-GB`.
- Tooling never requires a sidecar (the example documents have none), but new work always writes one.

A worked example: `references/schemas/examples/document.content.json`.

### Brief

| Field | Rule |
| --- | --- |
| `reader_job` (required) | `{ quick_read, deep_audit }`, each 1–240 characters |
| `formats` (required) | 1–6 of `html, pdf, github, artifacts, gist, mp4`; includes `html` |
| `acceptance_checks` (required) | the verification commands (field 5) |
| `audience`, `length_target`, `narrative` | short strings |
| `viewport` | `{ width: 320–3840, height: 320–3000 }`; `--screenshot` uses it |
| `size_budget_kb` | 10–20000; a contract target, separate from the 1.57 MB data-URL warning |
| `figure_engine`, `figure_engine_source` | `none, iso-kit, anatomy-hero` (the story’s figure kind, [Figure engine](#figure-engine)); `user, default` |
| `figures` | ≤ 40 × `{ id, kind, engine, job, tier? }`; kind `chart, diagram, illustration, explainer, film, lab`; engine `static, iso-kit, anatomy-hero`; `tier` (`figure`, `hero`) only for anatomy; an engine figure’s `id` equals its root’s `data-vpk-figure` (step figures share one root, `story-figures`, so their ids are your own names) |
| `publish` | `artifacts`, `gist` (GitHub Pages is the `github` format) |
| `required_facts`, `preserve`, `assumptions`, `explicit_deviations`, `required_assets`, `evidence` | string lists |
| `target` | `{ surface, viewport, theme, state, element }` for a visual repair |

Rules checked by `--check-content` (E error, W warning):

- **B2 E** formats include `html`. **B3 E** every `publish` entry is also a format.
- **B4 E** iso-kit or anatomy-hero figures need a `figure_engine` other than `none`.
- **B5 E** `iso-kit` excludes anatomy figures and `anatomy-hero` excludes iso figures: a story shows a hero or step figures, never both.
- **B6** is retired from the checker; `buildStory()` takes one hero.
- **B7 W** `figure_engine_source: "default"` with no `assumptions`.
- **B9 E** with the HTML: the meta and `figure_engine` agree, and engine figures have a meta, except iso-kit step figures, which are stills in the `story-figures` root and carry none.
- Figure ids are unique, and `tier` appears only on anatomy-hero figures.

### Content schemas and coverage

Schemas use a small JSON-Schema subset: `type`, `enum`, `required`, `properties`, `additionalProperties`, `items`, `minItems`, `maxItems`, `minLength`/`maxLength` (trimmed), `minimum`/`maximum`, `pattern`, plus the annotations `$comment`, `title`, `description`, `$schema`, `$id`. A schema with any other keyword is an error. `x-coverage: "skip"` excludes a value from coverage; `x-coverage: "verbatim"` forces a long value to be checked.

**Coverage** runs when the sidecar has `content` and the HTML is known. Every string value of 80 characters or fewer, and every number, must appear in the visible text with alphanumeric boundaries (`62%` does not match `162%`). Visible text excludes `<head>`, scripts, styles, `<template>` elements, noscript, comments, speaker notes and simple `[hidden]` elements; a whitespace-free fallback catches values split across elements. Longer prose is counted, not matched. Write each fact exactly as the page shows it.

### In-file content islands

`buildStory()` writes no content island; the sidecar is the record. `--check-content` still validates any `<script type="application/json" data-vpk-content="<type>">` it finds against its schema, requires it to equal the sidecar’s `content`, and fails an unknown type. The story’s own JSON islands (player and figure models, the video export island, anatomy data) are runtime state, not content IR.

### `--check-content`

```bash
node .agents/skills/vpk-html/scripts/build.mjs --check-content <file.html|content.json> [<file.html>] [--json]
```

- An HTML path finds `<stem>.content.json` beside it; a sidecar path finds `<stem>.html` beside it.
- Modes: `full` (sidecar and HTML), `contract-only` (sidecar), `islands-only` (HTML).
- Exit 0 clean or warnings only, 1 errors, 2 usage or unreadable file. `--json` prints `{ ok, sidecar, html, type, mode, islands, checked, skipped, findings }`.

## Each kind of request locks its own brief fields

| Request | Lock first | Then |
|---|---|---|
| New story | The contract and the sidecar | Draft |
| Content-only edit | Nothing new | Change the steps in `_figures/`, rebuild; never patch the HTML |
| Visual repair | `brief.target`, `brief.preserve`, `brief.evidence` | The smallest change that fixes the target |

## After two rounds on one element, show variants

| Step | Do |
|---|---|
| 1 | Name the concrete defect: the surface, viewport or theme, and the class (density, hierarchy, alignment, type, figure, cropping, text fit) |
| 2 | Lock `target` and `preserve`, make the smallest change, and verify the affected matrix |
| 3 | **After two rounds on the same element**, stop nudging. Build one comparison story, `artifacts/vpk-html/<slug>/<slug>-variants.html`, whose steps are the current state plus 2–3 labelled variants (A, B, C) that change only the compared property. Apply the pick everywhere it reaches |

## Definition of done

This section owns the closing reply; [SKILL.md § Phase F](../SKILL.md#phase-f-deliver) points here. Close with these six headings, in order:

1. **Changed**: the path and size of every deliverable, `<slug>.content.json` included. Flag the HTML when check-html warns that it exceeds the [data-URL budget](production.md#size-budget).
2. **Frames shown**: the sheet and strip paths of [verification § 9](verification.md#9-show-frames-before-you-claim-done), or "none".
3. **Checks run**: each command run in this session and its result, plus whether the prose passed the [writing](writing.md) review checklist. Never report a check you did not run.
4. **Not verified**: every skipped step, `[DATA NEEDED]` gap, assumption (a defaulted figure engine included), open finding and `warn` line.
5. **Verdict**, one word: VERIFIED, NOT VERIFIED or INCONCLUSIVE, per [verification § 9](verification.md#9-show-frames-before-you-claim-done).
6. **Decisions**: what the user chooses next, and how to review it. If published, give the URL and access level; otherwise one line offering GitHub Pages, a gist, or Atlassian Artifacts (view and copy only).

The reply skeleton, filled in order:

```markdown
**Changed**: <path> (<size>) · <slug>.content.json (<size>)
**Frames shown**: <sheet path> · <strip path> | none
**Checks run**: <command> → <result> · writing review checklist → pass|fail
**Not verified**: <skipped step, gap, assumption, finding or warn line>
**Verdict**: VERIFIED | NOT VERIFIED | INCONCLUSIVE
**Decisions**: <what the user chooses next, and how to review it>
```
