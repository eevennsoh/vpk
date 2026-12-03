"use client";

import { useRef, useState, type MouseEvent } from "react";
import Glimm, { EASINGS, GlimmSweep, PALETTES, type Direction, type EasingName, type GlimmHandle, type GlimmSweepHandle, type GlimmRenderer, type GlimmScopeProps, type PaletteName, type SweepOptions } from "@/components/visual/glimm";
import { Button } from "@/components/ui/button";
import { GUI } from "@/components/utils/gui";

const directions: readonly Direction[] = ["ltr", "rtl", "ttb", "btt"];
const renderers: readonly GlimmRenderer[] = ["sweep", "mesh", "namedrop"];
const labels = <T extends string,>(values: readonly T[]) => values.map((value) => ({ value, label: value }));
const originDirections = [...labels(directions), { value: "origin" as const, label: "From origin" }];
const palettes = Object.keys(PALETTES).filter((key): key is PaletteName => key in PALETTES);
const easings = Object.keys(EASINGS).filter((key): key is EasingName => key in EASINGS);

const defaults = {
	mode: "scope" as "scope" | "decorative",
	renderer: "sweep" as GlimmRenderer,
	palette: "spectrum" as PaletteName | "custom",
	colors: ["var(--ds-text-brand)", "#ff3d7f"],
	direction: "origin" as Direction,
	originFromTrigger: false,
	originX: 0.8, originY: 0.15, offsetX: 0, offsetY: 0,
	pageEffect: true,
	fadeEnabled: false, fadeStart: 16, fadeEnd: 64,
	curve: 0.12, span: 1, intensity: 1, gatherMs: 500,
	easing: "ease" as EasingName,
	sweepMs: 1100, outroMs: 220, midpoint: 0.56,
	bandTight: 14, peakAlpha: 1, brightness: 1, swellAmount: 0.55,
	waveAmount: 0, rippleAmount: 1, waveSpeed: 1, feather: 24,
};
type Config = typeof defaults;
type NumericKey = { [K in keyof Config]: Config[K] extends number ? K : never }[keyof Config];
type Slider = { key: NumericKey; label: string; min: number; max: number; step: number; unit?: string };
const originOffsets: readonly Slider[] = [
	{ key: "offsetX", label: "Horizontal offset", min: -128, max: 128, step: 1, unit: "px" },
	{ key: "offsetY", label: "Vertical offset", min: -128, max: 128, step: 1, unit: "px" },
];
const sliders: readonly Slider[] = [
	{ key: "sweepMs", label: "Sweep duration", min: 100, max: 4000, step: 50, unit: "ms" },
	{ key: "outroMs", label: "Outro duration", min: 0, max: 1500, step: 10, unit: "ms" },
	{ key: "midpoint", label: "Change point", min: 0, max: 1, step: 0.01 },
	{ key: "bandTight", label: "Band tightness", min: 1, max: 60, step: 1 },
	{ key: "peakAlpha", label: "Peak opacity", min: 0, max: 1.5, step: 0.05 },
	{ key: "brightness", label: "Brightness", min: 0, max: 1.5, step: 0.05 },
	{ key: "waveAmount", label: "Wave", min: 0, max: 2, step: 0.05 },
	{ key: "rippleAmount", label: "Ripple", min: 0, max: 2, step: 0.05 },
	{ key: "waveSpeed", label: "Wave speed", min: 0, max: 3, step: 0.05 },
	{ key: "swellAmount", label: "Swell", min: 0, max: 1, step: 0.05 },
	{ key: "feather", label: "Edge feather", min: 0, max: 100, step: 1, unit: "px" },
];

function SweepCard({ options, renderer, feather = "auto", title = "A little change", description = "A sweep makes the transition feel connected." }: Readonly<{ options?: SweepOptions; renderer?: GlimmRenderer; feather?: number | "auto"; title?: string; description?: string }>) {
	const ref = useRef<GlimmSweepHandle>(null);
	const [changed, setChanged] = useState(false);
	return <GlimmSweep ref={ref} options={options} renderer={renderer} feather={feather} className="flex min-h-64 w-full flex-col items-start justify-between gap-8 rounded-lg border border-border bg-surface-raised p-6">
		<div><p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">{changed ? "After" : "Before"}</p><h3 className="mt-2 text-xl font-semibold text-text">{changed ? "Something new" : title}</h3><p className="mt-2 max-w-md text-sm text-text-subtle">{changed ? "The content changed as the band passed." : description}</p></div>
		<Button onClick={() => ref.current?.play(() => setChanged((previous) => !previous))}>Play transition</Button>
	</GlimmSweep>;
}

function ScopeCard({ options, title = "A little change", originFromTrigger = true }: Readonly<{ options?: Omit<GlimmScopeProps, "children" | "style">; title?: string; originFromTrigger?: boolean }>) {
	const ref = useRef<GlimmHandle>(null);
	const boxRef = useRef<HTMLDivElement>(null);
	const [changed, setChanged] = useState(false);
	const play = (event: MouseEvent<HTMLButtonElement>) => {
		const button = event.currentTarget.getBoundingClientRect();
		const box = boxRef.current?.getBoundingClientRect();
		if (!box) return;
		ref.current?.play({
			at: originFromTrigger ? [button.left + button.width / 2 - box.left, button.top + button.height / 2 - box.top] : undefined,
			change: () => setChanged((previous) => !previous),
		});
	};
	return <div ref={boxRef} className="w-full">
		<Glimm ref={ref} {...options} style={{ height: 256, width: "100%" }}>
			<div className="flex h-full flex-col items-start justify-between rounded-lg border border-border bg-surface-raised p-6">
				<div><p className="text-xs font-semibold uppercase tracking-wide text-text-subtle">{changed ? "After" : "Before"}</p><h3 className="mt-2 text-xl font-semibold text-text">{changed ? "Something new" : title}</h3><p className="mt-2 max-w-md text-sm text-text-subtle">A sweep makes the transition feel connected.</p></div>
				<Button onClick={play}>Play transition</Button>
			</div>
		</Glimm>
	</div>;
}

export default function GlimmDemo() {
	const [config, setConfig] = useState<Config>(defaults);
	const set = <K extends keyof Config,>(key: K, value: Config[K]) => setConfig((previous) => ({ ...previous, [key]: value }));
	const palette = config.palette === "custom" ? config.colors.map((color) => color.trim()).filter(Boolean) : config.palette;
	const scoped = config.mode === "scope";
	const supportsOrigin = scoped || config.renderer === "sweep";
	const direction = !supportsOrigin && config.direction === "origin" ? "ltr" : config.direction;
	const origin: [number, number] = [config.originX, config.originY];
	const fade: [number, number] | undefined = config.fadeEnabled ? [config.fadeStart / 100, config.fadeEnd / 100] : undefined;
	const renderSlider = ({ key, label, ...range }: Slider) => (
		<GUI.Control key={key} id={`glimm-${key}`} label={label} {...range} value={config[key]} defaultValue={defaults[key]} onChange={(value) => set(key, Math.min(range.max, Math.max(range.min, value)))} />
	);
	return <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
		{scoped ? <ScopeCard originFromTrigger={config.originFromTrigger} options={{
			palette, direction, origin, originOffset: [config.offsetX, config.offsetY], fade,
			pageEffect: config.pageEffect, curve: config.curve, span: config.span,
			intensity: config.intensity, gatherMs: config.gatherMs, sweepMs: config.sweepMs,
			bandTight: config.bandTight, peakAlpha: config.peakAlpha, brightness: config.brightness, swellAmount: config.swellAmount,
		}} /> : <SweepCard options={{ ...config, direction, palette, origin }} renderer={config.renderer} feather={config.feather} />}
		<GUI.Panel title="Glimm controls" values={{ ...config, direction }}>
			<GUI.Section title="Style" borderTop={false}>
				<GUI.Select id="glimm-mode" label="Effect" value={config.mode} options={[{ value: "scope", label: "Content distortion" }, { value: "decorative", label: "Decorative shader" }]} onChange={(value) => set("mode", value)} />
				{config.mode === "decorative" ? <GUI.Select id="glimm-renderer" label="Renderer" value={config.renderer} options={labels(renderers)} onChange={(value) => set("renderer", value)} /> : null}
				<GUI.Select id="glimm-palette" label="Palette" value={config.palette} options={labels<PaletteName | "custom">([...palettes, "custom"])} onChange={(value) => set("palette", value)} />
				{config.palette === "custom" ? <GUI.ColorList id="glimm-colors" label="Palette colors" description="Use one or more CSS colors, including theme tokens such as var(--ds-text-brand)." value={config.colors} defaultValue={defaults.colors} allowAddRemove onChange={(value) => set("colors", value)} /> : null}
				<GUI.Select id="glimm-direction" label="Direction" value={direction} options={supportsOrigin ? originDirections : labels(directions)} onChange={(value) => set("direction", value)} />
				{config.mode === "decorative" ? <GUI.Select id="glimm-easing" label="Easing" value={config.easing} options={labels(easings)} onChange={(value) => set("easing", value)} /> : null}
			</GUI.Section>
			{scoped || direction === "origin" ? <GUI.Section title="Origin">
				{scoped ? <GUI.Toggle id="glimm-origin-trigger" label="Use trigger position" checked={config.originFromTrigger} onChange={(value) => set("originFromTrigger", value)} /> : null}
				{!scoped || !config.originFromTrigger ? <>
					<GUI.PointControl id="glimm-origin" label="Origin" value={origin} defaultValue={[defaults.originX, defaults.originY]} onChange={([originX, originY]) => setConfig((previous) => ({ ...previous, originX, originY }))} />
					{scoped ? originOffsets.map(renderSlider) : null}
				</> : null}
				{scoped ? <>
					<GUI.Control id="glimm-curve" label="Curve" value={config.curve} min={0} max={1} step={0.01} defaultValue={defaults.curve} onChange={(value) => set("curve", value)} />
					<GUI.Control id="glimm-span" label="Span" value={config.span} min={0.05} max={1} step={0.01} defaultValue={defaults.span} onChange={(value) => set("span", value)} />
				</> : null}
			</GUI.Section> : null}
			<GUI.Section title="Timing and appearance">
				{scoped ? <>
					<GUI.Toggle id="glimm-page-effect" label="Distort content" checked={config.pageEffect} onChange={(value) => set("pageEffect", value)} />
					<GUI.Control id="glimm-intensity" label="Content intensity" value={config.intensity} min={0} max={2} step={0.05} defaultValue={defaults.intensity} onChange={(value) => set("intensity", value)} />
					<GUI.Control id="glimm-gather" label="Gather duration" value={config.gatherMs} min={0} max={2000} step={50} unit="ms" defaultValue={defaults.gatherMs} onChange={(value) => set("gatherMs", value)} />
					<GUI.Toggle id="glimm-fade" label="Fade during sweep" checked={config.fadeEnabled} onChange={(value) => set("fadeEnabled", value)} />
					{config.fadeEnabled ? <>
						{renderSlider({ key: "fadeStart", label: "Fade start", min: 0, max: config.fadeEnd - 1, step: 1, unit: "%" })}
						{renderSlider({ key: "fadeEnd", label: "Fade end", min: config.fadeStart + 1, max: 100, step: 1, unit: "%" })}
					</> : null}
				</> : null}
				{sliders.filter(({ key }) => !scoped || ["sweepMs", "bandTight", "peakAlpha", "brightness", "swellAmount"].includes(key)).map(renderSlider)}
			</GUI.Section>
		</GUI.Panel>
	</div>;
}

export function GlimmPalettesDemo() { return <div className="grid w-full gap-3 md:grid-cols-2">{palettes.map((palette) => <SweepCard key={palette} title={palette} options={{ palette }} />)}</div>; }
export function GlimmDirectionsDemo() { return <div className="grid w-full gap-3 md:grid-cols-2">{directions.map((direction) => <SweepCard key={direction} title={direction.toUpperCase()} options={{ direction, palette: "lagoon" }} />)}<ScopeCard title="From trigger" options={{ direction: "origin", palette: "lagoon", curve: 0.12 }} /></div>; }
export function GlimmRenderersDemo() { return <div className="grid w-full gap-3 md:grid-cols-3">{renderers.map((renderer) => <SweepCard key={renderer} title={renderer} renderer={renderer} options={{ palette: "prism", sweepMs: 1800 }} />)}</div>; }
export function GlimmCustomDemo() { return <SweepCard title="Custom palette" description="The sweep reads the current theme’s brand color and blends it with a custom accent." options={{ palette: ["var(--ds-text-brand)", "#ff3d7f"], waveAmount: 1, rippleAmount: 1.5, sweepMs: 1800 }} />; }

export function GlimmScopeDemo() {
	return <ScopeCard options={{ palette: "berry", direction: "ttb", curve: 0.12 }} />;
}
