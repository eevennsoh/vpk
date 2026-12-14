# Video export

**Share → Generate MP4** downloads the film for the Video tab from any reading mode. A connected exporter renders on demand. For an existing render, pass its absolute MP4 path as `videoFile` to `buildStory()`. The builder embeds a copy for offline download. Rebuild it when the film changes. A configured exporter takes priority. Without either source the menu omits Generate MP4.

Owner of MP4 output for [SKILL.md](../SKILL.md). Load when the user asks for an MP4 file, not the Video mode. Video mode plays inside the document and needs nothing from this page ([story modes](story-modes.md#theater-video-the-player-fits-one-viewport)).

Video mode never renders or loads an MP4. Its **Generate video** button posts `{ variant, theme }` to the endpoint in the document’s `data-vpk-video-export` island, with the island’s `token` as `X-VPK-Render-Key`, and polls the returned `statusUrl`. `buildStory()` always writes that island empty, so a story opened from disk or published anywhere has no exporter, and Generate video, its status and its download link stay `hidden` and `inert`. A local exporter fills the island in the copy it serves, and only then does Generate video appear. The render key lives only in that served copy: Download blanks a filled island, and the finished MP4’s keyed link exists only in the live page.

## An exporter is per story

The only exporter in the tree is EU26’s, `artifacts/vpk-html/eu26-animation-explained/_video/`. It is the reference for building another:

| File | Does |
| --- | --- |
| `prepare-project.mjs` | turns the built story into a HyperFrames project that isolates the figure, waits for `window.__vpkStoryPlayer`, pauses it and seeks it frame by frame |
| `render-server.mjs` | serves the document with a filled export island, accepts Generate video, runs `npx hyperframes@0.7.62 render` per job and writes each export to its own folder under `_video/exports/` |

```sh
node artifacts/vpk-html/eu26-animation-explained/_video/prepare-project.mjs
node artifacts/vpk-html/eu26-animation-explained/_video/render-server.mjs   # open the printed URL, click Generate video
```

A step-figure story has no exporter. When the user asks for an MP4 of one, say so and offer either a screen recording of Video mode or a HyperFrames composition authored from the steps; for the latter, load the `hyperframes` skill and treat each step as a scene, its approved script as narration and its `time` order as the timeline. Render only after the user approves, because a render takes minutes and writes a large file.

The MP4 is derived output; the story document stays the source of truth.
