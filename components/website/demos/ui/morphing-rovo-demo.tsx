"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { MorphingRovo } from "@/components/ui/morphing-rovo";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

const EASE_OPTIONS = [
	{ value: "easeInOut" as const, label: "easeInOut (default)" },
	{ value: "backOut" as const, label: "backOut" },
	{ value: "circOut" as const, label: "circOut" },
	{ value: "linear" as const, label: "linear" },
];

const morphingDials = {
	size: { type: "stepper", default: 64, min: 16, max: 192, step: 1, unit: "px" },
	durationSeconds: [0.8, 0.2, 2, 0.1],
	ease: { type: "select", default: "easeInOut", options: EASE_OPTIONS },
	rotationPerStep: { type: "stepper", default: 180, min: 0, max: 360, step: 15, unit: "°" },
	blurPixels: [1.25, 0, 8, 0.25],
} satisfies DialConfig;

export default function MorphingRovoDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { size, durationSeconds: duration, ease, rotationPerStep, blurPixels: blur } } = useDialKit("Morphing Rovo", { settings: morphingDials }, { id: panelId });
	const easing = EASE_OPTIONS.find(({ value }) => value === ease)?.value ?? "easeInOut";
	const previewValues = { size, duration, ease: easing, rotationPerStep, blur };

	return (
		<div className="grid h-full w-full gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-stretch">
			<div className="flex h-full min-h-[350px] w-full items-center justify-center rounded-lg bg-surface p-12">
				<MorphingRovo.Shape {...previewValues} />
			</div>
			<div className="pt-6 pr-6">
				<StockDialKit theme={actualTheme} />
			</div>
		</div>
	);
}
