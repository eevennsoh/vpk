import { headers } from "next/headers";

import { readActiveButterPreviewBuild } from "@/lib/butter-v2-preview-build.mjs";
import { getButterV2QueryString, isLocalButterV2Request, type ButterV2SearchParams } from "@/lib/butter-v2-runtime";

const previewsBySlug = [
	["jira-work-item", { kind: "work-item", name: "Work Item" }],
	["jira-kanban", { kind: "board-list", name: "Board", view: "board" }],
	["jira-list", { kind: "board-list", name: "List", view: "list" }],
] as const;
const previews = new Map<string, (typeof previewsBySlug)[number][1]>(previewsBySlug);

export async function resolveButterCatalogPreview(slug: string, searchParams: Promise<ButterV2SearchParams>) {
	const preview = previews.get(slug);
	if (!preview || process.env.NODE_ENV !== "development" || !isLocalButterV2Request(await headers())) return undefined;

	const build = await readActiveButterPreviewBuild(preview.kind);
	if (!build) return undefined;

	const params = await searchParams;
	const item = preview.kind === "work-item" && typeof params.item === "string" ? params.item.trim() : "";
	const fullscreenQuery = getButterV2QueryString(preview.kind === "work-item" ? params : { role: params.role });
	const frameQuery = preview.kind === "work-item"
		? getButterV2QueryString({ item: item || "R1S-14", role: params.role }) + "&preview=work-item"
		: fullscreenQuery;
	const documentQuery = preview.kind === "board-list" ? `?vpk-view=${preview.view}` : "";
	return {
		name: preview.name,
		frameSrc: `${build.base}index.html${documentQuery}#${build.entryPath}${frameQuery}`,
		fullscreenHref: `/preview/blocks/${slug}${fullscreenQuery}`,
	};
}
