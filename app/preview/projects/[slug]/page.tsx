import { RenderPreviewCategoryPage } from "@/app/preview/_shared/render-preview-category-page";
import { getPreviewStaticParams } from "@/app/preview/_shared/preview-static-params";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

interface PreviewTemplatePageProps {
	params: Promise<{ slug: string }>;
	searchParams: Promise<ButterV2SearchParams & { embedded?: string | string[] }>;
}

export function generateStaticParams() {
	return getPreviewStaticParams("projects");
}

export default async function PreviewTemplatePage({ params, searchParams }: Readonly<PreviewTemplatePageProps>) {
	const { slug } = await params;

	if (process.env.NODE_ENV === "development" && slug === "butter-v1") {
		const { ButterV1Workspace } = await import("@/components/projects/butter-v1/workspace");
		return <ButterV1Workspace />;
	}

	if (process.env.NODE_ENV === "development" && slug === "butter-v2" && (await searchParams).embedded === "1") {
		const { ButterV2Workspace } = await import("@/components/projects/butter-v2/workspace");
		return <ButterV2Workspace searchParams={searchParams} projectHref="/butter-v2" />;
	}

	return <RenderPreviewCategoryPage slug={slug} category="projects" />;
}
