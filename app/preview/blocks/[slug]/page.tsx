import { RenderPreviewCategoryPage } from "@/app/preview/_shared/render-preview-category-page";
import { getPreviewStaticParams } from "@/app/preview/_shared/preview-static-params";
import { ButterCatalogPreview } from "@/components/projects/butter-v2/catalog-preview";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

interface PreviewBlockPageProps {
	params: Promise<{ slug: string }>;
	searchParams: Promise<ButterV2SearchParams>;
}

export function generateStaticParams() {
	return getPreviewStaticParams("blocks");
}

export default async function PreviewBlockPage({ params, searchParams }: Readonly<PreviewBlockPageProps>) {
	const { slug } = await params;
	if (process.env.NODE_ENV === "development" && slug === "jira-work-item") {
		const { resolveButterCatalogPreview } = await import("@/components/projects/butter-v2/catalog-preview.server");
		const preview = await resolveButterCatalogPreview(slug, searchParams);
		if (preview) return <ButterCatalogPreview name={preview.name} frameSrc={preview.frameSrc} />;
	}

	return <RenderPreviewCategoryPage slug={slug} category="blocks" />;
}
