"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import Ripple from "./shaders/ripple";

const rippleDials = {
	image: { type: "image" },
	radius: [0.1, 0.01, 0.5, 0.01],
	fade: [0.25, 0, 1, 0.01],
	softness: [0.5, 0, 1, 0.01],
	strength: [0.5, 0, 1, 0.01],
	decay: [0.5, 0, 1, 0.01],
	displace: [0.03, 0, 0.12, 0.001],
	dispersion: [0, 0, 1, 0.01],
	click: true,
	clickSpeed: [1, 0.05, 3, 0.01],
} satisfies DialConfig;

export default function RippleDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { image, clickSpeed, ...values } } = useDialKit("Ripple", { settings: rippleDials }, { id: panelId });
	const shaderValues = { ...values, speed: clickSpeed, imageSrc: image || undefined };

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border bg-surface">
				<Ripple {...shaderValues} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
