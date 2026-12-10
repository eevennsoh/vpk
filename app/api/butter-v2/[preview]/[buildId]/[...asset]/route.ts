import { isLocalButterV2Request } from "@/lib/butter-v2-runtime";
import { isButterPreviewBuild, readButterPreviewAsset } from "@/lib/butter-v2-preview-build.mjs";

export async function GET(request: Request, { params }: Readonly<{ params: Promise<{ preview: string; buildId: string; asset: string[] }> }>) {
	if (process.env.NODE_ENV !== "development" || !isLocalButterV2Request(request.headers) || request.headers.get("sec-fetch-site") === "cross-site") {
		return new Response(null, { status: 404 });
	}
	const { preview, buildId, asset } = await params;
	if (!isButterPreviewBuild(preview)) return new Response(null, { status: 404 });
	const file = await readButterPreviewAsset(preview, buildId, asset);
	if (!file) return new Response(null, { status: 404 });

	return new Response(file.body, {
		headers: {
			"Cache-Control": "private, no-store",
			"Content-Security-Policy": "frame-ancestors 'self'",
			"Content-Type": file.contentType,
			"Cross-Origin-Resource-Policy": "same-origin",
			"X-Content-Type-Options": "nosniff",
		},
	});
}
