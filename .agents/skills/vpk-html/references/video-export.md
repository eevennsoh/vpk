# Video export

Owner of MP4 export for [SKILL.md](../SKILL.md). Load when you make an MP4.

Contents: [Contract](#contract) · [Each slide dwells for its narration](#each-slide-dwells-for-its-narration) · [Entrances follow the deck’s reading order](#entrances-follow-the-decks-reading-order) · [Narration leads, music ducks under it](#narration-leads-music-ducks-under-it) · [Render](#render)

The Video *mode* (Theater) of a story explainer plays in the page and lives in [story modes](story-modes.md).

This page covers turning a **deck into an MP4** deliverable.

vpk-html’s browser presentation mode does not render MP4. Video export is a conversion contract: re-author the deck into a HyperFrames general-video composition.

## Contract

| vpk-html deck | Hyperframes composition |
|---|---|
| `section.slide` | scene `<div data-composition-id data-start data-duration>` |
| slide content groups | `.clip` children with entrance timing |
| `.speaker-notes` | narration script |
| `--font-*` / color tokens | copied into composition CSS |
| slide order | one continuous timeline |

Do not use slideshow mode for MP4; it is for browser playback, not rendered video.

## Each slide dwells for its narration

| Step | Do |
|---|---|
| 1 | Extract each slide’s speaker notes |
| 2 | Generate narration with the best available TTS provider; use local Kokoro as the fallback |
| 3 | Set slide dwell to narration duration plus padding |
| 4 | Use a minimum dwell for slides without notes |
| 5 | Accumulate `data-start` values across one continuous timeline |

## Entrances follow the deck’s reading order

| Wrong | → Right |
|---|---|
| Clips entering in DOM or random order | → the deck’s visual reading path |
| A new duration or easing per scene | → the vpk entrance duration/easing, slower only for narration alignment |
| A playing GSAP timeline | → a paused timeline on `window.__timelines`, so Hyperframes can seek deterministically |

## Narration leads, music ducks under it

| Track | Rule |
|---|---|
| Narration | The primary track |
| Background music | Subtle, only when it does not compete with speech; ducked under narration |

## Render

Load the Hyperframes skills for the selected environment, then render only after the user approves a video export:

```bash
npx hyperframes render --quality high
```

The rendered MP4 is derived output; the source of truth remains the vpk-html deck and the generated Hyperframes composition.
