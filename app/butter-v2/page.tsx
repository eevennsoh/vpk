import type { Metadata } from "next";

import { ButterV2Workspace } from "@/components/projects/butter-v2/workspace";
import type { ButterV2SearchParams } from "@/lib/butter-v2-runtime";

export const metadata: Metadata = {
	title: "Project Butter v2",
};

export default function ButterV2Page({ searchParams }: Readonly<{ searchParams: Promise<ButterV2SearchParams> }>) {
	return <ButterV2Workspace searchParams={searchParams} />;
}
