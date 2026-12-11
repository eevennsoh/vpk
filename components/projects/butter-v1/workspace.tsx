import { ButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview";
import { resolveButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview.server";
import ButterDemo from "@/components/website/demos/projects/butter-v1-demo";

export async function ButterV1Workspace() {
	const preview = await resolveButterCatalogPreview("jira-work-item", Promise.resolve({}));

	return (
		<ButterDemo agentActivityPreview={preview ? (
			<ButterCatalogPreview className="h-full" frameSrc={preview.frameSrc} name={preview.name} />
		) : undefined} />
	);
}
