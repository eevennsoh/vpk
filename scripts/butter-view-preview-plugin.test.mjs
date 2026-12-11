import assert from "node:assert/strict";
import test from "node:test";

import { butterViewPreviewPlugin } from "./butter-view-preview-plugin.mjs";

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

test("a build fails when the native source no longer matches or a file was left out", () => {
	const plugin = butterViewPreviewPlugin("list");
	assert.throws(() => plugin.generateBundle(), /did not include \/packages\/prototypes\/butter\/butter-app\.tsx/u);
	assert.throws(
		() => plugin.transform("export const KEY = 'renamed';", "/native/packages/prototypes/butter/lib/utils/full-butter-view-storage.ts"),
		/no longer matches \/packages\/prototypes\/butter\/lib\/utils\/full-butter-view-storage\.ts/u,
	);
	assert.throws(() => butterViewPreviewPlugin("timeline"), /board or list/u);
});
