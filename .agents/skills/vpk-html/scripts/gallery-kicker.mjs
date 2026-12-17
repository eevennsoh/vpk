// The ruled `vpk-html` kicker that heads every page of the gallery: the landing's cover, Foundations, and each diagram,
// illustration and demo page (runtime/gallery-header.mjs), where it links back to the index. One owner for its CSS.
export const KICKER_CSS = `.cover-kicker {display:flex;align-items:center;gap:var(--space-24);inline-size:100%;margin:0 0 var(--space-40);color:var(--ink);font:var(--type-index-heading);letter-spacing:0;text-transform:none}
.cover-kicker::before,.cover-kicker::after {content:"";display:block;flex:1;block-size:var(--stroke-rule);background:var(--rule)}
.cover-kicker a,.cover-kicker a:visited {color:inherit;text-decoration:none}
.cover-kicker a:hover {color:var(--ui-strong)}
.cover-kicker a:focus-visible {border-radius:var(--radius-edge);outline:var(--stroke-focus) solid var(--neutral-focus);outline-offset:var(--space-4)}
body .cover-kicker + p.eyebrow {margin:0 0 var(--space-12);color:var(--muted-text);font:var(--type-preview-title);letter-spacing:normal;text-transform:none}
/* In a grid page (main > kicker, eyebrow, h1 with its 24px row gap) the header keeps the same 40px and 12px steps. */
main > .cover-kicker {margin-block-end:calc(var(--space-40) - var(--space-24))}
body main > .cover-kicker + p.eyebrow {margin-block-end:calc(var(--space-12) - var(--space-24))}
@media (max-width:760px) {.cover-kicker {gap:var(--space-16);font-size:var(--size-control)}}`;
