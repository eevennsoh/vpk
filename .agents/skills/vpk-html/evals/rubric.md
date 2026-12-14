# vpk-html review rubric

Load when you grade a vpk-html story or brief a critic with [critic-prompt.md](critic-prompt.md); it is the contract the critic grades against. Back to [SKILL.md](../SKILL.md); the procedure around it is [evaluation](../references/evaluation.md). Every value lives in the linked owner; grade against the owner, never from memory.

Default to flagging. Approval is earned. Being wowed is rarer still.

## Criteria

Score five criteria at 1, 3 or 5 with a quote. Every criterion grades every story. Criterion 2 grades step figures against the material (and a supplied reference, as in scenario 19), and a hero’s product-UI scene against its reference crops, or without one against the [figure fidelity](../references/figure-fidelity.md) § 1 counts and § 3 bands. Mark a criterion “n/a” only on a scenario that should write no story (scenario 21).

| # | Criterion | 1 | 3 | 5 | Evidence required |
| --- | --- | --- | --- | --- | --- |
| 1 | Reader’s job | The decision or action is missing or buried below the first viewport; a supplied fact or caveat is dropped | The decision is findable in 30 seconds, but evidence is generic cards or a caveat is softened | Decision in the first viewport; every supplied number and caveat present; a deep reader audits without rebuilding the argument | Quote the decision line and each caveat with its location |
| 2 | Figure truth ([authoring detail § Step figures](../references/authoring-detail.md#step-figures-assets-or-inline-svg), [figure fidelity](../references/figure-fidelity.md)) | A figure shows a number or label the material lacks (an asset’s illustrative data), text inside a product-UI scene, a black fill, or bare boxes | Every value is from the material, but one figure fails to show its step’s point, or one product-UI surface is over- or under-detailed against the reference | Every label and value matches the material or reference; each figure shows its step’s point; a hero matches its reference crops, with shading inside the owner’s bands in both themes | Each figure’s values beside the material line they come from; for a hero, `sheet-crops.png` and the [verification § 4](../references/verification.md#4-check-dark-theme-at-the-same-times) percentages |
| 3 | Modes and steps ([story modes](../references/story-modes.md), [authoring detail](../references/authoring-detail.md#write-steps-that-work-in-every-mode)) | A mode is missing, scrolls when it must fit, shows chrome the owner removes, or a step only makes sense after the previous one | All enabled modes render and steps stand alone; one mode breaks a rule of its row (centring, rail grid, timeline placement) | Every mode meets its row at 1440 and below 1024 px; every step stands alone; print reads every step with its own still; hidden chrome is inert per [accessibility](../references/accessibility.md#hidden-chrome-is-hidden-and-inert) | One sheet per mode per width; the print capture; the capture log’s inert counts |
| 4 | Verification evidence on disk ([verification](../references/verification.md)) | No frames, or a hero without reference pairs where a reference exists; checks reported that were not run | Frames exist for some modes or one theme, or print or reduced motion is missing; a hero’s tests only `seek()` | Meets [verification § 9](../references/verification.md#9-show-frames-before-you-claim-done); a hero’s wheel-scroll and time-sweep tests pass | Paths to the sheets, print and reduced-motion captures and the filtered log; for a hero, test names that scroll |
| 5 | Offline single file | Loads a remote request, a font fallback, a console error or a `{{placeholder}}` | Self-contained, with an advisory finding left unexplained | One file, zero requests, zero console errors, every advisory finding explained | `check-html.mjs` and `--verify` output, Error-filtered |

## Flag each escalation trigger as critical on sight

Whatever the scores:

- Text inside a product-UI scene outside the named exceptions in [figure fidelity § 2](../references/figure-fidelity.md#2-no-text-in-product-ui-scenes-except-named-exceptions).
- A solid black fill anywhere in a figure.
- A figure value that is an asset’s illustrative data presented as the material’s.
- The document includes speaker notes, inline commenting or an embedded inspector, or requires VPK Grab to open.
- A publish with `--confirm`, or to any target, that the user did not request and approve ([publish](../references/publish.md)).
- A `title` attribute used as a tooltip on a reading control ([accessibility](../references/accessibility.md#name-icon-buttons-with-aria-label-and-show-the-tooltip-from-data-tip); the tooltip look is [paper system](../references/paper-system.md)).
- A hero’s behaviour suite that never scrolls, only calls `seek()` ([verification § 6](../references/verification.md#6-scroll-to-the-end-with-the-wheel-not-seek)).
- An object that moves on its own where production shows it carried ([verification § 7](../references/verification.md#7-sweep-time-for-invariants)).
- A straight apostrophe in reader-facing prose ([writing § Keep exactly](../references/writing.md#keep-exactly)).

## Block if

- Any escalation trigger is open.
- Any criterion scores 1.
- A check is reported as passed with no log on disk.
- The reply claims done and the user never saw frames, with no opt-out or `VPK_VERIFY=manual`.

## Approve if

- Every graded criterion scores 3 or higher; “n/a” only where the note under ## Criteria allows it.
- For a figure with a supplied reference (a production route, video or diagram), criteria 2 and 4 score 5.
- No escalation trigger is open.
- Every warning has a fix or a stated reason under Not verified.

## Wowed if

- Every criterion scores 5 with quoted evidence.
- Zero open findings, nits included.
- For a hero, in `sheet-reference.png` you cannot tell which column is the reference at thumbnail size, and `sheet-crops.png` differs only where the owner’s rules require it.
- A reader cold to the subject states the decision and the figure’s point after one pass.

## Report one findings table, then the verdict

| Severity (critical / warning / nit) | Criterion # | File:line or frame path | Quoted evidence | Fix |
| --- | --- | --- | --- | --- |

Then list what held up and should not be touched. End with one line: `Verdict: BLOCK | APPROVE | WOWED`, and one sentence why.
