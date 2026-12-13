const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../scripts/lib/render-component.js");

test("the Agent activity gallery uses the shared Butter v2 Work Item preview, honors an explicit clone, and keeps a fallback", async (t) => {
	const originalEnvironment = process.env.NODE_ENV;
	process.env.NODE_ENV = "development";
	t.after(() => {
		if (originalEnvironment === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = originalEnvironment;
	});

	for (const { live, params = {}, environment = "development", expected } of [
		{ live: true, expected: "/api/butter-v2/work-item/live/index.html?item=R1S-14&preview=work-item" },
		{ live: true, params: { item: "R1S-2" }, expected: "/api/butter-v2/work-item/live/index.html?item=R1S-2&preview=work-item" },
		{ live: false, expected: null },
		{ live: true, params: { clone: "another-clone", item: "R1S-2" }, expected: "/api/butter-v2/clone/latest/index.html?clone=another-clone&surface=work-item&item=R1S-2" },
		{ live: true, environment: "production", expected: null },
	]) {
		process.env.NODE_ENV = environment;
		const view = await renderComponent({
			source: `
				import { Suspense, use } from "react";
				import { ButterV1Workspace } from "@/components/projects/butter-v1/workspace";
				const workspace = ButterV1Workspace({ searchParams: Promise.resolve(${JSON.stringify(params)}) });
				function Resolved() { return use(workspace); }
				export default function Probe() { return <Suspense fallback={null}><Resolved /></Suspense>; }
			`,
			mocks: {
				"next/headers": 'export const headers = async () => new Headers({ host: "vpk.localhost" });',
				"@/components/projects/butter-v2/preview-server": `export const readButterV2LivePreview = async () => ${live};`,
				"@/components/projects/butter-v2/frame": 'export function ButterV2Frame({ label, src }) { return <div aria-label={label} data-src={src} />; }',
				"@/lib/butter-v2-preview-build.mjs": `
					export const BUTTER_CLONE_ENTRY = "/api/butter-v2/clone/latest/index.html";
					export const butterCloneBuild = (slug) => "clone-" + slug;
					export const butterPreviewBuildBase = (kind, id) => "/api/butter-v2/" + kind + "/" + id + "/";
					export const readActiveButterPreviewBuild = async () => undefined;
				`,
				"@/components/website/demos/projects/butter-v1-demo": 'export default function Demo({ agentActivityPreview }) { return <div>{agentActivityPreview ?? "Fallback work item"}</div>; }',
			},
		});
		try {
			const frame = view.container.querySelector('[aria-label="Project Butter v1 Agent activity"]');
			assert.equal(frame?.getAttribute("data-src") ?? null, expected);
			if (!expected) assert.equal(view.container.textContent, "Fallback work item");
		} finally {
			await view.unmount();
		}
	}
});
