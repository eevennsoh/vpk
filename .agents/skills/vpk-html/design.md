# vpk-html design

Treat the page like a printed explanation that the reader can move through. The headline makes a promise, the figure shows what changes, and the controls let the reader inspect the evidence. A reader scanning only the headings and still frames should understand the story.

This guide covers the [gallery](index.html) and the offline stories built with [vpk-html](SKILL.md). Use the [paper system](references/paper-system.md) for detailed measurements and the [story kit](scripts/story/README.md) for implementation.

## Start with the reader’s question

Name the question, explain why the distinction matters and show what the next few chapters will reveal. Avoid a second navigation link when the chapter rail already provides the way in.

For example, **Reorder or nest?** introduces two outcomes of one gesture. The opening can show a lifted row, a destination outline, a branch connecting siblings and a pair of undo keys. Save the full comparison for the walkthrough.

On the Butter cover, centre the two-line question above four equal illustration tiles. Place the short description between the tiles and the ruled index. Use 32px rows with decimal numbers aligned to the right. On narrow screens, stack the two chapter groups. End the cover at the index. The first chapter holds the screen recording and the link to the full walkthrough.

The gallery landing opens on the same cover (`scripts/gallery-cover.mjs`): the ruled `vpk-html` kicker, a label, the title, one tile each for stories, illustrations, diagrams and charts and the description. One ruled index of the whole library follows, numbered like a story cover: **1. Foundations** (one row per Foundations section, 1.1 Color to 1.8 Templates, each scrolling to that section), **2. Examples** (2.1, 2.2 …), **3. Illustrations**, **4. Diagrams** and the chart groups, each a heading over 32px rows, with no rule under it,, the title at the left and its number at the right, flowing in two balanced columns, one under 760px. The page reads like a story page: the story kit's reading rail (`story-timeline.js`, mounted by `scripts/gallery-dock.js`) gives one tick per group with the group's tile as its preview, the chapter grid sits under the rail and the theme button at its foot; there is no docnav stepper or corner theme button. A page opened from the index carries no sidebar: Foundations is one centred column under the same ruled `vpk-html` kicker, which links back to the index, with its eight sections stacked under ruled headings and no tab bar, with the theme button in the dock's bottom right place. Every diagram, illustration and demo page opens with the same kicker (`runtime/gallery-header.mjs`, CSS in `scripts/gallery-kicker.mjs`): the ruled `vpk-html` link back to the index, then the header set like the story cover, all centred: the eyebrow as the accent-soft pill, 12px above the h1 in the cover title type, and the summary under it. Foundations opens the same way, with a Story design library pill and its description. The examples open on the Butter cover through the story kit: `buildStory({ cover: { groups } })` (`scripts/story/story-cover.mjs`) sets the eyebrow's first part as the ruled kicker and the rest as the chip, the title on two lines, a still of each of the first four chapters' figures, the deck and the ruled chapter index, one group per `groups` entry. Wayfinding is the same on every page the index opens: a 28px round back button sits 8px left of the pill (the eyebrow, Foundations’ Story design library pill, or the example cover’s chip, through `cover: { back }`) and opens the index; `galleryBack` and `BACK_CSS` in `scripts/gallery-kicker.mjs` own it, and a landing test checks each indexed page has exactly one.

For a quotation or testimonial, set the chapter’s `quote` field. The inset follows the full-width paragraph, before **Sources**. Lay it out like a key point: the ADS quotation mark at 12px in the subtlest text color fills a 12px column, centred on the first line, and the quote starts 8px after it in upright Geist Mono at 15/24 (14/22 up to 550px). Put the attribution under the quote in the same column, in the key point meta style: the speaker as a user tag when the story has their avatar, a dot, then the source and timestamp as a muted 12/16 link to the original moment. Underline the link only on hover. Keep the keyboard focus ring. Omit footnote numbers.

## Compose one spread

- **Page.** From 1024px, place a measured reading column on the left and pin the figure on the right. Keep text within 540px. Below 1024px, pin the figure above the copy and let the page itself frame it.
- **Slides.** Give one chapter the viewport. Keep its image, number and title together in the thumbnail strip. Leave enough room below the main figure for the strip and its focus outline.
- **Video.** Give the figure and horizontal timeline one viewport. On narrow screens, remove the reading column. Keep the preview above the player and clickable wherever they overlap.

Show **Page, Slides, Video** in that order. Only an explicit `vpk-html --twitter` build adds X Threads. Keep the same chapter identity, figure state and theme when changing modes. See [story modes](references/story-modes.md).

Give [Foundations](foundations.html) its own page. In **Stories and assets**, show examples first and group assets by purpose. Keep individual illustrations and collections under **Illustrations** regardless of how they were made.

## Use type and space to set the reading order

Use Geist for explanations and Geist Mono with tabular figures for indices, measurements and time. Set headings in sentence case. Reserve uppercase and expanded tracking for short labels.

Use lighter weights as tile numbers get larger so the numbers stay secondary to the titles. Keep the 11px kicker and chapter count at Geist Mono 500 with 0.12em tracking. For tile numbers, use Geist Mono 400 below 21px (including 17px mobile labels) and 300 from 21px through 24px. Match the title’s size and baseline, set letter spacing to zero and keep the title at Geist 600.

| Element | Treatment | Purpose |
| --- | --- | --- |
| Opening title | 36–52px regular, tight leading | Ask the central question or state the finding |
| Chapter count | 11px mono, medium, e.g. `03 / 04` | Locate the reader without adding elapsed time |
| Chapter title | 27–36px regular | Name the change the reader can see |
| Summary | 17px in ink | Direct attention to a specific detail |
| Body | 14px muted, generous line spacing | Explain the consequence or evidence |
| Sources | Small heading over an unnumbered list | Keep each link beside the claim it supports |

Write each chapter so it works when opened directly. For example, **The parent stays closed** tells the reader what to inspect. The summary can then identify the dashed outline and the two work item keys. Avoid repeating the headline in the caption.

Place chapter action links under a **Links** heading, including when there is only one action. Use the same heading style as **Sources**. Use descriptive Smart Link titles under **Sources**. Preserve useful provider icons, Loom timestamps and revision identifiers. Omit bracketed reference numbers. See [writing](references/writing.md) and [source policy](references/source-policy.md).

## Interface states

[Try both palettes in Foundations](foundations.html#fd-states). The [orange accent](#orange-accent-states) and [neutral grey](#neutral-grey-states) palettes cover the same interaction, selection, field and system states. Each adapts to the light or dark page theme.

Use solid grey for the selected view mode and playback buttons. Give the toolbar, slide previews and keyboard hints neutral feedback. Use orange selection and hover states in the chapter index. Keep orange on the active tick, playhead, scrubber thumb, selected slide ring and the action in each illustration. Pair solid gold with `--ill-accent-ink`. Use neutral grey for Smart Links. Keep the original provider icon, a paper surface, a fine grey border and muted metadata. On hover, strengthen the edge and keep the text free of underlines. On press use `--neutral-pressed`. On keyboard focus use `--neutral-focus`.

Neutral shades mix the current paper and ink independently of orange. Use text and distinct symbols for success, warning and error when the palette is grey. Changing palettes in the reference preserves the live form state.

[The state palette](scripts/interaction-states.mjs) mixes the accent with paper for quiet surfaces and with ink for labels, icons and focus rings. Light surfaces use 4.5% gold at rest, 15% on hover, 22.5% in preview and 34% while pressed. Dark surfaces use 5.5%, 14%, 21% and 29%. In Butter List, use `--ill-tone1` for resting rows and restore it after Undo. Keep the status labels and inactive icons grey. Highlight the carried task icon from pickup through the destination preview. After release, return the icon to grey and keep the selected row warm. During Undo, highlight the keys as they are pressed.

- Focus stays visible over hover and selection. Leave a gap around the two-pixel ring. Use `:focus-within` for grouped controls.
- A press lasts until release. A committed selection persists. A preview, sometimes called pseudo-select, uses `[data-preview]` and leaves the selection intact. Highlighted text uses `::selection`. Use `:default` for the initial option and `:indeterminate` for a mixed checkbox.
- Disabled controls cannot activate. Read-only text remains selectable. Show validation after input or submission. In the orange palette, a valid result uses olive and a tick. Errors use rust and an explanation. Keep labels, shapes and icons visible in both themes.
- Change the recipe once, run `scripts/ads-tokens.mjs`, regenerate the shared sheet and rebuild the documents. Theme values and the reference table come from the same source. Keep component-specific colors out of page CSS and animation keyframes.

## Separate paper, artwork and controls

Use the shared semantic tokens in both themes. Establish hierarchy with spacing and contrast before adding a boundary.

| Role | Treatment |
| --- | --- |
| Page | `--paper-background` with `--ink` headings, `--body-text` prose and `--muted-text` supporting copy |
| Main figure | `--surface-raised`, 14px corners, generous inset and a single 1px ring at 7% ink. Keep the surface flat |
| Moving subject | `--ill-accent` orange on the object or pointer the eye should follow. Keep surrounding objects neutral |
| Product state | Use --ui-preview and a dashed --drop-target border before drop. Keep --selected after release. Keep original footage intact. Preserve original provider artwork in citations |
| Chapter preview, chapter index and Share menu | Use `--surface-overlay`, 14px corners, 8px padding on every side and the same soft shadow in each theme |
| Focus | Use `--focus-ring` or `--neutral-focus` with a gap around the focused control in both themes |

White artwork needs a visible edge even on white paper. Give every chapter preview an **8:5 image area** with a 4% ink tint and a subtle 9% ink inset line. Keep this frame visible when the artwork fades.

- Page and Video share a floating card up to 272px wide. Use 8px outer padding, 10px around the image and 10px between the image and caption.
- Slides uses 6px of padding inside the thumbnail. Leave 6px around the caption. Mark the current slide with an orange-tinted background, accent text and a 2px orange ring around the image.
- Start captions with the same two-digit chapter number in every mode, for example **03 Drop to make R1S-9 a child**. Keep the number aligned with the first line of a wrapped title.

## Make the change visible

Keep the viewpoint, object identity and scale stable across a comparison. Align Before and After to the same gesture and use one slider for the pair. A pause over the same target should let the reader see exactly where the two outcomes diverge.

Use a continuous timeline when a later state depends on the preceding motion. Give independent demonstrations their own replayable loops. A direct jump should land on a meaningful pose. Under reduced motion, show the settled result. Pause work offscreen.

Use the [Motion reference](foundations.html#fd-motion) to compare two examples at 1×, 0.25× or 0.1×. Drag the slider to inspect the same moment in both. Playback stops when the examples leave the screen. With reduced motion, readers can still inspect individual frames. Keyboard navigation, focus, filtering, direct links and resizing settle immediately.

Use `--vpk-ui-out` when an interface element appears or disappears and `--vpk-ui-move` when it changes position. The illustration curves `--ease-out` and `--ease-in-out` keep their own timing. Both the gallery and this guide read the same motion tables from `scripts/foundations-motion.mjs`. The tables separate interface durations, spring parameters, illustration timing, playback positions and delays.

For product scenes, retain the few details that explain the action. For diagrams and charts, keep the labels, units and relationships needed to read the result. Use isometric depth to explain stacking, separation or hierarchy. See [figure fidelity](references/figure-fidelity.md), [motion](references/figure-motion.md) and [charts](references/charts.md).

## Keep navigation predictable

Choose a 2px, 4px or 6px increment for gaps, padding, margins and insets throughout the reader, including pages and sections. Any multiple is valid. For example, five steps give 10px, 20px or 30px. Use the corresponding Foundations token for fixed spacing and round fluid spacing to the chosen increment. Match the top, bottom and right control insets at 20px on desktop. Centre the vertical tick group on the **viewport midpoint**. Adding tools above or below can tighten tick spacing but must leave that midpoint fixed. On desktop, place Theme above Share at the bottom right. On compact screens, keep them together in the toolbar. Use one orange active tick and let nearby marks respond to the pointer without moving their hit targets.

Keep icons small inside 44px targets. Reveal the same chapter preview on hover and keyboard focus. Inline playback controls can recede on pointer exit. Keep them visible during a scrub, on focus and on touch devices. Reserve their space so the artwork stays still.

## Foundations

Use the [interactive gallery](foundations.html) to inspect the examples in either theme. For an offline story, choose the variable by role. For example, use `--ink` for a heading and `--body-text` for a paragraph even when their values match. Use `--accent` for neutral controls and `--ill-accent` for the orange subject, active tick and current slide. Reserve the three ray colors for spectrum diagrams.

The tables distinguish reusable CSS variables from component measurements. Size and spacing values describe the default desktop layout. Below 761px, opening titles use 32–42px, chapter titles use 30px, and the opening summary uses 17px. Keep numbers tabular. Use the font fallbacks in the shared variables when a font cannot load.

### Build from the patterns

Inspect [Templates](foundations.html#fd-templates) to choose a chapter by its evidence. Copy a complete JSON story to start, or copy a chapter into the `steps` array. Replace the example material. The [authoring guide](references/authoring-detail.md#chapter-templates) explains how to build the document. For custom art, keep the same reading shell and controls.

- Use the [story patterns](#story-patterns) to place the opening, chapter copy, figures and sources.
- Use the [chapter templates](#chapter-templates) to pick inputs. The gallery and CLI use the same [executable examples](scripts/story/templates.mjs).
- For the palette strip, the first screen of the system explainer at 1440 × 900 measured approximately 95% paper and surfaces in both themes. The strip groups antialiased neutrals. Use token values for implementation.

### How to maintain this reference

- For a new template, add its input pattern, explanation and example to the registry. Exercise the example through `buildStory()` and check both themes. Run `node --test .agents/skills/vpk-html/scripts/story/templates.test.mjs` to compare the CLI, reader and gallery.

- [Semantic colors](references/tokens.json) come from the [ADS map](scripts/ads-tokens.mjs). An arrow between two ADS names indicates the light and dark sources respectively. The offline values already include any compositing over paper.
- [Foundations](scripts/foundation-tokens.mjs) defines the type, spacing, shape, stroke and effect scales. The shared sheet also publishes the [motion tokens](scripts/motion-tokens.mjs), [figure paints](scripts/iso/palette.mjs) and [anatomy roles](scripts/anatomy/tokens.mjs). The gallery and this guide read those same definitions.
- Reference a role directly from CSS or SVG. Keep coordinates, data and playback state local. Define theme values in the registry and keep the generated sheet intact. The story builder rejects attempts to redefine these roles, including inline styles and literal runtime writes.
- After changing Foundations, run `node .agents/skills/vpk-html/scripts/build.mjs --write-styles` and `node .agents/skills/vpk-html/scripts/foundations.mjs --write`. Rebuild the story examples and figure demos, run `node .agents/skills/vpk-html/scripts/build.mjs --refresh-library`, then check with `node .agents/skills/vpk-html/scripts/build.mjs --sync`.

[Colors](#color-roles) · [Typography](#type-styles) · [Code](#code-highlighting) · [Geometry](#stroke-radius-and-spacing) · [Effects](#effects-and-motion) · [Components](#components-and-variants) · [Shared variables](#shared-variables-and-aliases) · [Story variables](#story-variables) · [Anatomy](#anatomy-illustration-variables)

<!-- begin vpk-html foundations -->

### Orange accent states

| State | Selector | Surface | Foreground | Behavior |
| --- | --- | --- | --- | --- |
| Default | :enabled | `--ui-rest` | `--ui-ink` | A quiet surface keeps the label prominent. |
| Hover | :hover | `--ui-hover` | `--ui-strong` | Use on precise pointers. Keep the target still. |
| Pressed | :active | `--ui-pressed` | `--ui-strong` | Hold only while the pointer or key is down. |
| Focused | :focus-visible | `--paper` | `--ui-ink` | Draw a two-pixel focus ring with a clear gap. |
| Focus within | :focus-within | `--ui-rest` | `--ui-ink` | Highlight the group while a child has focus. |
| Visited | :visited | `--paper` | `--ui-visited` | Change link text only. Keep the underline. |
| Disabled | :disabled, [aria-disabled="true"] | `--ui-disabled` | `--ui-disabled-ink` | Block activation and suppress hover and press. |
| Preview | [data-preview] | `--ui-preview` | `--ui-strong` | Temporary selection, sometimes called pseudo-select. Keep the current choice until confirmed. |
| Selected | [aria-selected="true"], [aria-pressed="true"] | `--ill-accent` | `--ill-accent-ink` | Keep the fill and check mark after release. |
| Selected hover | [aria-pressed="true"]:hover | `--ui-selected-hover` | `--ill-accent-ink` | Keep selection visible while pointing. |
| Selected press | [aria-pressed="true"]:active | `--ui-selected-pressed` | `--ill-accent-ink` | Shift the selected surface while pressing. |
| Current | [aria-current] | `--selected` | `--ui-strong` | Mark the current page or chapter with a persistent indicator. |
| Expanded | [aria-expanded="true"] | `--selected` | `--ui-strong` | Pair the open state with the visible panel. |
| Checked | :checked | `--ill-accent` | `--ill-accent-ink` | Show a tick or a radio dot. |
| Mixed | :indeterminate, [aria-checked="mixed"] | `--ill-accent` | `--ill-accent-ink` | Use a dash when only some items are checked. |
| Initial choice | :default | `--selected` | `--ui-strong` | Identify the initial form option independently of its current value. |
| Text selection | ::selection | `--ui-selection` | `--ink` | Keep selected text legible, including in code. |
| Dragging | [data-dragging] | `--ui-lift` | `--ui-ink` | Lift the carried row above its siblings. |
| Drop target | [data-drop-target] | `--ui-preview` | `--ui-strong` | Outline the destination with a dashed edge. |
| Editable | :read-write | `--paper` | `--ui-ink` | Use a distinct border and a visible caret. |
| Read-only | :read-only | `--ui-rest` | `--ui-muted` | Allow reading and copying. Prevent edits. |
| Required | :required | `--paper` | `--ui-strong` | Include the word required in the label. |
| Optional | :optional | `--paper` | `--ui-muted` | Keep optional fields unmarked or label them optional. |
| Placeholder | :placeholder-shown | `--paper` | `--ui-muted` | Show a hint below a persistent label. |
| Valid | :user-valid | `--success-tint` | `--success` | Show a tick and a confirmation after input. |
| Invalid | :user-invalid, [aria-invalid="true"] | `--danger-tint` | `--danger` | Name the issue and explain how to fix it. |
| Loading | [aria-busy="true"] | `--ui-rest` | `--ui-strong` | Keep the label and announce progress. |
| Empty | [data-state="empty"] | `--ui-rest` | `--ui-muted` | Explain what is missing and offer a next step. |
| Info | [data-state="info"] | `--info-tint` | `--info` | Pair an information icon with context. |
| Success | [data-state="success"] | `--success-tint` | `--success` | Confirm the completed action with a tick. |
| Warning | [data-state="warning"] | `--warning-tint` | `--warning` | Explain the consequence before continuing. |
| Error | [data-state="error"] | `--danger-tint` | `--danger` | Use an alert icon, a reason and a recovery action. |

### Neutral grey states

| State | Selector | Surface | Foreground | Behavior |
| --- | --- | --- | --- | --- |
| Default | :enabled | `--neutral-rest` | `--neutral-ink` | A quiet surface keeps the label prominent. |
| Hover | :hover | `--neutral-hover` | `--neutral-ink` | Use on precise pointers. Keep the target still. |
| Pressed | :active | `--neutral-pressed` | `--neutral-ink` | Hold only while the pointer or key is down. |
| Focused | :focus-visible | `--paper` | `--neutral-ink` | Draw a two-pixel focus ring with a clear gap. |
| Focus within | :focus-within | `--neutral-rest` | `--neutral-ink` | Highlight the group while a child has focus. |
| Visited | :visited | `--paper` | `--neutral-muted` | Change link text only. Keep the underline. |
| Disabled | :disabled, [aria-disabled="true"] | `--neutral-disabled` | `--neutral-disabled-ink` | Block activation and suppress hover and press. |
| Preview | [data-preview] | `--neutral-preview` | `--neutral-ink` | Temporary selection, sometimes called pseudo-select. Keep the current choice until confirmed. |
| Selected | [aria-selected="true"], [aria-pressed="true"] | `--neutral-solid` | `--neutral-on-solid` | Keep the fill and check mark after release. |
| Selected hover | [aria-pressed="true"]:hover | `--neutral-selected-hover` | `--neutral-on-solid` | Keep selection visible while pointing. |
| Selected press | [aria-pressed="true"]:active | `--neutral-selected-pressed` | `--neutral-on-solid` | Shift the selected surface while pressing. |
| Current | [aria-current] | `--neutral-selected` | `--neutral-ink` | Mark the current page or chapter with a persistent indicator. |
| Expanded | [aria-expanded="true"] | `--neutral-selected` | `--neutral-ink` | Pair the open state with the visible panel. |
| Checked | :checked | `--neutral-solid` | `--neutral-on-solid` | Show a tick or a radio dot. |
| Mixed | :indeterminate, [aria-checked="mixed"] | `--neutral-solid` | `--neutral-on-solid` | Use a dash when only some items are checked. |
| Initial choice | :default | `--neutral-selected` | `--neutral-ink` | Identify the initial form option independently of its current value. |
| Text selection | ::selection | `--neutral-selection` | `--ink` | Keep selected text legible, including in code. |
| Dragging | [data-dragging] | `--neutral-lift` | `--neutral-ink` | Lift the carried row above its siblings. |
| Drop target | [data-drop-target] | `--neutral-preview` | `--neutral-ink` | Outline the destination with a dashed edge. |
| Editable | :read-write | `--paper` | `--neutral-ink` | Use a distinct border and a visible caret. |
| Read-only | :read-only | `--neutral-rest` | `--neutral-muted` | Allow reading and copying. Prevent edits. |
| Required | :required | `--paper` | `--neutral-ink` | Include the word required in the label. |
| Optional | :optional | `--paper` | `--neutral-muted` | Keep optional fields unmarked or label them optional. |
| Placeholder | :placeholder-shown | `--paper` | `--neutral-muted` | Show a hint below a persistent label. |
| Valid | :user-valid | `--neutral-success-tint` | `--neutral-ink` | Show a tick and a confirmation after input. |
| Invalid | :user-invalid, [aria-invalid="true"] | `--neutral-danger-tint` | `--neutral-ink` | Name the issue and explain how to fix it. |
| Loading | [aria-busy="true"] | `--neutral-rest` | `--neutral-ink` | Keep the label and announce progress. |
| Empty | [data-state="empty"] | `--neutral-rest` | `--neutral-muted` | Explain what is missing and offer a next step. |
| Info | [data-state="info"] | `--neutral-info-tint` | `--neutral-ink` | Pair an information icon with context. |
| Success | [data-state="success"] | `--neutral-success-tint` | `--neutral-ink` | Confirm the completed action with a tick. |
| Warning | [data-state="warning"] | `--neutral-warning-tint` | `--neutral-ink` | Explain the consequence before continuing. |
| Error | [data-state="error"] | `--neutral-danger-tint` | `--neutral-ink` | Use an alert icon, a reason and a recovery action. |

### Color roles

| CSS variable | Light | Dark | Source |
| --- | --- | --- | --- |
| `--paper` | `#ffffff` | `#1f1f21` | elevation.surface |
| `--paper-background` | `#ffffff` | `#1f1f21` | elevation.surface |
| `--surface-raised` | `#ffffff` | `#242528` | elevation.surface.raised |
| `--surface-overlay` | `#ffffff` | `#2b2c2f` | elevation.surface.overlay |
| `--surface-sunken` | `#f8f8f8` | `#18191a` | elevation.surface.sunken |
| `--headline` | `#292a2e` | `#cecfd2` | color.text |
| `--body-text` | `#292a2e` | `#cecfd2` | color.text |
| `--ink` | `#292a2e` | `#cecfd2` | color.text |
| `--muted-text` | `#505258` | `#a9abaf` | color.text.subtle |
| `--subtlest-text` | `#6b6e76` | `#96999e` | color.text.subtlest |
| `--inverse-text` | `#ffffff` | `#1f1f21` | color.text.inverse |
| `--accent` | `#292a2e` | `#cecfd2` | color.background.neutral.bold |
| `--accent-soft` | `#fff5e3` | `#3a2f1d` | Derived from --ill-accent |
| `--accent-soft-strong` | `#feecc7` | `#4d3c1a` | Derived from --ill-accent |
| `--focal` | `#1e1f21` | `#e2e3e4` | color.text.accent.gray.bolder |
| `--ill-line` | `#292a2e` | `#cecfd2` | color.icon |
| `--ill-tone1` | `#f0f1f2` | `#303134` | color.background.accent.gray.subtlest |
| `--ill-tone2` | `#dddee1` | `#3d3f43` | color.background.accent.gray.subtlest.hovered |
| `--ill-tone3` | `#b7b9be` | `#4b4d51` | color.background.accent.gray.subtlest.pressed |
| `--ill-hatch` | `#b7b9be` | `#63666b` | color.background.accent.gray.subtler.hovered |
| `--ill-ink50` | `#505258` | `#a9abaf` | color.icon.subtle |
| `--ill-guide` | `#b7b9be` | `#63666b` | color.background.accent.gray.subtler.hovered |
| `--ill-guide-dashed` | `#dddee1` | `#4b4d51` | color.background.accent.gray.subtler |
| `--ill-frame` | `#b7b9be` | `#4b4d51` | color.border.accent.gray.subtle |
| `--ill-fill` | `#dddee1` | `#3d3f43` | color.background.accent.gray.subtlest.hovered |
| `--ill-fill-alt` | `#f0f1f2` | `#303134` | color.background.accent.gray.subtlest |
| `--rule` | `#dddedd` | `#37373a` | color.border |
| `--rule-strong` | `#b7b9be` | `#4b4d51` | color.border.accent.gray.subtle |
| `--table-header` | `#f0f1f2` | `#2b2b2e` | color.background.neutral |
| `--chip-border` | `#dddedd` | `#37373a` | color.border |
| `--chip-text` | `#6b6e76` | `#96999e` | color.text.subtlest |
| `--chip-selected` | `#644d21` | `#e7b961` | Derived from --ill-accent |
| `--pill-border` | `#dddedd` | `#37373a` | color.border |
| `--pill-fill` | `#292a2e` | `#cecfd2` | color.background.neutral.bold |
| `--pill-fill-hover` | `#3b3d42` | `#bfc1c4` | color.background.neutral.bold.hovered |
| `--search-border` | `#8c8f97` | `#7e8188` | color.border.input |
| `--search-focus` | `#976b16` | `#f6ac19` | Derived from --ill-accent |
| `--meta-text` | `#6b6e76` | `#96999e` | color.text.subtlest |
| `--review-meta` | `#6b6e76` | `#96999e` | color.text.subtlest |
| `--heat0` | `#f0f1f2` | `#2b2b2e` | color.background.neutral |
| `--heat1` | `#b7b9be` | `#3d3f43` | color.background.accent.gray.subtlest.pressed → color.background.accent.gray.subtlest.hovered |
| `--heat2` | `#505258` | `#a9abaf` | color.background.accent.gray.bolder.hovered |
| `--heat3` | `#3b3d42` | `#bfc1c4` | color.background.accent.gray.bolder.pressed |
| `--heat4` | `#1e1f21` | `#e2e3e4` | color.text.accent.gray.bolder |
| `--link` | `#292a2e` | `#cecfd2` | color.text |
| `--link-pressed` | `#644d21` | `#e7b961` | Derived from --ill-accent |
| `--selected` | `#fee7ba` | `#523e19` | Derived from --ill-accent |
| `--accent-lime` | `#d3f1a7` | `#37471f` | color.background.accent.lime.subtler |
| `--accent-purple` | `#eed7fc` | `#48245d` | color.background.accent.purple.subtler |
| `--accent-saffron` | `#f5e989` | `#533f04` | color.background.accent.yellow.subtler |
| `--accent-orange` | `#fce4a6` | `#693200` | color.background.accent.orange.subtler |
| `--accent-navy` | `#123263` | `#cfe1fd` | color.text.accent.blue.bolder |
| `--accent-green` | `#baf3db` | `#164b35` | color.background.accent.green.subtler |
| `--accent-red` | `#ae2e24` | `#fd9891` | color.text.accent.red |
| `--collection-software` | `#cfe1fd` | `#123263` | color.background.accent.blue.subtler |
| `--collection-product` | `#c6edfb` | `#164555` | color.background.accent.teal.subtler |
| `--collection-service` | `#fdd0ec` | `#50253f` | color.background.accent.magenta.subtler |
| `--focus-ring` | `#976b16` | `#f6ac19` | Derived from --ill-accent |
| `--drop-target` | `#7d5c1c` | `#f3af2a` | Derived from --ill-accent |
| `--code-surface` | `#f0f1f2` | `#2b2b2e` | color.background.neutral |
| `--code-ink` | `#292a2e` | `#cecfd2` | color.text |
| `--code-inverse` | `#ffffff` | `#1f1f21` | color.text.inverse |
| `--syntax-keyword` | `#ae2e24` | `#fd9891` | color.text.code.keywords |
| `--syntax-identifier` | `#292a2e` | `#cecfd2` | color.text |
| `--syntax-string` | `#4c6b1f` | `#b3df72` | color.text.code.strings |
| `--syntax-comment` | `#505258` | `#a9abaf` | color.text.code.comments |
| `--syntax-literal` | `#7f5f01` | `#eed12b` | color.text.code.numbers |
| `--math-highlight` | `#fef7c8` | `#332e1b` | color.background.accent.yellow.subtlest |
| `--success` | `#4f5b1c` | `#aebc6d` | Derived from --ill-accent |
| `--success-tint` | `#f5f7e8` | `#2e311d` | Derived from --ill-accent |
| `--warning` | `#644d21` | `#e7b961` | Derived from --ill-accent |
| `--warning-tint` | `#feedcc` | `#47371b` | Derived from --ill-accent |
| `--danger` | `#7b321c` | `#e48a6d` | Derived from --ill-accent |
| `--danger-tint` | `#ffeee8` | `#3d231d` | Derived from --ill-accent |
| `--info` | `#544425` | `#e3bd74` | Derived from --ill-accent |
| `--info-tint` | `#fff8e9` | `#342c1e` | Derived from --ill-accent |
| `--diff-add-text` | `#216e4e` | `#7ee2b8` | color.text.accent.green |
| `--diff-del-text` | `#ae2e24` | `#fd9891` | color.text.accent.red |
| `--diff-add-tint` | `#dcfff1` | `#1c3329` | color.background.accent.green.subtlest |
| `--diff-del-tint` | `#ffeceb` | `#42221f` | color.background.accent.red.subtlest |
| `--ill-accent` | `#fca700` | `#fca700` | color.background.accent.orange.subtle → color.background.accent.orange.bolder |
| `--ill-accent-ink` | `#292a2e` | `#1f1f21` | color.text → color.text.inverse |
| `--ill-ray-r` | `#c9372c` | `#e2483d` | color.icon.accent.red |
| `--ill-ray-g` | `#22a06b` | `#2abb7f` | color.icon.accent.green |
| `--ill-ray-b` | `#357de8` | `#4688ec` | color.icon.accent.blue |
| `--ui-rest` | `#fffbf4` | `#2b261f` | Derived from --ill-accent |
| `--ui-ink` | `#34302c` | `#d0cdc8` | Derived from --ill-accent |
| `--ui-muted` | `#615b4f` | `#b1ab9e` | Derived from --ill-accent |
| `--ui-hover` | `#fff2d9` | `#3e321c` | Derived from --ill-accent |
| `--ui-pressed` | `#fee1a8` | `#5f4617` | Derived from --ill-accent |
| `--ui-preview` | `#feebc6` | `#4d3c1a` | Derived from --ill-accent |
| `--ui-strong` | `#644d21` | `#e7b961` | Derived from --ill-accent |
| `--ui-stroke` | `#8e6618` | `#f8aa11` | Derived from --ill-accent |
| `--ui-border` | `#e4d1aa` | `#64512d` | Derived from --ill-accent |
| `--ui-badge` | `#efe9dd` | `#3d362c` | Derived from --ill-accent |
| `--ui-lift` | `#fffdfa` | `#312d26` | Derived from --ill-accent |
| `--ui-visited` | `#655c4d` | `#b3ab9a` | Derived from --ill-accent |
| `--ui-disabled` | `#f4f2ef` | `#2d2b29` | Derived from --ill-accent |
| `--ui-disabled-ink` | `#676768` | `#9a9a9b` | Derived from --ill-accent |
| `--ui-selection` | `#fed482` | `#6a4d16` | Derived from --ill-accent |
| `--ui-selected-hover` | `#fcb529` | `#f5ad22` | Derived from --ill-accent |
| `--ui-selected-pressed` | `#e19706` | `#df9504` | Derived from --ill-accent |
| `--neutral-rest` | `#ffffff` | `#1f1f21` | Neutral paper and ink |
| `--neutral-ink` | `#292a2e` | `#cecfd2` | Neutral paper and ink |
| `--neutral-muted` | `#505258` | `#a9abaf` | Neutral paper and ink |
| `--neutral-border` | `#dddedd` | `#37373a` | Neutral paper and ink |
| `--neutral-hover` | `#f2f2f2` | `#2e2e30` | Neutral paper and ink |
| `--neutral-pressed` | `#dbdbdb` | `#3f3f41` | Neutral paper and ink |
| `--neutral-preview` | `#eaeaea` | `#343436` | Neutral paper and ink |
| `--neutral-selected` | `#e2e2e3` | `#39393c` | Neutral paper and ink |
| `--neutral-solid` | `#292a2e` | `#cecfd2` | Neutral paper and ink |
| `--neutral-on-solid` | `#ffffff` | `#1f1f21` | Neutral paper and ink |
| `--neutral-selected-hover` | `#414145` | `#bbbcbf` | Neutral paper and ink |
| `--neutral-selected-pressed` | `#545558` | `#abacaf` | Neutral paper and ink |
| `--neutral-focus` | `#505054` | `#afafb2` | Neutral paper and ink |
| `--neutral-disabled` | `#f5f5f6` | `#272729` | Neutral paper and ink |
| `--neutral-disabled-ink` | `#636466` | `#9f9fa2` | Neutral paper and ink |
| `--neutral-selection` | `#cccccd` | `#49494b` | Neutral paper and ink |
| `--neutral-lift` | `#ffffff` | `#242528` | Neutral paper and ink |
| `--neutral-success-tint` | `#f0f0f0` | `#2b2b2d` | Neutral paper and ink |
| `--neutral-warning-tint` | `#e5e5e6` | `#343436` | Neutral paper and ink |
| `--neutral-danger-tint` | `#ddddde` | `#3b3b3d` | Neutral paper and ink |
| `--neutral-info-tint` | `#f4f4f5` | `#28282a` | Neutral paper and ink |

### Type styles

| Role | Family | Size | Weight | Leading | Tracking |
| --- | --- | --- | --- | --- | --- |
| Opening title | Geist | clamp(36px, 3.5vw, 52px) | 400 | 1.04 | -0.055em |
| Chapter title | Geist | clamp(27px, 2.6vw, 36px) | 400 | 1.16 | -0.035em |
| Opening summary | Geist | 18px | 400 | 1.65 | Normal |
| Chapter summary | Geist | 17px | 400 | 1.75 | Normal |
| Explanation | Geist | 14px | 400 | 1.8 | Normal |
| Smart Link | Geist | 14px | 400 | 20px | Normal |
| Sources and preview title | Geist | 13px | 550 | 18px | Normal |
| Reading hint | Geist | 12px | 400 | 1.65 | Normal |
| Tooltip | Geist | 12px | 400 | 16px | Normal |
| Chapter count | Geist | 12px | 400 | 1.5 | Normal |
| Tile number (compact) | Geist Mono | 17px | 400 | 1.22 | Normal |
| Tile number (large) | Geist Mono | 24px | 300 | 1.22 | Normal |
| Slide caption | Geist | 11px | 400 | 16px | Normal |
| Video timestamp | Geist Mono | 10px | 400 | 1.4 | Normal |
| Code header | Geist Mono | 11px | 400 | 1.4 | Normal |
| Code excerpt | Geist Mono | 12px | 400 | 1.7 | Normal |
| Diagram page | Geist | 17px | 400 | 23px | Normal |
| Diagram title | Geist | 36px | 500 | 1.4 | Normal |
| Diagram source | Geist | 13px | 400 | 1.4 | Normal |
| Gallery title | Geist | 36px | 500 | 1.2 | Normal |
| Gallery section | Geist | 15px | 600 | 32px | Normal |
| Gallery description | Geist | 15px | 400 | 1.5 | Normal |
| Gallery metadata | Geist Mono | 12px | 400 | 1.4 | Normal |
| Butter cover kicker (example) | Geist | 16px | 460 | 24px | Normal |
| Butter cover title (example) | Geist | 64px | 400 | 64px | -0.046em |
| Butter cover prose (example) | Geist | 18px | 460 | 28px | Normal |
| Butter index heading (example) | Geist | 16px | 400 | 24px | Normal |
| Butter index link (example) | Geist | 15px | 420 | 20px | Normal |
| Butter decimal folio (example) | Geist | 15px | 420 | 20px | Normal |

### Code highlighting

| Variable | Value |
| --- | --- |
| `--code-accent` | color-mix(in srgb, var(--ill-accent) 50%, var(--ink)) |
| `--code-mark-accent` | color-mix(in srgb, var(--ill-accent) 40%, var(--ink)) |
| `--sh-identifier` | var(--ink) |
| `--sh-keyword` | var(--code-accent) |
| `--sh-jsxliterals` | var(--code-accent) |
| `--sh-class` | var(--ink) |
| `--sh-entity` | var(--ink) |
| `--sh-property` | var(--body-text) |
| `--sh-string` | var(--muted-text) |
| `--sh-space` | var(--ink) |
| `--sh-sign` | var(--subtlest-text) |
| `--sh-comment` | var(--subtlest-text) |
| `--code-highlight` | color-mix(in oklab, var(--ill-accent) 14%, transparent) |

### Stroke, radius and spacing

| Property | Value | Where to use it |
| --- | --- | --- |
| Stroke | 0.65px | Isometric edges in thumbnails, independent of scale |
| Stroke | 1px | Rules, chapter ticks, Smart Link borders and inset image edges |
| Stroke | 2px | Focus outline, current slide ring and Video playhead |
| Stroke | 2.5px | Highlighted chart marks and series lines |
| Stroke | 4.5px | Ink casing behind an active chart line or cell |
| Radius | 2px | Gallery link focus edge |
| Radius | 4px | Smart Links and compact controls |
| Radius | 6px | Tooltips and slide images |
| Radius | 8px | Floating preview image and chart tooltip |
| Radius | 10px | Slide button around its image and caption |
| Radius | 12px | Code card |
| Radius | 14px | Main figure, chapter preview, chapter index and Share menu |
| Radius | 24px | Shared pill buttons |
| Radius | 50% | Circular mode, theme and share buttons |
| Radius | 9999px | Round chart keys |
| Spacing increments | 2px · 4px · 6px | Use any multiple of the chosen increment for gaps, padding, margins and insets. Five steps give 10px, 20px or 30px. Round fluid values to the chosen increment. |
| Spacing | 4–6px | Smart Link contents, slide inset and caption gap |
| Spacing | 8px | Padding on all sides of the chapter preview, chapter index and Share menu |
| Spacing | 10px | Page and Video preview artwork padding and caption gap |
| Spacing | 12–16px | Preview offset, link spacing and desktop figure inset |
| Spacing | 18–22px | Desktop figure padding and text rhythm |
| Layout | 44px | Minimum toolbar target. Centre the 15px glyph inside it. |
| Layout | 540px | Maximum width of desktop reading copy |
| Layout | 760px | Compact controls at or below this width |
| Layout | 1024px | Place the figure beside the reading column from this width |
| Layout | 1560px | Maximum story width |

### Effects

| Effect | Treatment | Application |
| --- | --- | --- |
| Paper | Flat | No shadow on the page or gallery. Use space to group related items. |
| Figure | 1px ring | 7% ink on the raised surface. Remove the frame on narrow screens. |
| Thumbnail | 8:5 inset | 4% ink on paper with a 9% ink inner edge. Use 76% drawing opacity when idle. |
| Preview | Two shadows | 0 2px 5px and 0 10px 28px. Use 12% black in light mode and 32% in dark. |
| Keyboard focus | 2px outline | Use the contrast-adjusted --focus-ring in both themes. Leave a gap between the outline and the control. |
| Illustration edges | Neutral mix | Mix --ill-line into paper at 60% for edges and 38% for creases. |
| Tooltip | 8px travel | Keep the pointer target still. See Component motion recipes for timing and input behavior. |
| Chart series | Opacity | Mute a series to 18% and its inactive legend button to 55%. See Component motion recipes for pointer feedback. |
| Chapter picker shadow | `--shadow-preview` | Match the chapter preview in both themes without adding a border. |
| Chapter rail | Proximity | Centre the tick group on the viewport. Grow nearby marks up to 32px without moving hit targets. |
| Chapter index | Expand and fade | Grow leftward from the centre of the right edge. Keyboard and reduced-motion navigation settle immediately. |
| Reduced motion | Settled pose | Skip interpolation, blur, stagger and automatic playback. Retain manual navigation. |

### Motion tokens

| CSS variable | Value | Purpose |
| --- | --- | --- |
| `--vpk-ui-out` | cubic-bezier(0.23, 1, 0.32, 1) | UI entrance and exit curve |
| `--vpk-ui-move` | cubic-bezier(0.77, 0, 0.175, 1) | In-place movement curve |
| `--vpk-dur-fast` | 140ms | Small feedback and docnav arc |
| `--vpk-dur-slide-out` | 120ms | Surface exit |
| `--vpk-dur-pop` | 150ms | Tooltip and preview |
| `--vpk-dur-menu` | 180ms | Menu and chapter list entrance |
| `--vpk-dur-switch` | 200ms | Step figure crossfade and model mode switch |
| `--vpk-dur-chapter` | 240ms | Continuous chapter seek |
| `--vpk-dur-press` | 100ms | Press acknowledgement |
| `--vpk-dur-release` | 140ms | Press release |
| `--vpk-dur-hover` | 100ms | Hover color and opacity, with ease |
| `--vpk-dur-panel` | 200ms | Lightbox entrance |
| `--ease-out` | cubic-bezier(0.16,1,0.3,1) | Authored artwork entrance curve |
| `--ease-in-out` | cubic-bezier(0.65,0,0.35,1) | Authored artwork movement curve |
| `--vpk-dur-enter` | 140ms | Illustrative text and chart reveal |
| `--vpk-stagger` | 20ms | Illustrative stagger per item, capped at five for document text |
| `--vpk-chart-draw-duration` | 640ms | Chart line draw |
| `--vpk-chart-grow-duration` | 520ms | Chart bar growth |
| `--vpk-chart-pulse-duration` | 900ms | Single focal pulse |
| `--vpk-enter-y` | 8px | Illustrative text entrance distance |
| `--vpk-enter-blur` | 2px | Optional text focus entrance, never on figures |

### Component motion recipes

| Component | Duration / delay | Curve | Properties / distance | Owner / input | Keyboard / reduced motion |
| --- | --- | --- | --- | --- | --- |
| Press / release | `--vpk-dur-press · 100ms / --vpk-dur-release · 140ms` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Scale 1 → .97 → 1, glyph or decorative child only | shared.mjs, pointer press | Keyboard immediate, reduced motion keeps color |
| Hover / search | `--vpk-dur-hover · 100ms` | ease | Color / opacity only, search filtering is immediate | shared.mjs, chart-css.mjs, gallery, fine pointer | Keys and reduced motion immediate |
| Tooltip | `--vpk-dur-pop · 150ms in / --vpk-dur-slide-out · 120ms out` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Opacity + 8px from trigger, zero opening delay | story-timeline.css, pointer hover | Focus immediate, next tooltip skips animation within 120ms |
| Share menu | `--vpk-dur-menu · 180ms in / --vpk-dur-slide-out · 120ms out` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Opacity + scale .97 → 1, bottom right origin wide and top right compact | story-actions.css, pointer / touch | Keys immediate, reduced motion opacity only over 120ms, click or tap to toggle |
| Chapter preview | `--vpk-dur-pop · 150ms in / --vpk-dur-slide-out · 120ms out` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Page translateX 4px + scale .97 from right center, Video ±4px Y from center bottom / top | story-timeline.css, hover | Focus, scrubbing and reduced motion immediate |
| Chapter picker | `--vpk-dur-menu · 180ms in / --vpk-dur-slide-out · 120ms out` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Keep the right edge beside the grid button. Fade and scale together from 94% to full size, then reverse on close. | story-timeline.css #story-chapters, grid button beneath the vertical ruler | Keyboard and reduced motion settle immediately. Escape returns focus to the grid button. |
| Butter index links | `--vpk-dur-switch · 200ms` | ease-in | Underline the title on hover. Keep the number and text stationary. | Butter opening.css, fine pointer | Focus and reduced motion are immediate. |
| Step figure switch | `--vpk-dur-switch · 200ms` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Opacity crossfade, no positional travel | story-player.js, story-figures.js, pointer chapter jump | Keys, filtering and reduced motion immediate |
| Continuous chapter seek | `--vpk-dur-chapter · 240ms` | `--vpk-ui-move · cubic-bezier(0.77, 0, 0.175, 1)` | Interpolate the model playhead from its displayed pose | story-player.js, pointer chapter jump | Keys and reduced motion seek directly |
| Reading mode bridge | `--vpk-dur-pop · 150ms` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Incoming preview opacity + translateY 4px → 0 | story-layout.js, pointer mode change | Keys and reduced motion immediate |
| Lightbox | `--vpk-dur-panel · 200ms in / --vpk-dur-fast · 140ms out` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Opacity + scale .97 → 1 | inject-enhancements.mjs, pointer open / close | Keys and reduced motion immediate |
| Docnav arc | `--vpk-dur-fast · 140ms` | `--vpk-ui-move · cubic-bezier(0.77, 0, 0.175, 1)` | Stroke dash offset to selected section, scroll jump is immediate | docnav.mjs, pointer navigation | Keys and reduced motion immediate |
| Disclosure / search | `--vpk-dur-fast · 140ms` | `--vpk-ui-out · cubic-bezier(0.23, 1, 0.32, 1)` | Chevron only, tables and filter results stay still | foundation-gallery.css, pointer / touch | Keys and reduced motion immediate |
| Mode schematic | `--vpk-dur-switch · 200ms` | `--vpk-ui-move · cubic-bezier(0.77, 0, 0.175, 1)` | Transform + opacity on internal shapes, fixed 158px frame | foundation-gallery.css, pointer / touch | Keys and reduced motion immediate, reverse from current pose |
| Swatch copy | `--vpk-dur-hover · 100ms` | ease | Color confirmation, status includes copied variable | foundation-gallery.mjs, click / tap / keys | Keyboard and reduced motion immediate, clipboard fallback remains selectable |
| Chart draw / grow / pulse | `--vpk-chart-draw-duration · 640ms / --vpk-chart-grow-duration · 520ms / --vpk-chart-pulse-duration · 900ms` | `--ease-out draw/grow, --ease-in-out pulse` | Stroke dash / scaleY 0 → 1 / opacity pulse, 20ms stagger | chart-css.mjs, authored entrance | Reduced motion shows settled values, keyboard state changes immediate |
| Illustrative text entrance | `--vpk-dur-enter · 140ms + --vpk-stagger · 20ms` | `--ease-out · cubic-bezier(0.16,1,0.3,1)` | `--vpk-enter-y · 8px → 0, opacity, optional --vpk-enter-blur · 2px → 0 separately` | shared.mjs, document/view entry 0% → 40% | Reduced motion fades at 140ms without travel, blur or stagger |

### Dynamic chapter rail

| Recipe | Parameters | Behavior | Owner / input | Accessibility / rest |
| --- | --- | --- | --- | --- |
| Rail spring | stiffness 260 · damping 22 · mass .55 | Dynamic, velocity-preserving spring, no fixed duration | story/timeline-motion.mjs advance(), fine pointer | Reduced motion and keyboard skip proximity |
| Spring integration | .05s frame cap · 1/240s slices | Rest at position error ≤.001 and velocity ≤.01 | story/timeline-motion.mjs advance() | No idle frame loop after settling |
| Proximity field | 20px engagement + 26px approach, 8px right inset | Smoothstep amount, magnetic axis normalization strength 3 | story/timeline-motion.mjs target() | Pointer only, hit regions remain still |
| Tick response | 32px peak · 14px default base · 16px spread | Radius clamp(height × .14, 56, 100), falloff power 1.5, Gaussian divisor .65, 4px halo | story/timeline-motion.mjs pose() | Active opacity 1, idle .46 + .4 × engagement × glow |

### Isometric entrance and rest

| Constant | Value | Purpose | Owner | Reduced motion |
| --- | --- | --- | --- | --- |
| ISO continuous spring | k 100, c 18, m 1, eps 0.01, 240Hz substeps | Dynamic clock for continuous input, preserves velocity when retargeted | iso/runtime.mjs spring() / stepS() | Reduced motion goes straight to target |
| ISO discrete tween | 700ms | EASE_LIFT cubic-bezier(.32, .72, 0, 1), retargets from current value | iso/runtime.mjs tween() / tset() | Reduced motion goes straight to target |
| ISO selection | 180ms, 10ms per rank delay | Selection tween and distance-based neighbor stagger | iso/runtime.mjs SELECT_MS / selectDelay() | Reduced motion skips tween and stagger |
| ISO drift / bob curve | cubic-bezier(.37, 0, .63, 1) | Authored sine-like oscillation, independent from UI curves | iso/runtime-css.mjs SINE | Pause offscreen and under reduced motion |
| ENTRY.PART_MS | 700ms | Layer drop, authored ease-out | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| ENTRY.STAGGER_MS | 180ms | Gap between starts, drops overlap | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| ENTRY.DROP_Z | 30 world units | Drop height, not screen pixels | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| ENTRY.ACCENT_HOLD_MS | 180ms | Accent dwell before neutral handoff | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| ENTRY.HANDOFF_MS | 300ms | Accent fades to neutral | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| ENTRY.TITLE_FADE_MS | 400ms | 3D tour title grey → ink | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| ENTRY.STEP_CAMERA_MS | 600ms | 3D camera frames the new step | iso/accent.mjs → SVG and 3D engines | Manual playback only under reduced motion, settled pose |
| REST_MOTION.IDLE_RESUME_MS | 3000ms | Idle dwell timer after last input, not an animation | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.BOB_PX | 2px | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.BOB_PERIOD_MS | 2500ms | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.DRIFT_PX | 1.5px | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.DRIFT_X_MS | 8000ms | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.DRIFT_Y_MS | 11000ms | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.SWAY_DEG | 1.5deg | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |
| REST_MOTION.SWAY_PERIOD_MS | 8000ms | Authored idle movement / period, any input stops it immediately | iso/accent.mjs → SVG drift / bob and 3D sway | Pause offscreen and under reduced motion |

### Authored cover and media examples

| Example | Clock / timing | Curve / sequence | Visible change | Scope |
| --- | --- | --- | --- | --- |
| Butter opening overview (example) | 16s shared art period | `--ease-in-out movement, --ease-out highlight / connector` | Four staggered tiles: reorder, hover, nest, undo, pause offscreen, reduced motion settled | artifacts/vpk-html/butter-list-drag/_figures/opening.css, reference only, no library dependency |
| Reorder tile | 0 / .4 / .8 / 1.2 / 1.6 / 2 / 2.6 / 3.6 / 16s | bo-carry / bo-slide | Carry (0,0) → (0,−24) → (72,−60) → (72,−36), neighbors start at 1.2s and hold (−36,18) at 2–2.6s, return by 3.6s | Offsets are SVG units, .4–3.6s active window |
| Hover tile | 4.4 / 4.8 / 5.2 / 5.6 / 6.6 / 7.6s | bo-hover / bo-highlight | Hand (21,13) → (−3,−2) at 5.2–6.6s, highlight .15 → 1 at 5.6–6.6s | 4.4–7.6s active window |
| Nest tile | 8.4 / 9.2 / 10 / 10.6 / 11.6s | bo-drop / bo-flow | Join via (−12,−46), land at 10s, connector dash offset 171 → 0 at 10–10.6s | 8.4–11.6s active window |
| Undo tile | 12.4 / 12.56 / 12.8 / 12.96 / 13.2 / 13.36 / 13.6 / 13.76s | bo-command / bo-z | Keys translateY 12px, Z starts .16s later, both return before next period | 12.4–13.76s active window, seamless reset |
| Butter dialog (example) | 240ms enter / 140ms exit | `--vpk-ui-out` | Opacity + scale .97 → 1, centered origin, keyboard and reduced motion immediate | Butter local dialog, component transition independent from cover loop |
| Butter narrative (example) | 39s media, chapter marks 0 / 14 / 24 / 32s | Media clock, not UI easing | Independent chapter loops 4.3–13.55s / 11.95–21.8s / 21.7–29.7s / 31–38.5s | A recording may back independent loops, before/after stay synchronized |

### Delays and timeouts

| Clock | Time | Purpose | Owner |
| --- | --- | --- | --- |
| ISO live announcement | 1500ms | Clears the committed live message so it does not remain in copied content | iso/runtime.mjs LIVE_CLEAR_MS |
| Tooltip continuity | 120ms | Dwell window for the next tooltip to appear instantly | story-timeline.js |
| Copy confirmation | 3200ms | Status lifetime, does not delay input or animate the interface | foundation-gallery.mjs |
| Chart resize | 150ms | Debounce before rebuilding hit geometry after a scale change >10% | chart-runtime.mjs |
| Scroll context | 1000ms | Context refresh timeout, not a scroll animation | story-timeline.js |
| ISO idle resume | 3000ms | Dwell after input before idle art resumes | iso/accent.mjs |

### Components and variants

| Component | Variants | Behavior |
| --- | --- | --- |
| Reading modes | Page · Slides · Video | Scroll with a pinned figure, present a chapter at a time or scrub a timeline. Only --twitter adds X Threads. |
| Opening | Title · summary · overview | Lead with the question. Equal-sized bento tiles can preview each chapter. |
| Chapter | Count · title · summary · body | Show the two-digit index and total. Keep playback time off the heading. |
| Mode button | Idle · hover · current · focus | Use --neutral-muted at rest and --neutral-ink on --neutral-hover under the pointer. Mark the current mode with aria-pressed and --neutral-on-solid on --neutral-solid. Keep the icon color on --neutral-selected-hover and --neutral-selected-pressed. |
| Theme | System · light · dark | Keep one switch across modes. On wide screens it sits at bottom right, and on compact screens it joins the toolbar. |
| Share | Download HTML · Generate MP4 | Click, tap or use the keyboard. HTML requires HTTP(S). MP4 requires a rendered film or a Video exporter. |
| Sources | Opening · per chapter | List Smart Links below Sources. Preserve provider icons, timestamps and revisions. |
| Link metadata | Loom · Bitbucket · other | Use a timestamp for a video moment, a short revision for a source file and a link glyph for an unknown provider. |
| Smart Link | Rest · hover · keyboard | Keep provider colors. Use --neutral-rest and --neutral-border at rest, --neutral-hover and an ink edge on hover, --neutral-pressed on press and --neutral-focus on keyboard focus. |
| Chapter preview | Hover · focus · scrub | Show a numbered title and one still. Allow up to 272px in Page and Video. |
| Chapter index | Closed · open · current | Centre the index beside the grid button below the vertical ticks. Fit the content up to 380px wide. Scroll long lists inside the panel. Use --selected for the current chapter, --ui-hover on hover and --ui-pressed on press. |
| Butter cover | Page · Slides | Follow the question with a 2×2 illustration grid, the description and two ruled chapter groups. Use 32px rows with right-aligned decimal numbers. The index ends the cover. |
| Status badges | Butter List | Use --neutral-rest with --neutral-muted for Backlog and To do. Use --neutral-pressed with --neutral-ink for Planning and In review. Reserve the warm tint for the drop target and selected row. |
| Butter List rows | Before · After | Use --ill-tone1 for resting rows and restore it after Undo. Use --ui-hover on hover and --ui-lift while dragging. Keep badges and icons grey. The dragged task icon turns orange from pickup to release, including the destination preview. |
| Inset quotation | Quotation · testimonial | Set the quote in upright Geist Mono beside an orange rule. End the rule before the attribution. Align the author, source and timestamp with the surrounding paragraph in 12/16 Geist Sans Medium. Link to the exact moment when available. Underline the full attribution only on hover and keep its text color unchanged. |
| Slides | Idle · preview · current | Use 120px items or 96px on compact screens. Leave 6px around each caption, including the gap below the image. Use --neutral-hover on hover and --neutral-preview for a pending choice. Use --ui-strong on --selected and keep the 2px orange ring on the current slide. |
| Timeline | Vertical · horizontal | Page has one tick per chapter. Video uses five-second stamps and a moving playhead. |
| Playback | Play · pause · replay · fullscreen | Keep one shared clock for continuous scenes. Give independent demonstrations their own progress. Use --neutral-solid with --neutral-on-solid on play and pause. Keep the progress fill neutral and the thumb and playhead orange. |
| Artwork | Static · live · time-driven | Use still illustrations, inspectable charts and diagrams, or a hero driven by the playhead. |
| Data marks | Rest · pointed · muted | Pair color with labels, geometry or markers. Expose values on focus as well as hover. |
| Code | Source · highlighted · diff | Keep identifiers legible. Pair addition and deletion tints with explicit signs. |
| Gallery | Examples · illustrations · diagrams · charts | Use one link per asset. Group illustrations by purpose regardless of drawing engine. |
| Color swatch | Light · dark · copied | Show the active theme value and copy the CSS variable on activation. Keep the variable readable if clipboard access is unavailable. |
| Reference table | Collapsed · expanded · filtered | Expand the table to compare values. On small screens show field labels alongside each value. |
| Open chapter detail | Expanded · collapsed | Keep the explanation with its heading. Expose How it works when a compact view folds the body. |
| Tooltip | Pointer · keyboard · dismissed | Use the accessible button label as the hint. Close on Escape without moving the target. |
| Figure options | Current · available | Offer variants only when the source has multiple views of the same scene. Keep the current time on selection. |
| Chart viewport | Fits · start · middle · end | Keep the text legible. A narrow chart scrolls within its own named region and indicates which way to move. |
| Gallery index | Rest · hover · current group | One ruled index of the library. The reading rail follows the scroll; a tick, preview or chapter choice moves to its group. Foundations links back to it from its kicker. |
| Motion sampler | Ready · playing · paused · replay | Choose a recipe, compare both specimens and scrub to inspect a shared frame. |
| Template chooser | Selected · available | Match the input fields to the evidence. Show a live example and a complete JSON starter for every choice. |
| Copy template | Whole story · chapter · manual copy | Copy a complete input or append a chapter to steps. If clipboard access fails, select the same JSON for manual copying. |
| Print | Chapter stills | Pair each chapter with its settled image. Omit interactive controls. |

### Reader icons

| Action | Glyph | Where it appears |
| --- | --- | --- |
| Page | page | View mode |
| Slides | screen | View mode |
| Video | video | View mode |
| Theme | theme | Reading tools |
| Share | share | Reading tools |
| Chapters | grid | Below the vertical chapter ticks |
| Download HTML | download | Share menu |
| Generate MP4 | video | Share menu when a video is available |
| Source | link-external | Smart Link without a provider logo |
| Previous | arrow-up | Player |
| Next | arrow-down | Player |
| Play | video-play | Player |
| Pause | video-pause | Player |
| Replay | retry | Player |
| Fullscreen | fullscreen-enter | Player |
| Exit fullscreen | fullscreen-exit | Player |

### Story patterns

| Pattern | Content slots | Composition |
| --- | --- | --- |
| Opening | title · description · eyebrow · readingHint | Ask the reader’s question, describe the outcome and give one way to inspect it. Add a story source below the introduction. |
| Overview grid | One illustration and short title per chapter | For a custom cover, use equal tile dimensions, consistent insets and one clear subject per tile. Keep controls with the comparison. |
| Chapter | steps[] → title · description · body | State one finding, point to its visual evidence and give enough context for the chapter to work alone. The reader adds its number. |
| Step figure | steps[].figure → values, decision or asset | Use the matching drawing for each chapter. Omit figure on a later step to keep the previous drawing in view. |
| Source link | sourcesHref · sourcesLabel · sourcesDetail | Cite the whole story under the opening. On a chapter, use href, source and sourceDetail below the chapter. |
| Key points | suggestedSteps · updates[] → text · author · date · source · href | Under the opening or a chapter, list what the reader does next and the decisions or updates that changed the work. Link each update to its evidence. Gather candidates from the Teamwork Graph when it is available. |
| Evidence in code | steps[].excerpt → code · lang · file · start · mark | Keep the snippet with its explanation. Mark specific source lines and let the reader scroll long lines. |
| Reading order | steps[].id · steps[].time | The JSON builder assigns stable positions four seconds apart. Supply every time to set a different rhythm. Use explicit IDs for links that must survive reordering. |
| Shared scene | buildStory() → hero · player | When one move leads into the next, keep one clock. Use a hero module for the continuous scene and its settled frames. |
| Independent clips | buildStory() → hero · player · scripts | Give each comparison its own position. Align Before and After on one slider per chapter. Pause a hidden clip and return to its last position. |
| Reading controls | Generated by the story shell and player | The reader supplies Page, Slides and Video, previews, the chapter index, theme and available sharing actions. Keep them out of the authored figure. |
| Print and reduced motion | Settled drawing at each step time | Keep labels and the outcome visible without pointer input or playback. Check the page at phone width and with browser print preview. |

### Chapter templates

| Starter | Input | Use when |
| --- | --- | --- |
| comparison | figure.values → [label, before, after] · unit · optional focus | Compare the same measure twice. The circle marks the starting value and the square marks the result. |
| bars | figure.values → [label, value] · unit · optional focus | Compare categories on one scale. Name the unit and choose a focal row only when it supports the claim. |
| decision | figure.decision → input · question · yes · no | Trace one question to two outcomes. Keep the four labels short enough to fit their nodes. |
| illustration | figure.asset → illustrations/… · label | Show parts, layers or spatial relationships. Pick a library drawing whose labels match the subject. |
| diagram | figure.asset → diagrams/… · label | Explain a system with an existing drawing. Check every label and relationship against the source. |
| code | excerpt → code · lang · file · optional start and mark | Show the implementation behind a step. Add an excerpt to any figure and mark the lines that matter. |

### Shared variables and aliases

| Variable | Value |
| --- | --- |
| `--shadow` | none |
| `--font-display` | "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif |
| `--font-body` | "Geist", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif |
| `--font-mono` | "Geist Mono", ui-monospace, "SFMono-Regular", Consolas, monospace |
| `--font-numeric` | "Geist Mono Numeric", "Geist Mono", ui-monospace, "SFMono-Regular", Consolas, monospace |
| `--font-sans` | var(--font-body) |
| `--brand` | var(--accent) |
| `--primary` | var(--accent) |
| `--accent-primary` | var(--accent) |
| `--collection-accent-software` | var(--collection-software) |
| `--collection-accent-product` | var(--collection-product) |
| `--collection-accent-service` | var(--collection-service) |
| `--paper-rule` | var(--rule) |
| `--page-max-width` | 210mm |
| `--page-pad-x` | 22mm |
| `--page-pad-y` | 20mm |
| `--page-pad-x-compact` | round(nearest, clamp(18px, 5vw, 32px), var(--space-2)) |
| `--page-pad-y-compact` | round(nearest, clamp(24px, 6vw, 40px), var(--space-2)) |
| `--ill-accent-edge` | color-mix(in srgb, var(--ill-accent) 55%, var(--ill-line)) |
| `--ill-accent-side` | color-mix(in srgb, var(--ill-accent) 70%, var(--ill-line)) |
| `--ill-accent-near` | color-mix(in srgb, var(--ill-accent) 62%, var(--surface-raised)) |
| `--ill-detail-ink` | color-mix(in oklab, var(--ill-accent) 50%, var(--ill-accent-ink)) |
| `--ill-detail-line` | color-mix(in oklab, var(--ill-accent) 55%, var(--ill-accent-ink)) |
| `--ill-detail-faint` | color-mix(in oklab, var(--ill-accent) 75%, var(--ill-accent-ink)) |
| `--ill-detail-panel` | color-mix(in oklab, var(--ill-accent) 82%, var(--paper)) · [data-theme="dark"] → color-mix(in oklab, var(--ill-accent) 78%, var(--ink)) |
| `--ill-detail-paper` | color-mix(in oklab, var(--ill-accent) 62%, var(--paper)) · [data-theme="dark"] → color-mix(in oklab, var(--ill-accent) 62%, var(--ink)) |
| `--ill-grid` | color-mix(in srgb, var(--ink) 8%, var(--paper)) |
| `--ill-grid-major` | color-mix(in srgb, var(--ink) 15%, var(--paper)) |
| `--ill-wire` | color-mix(in srgb, var(--ink) 21%, var(--paper)) |
| `--ill-wire-strong` | color-mix(in srgb, var(--ink) 24%, var(--paper)) |
| `--ill-tile` | var(--ui-rest) |
| `--ill-lift` | color-mix(in srgb, var(--ink) 10%, var(--paper)) |
| `--rule-subtle` | color-mix(in srgb, var(--ink) 10%, transparent) |
| `--track-muted` | color-mix(in srgb, var(--ink) 17%, transparent) |
| `--index-ink` | var(--neutral-ink) |
| `--space-diagram` | round(nearest, clamp(2rem, 4vw, 4rem), var(--space-2)) |
| `--width-diagram` | 1080px |
| `--width-chart-min` | 560px |
| `--space-print` | 18mm |
| `--hairline-plate` | var(--surface-raised) · [data-theme="dark"] → var(--ill-tone2) |
| `--hairline-hi` | var(--ill-accent-edge) · [data-theme="dark"] → var(--ill-accent) |
| `--hairline-edge` | var(--ill-edge) |
| `--hairline-mid` | var(--ill-edge) |
| `--hairline-lo` | var(--ill-crease) |
| `--hairline-stroke` | var(--stroke-rule) |
| `--hairline-transition` | 260ms cubic-bezier(0.5,0,0.1,1) |
| `--ill-dot-off` | color-mix(in srgb, var(--ill-line) 25%, var(--paper)) |
| `--ill-mid-face` | color-mix(in srgb, var(--surface-raised) 50%, var(--ill-tone3)) · [data-theme="dark"] → color-mix(in srgb, var(--ill-tone2) 50%, var(--ill-tone1)) |
| `--ill-mid-accent` | color-mix(in srgb, var(--ill-accent) 50%, var(--ill-accent-side)) |
| `--ill-faint` | color-mix(in srgb, var(--ill-line) 20%, var(--paper)) |
| `--ill-gl-face` | var(--surface-raised) · [data-theme="dark"] → var(--ill-tone1) |
| `--ill-gl-top` | var(--surface-raised) · [data-theme="dark"] → var(--ill-tone2) |
| `--ill-gl-shade-0` | var(--ill-tone2) · [data-theme="dark"] → var(--surface-raised) |
| `--ill-gl-shade-1` | color-mix(in srgb, var(--ill-tone2) 50%, var(--ill-tone1)) · [data-theme="dark"] → var(--anatomy-shade-1) |
| `--ill-gl-shade-2` | var(--ill-tone1) · [data-theme="dark"] → var(--ill-night-far) |
| `--ill-gl-shade-3` | var(--ill-night-far) · [data-theme="dark"] → var(--ill-tone1) |
| `--ill-gl-lit-shade` | var(--ill-accent-near) · [data-theme="dark"] → var(--ill-night-face) |
| `--ill-edge` | color-mix(in srgb, var(--ill-line) 60%, var(--paper)) |
| `--ill-crease` | color-mix(in srgb, var(--ill-line) 38%, var(--paper)) |
| `--ill-caption` | color-mix(in srgb, var(--muted-text) 80%, var(--ink)) |
| `--ill-shadow-accent` | color-mix(in srgb, var(--ill-accent) 85%, var(--ill-line)) |
| `--ill-shadow-top` | color-mix(in srgb, var(--ill-line) 12%, var(--surface-raised)) |
| `--mask-paper` | color-mix(in srgb, var(--paper-background) 46%, transparent) |
| `--scrim-lightbox` | color-mix(in srgb, var(--ink) 72%, transparent) |
| `--stroke-guide` | 0.5px |
| `--stroke-figure` | 0.6px |
| `--stroke-thumbnail` | 0.65px |
| `--stroke-rule` | 1px |
| `--stroke-connector` | 1.5px |
| `--stroke-focus` | 2px |
| `--stroke-series` | 2.5px |
| `--stroke-casing` | 4.5px |
| `--stroke-hit` | 14px |
| `--stroke-detail` | 1.1px |
| `--stroke-ring` | 1.2px |
| `--stroke-fine` | 1.35px |
| `--stroke-glyph` | 1.4px |
| `--stroke-field` | 1.6px |
| `--stroke-cursor` | 1.8px |
| `--stroke-emphasis` | 2.4px |
| `--stroke-sample` | 3px |
| `--stroke-halo` | 4px |
| `--stroke-quote` | 4px |
| `--stroke-arc` | 1.3px |
| `--stroke-medium` | 1.7px |
| `--stroke-heavy` | 1.9px |
| `--size-micro` | 10px |
| `--size-caption` | 11px |
| `--size-small` | 12px |
| `--size-label` | 13px |
| `--size-body` | 14px |
| `--size-control` | 15px |
| `--size-base` | 16px |
| `--size-summary` | 17px |
| `--size-lead` | 18px |
| `--size-subtitle` | 20px |
| `--size-tile` | 21px |
| `--size-compact` | 22px |
| `--size-heading` | 24px |
| `--size-section` | 28px |
| `--size-subhead` | 30px |
| `--size-display` | 32px |
| `--size-title` | 36px |
| `--size-cover` | 42px |
| `--size-alphabet` | 44px |
| `--size-slide` | 48px |
| `--size-hero` | 64px |
| `--weight-light` | 300 |
| `--weight-regular` | 400 |
| `--weight-index` | 420 |
| `--weight-prose` | 460 |
| `--weight-medium` | 500 |
| `--weight-emphasis` | 550 |
| `--weight-semibold` | 600 |
| `--weight-strong` | 650 |
| `--weight-bold` | 700 |
| `--leading-flat` | 1 |
| `--leading-display` | 1.04 |
| `--leading-alphabet` | 1.06 |
| `--leading-hero` | 1.1 |
| `--leading-title` | 1.14 |
| `--leading-chapter` | 1.16 |
| `--leading-dense` | 1.18 |
| `--leading-heading` | 1.2 |
| `--leading-number` | 1.22 |
| `--leading-tight` | 1.25 |
| `--leading-compact` | 1.28 |
| `--leading-label` | 1.3 |
| `--leading-control` | 1.35 |
| `--leading-meta` | 1.4 |
| `--leading-description` | 1.45 |
| `--leading-body` | 1.5 |
| `--leading-relaxed` | 1.55 |
| `--leading-copy` | 1.6 |
| `--leading-summary` | 1.65 |
| `--leading-code` | 1.7 |
| `--leading-lead` | 1.75 |
| `--leading-explanation` | 1.8 |
| `--line-10` | 10px |
| `--line-14` | 14px |
| `--line-16` | 16px |
| `--line-18` | 18px |
| `--line-20` | 20px |
| `--line-22` | 22px |
| `--line-23` | 23px |
| `--line-24` | 24px |
| `--line-28` | 28px |
| `--line-32` | 32px |
| `--line-36` | 36px |
| `--line-40` | 40px |
| `--line-48` | 48px |
| `--line-64` | 64px |
| `--radius-hairline` | 1px |
| `--radius-edge` | 2px |
| `--radius-mark` | 3px |
| `--radius-control` | 4px |
| `--radius-tag` | 5px |
| `--radius-tooltip` | 6px |
| `--radius-popover` | 8px |
| `--radius-slide` | 10px |
| `--radius-card` | 12px |
| `--radius-figure` | 14px |
| `--radius-picker` | 20px |
| `--radius-capsule` | 22px |
| `--radius-pill` | 24px |
| `--radius-circle` | 50% |
| `--radius-round` | 9999px |
| `--space-2` | 2px |
| `--space-4` | 4px |
| `--space-6` | 6px |
| `--space-8` | 8px |
| `--space-10` | 10px |
| `--space-12` | 12px |
| `--space-14` | 14px |
| `--space-16` | 16px |
| `--space-18` | 18px |
| `--space-20` | 20px |
| `--space-22` | 22px |
| `--space-24` | 24px |
| `--space-26` | 26px |
| `--space-28` | 28px |
| `--space-30` | 30px |
| `--space-32` | 32px |
| `--space-34` | 34px |
| `--space-36` | 36px |
| `--space-40` | 40px |
| `--space-42` | 42px |
| `--space-44` | 44px |
| `--space-48` | 48px |
| `--space-50` | 50px |
| `--space-52` | 52px |
| `--space-54` | 54px |
| `--space-56` | 56px |
| `--space-60` | 60px |
| `--space-64` | 64px |
| `--space-70` | 70px |
| `--space-72` | 72px |
| `--space-80` | 80px |
| `--space-96` | 96px |
| `--space-100` | 100px |
| `--space-148` | 148px |
| `--tracking-wide` | 0.1em |
| `--tracking-meta` | 0.04em |
| `--tracking-subtle` | 0.01em |
| `--tracking-tight` | -0.02em |
| `--tracking-heading` | -0.025em |
| `--tracking-title` | -0.03em |
| `--tracking-display` | -0.04em |
| `--tracking-gallery` | -.3px |
| `--tracking-spaced` | 2px |
| `--scrim` | color-mix(in srgb, black 55%, transparent) |
| `--font-reading` | "Geist Mono Numeric", var(--font-body) |
| `--size-opening` | clamp(36px, 3.5vw, 52px) |
| `--size-chapter` | clamp(27px, 2.6vw, 36px) |
| `--size-opening-compact` | clamp(32px, 9vw, 42px) |
| `--size-print` | 10.5pt |
| `--tracking-opening` | -0.055em |
| `--tracking-chapter` | -0.035em |
| `--tracking-cover` | -0.046em |
| `--tracking-count` | 0.12em |
| `--tracking-label` | 0.08em |
| `--target-reader` | 44px |
| `--target-theme` | 34px |
| `--width-reader` | 1560px |
| `--width-copy` | 540px |
| `--vpk-control-surface` | color-mix(in srgb, var(--surface-raised) 92%, transparent) |
| `--vpk-control-surface-hover` | var(--neutral-hover) |
| `--vpk-control-border` | var(--rule) |
| `--vpk-control-text` | var(--ink) |
| `--vpk-control-text-strong` | var(--ink) |
| `--vpk-control-focus` | var(--neutral-focus) |
| `--figure-edge` | color-mix(in oklab, var(--ink) 7%, transparent) |
| `--figure-ring` | 0 0 0 var(--stroke-rule) var(--figure-edge) |
| `--story-preview-surface` | color-mix(in oklab, var(--ink) 4%, var(--paper)) |
| `--story-preview-edge` | color-mix(in oklab, var(--ink) 9%, transparent) |
| `--story-preview-shadow` | color-mix(in srgb, black 12%, transparent) · [data-theme="dark"] → color-mix(in srgb, black 32%, transparent) |
| `--shadow-preview` | 0 2px 5px var(--story-preview-shadow), 0 10px 28px var(--story-preview-shadow) |
| `--opacity-faint` | 0.35 |
| `--opacity-disabled` | 0.38 |
| `--opacity-idle` | 0.46 |
| `--opacity-secondary` | 0.5 |
| `--opacity-busy` | 0.6 |
| `--opacity-line-number` | 0.7 |
| `--opacity-pulse` | 0.72 |
| `--opacity-chart-muted` | 0.18 |
| `--opacity-legend-muted` | 0.55 |
| `--opacity-thumbnail` | 0.76 |
| `--ill-mark` | color-mix(in srgb, var(--ill-line) 45%, var(--paper)) |
| `--ill-leader` | color-mix(in srgb, var(--ill-line) 72%, var(--paper)) |
| `--ill-pale` | color-mix(in srgb, var(--ill-tone3) 60%, var(--surface-raised)) |
| `--ill-cast` | color-mix(in srgb, var(--ill-line) 12%, var(--paper)) |
| `--ill-ink-top` | color-mix(in srgb, var(--ill-line) 62%, var(--surface-raised)) |
| `--ill-ink-near` | color-mix(in srgb, var(--ill-line) 78%, var(--surface-raised)) |
| `--ill-ink-far` | color-mix(in srgb, var(--ill-line) 90%, var(--surface-raised)) |
| `--ill-ink-mark` | color-mix(in srgb, var(--ill-line) 35%, var(--surface-raised)) |
| `--ill-cut` | color-mix(in srgb, var(--ill-tone3) 80%, var(--ill-line)) |
| `--ill-recess` | color-mix(in srgb, var(--ill-tone3) 55%, var(--surface-raised)) |
| `--ill-cavity-lit` | color-mix(in srgb, var(--ill-tone3) 55%, var(--paper)) |
| `--ill-cavity-mid` | color-mix(in srgb, var(--ill-tone3) 80%, var(--surface-raised)) |
| `--ill-turned-top` | color-mix(in srgb, var(--ill-accent) 80%, var(--surface-raised)) |
| `--ill-night-far` | color-mix(in srgb, var(--ill-tone1) 50%, var(--surface-raised)) |
| `--ill-night-recess` | color-mix(in srgb, var(--ill-tone1) 50%, var(--surface-sunken)) |
| `--ill-night-cut` | color-mix(in srgb, var(--ill-tone3) 40%, var(--surface-sunken)) |
| `--ill-night-shine` | color-mix(in srgb, var(--ill-accent) 55%, var(--focal)) |
| `--ill-night-top` | color-mix(in srgb, var(--ill-accent) 80%, var(--focal)) |
| `--ill-night-face` | color-mix(in srgb, var(--ill-accent) 85%, var(--surface-raised)) |
| `--ill-night-shade` | color-mix(in srgb, var(--ill-accent) 70%, var(--surface-raised)) |
| `--ill-glow-body-0` | var(--ill-accent) |
| `--ill-glow-body-55` | color-mix(in srgb, var(--ill-accent) 60%, var(--surface-raised)) |
| `--ill-glow-body-100` | color-mix(in srgb, var(--ill-accent) 22%, var(--surface-raised)) |
| `--ill-glow-halo-0` | color-mix(in srgb, var(--ill-accent) 90%, transparent) |
| `--ill-glow-halo-45` | color-mix(in srgb, var(--ill-accent) 45%, transparent) |
| `--ill-glow-halo-100` | color-mix(in srgb, var(--ill-accent) 1%, transparent) |
| `--type-opening` | var(--weight-regular) var(--size-opening)/var(--leading-display) var(--font-body) |
| `--type-chapter` | var(--weight-regular) var(--size-chapter)/var(--leading-chapter) var(--font-body) |
| `--type-opening-summary` | var(--weight-regular) var(--size-lead)/var(--leading-summary) var(--font-reading) |
| `--type-chapter-summary` | var(--weight-regular) var(--size-summary)/var(--leading-lead) var(--font-reading) |
| `--type-explanation` | var(--weight-regular) var(--size-body)/var(--leading-explanation) var(--font-reading) |
| `--type-smart-link` | var(--weight-regular) var(--size-body)/var(--line-20) var(--font-body) |
| `--type-preview-title` | var(--weight-emphasis) var(--size-label)/var(--line-18) var(--font-body) |
| `--type-hint` | var(--weight-regular) var(--size-small)/var(--leading-summary) var(--font-reading) |
| `--type-tooltip` | var(--weight-regular) var(--size-small)/var(--line-16) var(--font-body) |
| `--type-chapter-count` | var(--weight-regular) var(--size-small)/var(--leading-body) var(--font-body) |
| `--type-tile-small` | var(--weight-regular) var(--size-summary)/var(--leading-number) var(--font-mono) |
| `--type-tile-large` | var(--weight-light) var(--size-heading)/var(--leading-number) var(--font-mono) |
| `--type-slide-caption` | var(--weight-regular) var(--size-caption)/var(--line-16) var(--font-body) |
| `--type-timestamp` | var(--weight-regular) var(--size-micro)/var(--leading-meta) var(--font-mono) |
| `--type-code-header` | var(--weight-regular) var(--size-caption)/var(--leading-meta) var(--font-mono) |
| `--type-code` | var(--weight-regular) var(--size-small)/var(--leading-code) var(--font-mono) |
| `--type-diagram` | var(--weight-regular) var(--size-summary)/var(--line-23) var(--font-reading) |
| `--type-diagram-title` | var(--weight-medium) var(--size-title)/var(--leading-meta) var(--font-body) |
| `--type-diagram-source` | var(--weight-regular) var(--size-label)/var(--leading-meta) var(--font-body) |
| `--type-gallery-title` | var(--weight-medium) var(--size-title)/var(--leading-heading) var(--font-body) |
| `--type-gallery-section` | var(--weight-semibold) var(--size-control)/var(--line-32) var(--font-body) |
| `--type-gallery-description` | var(--weight-regular) var(--size-control)/var(--leading-body) var(--font-body) |
| `--type-gallery-meta` | var(--weight-regular) var(--size-small)/var(--leading-meta) var(--font-mono) |
| `--type-cover-kicker` | var(--weight-prose) var(--size-base)/var(--line-24) var(--font-body) |
| `--type-cover-title` | var(--weight-regular) var(--size-hero)/var(--line-64) var(--font-body) |
| `--type-cover-prose` | var(--weight-prose) var(--size-lead)/var(--line-28) var(--font-body) |
| `--type-index-heading` | var(--weight-regular) var(--size-base)/var(--line-24) var(--font-body) |
| `--type-index-link` | var(--weight-index) var(--size-control)/var(--line-20) var(--font-body) |
| `--type-folio` | var(--weight-index) var(--size-control)/var(--line-20) var(--font-body) |

### Story variables

| Variable | Value and responsive states |
| --- | --- |
| `--story-bar-height` | 64px · (max-width: 760px) → 53px · (min-width: 761px) → 0px |
| `--story-top` | var(--story-bar-height) · (max-width: 760px) → var(--story-bar-height) · (min-width: 761px) → 0px |
| `--story-gutter` | round(nearest, clamp(20px, 3.5vw, 56px), var(--space-2)) · (max-width: 1100px) and (min-width: 761px) → 28px · (max-width: 760px) → 20px · (max-width: 380px) → 14px · print → 0 · (min-width: 1024px) → round(nearest, clamp(24px, 3.5vw - 20px, 56px), var(--space-2)) |
| `--story-hero-height` | max(min(54svh, calc(100svh - 360px)), var(--story-figure-least-height, 0px)) · (max-width: 760px) → max(clamp(116px, 23svh, 190px), var(--story-figure-least-height, 0px)) · (min-width: 1024px) → calc(100svh - var(--story-top) - 2 * var(--story-figure-inset) - 40px) |
| `--thread-grid` | 2.5rem 1rem minmax(0, 1fr) |
| `--thread-rail-x` | calc(2.5rem + 12px + .5rem) |
| `--page-scrollbar-thumb` | var(--neutral-muted) |
| `--page-scrollbar-track` | var(--paper-background) |
| `--story-figure-inset` | (min-width: 1024px) → var(--space-16) |
| `--story-rail-room` | (min-width: 1024px) → round(nearest, clamp(8px, 2vw - 18px, 40px), var(--space-2)) |
| `--story-column-gap` | (min-width: 1024px) body[data-vpk-layout="story"] .story-layout → round(nearest, clamp(28px, 4vw - 22px, 72px), var(--space-2)) |
| `--story-figure-column` | (min-width: 1024px) body[data-vpk-layout="story"] .story-layout → min(max(744px, (100% - var(--story-column-gap)) * .63), 100% - var(--story-column-gap) - 380px) |
| `--story-slides-reserve` | (min-width: 1024px) → calc(16px + 128px + 12px) |
| `--story-video-centre-shift` | (min-width: 1024px) body[data-vpk-layout="story"] [data-story-mode="theater"] .story-layout → calc((var(--story-dock-lane) + var(--story-rail-room) - var(--story-gutter)) / 2) |
| `--story-dock-width` | 64px · (max-width: 760px) → 0px |
| `--story-dock-right` | var(--space-16) · (max-width: 760px) → 0px |
| `--story-tool-inset` | calc(var(--story-dock-right) + var(--space-4)) |
| `--story-dock-reserve` | 96px · (max-width: 760px) → 0px · body[data-vpk-layout="story"]:has([data-vpk-story][data-story-mode="theater"]) → 0px · (min-width: 1024px) body[data-vpk-layout="story"]:has([data-vpk-story][data-story-mode="theater"]) → 96px · body[data-vpk-layout="story"]:has([data-vpk-story][data-story-mode="carousel"]) → 0px · (min-width: 1024px) body[data-vpk-layout="story"]:has([data-vpk-story][data-story-mode="carousel"]) → 96px |
| `--story-preview-gap` | var(--space-12) · (max-width: 760px) → var(--space-10) |
| `--story-preview-width` | 272px |
| `--chapter-center` | calc(var(--story-chapter-top) + var(--space-22)) |
| `--chapter-edge` | var(--space-16) |
| `--story-dock-lane` | (min-width: 1024px) → calc(var(--story-dock-right) + var(--story-dock-width)) |
| `--story-tool-size` | (min-width: 761px) → 44px |

### Anatomy illustration variables

| Variable | Light | Dark |
| --- | --- | --- |
| `--anatomy-page` | var(--paper-background) | var(--paper-background) |
| `--anatomy-card` | var(--paper) | var(--paper) |
| `--anatomy-text` | var(--body-text) | var(--body-text) |
| `--anatomy-strong` | var(--headline) | var(--headline) |
| `--anatomy-muted` | color-mix(in srgb, var(--muted-text) 80%, var(--body-text)) | color-mix(in srgb, var(--muted-text) 80%, var(--body-text)) |
| `--anatomy-paper` | var(--paper) | var(--paper) |
| `--anatomy-face` | var(--surface-raised) | var(--ill-tone2) |
| `--anatomy-top` | var(--surface-raised) | var(--ill-tone2) |
| `--anatomy-shade-0` | var(--ill-tone3) | var(--surface-raised) |
| `--anatomy-shade-1` | color-mix(in srgb, var(--ill-tone2) 50%, var(--ill-tone3)) | color-mix(in srgb, var(--ill-tone1) 25%, var(--surface-raised)) |
| `--anatomy-shade-2` | var(--ill-tone2) | color-mix(in srgb, var(--ill-tone1) 50%, var(--surface-raised)) |
| `--anatomy-shade-3` | var(--ill-tone1) | var(--ill-tone1) |
| `--anatomy-lit-top` | var(--surface-raised) | var(--ill-tone2) |
| `--anatomy-lit-shade` | var(--ill-tone1) | var(--ill-tone1) |
| `--anatomy-hi` | var(--ill-line) | var(--ill-line) |
| `--anatomy-mid` | color-mix(in srgb, var(--ill-ink50) 60%, var(--ill-guide)) | color-mix(in srgb, var(--ill-ink50) 60%, var(--ill-guide)) |
| `--anatomy-lo` | var(--ill-guide) | var(--ill-guide) |
| `--anatomy-faint` | var(--ill-guide-dashed) | var(--ill-guide-dashed) |
| `--anatomy-lit` | var(--focal) | var(--focal) |
| `--anatomy-halo` | transparent | transparent |
| `--anatomy-halo-opacity` | 0 | 0 |
| `--anatomy-dot` | var(--ill-line) | var(--ill-line) |
| `--anatomy-red` | var(--ill-line) | var(--ill-line) |
| `--anatomy-green` | var(--ill-line) | var(--ill-line) |
| `--anatomy-blue` | var(--ill-line) | var(--ill-line) |
| `--anatomy-weight` | var(--stroke-figure) | var(--stroke-figure) |
| `--anatomy-ease` | cubic-bezier(0.32, 0.72, 0, 1) | cubic-bezier(0.32, 0.72, 0, 1) |
| `--anatomy-mono` | var(--font-mono) | var(--font-mono) |
| `--anatomy-lift` | none | none |

<!-- end vpk-html foundations -->

## Review the result

1. Read the opening and chapter titles alone. Can a new reader explain what changes?
2. Compare a white image in light mode and a dark image in dark mode. Are the frame, caption and current state distinct?
3. Check all enabled modes at 1440px and 390px, then check the narrowest supported layout. Look for cropped subjects, crowded labels and controls covering content.
4. Jump, scrub backward, pause, replay and switch modes. Confirm the chapter number, title and image agree.
5. Check keyboard focus, touch, reduced motion and the offline file. Follow the [accessibility](references/accessibility.md) and [verification](references/verification.md) checklists.
