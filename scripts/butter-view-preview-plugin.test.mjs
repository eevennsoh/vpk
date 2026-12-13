import assert from "node:assert/strict";
import test from "node:test";

import {
	butterCloneViewPreviewPlugin,
	butterLiveViewPreviewPlugin,
	butterViewPreviewPlugin,
	parseButterCloneLiveBase,
	rewriteScopedDeliverPickerRequest,
} from "./butter-view-preview-plugin.mjs";

// The lines the adapter rewrites, as they stand in the native Butter source.
const shell = [
	"const isFullButter = isFullButterPath(appPathname);",
	"const hideChrome = isCatalogRoute || currentPage?.hideChrome === true;",
].join("\n");
const experience = [
	"\tconst itemKey = new URLSearchParams(location.search).get('item');",
	"\tconst boardHidden = visible || openingDirectItem || !boardUsable;",
	"\tconst selectItem = React.useCallback(",
	"\t\t(key: string | null) => {",
	"\t\t\treturn key;",
	"\t\t},",
	"\t\t[],",
	"\t);",
	"\tconst returnToBoard = React.useCallback(() => selectItem(null), [selectItem]);",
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
		'const hideChrome = (isFullButter && (search.get("preview") === "work-item" || search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || isCatalogRoute || currentPage?.hideChrome === true;',
	);
	const isolatedExperience = plugin.transform(experience, "/native/packages/prototypes/butter/components/full-butter-experience.tsx");
	assert.ok(isolatedExperience.includes('const isWorkItemPreview = new URLSearchParams(location.search).get("preview") === "work-item";'));
	assert.ok(isolatedExperience.includes('const itemKey = new URLSearchParams(location.search).get("item") || (isWorkItemPreview ? "R1S-14" : null);'));
	assert.ok(isolatedExperience.includes("const boardHidden = isWorkItemPreview || visible || openingDirectItem || !boardUsable;"));
	assert.ok(isolatedExperience.includes('if (!key && new URLSearchParams(route.current.search).get("preview") === "work-item") return;'));
	assert.ok(isolatedExperience.includes("const returnToBoard = React.useCallback(() => { if (!isWorkItemPreview) selectItem(null); }, [isWorkItemPreview, selectItem]);"));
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
	assert.equal(feedback, "\tconst showFeedbackLayer = false && isGallery;");
	assert.equal(plugin.transformIndexHtml, undefined);
	assert.equal(plugin.transform("export {};", "/native/packages/prototypes/butter/other.ts"), undefined);
});

test("a clone is one build that shows the project and picks Board or List from the hash route's vpk-view parameter", () => {
	const plugin = butterCloneViewPreviewPlugin("dense");
	assert.throws(() => plugin.generateBundle(), /did not include \/packages\/prototypes\/butter\/butter-app\.tsx/u);
	assert.equal(
		plugin.transform(shell, "/native/packages/prototypes/butter/butter-app.tsx").split("\n")[1],
		'const hideChrome = (isFullButter && (search.get("preview") === "work-item" || search.get("vpk-view") === "board" || search.get("vpk-view") === "list")) || isCatalogRoute || currentPage?.hideChrome === true;',
	);
	assert.throws(() => plugin.generateBundle(), /did not include \/packages\/prototypes\/butter\/components\/full-butter-experience\.tsx/u);
	assert.ok(
		plugin
			.transform(experience, "/native/packages/prototypes/butter/components/full-butter-experience.tsx")
			.includes("const boardHidden = isWorkItemPreview || visible || openingDirectItem || !boardUsable;"),
	);
	const [readView, , storageKey] = plugin.transform(viewStorage, "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts").split("\n");
	assert.equal(readView, 'const vpkView = new URLSearchParams(globalThis.location?.hash.split("?")[1] ?? "").get("vpk-view");');
	const feedback = plugin.transform("\tconst showFeedbackLayer = isGallery;", "/native/services/gallery/src/app/App.tsx");
	assert.equal(feedback, "\tconst showFeedbackLayer = false && isGallery;");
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

test("a live clone server scopes BrowserRouter, saved views, and the Deliver agent picker under its clone base", () => {
	const cloneBase = parseButterCloneLiveBase("/prototypes/butter-clone/v1-agent-activity/");
	assert.deepEqual(cloneBase, {
		slug: "v1-agent-activity",
		basename: "/prototypes/butter-clone/v1-agent-activity",
		scopedPickerBase: "/prototypes/butter-clone/v1-agent-activity/__butter-deliver-agent-picker",
	});
	assert.equal(parseButterCloneLiveBase("/prototypes/butter/"), undefined);
	assert.equal(parseButterCloneLiveBase("/prototypes/butter-clone/Bad/"), undefined);

	const plugin = butterLiveViewPreviewPlugin({ base: "/prototypes/butter-clone/v1-agent-activity/" });
	const gallerySource = "\tconst showFeedbackLayer = isGallery;\n\treturn <BrowserRouter>{galleryShell}</BrowserRouter>;";
	assert.equal(
		plugin.transform(gallerySource, "/native/services/gallery/src/app/App.tsx"),
		'\tconst showFeedbackLayer = false && isGallery;\n\treturn <BrowserRouter basename="/prototypes/butter-clone/v1-agent-activity">{galleryShell}</BrowserRouter>;',
	);
	const [, , storageKey] = plugin.transform(viewStorage, "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts").split("\n");
	assert.equal(
		storageKey,
		"export const FULL_BUTTER_VIEWS_STORAGE_KEY = 'full-butter:R1S:views:v1' + \":vpk:clone:v1-agent-activity\" + (vpkInitialView ? \":vpk:\" + vpkInitialView : \"\");",
	);
	const virtualPicker = 'const base = "/__butter-deliver-agent-picker/";\nexport const islandUrl = base + \'island.js\';';
	assert.equal(
		plugin.transform(virtualPicker, "\0virtual:butter-deliver-agent-picker"),
		'const base = "/prototypes/butter-clone/v1-agent-activity/__butter-deliver-agent-picker/";\nexport const islandUrl = base + \'island.js\';',
	);

	// Middleware rewrites island.js/css requests and embedded asset URLs without touching public binaries or errors.
	const req = { url: "/prototypes/butter-clone/v1-agent-activity/__butter-deliver-agent-picker/island.js?retry=1" };
	let written = "";
	let removedHeader = "";
	const res = {
		statusCode: 200,
		removeHeader(name) { removedHeader = name; },
		write() { return true; },
		end(body) { written = Buffer.from(body).toString("utf8"); },
	};
	assert.equal(rewriteScopedDeliverPickerRequest(req, res, cloneBase.scopedPickerBase), true);
	assert.equal(req.url, "/__butter-deliver-agent-picker/island.js?retry=1");
	res.write('const avatar = "/__butter-deliver-agent-picker/public/avatar-agent/canva.png";');
	res.end();
	assert.equal(removedHeader, "content-length");
	assert.equal(written, 'const avatar = "/prototypes/butter-clone/v1-agent-activity/__butter-deliver-agent-picker/public/avatar-agent/canva.png";');

	const publicReq = { url: "/prototypes/butter-clone/v1-agent-activity/__butter-deliver-agent-picker/public/avatar-agent/canva.png" };
	const originalEnd = () => {};
	const publicRes = { end: originalEnd, write: () => true };
	assert.equal(rewriteScopedDeliverPickerRequest(publicReq, publicRes, cloneBase.scopedPickerBase), true);
	assert.equal(publicReq.url, "/__butter-deliver-agent-picker/public/avatar-agent/canva.png");
	assert.equal(publicRes.end, originalEnd);

	assert.equal(rewriteScopedDeliverPickerRequest({ url: "/prototypes/butter/ready" }, { end: originalEnd, write: () => true }, cloneBase.scopedPickerBase), false);
});

test("addBrowserRouterBasename handles source-tagged JSX and compiled createElement / jsxDEV forms", () => {
	const plugin = butterLiveViewPreviewPlugin({ base: "/prototypes/butter-clone/v1-agent-activity/" });
	const appId = "/native/services/gallery/src/app/App.tsx";

	const sourceTagged = [
		"\tconst showFeedbackLayer = isGallery;",
		'\treturn <BrowserRouter data-ds-source="services/gallery/src/app/App.tsx:1145:3" data-ds-source-tag="BrowserRouter">{galleryShell}</BrowserRouter>;',
	].join("\n");
	assert.equal(
		plugin.transform(sourceTagged, appId),
		[
			"\tconst showFeedbackLayer = false && isGallery;",
			'\treturn <BrowserRouter data-ds-source="services/gallery/src/app/App.tsx:1145:3" data-ds-source-tag="BrowserRouter" basename="/prototypes/butter-clone/v1-agent-activity">{galleryShell}</BrowserRouter>;',
		].join("\n"),
	);

	const createElementSource = [
		"\tconst showFeedbackLayer = isGallery;",
		"\treturn React.createElement(BrowserRouter, null, galleryShell);",
	].join("\n");
	assert.equal(
		plugin.transform(createElementSource, appId),
		[
			"\tconst showFeedbackLayer = false && isGallery;",
			'\treturn React.createElement(BrowserRouter, { basename: "/prototypes/butter-clone/v1-agent-activity" }, galleryShell);',
		].join("\n"),
	);

	const jsxDevSource = [
		"\tconst showFeedbackLayer = isGallery;",
		'\treturn jsxDEV(BrowserRouter, { children: galleryShell }, void 0, false, { fileName: "App.tsx", lineNumber: 1145 }, this);',
	].join("\n");
	assert.equal(
		plugin.transform(jsxDevSource, appId),
		[
			"\tconst showFeedbackLayer = false && isGallery;",
			'\treturn jsxDEV(BrowserRouter, { basename: "/prototypes/butter-clone/v1-agent-activity", children: galleryShell }, void 0, false, { fileName: "App.tsx", lineNumber: 1145 }, this);',
		].join("\n"),
	);
});
