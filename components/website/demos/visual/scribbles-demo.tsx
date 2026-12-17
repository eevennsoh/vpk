"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import Image from "next/image";
import { useState } from "react";

import { cn } from "@/lib/utils";
import { token } from "@/lib/tokens";

import Scribbles, {
	SCRIBBLES_DEFAULT_AMOUNT,
	SCRIBBLES_DEFAULT_BASE_FREQUENCY,
	SCRIBBLES_DEFAULT_INTERVAL_MS,
	SCRIBBLES_DEFAULT_NUM_OCTAVES,
	SCRIBBLES_DEFAULT_SCALE,
	SCRIBBLES_DEFAULT_SEED,
} from "./scribbles";
import { DEFAULT_SCRIBBLES_SVG_SOURCE, type ScribblesSvgSource } from "./scribbles-source";

function formatFrequency(value: number): string {
	return value.toFixed(3);
}

interface ScribblesSourceImageProps {
	source: ScribblesSvgSource;
}

function ScribblesSourceImage({ source }: Readonly<ScribblesSourceImageProps>) {
	return (
		<Image
			src={source.src}
			alt="Scribbles source"
			width={320}
			height={320}
			unoptimized
			className="h-auto w-full max-w-[18rem] object-contain"
		/>
	);
}

interface ScribblesPreviewTileProps {
	label: string;
	value: string;
	children: React.ReactNode;
	className?: string;
}

function ScribblesPreviewTile({ label, value, children, className }: ScribblesPreviewTileProps) {
	return (
		<div
			className={cn(
				"flex min-h-72 flex-col rounded-lg border border-border bg-surface-raised p-4",
				className,
			)}
		>
			<div className="flex items-baseline justify-between gap-3 font-mono text-xs">
				<span className="text-text-subtle">{label}</span>
				<span className="shrink-0 text-text-subtlest">{value}</span>
			</div>
			<div className="mt-4 flex min-h-56 flex-1 items-center justify-center overflow-hidden rounded-md bg-surface px-6 py-8">
				{children}
			</div>
		</div>
	);
}

export default function ScribblesDemo() {
	const [scale, setScale] = useState(SCRIBBLES_DEFAULT_SCALE);
	const [baseFrequency, setBaseFrequency] = useState(SCRIBBLES_DEFAULT_BASE_FREQUENCY);
	const [numOctaves, setNumOctaves] = useState(SCRIBBLES_DEFAULT_NUM_OCTAVES);
	const [seed, setSeed] = useState(SCRIBBLES_DEFAULT_SEED);
	const [amount, setAmount] = useState(SCRIBBLES_DEFAULT_AMOUNT);
	const [intervalMs, setIntervalMs] = useState(SCRIBBLES_DEFAULT_INTERVAL_MS);
	const [animationPlaying, setAnimationPlaying] = useState(true);
	const [svgSource, setSvgSource] = useState<ScribblesSvgSource>(DEFAULT_SCRIBBLES_SVG_SOURCE);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<ScribblesPreviewTile
				label="line boil"
				value={`${formatFrequency(baseFrequency)} / ${scale}px`}
			>
				<Scribbles
					scale={scale}
					baseFrequency={baseFrequency}
					numOctaves={numOctaves}
					seed={seed}
					animation={{
						enabled: animationPlaying,
						intervalMs,
						amount,
					}}
					className="flex w-full items-center justify-center"
				>
					<ScribblesSourceImage source={svgSource} />
				</Scribbles>
			</ScribblesPreviewTile>

			<ControlledDialKit title={"Scribbles controls"} dials={[
				dial.folder("Source", [dial.image({ label: "SVG image", value: svgSource.src, defaultValue: DEFAULT_SCRIBBLES_SVG_SOURCE.src, onChange: (src) => {
					setSvgSource(src && src !== DEFAULT_SCRIBBLES_SVG_SOURCE.src ? { src, name: "Uploaded image", uploaded: true } : DEFAULT_SCRIBBLES_SVG_SOURCE);
				} })]),
				dial.folder("Filter", [
					dial.slider({ label: "scale", value: scale, defaultValue: SCRIBBLES_DEFAULT_SCALE, min: 0, max: 48, step: 1, onChange: setScale }),
					dial.slider({ label: "base frequency", value: baseFrequency, defaultValue: SCRIBBLES_DEFAULT_BASE_FREQUENCY, min: 0.001, max: 0.08, step: 0.001, onChange: setBaseFrequency }),
					dial.slider({ label: "octaves", value: numOctaves, defaultValue: SCRIBBLES_DEFAULT_NUM_OCTAVES, min: 1, max: 5, step: 1, onChange: setNumOctaves }),
					dial.slider({ label: "seed", value: seed, defaultValue: SCRIBBLES_DEFAULT_SEED, min: 1, max: 24, step: 1, onChange: setSeed }),
				]),
				dial.folder("Animation", [
					dial.toggle({ label: "play", checked: animationPlaying, onChange: setAnimationPlaying }),
					dial.slider({ label: "amount", value: amount, defaultValue: SCRIBBLES_DEFAULT_AMOUNT, min: 0, max: 1, step: 0.01, onChange: setAmount }),
					dial.slider({ label: "frame interval", value: intervalMs, defaultValue: SCRIBBLES_DEFAULT_INTERVAL_MS, min: 50, max: 500, step: 10, onChange: setIntervalMs }),
				]),
			]} />
		</div>
	);
}
