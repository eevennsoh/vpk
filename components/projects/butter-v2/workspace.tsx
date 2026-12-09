import { headers } from "next/headers";

import ButterV2 from "@/components/projects/butter-v2";
import { readButterV2Preview } from "@/components/projects/butter-v2/preview-server";
import { isLocalButterV2Request, resolveButterV2FrameSrc, type ButterV2SearchParams } from "@/lib/butter-v2-runtime";

interface ButterV2WorkspaceProps {
	searchParams: Promise<ButterV2SearchParams>;
	projectHref?: string;
	inCatalog?: boolean;
}

export async function ButterV2Workspace({ searchParams, projectHref, inCatalog }: Readonly<ButterV2WorkspaceProps>) {
	const isLocalDevelopment = process.env.NODE_ENV === "development" && isLocalButterV2Request(await headers());
	const runtimeSetting = isLocalDevelopment ? process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN : undefined;
	const frameSrc = runtimeSetting ? await resolveButterV2FrameSrc(runtimeSetting, await searchParams) : undefined;
	if (frameSrc) {
		return (
			<>
				{inCatalog ? null : <h1 className="sr-only">Project Butter v2</h1>}
				{/* Grab can tag this trusted, loopback-only frame before the preview hydrates. */}
				<iframe
					allow="clipboard-write"
					className="block h-dvh w-full border-0"
					referrerPolicy="no-referrer"
					sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
					src={frameSrc}
					suppressHydrationWarning
					title="Full Butter"
				/>
			</>
		);
	}

	const preview = isLocalDevelopment ? await readButterV2Preview(runtimeSetting) : undefined;
	return (
		<ButterV2
			inCatalog={inCatalog}
			projectHref={projectHref}
			runtimeUnavailable
			canStartPreview={Boolean(preview?.gallery)}
			protoboxHref={preview?.protoboxHref}
			teamPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_TEAM_PREVIEW_URL : undefined}
			personalPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_PERSONAL_PREVIEW_URL : undefined}
		/>
	);
}
