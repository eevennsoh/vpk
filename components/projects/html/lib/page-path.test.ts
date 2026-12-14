import assert from "node:assert/strict";
import test from "node:test";

import { galleryHostUrl, galleryPageFromFramePath, resolveGalleryPageSrc, VPK_HTML_INDEX_URL } from "./page-path.ts";

test("deep links open examples, figure assets and iso-kit collections; anything else opens the gallery index", () => {
	assert.equal(resolveGalleryPageSrc("assets/examples/page-read-path/page-read-path.html"), "/api/vpk-html/assets/examples/page-read-path/page-read-path.html");
	assert.equal(resolveGalleryPageSrc("assets/diagrams/line-chart.html"), "/api/vpk-html/assets/diagrams/line-chart.html");
	assert.equal(resolveGalleryPageSrc("assets/illustrations/iso-card-stack-ui.html"), "/api/vpk-html/assets/illustrations/iso-card-stack-ui.html");
	assert.equal(resolveGalleryPageSrc(" assets/demos/demo-illustration-gallery.html "), "/api/vpk-html/assets/demos/demo-illustration-gallery.html");
	for (const page of [null, undefined, "", "index.html", "assets/unlisted/page.html", "assets/examples/a/build.mjs", "assets/examples/a.html", "assets/diagrams/../unlisted/x.html", "https://example.com/x.html", "scripts/build.mjs"]) {
		assert.equal(resolveGalleryPageSrc(page), VPK_HTML_INDEX_URL, String(page));
	}
});

test("Foundations opens directly and mirrors the same page after gallery navigation", () => {
	const src = resolveGalleryPageSrc("foundations.html");
	assert.equal(src, "/api/vpk-html/foundations.html");
	assert.equal(galleryHostUrl("http://localhost/html", galleryPageFromFramePath(src)), "/html?page=foundations.html");
});

test("local artifacts open only when the host allows them", () => {
	const page = "local/artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html";
	assert.equal(resolveGalleryPageSrc(page), VPK_HTML_INDEX_URL);
	assert.equal(resolveGalleryPageSrc(page, { allowLocal: true }), `/api/vpk-html/${page}`);
	assert.equal(resolveGalleryPageSrc("local/output/vpk-html-v2/spike/x.html", { allowLocal: true }), "/api/vpk-html/local/output/vpk-html-v2/spike/x.html");
	assert.equal(resolveGalleryPageSrc("local/output/vpk-html-v2/a b.html", { allowLocal: true }), VPK_HTML_INDEX_URL, "the backend grammar has no spaces");
	assert.equal(resolveGalleryPageSrc("local/elsewhere/x.html", { allowLocal: true }), VPK_HTML_INDEX_URL);
});

test("a frame page maps back to its ?page= value, and the index or a foreign page clears it", () => {
	assert.equal(galleryPageFromFramePath("/api/vpk-html/assets/diagrams/line-chart.html"), "assets/diagrams/line-chart.html");
	assert.equal(galleryPageFromFramePath("/api/vpk-html/local/output/vpk-html-v2/a%2Db.html", { allowLocal: true }), "local/output/vpk-html-v2/a-b.html");
	assert.equal(galleryPageFromFramePath("/api/vpk-html/local/output/vpk-html-v2/a-b.html"), null, "local pages need a host that allows them");
	assert.equal(galleryPageFromFramePath("/api/vpk-html/index.html"), null);
	assert.equal(galleryPageFromFramePath("/api/vpk-html/SKILL.md"), null);
	assert.equal(galleryPageFromFramePath("/elsewhere/page.html"), null);
	assert.equal(galleryPageFromFramePath("/api/vpk-html/assets/diagrams/%E0%A4%A.html"), null, "a malformed escape is ignored");
});

test("the host URL sets or clears page and keeps every other parameter and the hash", () => {
	assert.equal(galleryHostUrl("http://localhost/html", "assets/diagrams/line-chart.html"), "/html?page=assets%2Fdiagrams%2Fline-chart.html");
	assert.equal(galleryHostUrl("http://localhost/html?theme=dark&page=assets/diagrams/a.html#top", null), "/html?theme=dark#top");
	assert.equal(galleryHostUrl("http://localhost/html?page=x", "assets/examples/a/a.html"), "/html?page=assets%2Fexamples%2Fa%2Fa.html");
	assert.equal(resolveGalleryPageSrc(new URL(`http://localhost${galleryHostUrl("http://localhost/html", "assets/diagrams/line-chart.html")}`).searchParams.get("page")), "/api/vpk-html/assets/diagrams/line-chart.html", "the mirrored URL deep-links back to the same page");
});
