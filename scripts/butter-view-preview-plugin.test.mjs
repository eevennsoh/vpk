import assert from "node:assert/strict";
import test from "node:test";

import { butterCloneViewPreviewPlugin, butterLiveViewPreviewPlugin, butterViewPreviewPlugin } from "./butter-view-preview-plugin.mjs";

// The lines the adapter rewrites, as they stand in the native Butter source.
const shell = [
	"const isFullButter = isFullButterPath(appPathname);",
	"const hideChrome = isCatalogRoute || currentPage?.hideChrome === true;",
].join("\n");
const viewStorage = [
	"export const FULL_BUTTER_VIEWS_STORAGE_KEY = 'full-butter:R1S:views:v1';",
	"const empty = {",
	"	defaultViewId: null,",
	"};",
	"const stored = {",
	"	defaultViewId: typeof parsed.defaultViewId === 'string' ? parsed.defaultViewId : null,",
	"};",
].join("\n");

test("each Butter view builds as its own component with its own default view and saved state", () => {
	for (const [view, other] of [["board", "list"], ["list", "board"]]) {
		const plugin = butterViewPreviewPlugin(view);
		assert.equal(
			plugin.transform(shell, "/native/packages/prototypes/butter/butter-app.tsx").split("\n")[1],
			"const hideChrome = isFullButter || isCatalogRoute || currentPage?.hideChrome === true;",
		);
		const adapted = plugin.transform(viewStorage, "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts");
		assert.deepEqual(adapted.split("\n"), [
			`export const FULL_BUTTER_VIEWS_STORAGE_KEY = 'full-butter:R1S:views:v1' + ":vpk:${view}";`,
			"const empty = {",
			`	defaultViewId: "${view}",`,
			"};",
			"const stored = {",
			`	defaultViewId: typeof parsed.defaultViewId === 'string' ? parsed.defaultViewId : "${view}",`,
			"};",
		]);
		assert.ok(!adapted.includes(other));
		assert.equal(plugin.transform("export {};", "/native/packages/prototypes/butter/other.ts"), undefined);
		assert.equal(plugin.transformIndexHtml.handler('<script type="module" src="/main.tsx"></script>'), '<script type="module" src="/butter-main.tsx"></script>');
		plugin.generateBundle();
	}
});

test("the live server picks the view from the page's vpk-view parameter and leaves Full Butter alone without it", () => {
	const plugin = butterLiveViewPreviewPlugin();
	assert.equal(
		plugin.transform(shell, "/native/packages/prototypes/butter/butter-app.tsx?t=1").split("\n")[1],
		'const hideChrome = (isFullButter && (search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || isCatalogRoute || currentPage?.hideChrome === true;',
	);
	assert.deepEqual(plugin.transform(viewStorage, "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts").split("\n"), [
		'const vpkView = new URLSearchParams(globalThis.location?.search).get("vpk-view");',
		'const vpkInitialView = vpkView === "list" || vpkView === "board" ? vpkView : null;',
		"export const FULL_BUTTER_VIEWS_STORAGE_KEY = 'full-butter:R1S:views:v1' + (vpkInitialView ? \":vpk:\" + vpkInitialView : \"\");",
		"const empty = {",
		"	defaultViewId: vpkInitialView,",
		"};",
		"const stored = {",
		"	defaultViewId: typeof parsed.defaultViewId === 'string' ? parsed.defaultViewId : vpkInitialView,",
		"};",
	]);
	const feedback = plugin.transform("\tconst showFeedbackLayer = isGallery;", "/native/services/gallery/src/app/App.tsx");
	assert.match(feedback, /vpkCatalogSearch = new URLSearchParams\(globalThis\.location\?\.search\)/u);
	assert.match(feedback, /vpkCatalogView !== "board" && vpkCatalogView !== "list" && isGallery;$/u);
	assert.equal(plugin.transformIndexHtml, undefined);
	assert.equal(plugin.transform("export {};", "/native/packages/prototypes/butter/other.ts"), undefined);
});

test("a clone is one build that shows the project and picks Board or List from the hash route's vpk-view parameter", () => {
	const plugin = butterCloneViewPreviewPlugin("dense");
	assert.throws(() => plugin.generateBundle(), /did not include \/packages\/prototypes\/butter\/butter-app\.tsx/u);
	assert.equal(
		plugin.transform(shell, "/native/packages/prototypes/butter/butter-app.tsx").split("\n")[1],
		'const hideChrome = (isFullButter && (search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || isCatalogRoute || currentPage?.hideChrome === true;',
	);
	const [readView, , storageKey] = plugin.transform(viewStorage, "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts").split("\n");
	assert.equal(readView, 'const vpkView = new URLSearchParams(globalThis.location?.hash.split("?")[1] ?? "").get("vpk-view");');
	const feedback = plugin.transform("\tconst showFeedbackLayer = isGallery;", "/native/services/gallery/src/app/App.tsx");
	assert.match(feedback, /vpkCatalogSearch = new URLSearchParams\(globalThis\.location\?\.hash\.split\("\?"\)\[1\] \?\? ""\)/u);
	assert.match(feedback, /vpkCatalogSearch\.get\("preview"\) !== "work-item"/u);
	// Clones share the VPK origin, so each keeps its saved views under its own name.
	assert.equal(storageKey, "export const FULL_BUTTER_VIEWS_STORAGE_KEY = 'full-butter:R1S:views:v1' + \":vpk:clone:dense\" + (vpkInitialView ? \":vpk:\" + vpkInitialView : \"\");");
	const [, , otherKey] = butterCloneViewPreviewPlugin("wide").transform(viewStorage, "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts").split("\n");
	assert.notEqual(otherKey, storageKey);
	assert.throws(() => butterCloneViewPreviewPlugin(), /Specify the clone/u);
	assert.throws(() => butterCloneViewPreviewPlugin('x" + alert(1) + "'), /Specify the clone/u);
	// The clone keeps Butter's own entry, so its document is left as it is.
	assert.equal(plugin.transformIndexHtml, undefined);
	plugin.generateBundle();
});

test("a build fails when the native source no longer matches or a file was left out", () => {
	const plugin = butterViewPreviewPlugin("list");
	assert.throws(() => plugin.generateBundle(), /did not include \/packages\/prototypes\/butter\/butter-app\.tsx/u);
	assert.throws(
		() => plugin.transform("export const KEY = 'renamed';", "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts"),
		/no longer matches \/packages\/prototypes\/butter\/lib\/utils\/full-butter-view-storage\.ts/u,
	);
	assert.throws(() => butterViewPreviewPlugin("timeline"), /board or list/u);
});
