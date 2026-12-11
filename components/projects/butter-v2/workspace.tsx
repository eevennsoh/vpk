import { headers } from "next/headers";

import ButterV2 from "@/components/projects/butter-v2";
import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
import { readButterV2LivePreview, readButterV2Preview } from "@/components/projects/butter-v2/preview-server";
import { getButterV2LiveRuntime, isLocalButterV2Request, resolveButterV2FrameSrc, resolveButterV2LivePort, type ButterV2SearchParams } from "@/lib/butter-v2-runtime";

interface ButterV2WorkspaceProps {
	searchParams: Promise<ButterV2SearchParams>;
	projectHref?: string;
	inCatalog?: boolean;
}

export async function ButterV2Workspace({ searchParams, projectHref, inCatalog }: Readonly<ButterV2WorkspaceProps>) {
	const requestHeaders = process.env.NODE_ENV === "development" ? await headers() : null;
	const isLocalDevelopment = requestHeaders !== null && isLocalButterV2Request(requestHeaders);
	const livePort = isLocalDevelopment ? resolveButterV2LivePort(process.env.VPK_BUTTER_V2_LIVE_PORT) : undefined;
	const runtimeSetting = livePort ? getButterV2LiveRuntime(livePort)
		: isLocalDevelopment ? process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN : undefined;
	const frameSrc = runtimeSetting ? await resolveButterV2FrameSrc(runtimeSetting, await searchParams) : undefined;
	if (frameSrc) {
		return (
			<>
				{inCatalog ? null : <h1 className="sr-only">Project Butter v2</h1>}
				<ButterV2Frame src={frameSrc} />
			</>
		);
	}

	const preview = isLocalDevelopment ? await readButterV2Preview(runtimeSetting) : undefined;
	const live = await readButterV2LivePreview(livePort);
	const canStartPreview = Boolean(livePort ? live : preview?.gallery)
		&& (requestHeaders?.get("sec-fetch-site") !== "cross-site" || requestHeaders.get("sec-fetch-user") === "?1");
	return (
		<ButterV2
			inCatalog={inCatalog}
			projectHref={projectHref}
			runtimeUnavailable
			canStartPreview={canStartPreview}
			protoboxHref={preview?.protoboxHref}
			teamPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_TEAM_PREVIEW_URL : undefined}
			personalPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_PERSONAL_PREVIEW_URL : undefined}
		/>
	);
}
