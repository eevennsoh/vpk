# Artifacts viewer constraints

Observed on `hello.atlassian.net/artifacts` on 2026-09-30, while the app was in beta. Re-check
the console of a live artifact when behavior changes, and update `VIEWER_CSP` in
`scripts/verify-artifact-html.mjs` to match.

## How HTML is rendered

- The viewer page loads the artifact into an `iframe` through `srcdoc`, so the document's
  URL is `about:srcdoc` and it inherits the host page's Content Security Policy.
- Relative URLs resolve against the viewer page, which has no files for them. Every asset has
  to be inline or a data URI, which is what `scripts/build-artifact-html.mjs` produces. Paths
  the code assembles at runtime (`/3p/${name}/24.svg`) cannot be inlined; the build warns about
  them and `scripts/verify-artifact-html.mjs` reports them as `missingAssets`.
- `localStorage` and `sessionStorage` may throw in the sandboxed frame. The build installs an
  in-memory fallback, so settings work for a visit but reset on reload. The verifier's frame
  defaults to `sandbox="allow-scripts"` (an opaque origin) so this path is exercised.
- Nested iframes inherit the sandbox, so each one gets its **own** opaque origin, separate
  from the artifact's. The artifact cannot read `frame.contentDocument` (it is `null`) or call
  functions on `frame.contentWindow`. Each call throws "Blocked a frame with origin "null" from
  accessing a cross-origin frame", and the frame stays blank. A throw during setup also skips
  everything after it, such as audio setup. See [Nested frames](#nested-frames) for the fix.

## Content Security Policy

| Directive | Effect |
| --- | --- |
| `connect-src 'self' hello.atlassian.net` plus a fixed list of Atlassian services (API gateway, media, Forge, object store) | `fetch`, XHR, EventSource, and WebSocket calls to any other host are refused. |
| `style-src 'self' 'nonce-…'`, report-only | Inline `<style>` blocks produce console warnings but still apply today. Treat this as a policy that may be enforced later. |

A refused request logs two console errors in Chromium:

```text
Connecting to '<url>' violates the following Content Security Policy directive: "connect-src …". The action has been blocked.
Fetch API cannot load <url>. Refused to connect because it violates the document's Content Security Policy.
```

## What that means for VPK demos

| Works | Fails in the viewer |
| --- | --- |
| React UI, Motion, WebGL and canvas shaders, audio from data URIs | Third-party APIs called from the browser (weather, geocoding, maps tiles, analytics) |
| ADS tokens, Tailwind, and fonts embedded as data URIs | VPK `/api/*` routes, chat, AI, and Rovo Serve |
| Build-time data embedded in the bundle | Links that rely on relative routes or Next.js navigation |

## Handling outside data

1. **Accept the gap** when the feature is optional and already shows an empty or error
   state without crashing.
2. **Embed data at build time** with a target hook (see the skill). Fetch what the demo needs,
   serialize it into the bundle banner, and wrap `fetch` so the live request is tried first
   and the embedded data answers only when it fails. Prefer time-indexed data, such as an
   hourly forecast, over a single snapshot, and fail rather than show values after the data
   runs out. `scripts/lib/artifact-targets/awake.mjs` is the reference implementation.
3. **Ask the Artifacts team** to allow a host if the demo needs live data.

Do not send requests through an allowlisted Atlassian service, such as the Forge outbound
proxy, to reach a host the policy refuses. That gets around a security control; artifacts
doing it may be flagged or break when the policy tightens.

## Nested frames

A page that embeds a second document in an iframe (a vpk-html story's narrated film, a
HyperFrames composition, a sandboxed demo) must drive it by message, not by reaching into it:

```js
// Parent: "*" because the sandboxed artifact's own origin is opaque ("null").
const film = (command, detail) => frame.contentWindow?.postMessage({ vpkFilm: command, ...detail }, "*");
frame.onload = () => film("frame", { t: currentTime });

// Child: accept commands only from the embedding page.
const commands = { frame: ({ t }) => showFrame(t) };
addEventListener("message", ({ source, data }) => {
	if (source === parent && data && Object.hasOwn(commands, data.vpkFilm)) commands[data.vpkFilm](data);
});
```

Send DOM changes to the child as commands too (for example, a `scene` command that sets
styles on its root), because the parent cannot reach the child's DOM. The child can keep its
`window.*` functions for local tooling and tests that run without a sandbox. Messages sent
before the child loads are lost, so send the current state again from `load`.

The verifier reports this failure as `pageErrors`, so it fails the run. To prove a fix, drive
every view (Page, Slides, Video, toggles, play) inside `viewerHostHtml("allow-scripts")` with
the viewer CSP. Check that media `currentTime` advances and that the nested frame draws.
`artifacts/vpk-html/butter-list-drag/narrated/player.mjs` is the reference fix, and
`narrated/playback.behavior.test.mjs` ("…inside the Artifacts viewer sandbox") is the
reference test.
