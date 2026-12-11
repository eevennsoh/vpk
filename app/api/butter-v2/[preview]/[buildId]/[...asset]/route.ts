import { readButterV2LivePreview, startButterV2LivePreview } from "@/components/projects/butter-v2/preview-server";
import {
	getButterV2LiveBoardListSrc, getButterV2LiveWorkItemSrc, getButterV2QueryString, getButterV2WorkItemQueryString,
	isLocalButterV2Request, resolveButterV2LivePort,
} from "@/lib/butter-v2-runtime";
import { isButterPreviewBuild, readActiveButterPreviewBuild, readButterPreviewAsset } from "@/lib/butter-v2-preview-build.mjs";

async function openLivePreview(preview: "work-item" | "board-list", request: Request) {
	const search = new URL(request.url).searchParams;
	const params = { item: search.get("item") ?? undefined, role: search.get("role") ?? undefined };
	const view = search.get("vpk-view") === "list" ? "list" : "board";
	const runtime = await readButterV2LivePreview(resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT));
	if (runtime && await startButterV2LivePreview(runtime)) {
		const location = preview === "work-item" ? getButterV2LiveWorkItemSrc(params) : getButterV2LiveBoardListSrc(view, params);
		return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
	}

	const saved = await readActiveButterPreviewBuild(preview);
	if (!saved) return new Response("The Butter preview couldn’t start.", { status: 503 });
	const location = preview === "work-item"
		? `${saved.base}index.html#${saved.entryPath}${getButterV2WorkItemQueryString(params)}`
		: `${saved.base}index.html?vpk-view=${view}#${saved.entryPath}${getButterV2QueryString({ role: params.role })}`;
	return new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });
}

export async function GET(request: Request, { params }: Readonly<{ params: Promise<{ preview: string; buildId: string; asset: string[] }> }>) {
	if (process.env.NODE_ENV !== "development" || !isLocalButterV2Request(request.headers) || request.headers.get("sec-fetch-site") === "cross-site") {
		return new Response(null, { status: 404 });
	}
	const { preview, buildId, asset } = await params;
	if (!isButterPreviewBuild(preview)) return new Response(null, { status: 404 });
	if (buildId === "live" && asset.length === 1 && asset[0] === "index.html") {
		return openLivePreview(preview, request);
	}
	const file = await readButterPreviewAsset(preview, buildId, asset);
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
