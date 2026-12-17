import assert from "node:assert/strict";
import test from "node:test";
import { galleryHeaderStep } from "./gallery-header.mjs";

const page = `<!doctype html><html><head><title>Box plot</title></head><body><main class="frame">
	<p class="eyebrow">box plot · vpk-html diagram</p>
	<h1>Box plot</h1><svg viewBox="0 0 10 10"></svg>
</main></body></html>`;

test("a gallery page gets a round back button beside its eyebrow pill, linking to the index", () => {
	const html = galleryHeaderStep.apply(page);
	assert.match(html, /<p class="eyebrow"><!-- vpk-gallery-back:start --><a class="gallery-back" href="\.\.\/\.\.\/index\.html" aria-label="Back to the vpk-html gallery"><\/a><!-- vpk-gallery-back:end -->box plot · vpk-html diagram<\/p>/);
	assert.match(html, /\.gallery-back \{[^}]*border-radius:var\(--radius-round\)/, "the button is round");
	assert.equal(html.indexOf("<svg"), html.indexOf('<svg viewBox="0 0 10 10">'), "the arrow is CSS, so the primitive's drawing stays the first <svg>");
});

test("re-applying the header step changes nothing", () => {
	const once = galleryHeaderStep.apply(page);
	assert.equal(galleryHeaderStep.apply(once), once);
	assert.equal(once.match(/class="gallery-back"/g).length, 1);
});
