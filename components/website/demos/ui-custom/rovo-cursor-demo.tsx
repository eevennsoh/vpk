"use client";

import { useDialKit, type DialConfig } from "dialkit";
import { useId } from "react";

import { RovoCursor, type RovoCursorState } from "@/components/ui-custom/rovo-cursor";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";

const STATE_OPTIONS = [
	{ value: "cursor", label: "cursor" },
	{ value: "painting", label: "painting" },
	{ value: "telepointer", label: "typing" },
	{ value: "typing", label: "talking" },
	{ value: "loading", label: "loading" },
	{ value: "speaking", label: "replying" },
] satisfies { value: RovoCursorState; label: string }[];

const cursorDials = {
	state: { type: "select", default: "cursor", options: STATE_OPTIONS },
	size: { type: "stepper", default: 16, min: 12, max: 96, step: 1, unit: "px" },
	animatedRainbow: true,
} satisfies DialConfig;

export default function RovoCursorDemo() {
	const panelId = useId();
	const { actualTheme } = useTheme();
	const { settings: { state, size, animatedRainbow } } = useDialKit("Rovo Cursor", { settings: cursorDials }, { id: panelId });
	const cursorState = STATE_OPTIONS.find(({ value }) => value === state)?.value ?? "cursor";

	return (
		<div className="grid h-full w-full gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-stretch">
			<div className="flex h-full min-h-[350px] w-full items-center justify-center rounded-lg bg-surface p-12 text-text">
				<RovoCursor state={cursorState} size={size} animated={animatedRainbow} />
			</div>
			<div className="flex h-full flex-col justify-center pt-6 pr-6">
				<StockDialKit theme={actualTheme} />
			</div>
		</div>
	);
}
