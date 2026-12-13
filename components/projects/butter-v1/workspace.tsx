import { resolveButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview.server";
import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
import ButterDemo from "@/components/website/demos/projects/butter-v1-demo";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

export async function ButterV1Workspace({ searchParams }: Readonly<{ searchParams?: Promise<ButterV2SearchParams> }>) {
	const params: ButterV2SearchParams = process.env.NODE_ENV === "development" && searchParams ? await searchParams : {};
	const preview = await resolveButterCatalogPreview("jira-work-item", Promise.resolve(params));

	return (
		<ButterDemo agentActivityPreview={preview ? (
			<ButterV2Frame className="h-full" label="Project Butter v1 Agent activity" src={preview.frameSrc} />
		) : undefined} />
	);
}
