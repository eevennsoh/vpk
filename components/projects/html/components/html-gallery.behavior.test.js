// The /html host, rendered for real in happy-dom: the deep link picks the frame's page, and each frame navigation is
// mirrored into ?page= without reloading the frame.
const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

async function renderGallery(url, props = {}) {
	window.history.replaceState(null, "", url);
	const view = await renderComponent({
		entry: "components/projects/html/components/html-gallery.tsx",
		exportName: "HtmlGallery",
		props,
	});
	const frame = view.container.querySelector("iframe");
	return { frame, view };
}

function navigateFrame(frame, pathname) {
	Object.defineProperty(frame, "contentWindow", { configurable: true, value: { location: { pathname } } });
	frame.dispatchEvent(new Event("load"));
}

test("?page= opens that gallery page in the frame; other pages fall back to the index", async () => {
	const { frame } = await renderGallery("/html?page=assets/examples/page-read-path/page-read-path.html");
	assert.equal(frame.getAttribute("src"), "/api/vpk-html/assets/examples/page-read-path/page-read-path.html");
	assert.equal(frame.getAttribute("title"), "vpk-html gallery");
	const fallback = await renderGallery("/html?page=assets/templates/one-pager.html");
	assert.equal(fallback.frame.getAttribute("src"), "/api/vpk-html/index.html");
});

test("local artifacts need allowLocal (development)", async () => {
	const page = "local/artifacts/vpk-html/eu26-animation-explained/eu26-animation-explained.html";
	assert.equal((await renderGallery(`/html?page=${page}`)).frame.getAttribute("src"), "/api/vpk-html/index.html");
	assert.equal((await renderGallery(`/html?page=${page}`, { allowLocal: true })).frame.getAttribute("src"), `/api/vpk-html/${page}`);
});

test("a frame navigation is mirrored into ?page= and back to the index, keeping the frame's src", async () => {
	const { frame } = await renderGallery("/html?theme=dark");
	assert.equal(frame.getAttribute("src"), "/api/vpk-html/index.html");
	navigateFrame(frame, "/api/vpk-html/assets/diagrams/line-chart.html");
	assert.equal(new URLSearchParams(window.location.search).get("page"), "assets/diagrams/line-chart.html");
	assert.equal(new URLSearchParams(window.location.search).get("theme"), "dark", "other parameters stay");
	assert.equal(frame.getAttribute("src"), "/api/vpk-html/index.html", "mirroring never reloads the frame");
	navigateFrame(frame, "/api/vpk-html/index.html");
	assert.equal(new URLSearchParams(window.location.search).has("page"), false);
	assert.equal(window.location.pathname, "/html");
});
