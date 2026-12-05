# PDF export

Owner of PDF output for [SKILL.md](../SKILL.md). Load when the user asks for a PDF, or you check what a story prints.

The HTML is the source of truth; a PDF is a derived snapshot for a recipient who needs fixed pages. Derive it only from a document that passed Phase E, and never change the HTML to suit the PDF.

## The story prints its own print layer

Every story carries **Export to PDF** in its rail, which calls `window.print()`. On `beforeprint` the kit asks the player for one still per step (`__vpkStoryPlayer.snapshots('print')`), and the print CSS hides the rail, the controls, the Notes panel, the live stage and authored speaker notes. What prints is the title, then every step in order with a still of its figure at the step’s `time`, whichever mode the reader was in. A reader can make their own PDF from the browser’s print dialog this way, with no tooling.

## Make the PDF file with build.mjs

```bash
node .agents/skills/vpk-html/scripts/build.mjs --pdf artifacts/vpk-html/<slug>/<slug>.html --out artifacts/vpk-html/<slug>/<slug>.pdf
```

It drives headless Chromium through Playwright (`page.pdf()` in `scripts/pdf.mjs`, with `printBackground` and `preferCSSPageSize`); the story declares no `@page` size, so the page is A4. Chromium fires `beforeprint`, so the PDF gets the same stills as Export to PDF. Run it unsandboxed. Fonts are inlined, so nothing is fetched at export or view time.

## Check it before you hand it over

Open the PDF, or the `print-light.png` capture of [verification § 3](verification.md#3-capture-every-mode-at-three-steps), and look for: every step present, each with its own drawing; no rail, buttons or notes; no step split so its still lands on a different page from its title. A step whose drawing is missing in print is a figure that does not answer `vpk:figure-seek` or `snapshots()` for that time; fix the figure, not the print CSS.
