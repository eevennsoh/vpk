import JiraKanbanPage from "@/components/blocks/jira-kanban/page";
import { ButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

export default async function JiraKanbanPreviewPage({ searchParams }: Readonly<{ searchParams: Promise<ButterV2SearchParams> }>) {
	if (process.env.NODE_ENV === "development") {
		const { resolveButterCatalogPreview } = await import("@/components/projects/butter-v2/catalog-preview.server");
		const preview = await resolveButterCatalogPreview("jira-kanban", searchParams);
		if (preview) return <ButterCatalogPreview name={preview.name} frameSrc={preview.frameSrc} />;
	}
	return <JiraKanbanPage />;
}
