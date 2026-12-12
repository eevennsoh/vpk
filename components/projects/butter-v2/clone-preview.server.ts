import { BUTTER_CLONE_ENTRY, butterCloneBuild, readActiveButterPreviewBuild } from "@/lib/butter-v2-preview-build.mjs";
import {
	getButterV2BoardListQueryString, getButterV2QueryString, getButterV2WorkItemQueryString, type ButterV2SearchParams,
} from "@/lib/butter-v2-runtime";
import { readProtoboxClones } from "@/lib/protobox-clones.mjs";

/** What a VPK route shows from a clone: the whole project or one of its components. */
export const BUTTER_CLONE_SURFACES = ["project", "work-item", "board", "list"] as const;
export type ButterCloneSurface = (typeof BUTTER_CLONE_SURFACES)[number];

/**
 * The frame address for `?clone=<slug>` on a VPK route. It opens the clone's
 * latest saved build, or says in the frame why the clone can't be shown.
 */
export function getButterCloneFrameSrc(clone: string, surface: ButterCloneSurface, { item, role }: Readonly<ButterV2SearchParams>) {
	const query = new URLSearchParams({ clone, surface });
	if (typeof item === "string") query.set("item", item);
	if (typeof role === "string") query.set("role", role);
	return `${BUTTER_CLONE_ENTRY}?${query}`;
}

type ButterCloneEntry = { location: string } | { problem: string };

/** Finds where a clone's latest saved build shows `surface`. */
export async function resolveButterCloneEntry(
	slug: string,
	surface: ButterCloneSurface,
	params: Readonly<ButterV2SearchParams>,
	root = process.cwd(),
): Promise<ButterCloneEntry> {
	const build = butterCloneBuild(slug);
	const clone = build ? (await readProtoboxClones(root, "butter-v2")).find((candidate) => candidate.slug === slug) : undefined;
	if (!build || !clone) return { problem: `This VPK checkout has no Butter clone named ${slug}.` };
	if (clone.scope !== "project" && !clone.scope.includes(surface)) {
		return { problem: `${clone.name} was cloned for ${clone.scope.join(", ")}, so it doesn’t show this ${surface === "project" ? "project" : "component"}.` };
	}
	const saved = await readActiveButterPreviewBuild(build, root);
	if (!saved) return { problem: `${clone.name} has no saved build yet. Run pnpm run protobox:clone build butter-v2 ${slug}.` };

	const query = surface === "project"
		? getButterV2QueryString(params)
		: surface === "work-item" ? getButterV2WorkItemQueryString(params) : getButterV2BoardListQueryString(surface, params);
	return { location: `${saved.base}index.html#${saved.entryPath}${query}` };
}
