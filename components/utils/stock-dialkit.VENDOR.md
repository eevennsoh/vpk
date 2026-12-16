# DialKit integration

VPK imports DialKit under the cautious `~3.0.1` version policy. The upstream
source is <https://github.com/joshpuckett/dialkit>, licensed under MIT.
The `3.0.1` release has a temporary age exception in `pnpm-workspace.yaml`.
Patch updates still pass the normal release-age and trust checks.

Component previews share one native floating root per document and load the
package stylesheet. The root target sits in a named landmark. Previews use
`useDialKit` directly or register their existing application state through
`ControlledDialKit`. DialKit renders the controls, copy action, versions,
locks, and folder randomization.

The standalone DialKit Timeline showcase uses `useDialTimeline` and the stock
dock. The card preview shows the completed pose when reduced motion is enabled.
