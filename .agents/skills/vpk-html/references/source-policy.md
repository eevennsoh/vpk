# Source policy

Owner of source handling for [SKILL.md](../SKILL.md). Load when you write any visible word or source.

## Decide by who supplied the claim

Where a claim came from decides whether you verify it. The first matching row wins.

| The claim is… | Do | Never |
| --- | --- | --- |
| In the user’s material, and the user asked only to render it | Render it exactly as given, numbers and names unchanged | Browse to check it, “correct” it or add a figure the material lacks |
| In the user’s material, but the user asked you to check or update it | Verify it against a primary source and cite that source | Change it silently; show the old and new value |
| Added by you (a current fact, a product, company, person or version detail, a price, a release date, a “latest” or “recent” claim) | Verify it against a primary source before rendering, and cite it | Render it from memory |
| Something the user asked you to research | Verify it against a primary source and cite it | Fill a gap with an inference |

A primary source is the vendor’s own docs, filing, release notes or the user’s own repository; a blog summary is not one.

GOOD: the material supplies “proposed annual price $228,000” and asks for a render, so the page shows $228,000 as given and makes no network call.

BAD: the same page adds “about 6% above the market price for 240 seats”, a figure inferred from memory that the material never states. Leave it out, or write `[DATA NEEDED: market price for 240 seats]`.

## Inline citations

Use `sourcesHref` and `sourcesLabel` for an opening reference. Give each step its own `href` and `source` when the evidence is specific to that step. The builder places a Sources heading and an unnumbered list of VPK Smart Links below the relevant description. Keep Sources out of the toolbar.

Use a short title that names the evidence. Preserve the destination, including timestamps, paths, revisions and anchors. Loom timestamps and Bitbucket source revisions appear automatically. Supply `sourcesDetail` or `step.sourceDetail` for other verified context such as a recording duration or document version. Leave missing information out. The builder embeds supported provider icons and uses a link icon for other sources.

## Key points from the Teamwork Graph

`suggestedSteps` and `updates` turn a story into a working record: what the reader does next, and the decisions and requests that shaped the work ([kit README](../scripts/story/README.md#suggested-steps-and-decisions-and-updates)). When the Teamwork Graph is available, gather candidates before drafting them:

```bash
node .agents/skills/vpk-html/scripts/twg-key-points.mjs artifacts/vpk-html/<slug>/_figures/content.mjs --since <YYYY-MM-DD>
```

The script reads every cited link and asks `twg` for Loom comments with author, date and video time, linked Looms, and Slack and Confluence items that mention a cited Loom. It suggests a chapter for each comment from the nearest cited moment and writes `output/vpk-html/<slug>/twg-key-points.json`, which git ignores. Without `twg`, or when signed out, it says so and exits cleanly, and the story builds without key points.

- Curate, never paste. Write one plain line per point in your own words. Keep exact names, numbers and dates, and link each update to its comment, message or PR.
- Slack search returns no author and misses thread replies that do not repeat the link. Read the thread through the Slack connector when the author or a reply matters. Omit `author` rather than guess it.
- A suggested step follows from an open question in the evidence, such as a conflicting number or an unanswered request. Leave a chapter without key points when the graph has nothing for it.
- Internal messages are private. A story committed to a public repository or published must not quote them. Ask the user before shipping paraphrased Slack points there.

## Budget the check, then mark the gap

Spend at most 5 minutes, or 3 searches, on any one claim. Then act on what you found:

| You found | Do |
| --- | --- |
| One primary source that settles it | Render the claim and cite the source below the description it supports |
| Sources that conflict, or nothing within the budget | Spend the one question of [contract § Question budget](contract.md#question-budget) on it, or mark the claim `[DATA NEEDED: …]` |
| Third-party material you copied or adapted | Render a visible Credits section |

Metadata and comments may include the vpk-html version, a render timestamp, and source labels or basenames. They must not include absolute source file paths by default; the publish preflight fails on them (P2 in [publish § Preflight](publish.md#preflight)).
