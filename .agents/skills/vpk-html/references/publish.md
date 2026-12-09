# Publish and share

Owner of publishing and sharing for [SKILL.md](../SKILL.md). Load when the user asks to publish to Artifacts, a gist or GitHub Pages.

Contents: [Commands](#commands) · [Show the plan, publish only after the user agrees](#show-the-plan-publish-only-after-the-user-agrees) · [Preflight](#preflight) · [Artifacts: viewer check, plan, then publish through twg](#artifacts-viewer-check-plan-then-publish-through-twg) · [A gist hands over the file, secret by default](#a-gist-hands-over-the-file-secret-by-default) · [What each viewer allows](#what-each-viewer-allows) · [Run publishing unsandboxed](#run-publishing-unsandboxed)

Publishing is outward-facing: the story must pass Phase E first, and every target except GitHub Pages under `/vpk-html --github` is plan-then-confirm.

| Target | Command | Readers get | Notes |
| --- | --- | --- | --- |
| Atlassian Artifacts | `--publish artifacts <file>` | an org-internal page, view and copy only | private by default; updates in place |
| Secret gist | `--publish gist <file>` | the HTML as source; Raw gives the file | anyone with the link can read it |
| GitHub Pages | `--github <file>` | a public or private Pages URL | see [GitHub Pages](github-pages.md) |

## Commands

```bash
# Plan only (default): preflight, viewer check, and the create/update plan
node .agents/skills/vpk-html/scripts/build.mjs --publish artifacts artifacts/vpk-html/<slug>/<slug>.html [--access private|open|shared] [--name <t>] [--description <t>] [--new]
node .agents/skills/vpk-html/scripts/build.mjs --publish gist artifacts/vpk-html/<slug>/<slug>.html [--public] [--new]

# Publish, after the user agrees to the printed plan
node .agents/skills/vpk-html/scripts/build.mjs --publish artifacts artifacts/vpk-html/<slug>/<slug>.html --confirm
node .agents/skills/vpk-html/scripts/build.mjs --publish gist artifacts/vpk-html/<slug>/<slug>.html --confirm
```

Shared option: `--allow-local-paths` downgrades P2 to a warning. There is no `--publish github`; `--github` runs the same preflight.

Exit codes: 0 when the plan or the publish succeeded, 1 for a preflight error or a failed publish, 2 for an unknown target or a missing file.

## Show the plan, publish only after the user agrees

| Wrong | → Right |
| --- | --- |
| `--publish … --confirm` on the first run | → run without `--confirm`, show the plan (target, name, access, create or update), re-run with `--confirm` only after the user agrees |
| Publishing because the user asked for a render | → only `/vpk-html --github` authorizes a track (GitHub Pages); an ordinary render authorizes no publishing |
| `--access open` on an unreviewed draft | → `--access private`, then `open` once the user has reviewed it |
| Printing or storing the signed `object-store…?authToken=` URL | → never; report the artifact URL |
| "Published" with no detail | → the URL, the access level, and what degrades in that viewer (table below) |
| Publishing with no target requested | → a one-line offer (GitHub Pages, a gist, or Atlassian Artifacts) |

## Preflight

`--publish` runs every row; `--github` has already run the standard checks and runs the rest. Findings print as `✗ P1 secret: GitHub token at offset 1234 (ghp_…)` and `⚠ P6 size: …`.

| Id | Severity | Rule |
| --- | --- | --- |
| checks | error | `--check-placeholders`, `--verify` and `check-html` pass |
| content | error / warning | `--check-content` on the HTML (sidecar found beside it) |
| P1 `secret` | error, no override | a credential pattern from `scripts/secret-scan.mjs` matches; previews never echo the secret |
| P2 `local-path` | error (warning with `--allow-local-paths`) | `/Users/<name>/`, `/home/<name>/`, `C:\Users\` or `file:///`, after URLs are blanked so `https://example.com/home/x/` never matches |
| P3 `local-url` | warning | `localhost`, `127.0.0.1`, `0.0.0.0` or `*.localhost` URLs |
| P5 `data-needed` | warning | `[DATA NEEDED:` markers remain |
| P6 `size` | warning | over the 1.57 MB data-URL budget; Artifacts and Pages load it, data: URL previews render it blank |

`data:` URIs are blanked before scanning, so base64 fonts, images and films do not false-match key shapes.

## Artifacts: viewer check, plan, then publish through twg

| Step | Stage | Do |
| --- | --- | --- |
| 1 | **Viewer check** | `scripts/verify-artifact-html.mjs` opens the file the way the Artifacts viewer does (sandboxed srcdoc iframe, viewer CSP) in local Chromium and saves `artifact-viewer.png` beside the review captures. Blocked requests print as warnings; missing assets, page errors or an empty render stop the run. |
| 2 | **Plan** | `scripts/publish-artifact.mjs` `planPublish` decides create or update from the registry `~/.config/vpk/artifacts.json` (override `VPK_ARTIFACT_REGISTRY`), keyed by the file’s slug. Name and description default to the document’s `<title>` and `<meta name="description">`. A create defaults to `private`; an update keeps the current access unless `--access` is given. `--new` forces a create. |
| 3 | **Publish** | With `--confirm`, the same script runs `twg --env prod artifacts file …` and records the result. This is the vpk-artifact skill’s own path; there is no second implementation. |

Outside the VPK repository (no `scripts/publish-artifact.mjs`), the command prints the equivalent `twg --env prod artifacts file create <file> --name … --access private -o json` and exits 1.

**MCP fallback**, when twg is unavailable but the Atlassian MCP is connected:

1. `LEN=$(wc -c < file)` and `SUM=$(openssl dgst -sha256 -binary file | openssl base64 -A)`.
2. `discover createArtifactsUpload`, then `executeWrite` with `{ cloudId, length, checksum }`; upload to the returned URL as instructed.
3. `executeWrite publishArtifact` with `{ cloudId, name, description, contentId, contentType: "text/html", id? }`.
4. Append `{ id, name, artifactUrl, file, createdAt, updatedAt }` under the slug in `~/.config/vpk/artifacts.json`, so later `--publish artifacts` runs update in place.
5. Use `shareArtifact` only for named people.

## A gist hands over the file, secret by default

| Action | Command or value |
| --- | --- |
| Registry | `~/.config/vpk/gists.json` (override `VPK_GIST_REGISTRY`), keyed by slug, with `{ id, url, fileName, file, public, createdAt, updatedAt }` |
| Create | `gh gist create <file> --desc "vpk-html: <title>"`, secret unless `--public` is passed explicitly |
| Update | `gh gist edit <id> --filename <fileName> <file>` |

GitHub shows gist HTML as source: recipients open Raw, save the file and open it in a browser. Prefer Pages or Artifacts for viewing, and a gist for handing over the file.

A story served by VPK dev (`/html?page=local/artifacts/vpk-html/<slug>/<slug>.html`, which frames `/api/vpk-html/local/…`) also publishes from its own **Publish to Gist** button, after a confirm dialog. `POST /api/vpk-html/publish-gist` accepts catalog pages and local artifacts (`local/artifacts/vpk-html/**`, `local/output/vpk-html*/**`) and creates a secret gist only after `prepublishScan` (the P rows above) finds no error; otherwise it answers 422 with the findings, which name the check, rule and offset but never any part of a matched secret, and `gh` never runs. It refuses non-local requests (403) and answers 404 in production. It does not record the gist in the registry; use `--publish gist` to update one in place.

## What each viewer allows

Probed 2026-10-11 in headless Chromium with the Artifacts harness (`sandbox="allow-scripts"`, the strictest plausible flags). Re-run `node .agents/skills/vpk-html/scripts/probes/artifacts-viewer-capabilities.mjs` (unsandboxed) and update this table when the numbers change.

What the story’s document actions do in each viewer. The capability columns come from the probe; Download and Publish follow the kit’s host detection ([story modes](story-modes.md#one-figure-one-clock-four-ways-to-read-it)).

| Viewer | Renders | Reader notes | Download | Notes sync, Publish to Gist |
| --- | --- | --- | --- | --- |
| Local file (`file://`, Chromium) | yes | `localStorage`; all local files share one origin | hidden | hidden |
| GitHub Pages | yes | `localStorage` | yes, the served file | hidden |
| Atlassian Artifacts (`sandbox="allow-scripts"`) | yes (srcdoc, opaque origin) | `localStorage` throws, so notes are not saved | hidden: a srcdoc frame is not http(s) | hidden (CSP `connect-src`) |
| Gist | source only; Raw gives the file | n/a | n/a | n/a |
| VPK dev, `/html?page=local/artifacts/vpk-html/<slug>/<slug>.html` | yes | `localStorage` plus the host | yes, the served file | yes |

Artifacts is a **view-and-copy** channel: a reader who needs the file gets the HTML itself. With `allow-scripts allow-downloads allow-popups`, downloads work but the Clipboard API stays blocked. The live viewer’s real flags are confirmed only by a user-approved live publish.

## Run publishing unsandboxed

| Command | Why |
| --- | --- |
| `--publish … --confirm` | Writes `~/.config/vpk/*.json`, outside the agent sandbox’s write allowlist |
| The viewer check and the probe | Launch Chromium; `build.mjs --doctor` reports when Chromium cannot start |
| `env -u GITHUB_TOKEN gh …` | A stray `GITHUB_TOKEN` overrides stored auth |
| `twg --env prod …` | `publish-artifact.mjs` always passes `--env prod`; plain `twg` defaults to staging |
