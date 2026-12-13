import {
	readButterCloneLivePreview, startButterV2LivePreview, type ButterLivePreview,
} from "@/components/projects/butter-v2/preview-server";
import { butterCloneBuild, readActiveButterPreviewBuild } from "@/lib/butter-v2-preview-build.mjs";
import {
	BUTTER_CLONE_SURFACES, getButterCloneFrameSrc, getButterCloneLiveSrc, getButterV2BoardListQueryString,
	getButterV2QueryString, getButterV2WorkItemQueryString, resolveButterCloneLivePorts,
	type ButterCloneSurface, type ButterV2SearchParams,
} from "@/lib/butter-v2-runtime";
import { readProtoboxClones } from "@/lib/protobox-clones.mjs";

export { BUTTER_CLONE_SURFACES, getButterCloneFrameSrc, type ButterCloneSurface };

type ButterCloneEntry = { location: string } | { problem: string };

interface ResolveButterCloneEntryOptions {
	livePorts?: ReadonlyMap<string, number>;
	startLivePreview?: (preview: Readonly<ButterLivePreview>) => Promise<boolean>;
}

/** Finds where a clone's live server (when configured) or latest saved build shows `surface`. */
export async function resolveButterCloneEntry(
	slug: string,
	surface: ButterCloneSurface,
	params: Readonly<ButterV2SearchParams>,
	root = process.cwd(),
	options: Readonly<ResolveButterCloneEntryOptions> = {},
): Promise<ButterCloneEntry> {
	const build = butterCloneBuild(slug);
	const clone = build ? (await readProtoboxClones(root, "butter-v2")).find((candidate) => candidate.slug === slug) : undefined;
	if (!build || !clone) return { problem: `This VPK checkout has no Butter clone named ${slug}.` };
	if (clone.scope !== "project" && !clone.scope.includes(surface)) {
		return { problem: `${clone.name} was cloned for ${clone.scope.join(", ")}, so it doesn’t show this ${surface === "project" ? "project" : "component"}.` };
	}

	const preferSaved = params.previewRuntime === "saved";
	const livePorts = options.livePorts ?? resolveButterCloneLivePorts(process.env.VPK_BUTTER_CLONE_LIVE_PORTS);
	const livePort = preferSaved ? undefined : livePorts.get(slug);
	if (livePort) {
		const livePreview = await readButterCloneLivePreview(slug, clone.worktree, livePort, root);
		const start = options.startLivePreview ?? startButterV2LivePreview;
		if (livePreview && await start(livePreview)) {
			return { location: getButterCloneLiveSrc(slug, surface, params) };
		}
	}

	const saved = await readActiveButterPreviewBuild(build, root);
	if (!saved) return { problem: `${clone.name} has no saved build yet. Run pnpm run protobox:clone build butter-v2 ${slug}.` };

	const query = surface === "project"
		? getButterV2QueryString(params)
		: surface === "work-item" ? getButterV2WorkItemQueryString(params) : getButterV2BoardListQueryString(surface, params);
	return { location: `${saved.base}index.html#${saved.entryPath}${query}` };
}
