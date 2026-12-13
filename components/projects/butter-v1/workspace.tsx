import { resolveButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview.server";
import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
import ButterDemo from "@/components/website/demos/projects/butter-v1-demo";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";
import { readProtoboxClones } from "@/lib/protobox-clones.mjs";

const AGENT_ACTIVITY_CLONE = "v1-agent-activity";

export async function ButterV1Workspace({ searchParams }: Readonly<{ searchParams?: Promise<ButterV2SearchParams> }> = {}) {
	const params: ButterV2SearchParams = process.env.NODE_ENV === "development" && searchParams ? await searchParams : {};
	const requestedClone = typeof params.clone === "string" ? params.clone : undefined;
	const clone = requestedClone ?? AGENT_ACTIVITY_CLONE;
	const clones = await readProtoboxClones(process.cwd(), "butter-v2");
	const hasClone = requestedClone !== undefined || clones.some((candidate) => candidate.slug === clone);
	const preview = hasClone
		? await resolveButterCatalogPreview("jira-work-item", Promise.resolve({ ...params, clone }))
		: undefined;

	return (
		<ButterDemo agentActivityPreview={preview ? (
			<ButterV2Frame className="h-full" label="Project Butter v1 Agent activity" src={preview.frameSrc} />
		) : undefined} />
	);
}
