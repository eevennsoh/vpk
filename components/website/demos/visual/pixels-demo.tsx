"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import Pixels from "./shaders/pixels";

const pixelsDials = {
	image: { type: "image" },
	pixels: [28, 8, 128, 1],
	stagger: [0, 0, 1, 0.01],
	border: [0, 0, 1, 0.01],
	aberration: [0, 0, 20, 0.5],
	hueShift: [0, -1, 1, 0.01],
} satisfies DialConfig;

export default function PixelsDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { image, ...values } } = useDialKit("Pixels", { settings: pixelsDials }, { id: panelId });

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border">
				<Pixels {...values} imageSrc={image || undefined} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
