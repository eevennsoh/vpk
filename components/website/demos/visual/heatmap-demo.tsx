"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useRef, useState } from "react";
import { useInView } from "motion/react";

import Heatmap, {
	DEFAULT_HEATMAP_CONFIG,
	DEFAULT_HEATMAP_SHAPE_ID,
	HEATMAP_CONTROL_RANGES,
	HEATMAP_DEFAULT_HEAT_COLORS,
	HEATMAP_HEAT_COLOR_LABELS,
	HEATMAP_SHAPE_OPTIONS,
	normalizeHeatmapHeatColors,
	type HeatmapShapeId,
} from "@/components/visual/heatmap";
import { cn } from "@/lib/utils";

/**
 * Declared as a type alias rather than `HeatmapConfig & { shape }`: only aliases
 * of object types get an implicit index signature, which is what `DialKitPanel`
 * needs to accept this as its `values` record.
 */
type HeatmapDemoConfig = {
	colorBack: string;
	heatColors: string[];
	colorCount: number;
	contour: number;
	innerGlow: number;
	outerGlow: number;
	angle: number;
	noise: number;
	speed: number;
	shape: HeatmapShapeId;
};

const HEATMAP_DEMO_DEFAULTS: HeatmapDemoConfig = {
	...DEFAULT_HEATMAP_CONFIG,
	heatColors: normalizeHeatmapHeatColors(HEATMAP_DEFAULT_HEAT_COLORS),
	shape: DEFAULT_HEATMAP_SHAPE_ID,
};

/**
 * Shared preview frame so every example reads at the same size and radius.
 *
 * The shader is mounted only while the tile is on screen. Each instance holds a
 * live WebGL2 context, the examples on this page add up to well past Chrome's
 * ~16-context cap, and the shader library registers no `webglcontextrestored`
 * handler — so a force-lost tile stays blank for the rest of the page's life.
 * Unmounting off screen also lets `useShaderContextRelease` hand the context
 * back for the tiles that are actually visible.
 */
function HeatmapStage({
	caption,
	className,
	...heatmapProps
}: Readonly<Parameters<typeof Heatmap>[0] & { caption?: string }>) {
	const hostRef = useRef<HTMLDivElement>(null);
	const isInView = useInView(hostRef, { amount: 0.2 });

	return (
		<div className="flex w-full flex-col gap-2">
			<div
				className={cn("aspect-square w-full overflow-hidden rounded-lg", className)}
				ref={hostRef}
				// Holds the tile's ground color while the shader is unmounted, so
				// scrolling past does not flash the page background.
				style={{ backgroundColor: heatmapProps.colorBack ?? DEFAULT_HEATMAP_CONFIG.colorBack }}
			>
				{isInView ? <Heatmap {...heatmapProps} /> : null}
			</div>
			{caption ? (
				<p className="text-center text-[11px] font-semibold uppercase tracking-wider text-text-subtlest">
					{caption}
				</p>
			) : null}
		</div>
	);
}

export default function HeatmapDemo() {
	const [config, setConfig] = useState<HeatmapDemoConfig>(HEATMAP_DEMO_DEFAULTS);

	const updateConfig = <K extends keyof HeatmapDemoConfig>(key: K, value: HeatmapDemoConfig[K]) => {
		setConfig((current) => ({ ...current, [key]: value }));
	};

	const updateHeatColor = (index: number, color: string) => {
		setConfig((current) => ({
			...current,
			heatColors: current.heatColors.map((slot, slotIndex) => (slotIndex === index ? color : slot)),
		}));
	};

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 sm:p-6">
			<div className="h-80 w-full overflow-hidden rounded-lg">
				<Heatmap
					angle={config.angle}
					colorBack={config.colorBack}
					colorCount={config.colorCount}
					colors={config.heatColors}
					contour={config.contour}
					innerGlow={config.innerGlow}
					noise={config.noise}
					outerGlow={config.outerGlow}
					shape={config.shape}
					speed={config.speed}
				/>
			</div>

			<ControlledDialKit title={"Heatmap controls"} dials={[
				dial.folder("Colors", [
					dial.color({ defaultValue: DEFAULT_HEATMAP_CONFIG.colorBack, label: "Background", onChange: (colorBack) => updateConfig("colorBack", colorBack), value: config.colorBack }),
					config.heatColors.map((color, index) => (
						dial.color({ defaultValue: HEATMAP_DEFAULT_HEAT_COLORS[index], disabled: index >= config.colorCount, label: HEATMAP_HEAT_COLOR_LABELS[index] ?? `Heat ${index + 1}`, onChange: (next) => updateHeatColor(index, next), value: color })
					)),
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.colorCount, label: "Colors", onChange: (colorCount) => updateConfig("colorCount", colorCount), value: config.colorCount, ...HEATMAP_CONTROL_RANGES.colorCount }),
				]),
				dial.folder("Heat", [
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.contour, label: "Contour", onChange: (contour) => updateConfig("contour", contour), value: config.contour, ...HEATMAP_CONTROL_RANGES.contour }),
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.innerGlow, label: "Inner glow", onChange: (innerGlow) => updateConfig("innerGlow", innerGlow), value: config.innerGlow, ...HEATMAP_CONTROL_RANGES.innerGlow }),
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.outerGlow, label: "Outer glow", onChange: (outerGlow) => updateConfig("outerGlow", outerGlow), value: config.outerGlow, ...HEATMAP_CONTROL_RANGES.outerGlow }),
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.angle, label: "Angle", onChange: (angle) => updateConfig("angle", angle), value: config.angle, ...HEATMAP_CONTROL_RANGES.angle }),
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.noise, label: "Noise", onChange: (noise) => updateConfig("noise", noise), value: config.noise, ...HEATMAP_CONTROL_RANGES.noise }),
					dial.slider({ defaultValue: DEFAULT_HEATMAP_CONFIG.speed, label: "Speed", onChange: (speed) => updateConfig("speed", speed), value: config.speed, ...HEATMAP_CONTROL_RANGES.speed }),
				]),
				dial.folder("Shape", [dial.select({ defaultValue: DEFAULT_HEATMAP_SHAPE_ID, label: "Shape", onChange: (shape) => updateConfig("shape", shape), options: HEATMAP_SHAPE_OPTIONS, value: config.shape })]),
			]} />
		</div>
	);
}

export function HeatmapDemoShapes() {
	return (
		<div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{HEATMAP_SHAPE_OPTIONS.map((option) => (
				<HeatmapStage caption={option.label} key={option.value} shape={option.value} />
			))}
		</div>
	);
}

export function HeatmapDemoColorRamp() {
	return (
		<div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{[1, 2, 3, 4].map((colorCount) => (
				<HeatmapStage
					caption={colorCount === 1 ? "1 color" : `${colorCount} colors`}
					colorCount={colorCount}
					key={colorCount}
				/>
			))}
		</div>
	);
}

export function HeatmapDemoGlowBalance() {
	return (
		<div className="grid w-full gap-3 sm:grid-cols-3">
			<HeatmapStage caption="Inner only" innerGlow={0.85} outerGlow={0} />
			<HeatmapStage caption="Balanced" innerGlow={0.5} outerGlow={0.35} />
			<HeatmapStage caption="Outer only" innerGlow={0} outerGlow={0.9} />
		</div>
	);
}

export function HeatmapDemoContourAndGrain() {
	return (
		<div className="grid w-full gap-3 sm:grid-cols-3">
			<HeatmapStage caption="Contour 0" contour={0} noise={0} />
			<HeatmapStage caption="Contour 1" contour={1} noise={0} />
			<HeatmapStage caption="Noise 0.8" contour={0.5} noise={0.8} />
		</div>
	);
}

export function HeatmapDemoAngle() {
	return (
		<div className="grid w-full gap-3 sm:grid-cols-2 lg:grid-cols-4">
			{[0, 90, 180, 270].map((angle) => (
				<HeatmapStage angle={angle} caption={`${angle}°`} key={angle} shape="pill" />
			))}
		</div>
	);
}
