const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../scripts/lib/render-component.js");

test("the Agent activity gallery opens its default or requested clone and keeps a fallback without one", async (t) => {
	const originalEnvironment = process.env.NODE_ENV;
	process.env.NODE_ENV = "development";
	t.after(() => {
		if (originalEnvironment === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = originalEnvironment;
	});

	for (const { registered, params = {}, environment = "development", expected } of [
		{ registered: true, expected: "v1-agent-activity&surface=work-item" },
		{ registered: false },
		{ registered: true, params: { clone: "another-clone", item: "R1S-2" }, expected: "another-clone&surface=work-item&item=R1S-2" },
		{ registered: false, params: { clone: "missing-clone" }, expected: "missing-clone&surface=work-item" },
		{ registered: true, environment: "production" },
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
				"@/lib/protobox-clones.mjs": `export const readProtoboxClones = async (_root, project) => project === "butter-v2" && ${registered} ? [{ slug: "v1-agent-activity" }] : [];`,
				"@/components/projects/butter-v2/preview-server": "export const readButterV2LivePreview = async () => true;",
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
			assert.equal(frame?.getAttribute("data-src") ?? null, expected
				? `/api/butter-v2/clone/latest/index.html?clone=${expected}`
				: null);
			if (!expected) assert.equal(view.container.textContent, "Fallback work item");
		} finally {
			await view.unmount();
		}
	}
});
