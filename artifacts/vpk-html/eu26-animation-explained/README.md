# From Done to an endless wall

An offline, interactive explanation of the Jira Team ’26 Europe finale, from a
card drop to the scrolling mega wall. Open `eu26-animation-explained.html` for
the Page, Slides, X Threads and coded Video views.

The page is built on the vpk-html story kit
(`.agents/skills/vpk-html/scripts/story/`, contract in its `README.md`). This
folder holds only what is Jira’s:

- `_figures/eu26-hero.hero.mjs` and its `eu26-*.mjs` modules: the drawing, its
  twelve states, camera and motion model. The live renderer answers the kit’s
  `vpk:figure-seek`, `vpk:figure-capture` and `vpk:figure-variant` events.
- `_figures/story-content.mjs`: chapter copy and the real source excerpts.
- `_figures/eu26-figure.css`: the figure frame, paper shading, face detail and
  cursors.
- `_figures/build-explorer.mjs`: the build file. It calls `buildStory()` with the
  copy, the hero region, the player model (the wall keeps scrolling after 27 on
  its own clock: `loop.from`) and the figure CSS, then refreshes the content
  contract.
- `_video/`: the local Hyperframes exporter for Generate video.
- `_figures/playback.js`, `_figures/build-playback.mjs` and the six `*.iso.json`
  briefs: the earlier per-chapter iso figures. The story page does not use
  them; the script and the briefs are kept for their timings and captions.
  Do not run `build-playback.mjs`: it rewrites the six `*.iso.json` briefs
  first and only then fails, because it calls `build-figure.mjs --inject`
  and `--inject` is gone. To show one of these
  drawings today, build it in `build-explorer.mjs` with
  `buildFigure({ brief, fragment: true })` and pass its `.region` to
  `buildStory()` as a step figure (`figure: { svg: region, label }`).
- `timeline-review.md`: the critic rounds behind the vertical rail.

Rebuild the HTML from the repository root after any edit, here or in the kit:

```sh
node artifacts/vpk-html/eu26-animation-explained/_figures/build-explorer.mjs
```

Run the tracked browser and model tests serially to avoid contention during the
real-time playback check:

```sh
git ls-files -z -o -c --exclude-standard 'artifacts/vpk-html/eu26-animation-explained/_figures/*.test.mjs' 'artifacts/vpk-html/eu26-animation-explained/_video/*.test.mjs' | xargs -0 node --test --test-concurrency=1
```

For the optional local video exporter, build the composition and start its server:

```sh
node artifacts/vpk-html/eu26-animation-explained/_video/prepare-project.mjs
node artifacts/vpk-html/eu26-animation-explained/_video/render-server.mjs
```

Open the printed local URL and click Generate video to render. Opening, playing
or rebuilding the preview does not render a video. The exporter adds its
temporary capability to the page it serves; the checked-in HTML carries none.
Generating needs Hyperframes 0.7.62, which `npx` installs on the first render.
Each export writes a separate folder under `_video/exports/`.
