const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../scripts/lib/render-component.js");

const catalogPreview = (slug, params) => `
import { Suspense, use } from "react";
import { resolveButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview.server";

const preview = resolveButterCatalogPreview(${JSON.stringify(slug)}, Promise.resolve(${JSON.stringify(params)}));

function ResolvedPreview() {
	const resolved = use(preview);
	return <p data-fullscreen={resolved?.fullscreenHref}>{resolved?.frameSrc ?? "Catalog fixture"}</p>;
}

export default function Probe() {
	return <Suspense fallback={null}><ResolvedPreview /></Suspense>;
}
`;

test("the local Butter catalog defaults to live previews and keeps saved previews available", async (t) => {
	const originalEnvironment = process.env.NODE_ENV;
	const originalLivePort = process.env.VPK_BUTTER_V2_LIVE_PORT;
	process.env.NODE_ENV = "development";
	process.env.VPK_BUTTER_V2_LIVE_PORT = "52060";
	t.after(() => {
		if (originalEnvironment === undefined) delete process.env.NODE_ENV;
		else process.env.NODE_ENV = originalEnvironment;
		if (originalLivePort === undefined) delete process.env.VPK_BUTTER_V2_LIVE_PORT;
		else process.env.VPK_BUTTER_V2_LIVE_PORT = originalLivePort;
	});

	const saved = {
		"work-item": { base: "/api/butter-v2/work-item/0123456789a-saved/", entryPath: "/teamwork/jira/full-butter" },
		board: { base: "/api/butter-v2/board/0123456789a-saved/", entryPath: "/teamwork/jira/full-butter" },
		list: { base: "/api/butter-v2/list/0123456789b-saved/", entryPath: "/teamwork/jira/full-butter" },
	};
	for (const { slug, params = {}, live, builds = saved, expected, fullscreenQuery = "" } of [
		{ slug: "jira-work-item", live: false, builds: {}, expected: "Catalog fixture" },
		{ slug: "jira-work-item", live: false, expected: `${saved["work-item"].base}index.html#${saved["work-item"].entryPath}?item=R1S-14&preview=work-item` },
		{ slug: "jira-work-item", live: true, expected: "/api/butter-v2/work-item/live/index.html?item=R1S-14&preview=work-item" },
		{ slug: "jira-kanban", live: true, expected: "/api/butter-v2/board/live/index.html" },
		{ slug: "jira-kanban", live: false, expected: `${saved.board.base}index.html#${saved.board.entryPath}` },
		{
			slug: "jira-list", params: { item: "R1S-14", role: "member" }, live: true,
			expected: "/api/butter-v2/list/live/index.html?role=member", fullscreenQuery: "?role=member",
		},
		{
			slug: "jira-list", params: { role: "member", previewRuntime: "saved" }, live: true,
			expected: `${saved.list.base}index.html#${saved.list.entryPath}?role=member`,
			fullscreenQuery: "?role=member&previewRuntime=saved",
		},
		// A clone is shown from its own saved build, whether or not the live preview runs.
		{
			slug: "jira-work-item", params: { item: "R1S-2", clone: "dense" }, live: true,
			expected: "/api/butter-v2/clone/latest/index.html?clone=dense&surface=work-item&item=R1S-2", fullscreenQuery: "?item=R1S-2&clone=dense",
		},
		{
			slug: "jira-kanban", params: { item: "R1S-2", role: "member", clone: "dense" }, live: false, builds: {},
			expected: "/api/butter-v2/clone/latest/index.html?clone=dense&surface=board&role=member", fullscreenQuery: "?role=member&clone=dense",
		},
		{
			slug: "jira-list", params: { clone: "dense", previewRuntime: "saved" }, live: true,
			expected: "/api/butter-v2/clone/latest/index.html?clone=dense&surface=list&previewRuntime=saved",
			fullscreenQuery: "?clone=dense&previewRuntime=saved",
		},
		{
			slug: "jira-work-item", params: { item: "R1S-2", clone: "dense", previewRuntime: "saved" }, live: true,
			expected: "/api/butter-v2/clone/latest/index.html?clone=dense&surface=work-item&item=R1S-2&previewRuntime=saved",
			fullscreenQuery: "?item=R1S-2&clone=dense&previewRuntime=saved",
		},
	]) {
		const view = await renderComponent({
			source: catalogPreview(slug, params),
			mocks: {
				"next/headers": 'export const headers = async () => new Headers({ host: "vpk.localhost" });',
				"@/components/projects/butter-v2/preview-server": `export const readButterV2LivePreview = async (port) => port === 52060 && ${live};`,
				"@/lib/butter-v2-preview-build.mjs": `
					export const butterPreviewBuildBase = (kind, id) => "/api/butter-v2/" + kind + "/" + id + "/";
					export const BUTTER_CLONE_ENTRY = "/api/butter-v2/clone/latest/index.html";
					export const butterCloneBuild = (slug) => "clone-" + slug;
					export const readActiveButterPreviewBuild = async (kind) => (${JSON.stringify(builds)})[kind];
				`,
			},
		});
		try {
			assert.equal(view.container.textContent, expected, slug);
			assert.equal(view.container.querySelector("p")?.getAttribute("data-fullscreen"),
				expected === "Catalog fixture" ? null : `/preview/blocks/${slug}${fullscreenQuery}`, slug);
		} finally {
			await view.unmount();
		}
	}
});
