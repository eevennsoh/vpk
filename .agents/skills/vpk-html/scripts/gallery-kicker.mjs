// The ruled `vpk-html` kicker that heads every page of the gallery: the landing's cover, Foundations, and each diagram,
// illustration and demo page (runtime/gallery-header.mjs), where it links back to the index. One owner for its CSS.
export const KICKER_CSS = `.cover-kicker {display:flex;align-items:center;gap:var(--space-24);inline-size:100%;margin:0 0 var(--space-40);color:var(--ink);font:var(--type-index-heading);letter-spacing:0;text-transform:none}
.cover-kicker::before,.cover-kicker::after {content:"";display:block;flex:1;block-size:var(--stroke-rule);background:var(--rule)}
.cover-kicker a,.cover-kicker a:visited {color:inherit;text-decoration:none}
.cover-kicker a:hover {color:var(--ui-strong)}
.cover-kicker a:focus-visible {border-radius:var(--radius-edge);outline:var(--stroke-focus) solid var(--neutral-focus);outline-offset:var(--space-4)}
/* Under the kicker the page opens like the story cover: the eyebrow as the accent pill, then the title and summary, all centred. */
body .cover-kicker + p.eyebrow {display:block;inline-size:fit-content;max-inline-size:100%;margin:0 0 var(--space-12);padding:var(--space-4) var(--space-12);border-radius:var(--radius-round);background:var(--accent-soft);color:var(--ui-strong);font:var(--weight-medium) var(--size-control)/var(--line-20) var(--font-body);letter-spacing:normal;text-align:center;text-transform:none}
body :is(.cover-kicker,.cover-kicker + p.eyebrow) + h1 {max-inline-size:720px;color:var(--headline);font:var(--type-cover-title);letter-spacing:var(--tracking-cover);text-align:center;text-wrap:balance}
body :is(.cover-kicker,.cover-kicker + p.eyebrow) + h1 + p.summary {max-inline-size:560px;text-align:center;text-wrap:pretty}
body :is(.cover-kicker + p.eyebrow,.cover-kicker + h1,.cover-kicker + p.eyebrow + h1,.cover-kicker + p.eyebrow + h1 + p.summary,.cover-kicker + h1 + p.summary) {margin-inline:auto;justify-self:center}
/* In a grid page (main > kicker, eyebrow, h1 with its 24px row gap) the header keeps the same 40px and 12px steps. */
main > .cover-kicker {margin-block-end:calc(var(--space-40) - var(--space-24))}
body main > .cover-kicker + p.eyebrow {margin-block-end:calc(var(--space-12) - var(--space-24))}
@media (max-width:760px) {.cover-kicker {gap:var(--space-16);font-size:var(--size-control)} body :is(.cover-kicker,.cover-kicker + p.eyebrow) + h1 {font-size:var(--size-cover);line-height:var(--line-48)}}`;


// The round back button beside the pill under the kicker, on every page opened from the index: diagram, illustration
// and demo pages (runtime/gallery-header.mjs), Foundations (build-index.mjs) and the example stories' cover
// (story-cover.js, buildStory({ cover: { back } })). The arrow is CSS, not an <svg>, because stories copy a page's first svg.
export const galleryBack = href => `<a class="gallery-back" href="${href}" aria-label="Back to the vpk-html gallery"></a>`;
// The button sits out of flow to the left of the pill, so the pill stays centred; the pill leaves room for it on both sides.
export const BACK_CSS = `:is(p.eyebrow,.story-cover-label):has(> .gallery-back) {position:relative;max-inline-size:calc(100% - 2 * (var(--line-20) + 2 * var(--space-4) + var(--space-8)))}
.gallery-back {position:absolute;inset-inline-end:calc(100% + var(--space-8));inset-block-start:50%;translate:0 -50%;display:grid;place-items:center;inline-size:calc(var(--line-20) + 2 * var(--space-4));aspect-ratio:1;border-radius:var(--radius-round);box-shadow:inset 0 0 0 var(--stroke-rule) var(--rule);color:var(--ink);text-decoration:none}
.gallery-back::before {content:"";inline-size:var(--space-8);aspect-ratio:1;border-inline-start:var(--stroke-connector) solid currentColor;border-block-end:var(--stroke-connector) solid currentColor;rotate:45deg;translate:calc(var(--stroke-connector)) 0}
.gallery-back:hover {background:var(--ui-hover)}
.gallery-back:focus-visible {outline:var(--stroke-focus) solid var(--neutral-focus);outline-offset:var(--space-2)}`;
