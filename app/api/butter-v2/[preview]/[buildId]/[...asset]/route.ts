import { readButterV2LivePreview, startButterV2LivePreview } from "@/components/projects/butter-v2/preview-server";
import {
	getButterV2LiveBoardListSrc, getButterV2LiveWorkItemSrc, getButterV2QueryString, getButterV2WorkItemQueryString,
	isLocalButterV2Request, resolveButterV2LivePort,
} from "@/lib/butter-v2-runtime";
import { BUTTER_CLONE_SURFACES, resolveButterCloneEntry } from "@/components/projects/butter-v2/clone-preview.server";
import {
	BUTTER_CLONE_ENTRY, butterCloneBuild, butterCloneSlug, isButterPreviewBuild, readActiveButterPreviewBuild, readButterPreviewAsset,
} from "@/lib/butter-v2-preview-build.mjs";

async function openLivePreview(preview: "work-item" | "board" | "list", request: Request) {
	const search = new URL(request.url).searchParams;
	const params = { item: search.get("item") ?? undefined, role: search.get("role") ?? undefined };
	const runtime = await readButterV2LivePreview(resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT));
	if (runtime && await startButterV2LivePreview(runtime)) {
		// One live server shows every preview; Board and List are picked by its view parameter.
		const location = preview === "work-item" ? getButterV2LiveWorkItemSrc(params) : getButterV2LiveBoardListSrc(preview, params);
		return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
	}

	const saved = await readActiveButterPreviewBuild(preview);
	if (!saved) return new Response("The Butter preview couldn’t start.", { status: 503 });
	const query = preview === "work-item" ? getButterV2WorkItemQueryString(params) : getButterV2QueryString({ role: params.role });
	return new Response(null, { status: 302, headers: { Location: `${saved.base}index.html#${saved.entryPath}${query}`, "Cache-Control": "no-store" } });
}

/** A clone is shown from its live dev server when configured, or from its latest saved build. */
async function openClonePreview(request: Request) {
	const search = new URL(request.url).searchParams;
	const clone = search.get("clone");
	const surface = BUTTER_CLONE_SURFACES.find((candidate) => candidate === search.get("surface"));
	if (!clone || !surface) return new Response(null, { status: 404 });
	const entry = await resolveButterCloneEntry(clone, surface, {
		item: search.get("item") ?? undefined,
		role: search.get("role") ?? undefined,
		previewRuntime: search.get("previewRuntime") ?? undefined,
	});
	if ("problem" in entry) {
		return new Response(entry.problem, { status: 404, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });
	}
	return new Response(null, { status: 302, headers: { Location: entry.location, "Cache-Control": "no-store" } });
}

export async function GET(request: Request, { params }: Readonly<{ params: Promise<{ preview: string; buildId: string; asset: string[] }> }>) {
	if (process.env.NODE_ENV !== "development" || !isLocalButterV2Request(request.headers) || request.headers.get("sec-fetch-site") === "cross-site") {
		return new Response(null, { status: 404 });
	}
	const { preview, buildId, asset } = await params;
	const isEntry = asset.length === 1 && asset[0] === "index.html";
	if (BUTTER_CLONE_ENTRY === new URL(request.url).pathname) return openClonePreview(request);
	const build = isButterPreviewBuild(preview) ? preview : butterCloneBuild(butterCloneSlug(preview));
	if (!build) return new Response(null, { status: 404 });
	if (isButterPreviewBuild(build) && buildId === "live" && isEntry) return openLivePreview(build, request);
	const file = await readButterPreviewAsset(build, buildId, asset);
	if (!file) return new Response(null, { status: 404 });

	return new Response(file.body, {
		headers: {
			"Cache-Control": "private, no-store",
			"Content-Security-Policy": "frame-ancestors 'self'",
			"Content-Type": file.contentType,
			"Cross-Origin-Resource-Policy": "same-origin",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
