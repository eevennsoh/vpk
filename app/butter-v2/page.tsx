import type { Metadata } from "next";
import { headers } from "next/headers";

import ButterV2 from "@/components/projects/butter-v2";
import { isLocalButterV2Request, resolveButterV2FrameSrc, type ButterV2SearchParams } from "@/lib/butter-v2-runtime";

export const metadata: Metadata = {
	title: "Project Butter v2",
};

export default async function ButterV2Page({ searchParams }: Readonly<{ searchParams: Promise<ButterV2SearchParams> }>) {
	const isLocalDevelopment = process.env.NODE_ENV === "development" && isLocalButterV2Request(await headers());
	const runtimeSetting = isLocalDevelopment ? process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN : undefined;
	const frameSrc = runtimeSetting ? await resolveButterV2FrameSrc(runtimeSetting, await searchParams) : undefined;
	if (frameSrc) {
		return (
			<>
				<h1 className="sr-only">Project Butter v2</h1>
				{/* Grab inspects the DOM of this trusted, loopback-only build. */}
				<iframe
					allow="clipboard-write"
					className="block h-dvh w-full border-0"
					referrerPolicy="no-referrer"
					sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
					src={frameSrc}
					title="Full Butter"
				/>
			</>
		);
	}

	return (
		<ButterV2
			runtimeUnavailable={Boolean(runtimeSetting)}
			teamPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_TEAM_PREVIEW_URL : undefined}
			personalPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_PERSONAL_PREVIEW_URL : undefined}
		/>
	);
}
