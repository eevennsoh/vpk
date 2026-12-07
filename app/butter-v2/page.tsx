import type { Metadata } from "next";
import { headers } from "next/headers";

import ButterV2 from "@/components/projects/butter-v2";
import { BUTTER_V2_RUNTIME_ENTRY, isLocalButterV2Request, resolveButterV2RuntimeOrigin } from "@/lib/butter-v2-runtime";

export const metadata: Metadata = {
	title: "Project Butter v2",
};

export default async function ButterV2Page({ searchParams }: PageProps<"/butter-v2">) {
	const isLocalDevelopment = process.env.NODE_ENV === "development" && isLocalButterV2Request(await headers());
	const runtimeSetting = isLocalDevelopment ? process.env.VPK_BUTTER_V2_RUNTIME_ORIGIN : undefined;
	const runtimeOrigin = resolveButterV2RuntimeOrigin(runtimeSetting);
	if (runtimeOrigin) {
		const runtimeUrl = new URL(BUTTER_V2_RUNTIME_ENTRY, runtimeOrigin);
		const ready = await fetch(runtimeUrl, {
			method: "HEAD",
			cache: "no-store",
			redirect: "error",
			signal: AbortSignal.timeout(1500),
		}).then((response) => response.ok, () => false);
		if (ready) {
			const { item, role } = await searchParams;
			const params = new URLSearchParams();
			if (typeof item === "string") params.set("item", item);
			if (typeof role === "string") params.set("role", role);
			const workspaceRoute = `/teamwork/jira/full-butter${params.size ? `?${params}` : ""}`;
			return (
				<>
					<h1 className="sr-only">Project Butter v2</h1>
					<iframe
						allow="clipboard-write"
						className="block h-dvh w-full border-0"
						referrerPolicy="no-referrer"
						sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-downloads"
						src={`${BUTTER_V2_RUNTIME_ENTRY}#${workspaceRoute}`}
						title="Full Butter"
					/>
				</>
			);
		}
	}

	return (
		<ButterV2
			runtimeUnavailable={Boolean(runtimeSetting)}
			teamPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_TEAM_PREVIEW_URL : undefined}
			personalPreview={isLocalDevelopment ? process.env.VPK_BUTTER_V2_PERSONAL_PREVIEW_URL : undefined}
		/>
	);
}
