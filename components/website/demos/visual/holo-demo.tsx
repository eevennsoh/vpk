"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import Holo from "./shaders/holo";

const holoDials = {
	seed: { type: "seed", default: 600, min: 0, max: 1000, step: 1 },
	speed: [0.5, 0, 2, 0.01],
	scale: [1, 0.1, 3, 0.01],
	amplitude: [1, 0, 2, 0.01],
	definition: [3, 2, 8, 1],
	warp: [5, 0, 10, 0.1],
	fringe: [0.3, 0.05, 2, 0.01],
	iridescence: [0, 0, 10, 0.01],
	hueShift: [1.2, 1, 2, 0.01],
	highlights: [0, 0, 0.1, 0.01],
	ambient: [0.07, 0, 0.2, 0.01],
	saturation: [2.55, 0, 3, 0.01],
	exposure: [9, 1, 10, 0.1],
} satisfies DialConfig;

export default function HoloDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { amplitude, definition, fringe, iridescence, hueShift, highlights, ...values } } = useDialKit("Holo", { settings: holoDials }, { id: panelId });
	const shaderValues = {
		...values,
		turbAmp: amplitude,
		turbIter: definition,
		fringeFreq: fringe,
		iter: iridescence,
		bandSpread: hueShift,
		bumpStrength: highlights,
	};

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border bg-black">
				<Holo {...shaderValues} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
