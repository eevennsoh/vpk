import { readButterV2LivePreview, readButterV2Preview, startButterV2LivePreview, startButterV2Preview } from "@/components/projects/butter-v2/preview-server";
import { isLocalButterV2Request, resolveButterV2LivePort } from "@/lib/butter-v2-runtime";

export async function POST(request: Request) {
	if (process.env.NODE_ENV !== "development") {
		return new Response(null, { status: 404 });
	}

	const { headers } = request;
	const origin = headers.get("origin");
	const host = headers.get("x-forwarded-host") ?? headers.get("host");
	if (!origin || !isLocalButterV2Request(headers) || new URL(origin).host !== host
		|| headers.get("sec-fetch-site") !== "same-origin") {
		return Response.json({ error: "Open Project Butter v2 on this computer to start its preview." }, { status: 403 });
	}

	const livePort = resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT);
	if (livePort) {
		const preview = await readButterV2LivePreview(livePort);
		if (!preview) return Response.json({ error: "The personal Butter checkout is unavailable." }, { status: 409 });
		return await startButterV2LivePreview(preview)
			? new Response(null, { status: 204 })
			: Response.json({ error: "Couldn’t start Full Butter. Try again." }, { status: 503 });
	}

	const { gallery } = await readButterV2Preview(process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN);
	if (!gallery) {
		return Response.json({ error: "The saved Full Butter build is unavailable." }, { status: 409 });
	}

	if (!await startButterV2Preview(gallery)) {
		return Response.json({ error: "Couldn’t start Full Butter. Try again." }, { status: 503 });
	}

	return new Response(null, { status: 204 });
}
