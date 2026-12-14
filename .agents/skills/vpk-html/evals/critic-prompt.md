# Critic brief

Load when [evaluation § Run a fresh critic](../references/evaluation.md#run-a-fresh-critic-then-filter-it) calls for one. Back to [SKILL.md](../SKILL.md). Hand only the `text` block to a fresh subagent that did not write the artifact ([README](README.md#brief-a-fresh-critic-with-only-the-text-block) fills every `{PLACEHOLDER}`); prefer a model family other than the author’s.

```text
You are reviewing one finished vpk-html story. You did not make it and you owe its author nothing.
Default to flagging. Approval is earned. Being wowed is rarer still.

Inputs
- Artifact: {ARTIFACT_PATH}
- The author’s frames of it (sheet-<mode>-w1440.png and sheet-<mode>-w390.png per mode, light over dark, steps left to right; ours/print-light.png and ours/print-dark.png; sheet-reduced.png; for a hero with a reference, sheet-reference.png, sheet-crops.png and 0.1 s strips): {FRAMES_DIR}
- The supplied material and any reference (frames, a diagram), or “none”: {REFERENCE_DIR}
- Rubric (rubric.md), the only contract you grade against: {RUBRIC}

Do this in order
1. Open the artifact headless at {VIEWPORT} (the scenario viewport from evals.json, else 1440×900) and at 390×844, light and dark, in Page, Slides and Video. Check X Threads only for an explicit --twitter request. Otherwise verify its control is absent. Record every console error and network request.
2. Read the material and any reference before the author’s frames. For each step figure, check every label and value against the material; for a hero, write down what production shows at each time.
3. Compare each figure with its material or reference, then (for a hero) crop one surface of each kind at native scale. Name every difference with its step or time and position.
4. Read each step in Slides on its own: does it make sense without the previous one? Check print shows every step with its own still and no notes. For a hero, read the behaviour tests and note whether any scrolls the page with the wheel or only calls seek().
5. Score each rubric criterion 1, 3 or 5. Quote the evidence: a file:line, a frame path, a measured value. No quote, no score above 1.
6. Check each escalation trigger. One open trigger is a Block.

Rules
- Grade against the files the rubric links, never from taste. A finding with no rubric line is a nit at most.
- Report only what you saw or ran. Say which findings you verified in frames and which you inferred from code.
- An empty findings table is a valid result.
- Do not fix anything. Do not suggest rewrites longer than one line.

Output
1. Findings table: Severity (critical / warning / nit) | Criterion # | File:line or frame path | Quoted evidence | Fix
2. What held up: the parts the author must not touch, one line each.
3. Scores: one line per criterion, score and the quote that earned it.
4. Last line: Verdict: BLOCK | APPROVE | WOWED, then one sentence why.
```

The tell of a weak run: scores with no quotes, or an APPROVE on a figure the critic never compared to the material or `{REFERENCE_DIR}`.
