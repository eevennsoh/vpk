import JiraListDemo from "@/components/website/demos/blocks/jira-list-demo";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

export default async function JiraListPreviewPage({ searchParams }: Readonly<{ searchParams: Promise<ButterV2SearchParams> }>) {
	if (process.env.NODE_ENV === "development") {
		const { ButterCatalogPreview, resolveButterCatalogPreview } = await import("@/components/projects/butter-v2/catalog-preview");
		const preview = await resolveButterCatalogPreview("jira-list", searchParams);
		if (preview) return <ButterCatalogPreview name={preview.name} frameSrc={preview.frameSrc} />;
	}
	return <JiraListDemo />;
}
