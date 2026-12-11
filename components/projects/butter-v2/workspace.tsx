import { headers } from "next/headers";

import ButterV2 from "@/components/projects/butter-v2";
import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
import { readButterV2WorkspacePreview } from "@/components/projects/butter-v2/preview-server";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

interface ButterV2WorkspaceProps {
	searchParams: Promise<ButterV2SearchParams>;
	projectHref?: string;
	inCatalog?: boolean;
}

export async function ButterV2Workspace({ searchParams, projectHref, inCatalog }: Readonly<ButterV2WorkspaceProps>) {
	const requestHeaders = process.env.NODE_ENV === "development" ? await headers() : null;
	const preview = await readButterV2WorkspacePreview(requestHeaders, searchParams);
	if ("frameSrc" in preview) {
		return (
			<>
				{inCatalog ? null : <h1 className="sr-only">Project Butter v2</h1>}
				<ButterV2Frame src={preview.frameSrc} />
			</>
		);
	}

	return (
		<ButterV2
			{...preview}
			inCatalog={inCatalog}
			projectHref={projectHref}
			runtimeUnavailable
		/>
	);
}
