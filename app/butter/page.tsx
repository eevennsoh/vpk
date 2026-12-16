"use client";

import dynamic from "next/dynamic";

const ButterProjectPage = dynamic(
	() => import("@/components/projects/butter-v0/page"),
	{ ssr: false },
);

export default function ButterPage() {
	return <ButterProjectPage />;
}
