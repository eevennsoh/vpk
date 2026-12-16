"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { parseGUIColorToRgbHex } from "@/lib/color-values";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

import Truchet from "./shaders/truchet";

const DEFAULT_BACKGROUND = "#FFFFFF";

const truchetDials = {
	image: { type: "image" },
	cells: [53, 8, 128, 1],
	thickness: [0.05, 0.05, 0.5, 0.01],
	invert: true,
	background: { type: "color", default: DEFAULT_BACKGROUND, allowGradient: false },
} satisfies DialConfig;

export default function TruchetDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { background, image, ...values } } = useDialKit("Truchet", { settings: truchetDials }, { id: panelId });
	const shaderValues = { ...values, background: parseGUIColorToRgbHex(background) ?? DEFAULT_BACKGROUND };

	return (
		<div className="flex w-full max-w-2xl flex-col gap-4">
			<div className="aspect-video w-full overflow-hidden rounded-lg border border-border">
				<Truchet {...shaderValues} imageSrc={image || undefined} />
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}
