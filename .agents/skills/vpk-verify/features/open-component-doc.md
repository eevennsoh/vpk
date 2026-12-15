# Open a component doc

Open Accordion documentation directly to inspect its hero and breadcrumb; separately verify its UI catalog title link when that entry path is requested.

## Sub-features

- `doc-open-direct` opens `/components/ui/accordion` directly for component debugging.
- `doc-open-card` opens `/components/ui/accordion` from the Accordion catalog link.
- `doc-hero` shows the Accordion heading, breadcrumb, and Import section.
- `doc-breadcrumb` returns to `/` (projects home) from the breadcrumb `Components` link.

## How to get to it (user POV)

- From `/ui`, choose the `Accordion` card title.
- Open `/components/ui/accordion` directly.
- From the doc, choose `Components` in the breadcrumb. That link always goes to `/`, not `/ui`.

## Driving it with control-vpk

Preconditions:

- `pnpm control-vpk doctor` reports `"ok": true` for this worktree.
- The direct object route `/components/ui/accordion` is mapped. Use `/ui` only for explicit catalog-title entry verification.
- Evidence directory `output/agent-browser/vpk-verify/open-component-doc/` exists.

- **Open directly.** Run `pnpm control-vpk open-target /components/ui/accordion`. `pnpm control-vpk browser get url` contains `/components/ui/accordion`.
- **Catalog entry (only when requested).** Run `pnpm control-vpk browser open "$ORIGIN/ui"`; on `/ui`, choose Accordion by href. Run `pnpm control-vpk browser click "a[href='/components/ui/accordion']"`. `pnpm control-vpk browser get url` contains `/components/ui/accordion`.
- **Hero and breadcrumb journey.** Run `pnpm exec playwright test tests/components/component-doc-layout-shift.spec.ts --grep "Accordion documentation" --workers=1 --retries=0`. The [executable journey](../../../../tests/components/component-doc-layout-shift.spec.ts) opens the direct doc, checks the level-one `Accordion` heading, `Import`, and unique `Catalog breadcrumb`, then checks the `Components` link name and destination. Clicking it must reach `/` with Projects selected. The spec owns this journey's locators; keep the catalog-entry check above independent.
- **Proof.** Run `pnpm control-vpk capture /components/ui/accordion --id open-component-doc --wait-text "Import"` to retain the capture manifest, screenshot, accessibility snapshot, and console/a11y results. The executable journey proves the navigation result; this direct capture proves the doc's visible state. For a CI static export, run the same spec with `PLAYWRIGHT_BASE_URL` set to that export's origin and report its result separately from development.

## Gotchas

- Several Accordion links can exist (sidebar + card). Prefer `a[href='/components/ui/accordion']`.
- The doc `h1` is `Accordion`. The Import section heading is `Import`, not `Installation`.
- `/ui` cards use inline previews (iframes are for other categories). Click the title link, or `open` the doc URL as the direct entry point and say so in the artifact notes.
- Breadcrumb `Components` always goes to `/` with Projects selected. The inline Breadcrumb demo has a different navigation landmark; use the executable journey above rather than copying its locators into another instruction table.
- Re-open `/ui` before proving another catalog click.
