import { headers } from "next/headers";

import { readButterV2LivePreview } from "@/components/projects/butter-v2/preview-server";
import { butterPreviewBuildBase, readActiveButterPreviewBuild } from "@/lib/butter-v2-preview-build.mjs";
import {
	getButterCloneFrameSrc, getButterV2PageQueryString, getButterV2QueryString, getButterV2WorkItemQueryString,
	isLocalButterV2Request, resolveButterV2LivePort,
	type ButterV2SearchParams,
} from "@/lib/butter-v2-runtime";

const previewsBySlug = [
	["jira-work-item", { kind: "work-item", name: "Work Item" }],
	["jira-kanban", { kind: "board", name: "Board" }],
	["jira-list", { kind: "list", name: "List" }],
] as const;
const previews = new Map<string, (typeof previewsBySlug)[number][1]>(previewsBySlug);

export async function resolveButterCatalogPreview(slug: string, searchParams: Promise<ButterV2SearchParams>) {
	const preview = previews.get(slug);
	if (!preview || process.env.NODE_ENV !== "development" || !isLocalButterV2Request(await headers())) return undefined;

	const params = await searchParams;
	const preferSaved = params.previewRuntime === "saved";
	if (typeof params.clone === "string") {
		const shown = preview.kind === "work-item"
			? params
			: { role: params.role, clone: params.clone, previewRuntime: params.previewRuntime };
		const fullscreenQuery = new URLSearchParams(getButterV2PageQueryString(shown));
		if (preferSaved) fullscreenQuery.set("previewRuntime", "saved");
		return {
			name: preview.name,
			frameSrc: getButterCloneFrameSrc(params.clone, preview.kind, shown),
			fullscreenHref: `/preview/blocks/${slug}${fullscreenQuery.size ? `?${fullscreenQuery}` : ""}`,
		};
	}
	const query = getButterV2QueryString(preview.kind === "work-item" ? params : { role: params.role });
	const fullscreenQuery = new URLSearchParams(query);
	if (preferSaved) fullscreenQuery.set("previewRuntime", "saved");
	const fullscreenHref = `/preview/blocks/${slug}${fullscreenQuery.size ? `?${fullscreenQuery}` : ""}`;
	const frameQuery = preview.kind === "work-item"
		? getButterV2WorkItemQueryString(params)
		: query;
	if (!preferSaved && await readButterV2LivePreview(resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT))) {
		// The live route opens Board or List from the preview kind in its path.
		return { name: preview.name, frameSrc: `${butterPreviewBuildBase(preview.kind, "live")}index.html${frameQuery}`, fullscreenHref };
	}

	const build = await readActiveButterPreviewBuild(preview.kind);
	if (!build) return undefined;
	return {
		name: preview.name,
		frameSrc: `${build.base}index.html#${build.entryPath}${frameQuery}`,
		fullscreenHref,
	};
}
