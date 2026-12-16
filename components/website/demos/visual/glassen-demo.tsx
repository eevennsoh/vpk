"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import { clampGUIValue } from "@/lib/color-values";
import { useTheme } from "@/components/utils/theme-wrapper";
import { GlassenStage } from "./glassen/stage";
import type { GlassenTypography } from "./glassen/text-source";

type Appearance = "auto" | "light" | "dark";
type Option<T> = Readonly<{ value: T; label: string }>;

const appearanceOptions: readonly Option<Appearance>[] = [
	{ value: "auto", label: "Follow VPK" },
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
];

const fontOptions: readonly Option<GlassenTypography["font"]>[] = [
	{ value: "sans", label: "Sans" },
	{ value: "serif", label: "Serif" },
	{ value: "mono", label: "Mono" },
];

type Range = Readonly<{ label: string; min: number; max: number; step: number; unit?: string; defaultValue: number }>;

const glassRanges = {
	instances: { label: "Instances", min: 1, max: 12, step: 1, defaultValue: 1 },
	size: { label: "Lens size", min: 160, max: 720, step: 10, unit: "px", defaultValue: 520 },
	refraction: { label: "Refraction", min: 0, max: 350, step: 1, defaultValue: 190 },
	dispersion: { label: "Dispersion", min: 0, max: 12, step: 0.1, defaultValue: 4 },
	shadow: { label: "Shadow", min: 0, max: 2, step: 0.05, defaultValue: 1 },
	highlights: { label: "Highlights", min: 0, max: 3, step: 0.05, defaultValue: 1 },
} satisfies Record<string, Range>;

const typeRanges = {
	fontSize: { label: "Font size", min: 32, max: 240, step: 1, unit: "px", defaultValue: 156 },
	weight: { label: "Weight", min: 100, max: 900, step: 100, defaultValue: 900 },
	leading: { label: "Leading", min: 0.5, max: 2, step: 0.01, defaultValue: 1 },
	tracking: { label: "Tracking", min: -0.1, max: 0.3, step: 0.005, unit: "em", defaultValue: 0 },
	opacity: { label: "Opacity", min: 0, max: 1, step: 0.01, defaultValue: 1 },
} satisfies Record<string, Range>;

const defaultGlass = {
	appearance: "auto" as Appearance,
	interactive: true,
	instances: glassRanges.instances.defaultValue,
	size: glassRanges.size.defaultValue,
	refraction: glassRanges.refraction.defaultValue,
	dispersion: glassRanges.dispersion.defaultValue,
	shadow: glassRanges.shadow.defaultValue,
	highlights: glassRanges.highlights.defaultValue,
};

const defaultTypography: GlassenTypography = {
	text: "glassen",
	font: "sans",
	fontSize: typeRanges.fontSize.defaultValue,
	weight: typeRanges.weight.defaultValue,
	leading: typeRanges.leading.defaultValue,
	tracking: typeRanges.tracking.defaultValue,
	opacity: typeRanges.opacity.defaultValue,
};

export default function GlassenDemo() {
	const { actualTheme } = useTheme();
	const [glass, setGlass] = useState(defaultGlass);
	const [typography, setTypography] = useState(defaultTypography);
	const [resetKey, setResetKey] = useState(0);
	const { appearance, instances, ...optics } = glass;

	const renderRange = (_key: string, value: number, range: Range, set: (value: number) => void) => (
		dial.slider({ value: value, ...range, onChange: (next) => set(clampGUIValue(next, range.min, range.max)) })
	);

	return (
		<div className="@container mx-auto flex w-full max-w-3xl flex-col gap-4">
			<GlassenStage optics={optics} instances={instances} appearance={appearance === "auto" ? actualTheme : appearance} typography={typography} resetKey={resetKey} />
			<ControlledDialKit title={"Glassen controls"} dials={[
				[
					dial.folder("Glass", [
						dial.select({ label: "Appearance", options: appearanceOptions, value: appearance, defaultValue: "auto", onChange: (next) => setGlass((current) => ({ ...current, appearance: next })) }),
						renderRange("instances", instances, glassRanges.instances, (next) => setGlass((current) => ({ ...current, instances: Math.round(next) }))),
						renderRange("size", glass.size, glassRanges.size, (size) => setGlass((current) => ({ ...current, size }))),
						renderRange("refraction", glass.refraction, glassRanges.refraction, (refraction) => setGlass((current) => ({ ...current, refraction }))),
						renderRange("dispersion", glass.dispersion, glassRanges.dispersion, (dispersion) => setGlass((current) => ({ ...current, dispersion }))),
						renderRange("shadow", glass.shadow, glassRanges.shadow, (shadow) => setGlass((current) => ({ ...current, shadow }))),
						renderRange("highlights", glass.highlights, glassRanges.highlights, (highlights) => setGlass((current) => ({ ...current, highlights }))),
						dial.toggle({ label: "Interactive", checked: glass.interactive, onChange: (interactive) => setGlass((current) => ({ ...current, interactive })) }),
					]),
					dial.folder("Type", [
						dial.text({ label: "Text", value: typography.text, onChange: (text) => setTypography((current) => ({ ...current, text })) }),
						dial.select({ label: "Font", options: fontOptions, value: typography.font, defaultValue: "sans", onChange: (font) => setTypography((current) => ({ ...current, font })) }),
						renderRange("fontSize", typography.fontSize, typeRanges.fontSize, (fontSize) => setTypography((current) => ({ ...current, fontSize }))),
						renderRange("weight", typography.weight, typeRanges.weight, (weight) => setTypography((current) => ({ ...current, weight }))),
						renderRange("leading", typography.leading, typeRanges.leading, (leading) => setTypography((current) => ({ ...current, leading }))),
						renderRange("tracking", typography.tracking, typeRanges.tracking, (tracking) => setTypography((current) => ({ ...current, tracking }))),
						renderRange("opacity", typography.opacity, typeRanges.opacity, (opacity) => setTypography((current) => ({ ...current, opacity }))),
					]),
				],
				[dial.action("Reset", () => {
						setGlass(defaultGlass);
						setTypography(defaultTypography);
						setResetKey((current) => current + 1);
					})],
			]} />
		</div>
	);
}
