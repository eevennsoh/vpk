"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

const ButterV1Page = dynamic(() => import("@/components/projects/butter-v1/page"), { ssr: false });

export default function ButterV1Demo(props: ComponentProps<typeof ButterV1Page>) {
	return <ButterV1Page {...props} />;
}
