"use client";

import { Suspense, createElement, use } from "react";
import { loadDemoComponent } from "@/components/website/demo-registry-loader";

function ButterMotionContent() {
	const Demo = use(loadDemoComponent("butter-motion", "projects"));
	if (!Demo) return null;
	return createElement(Demo);
}

export default function ButterMotionPage() {
	return (
		<Suspense>
			<ButterMotionContent />
		</Suspense>
	);
}
