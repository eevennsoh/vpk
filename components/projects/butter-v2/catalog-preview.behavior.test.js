const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../scripts/lib/render-component.js");

const WORK_ITEM_PREVIEW = `
import { Suspense, use } from "react";
import { resolveButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview.server";

const preview = resolveButterCatalogPreview("jira-work-item", Promise.resolve({}));

function ResolvedPreview() {
	const saved = use(preview);
	return <p>{saved?.frameSrc ?? "Work Item fixture"}</p>;
}

export default function Probe() {
	return <Suspense fallback={null}><ResolvedPreview /></Suspense>;
}
`;

test("a local Work Item preview falls back to its fixture until a saved build exists", async (t) => {
	const originalEnvironment = process.env.NODE_ENV;
	process.env.NODE_ENV = "development";
	t.after(() => {
		if (originalEnvironment === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = originalEnvironment;
	});

	const build = {
		base: "/api/butter-v2/work-item/0123456789a-saved/",
		entryPath: "/teamwork/jira/full-butter",
	};
	for (const savedBuild of [undefined, build]) {
		const view = await renderComponent({
			source: WORK_ITEM_PREVIEW,
			mocks: {
				"next/headers": 'export const headers = async () => new Headers({ host: "vpk.localhost" });',
				"@/lib/butter-v2-preview-build.mjs": `export const readActiveButterPreviewBuild = async () => (${savedBuild ? JSON.stringify(savedBuild) : "undefined"});`,
			},
		});
		try {
			const expected = savedBuild ? `${build.base}index.html#${build.entryPath}?item=R1S-14&preview=work-item` : "Work Item fixture";
			assert.equal(view.container.textContent, expected);
		} finally {
			await view.unmount();
		}
	}
});
