"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useCallback, useState } from "react";

import { token } from "@/lib/tokens";

import Dithering, {
	type DitheringSourceMode,
} from "./shaders/dithering";
import {
	DITHERING_ALGORITHMS,
	DITHERING_BLEND_MODES,
	DITHERING_COLOR_MODES,
	DITHERING_COMPOSITE_MODES,
	DITHERING_PRESETS,
	getDitheringPresetDefaults,
	type DitheringAlgorithm,
	type DitheringBlendMode,
	type DitheringColorMode,
	type DitheringCompositeMode,
	type DitheringPreset,
} from "./shaders/dithering-config";

const SOURCE_MODE_OPTIONS = [
	{ value: "field", label: "Field" },
	{ value: "image", label: "Image" },
] as const;

const PRESET_LABELS: Record<DitheringPreset, string> = {
	custom: "Custom",
	gameboy: "Game Boy",
};

const ALGORITHM_LABELS: Record<DitheringAlgorithm, string> = {
	"bayer-2x2": "Bayer 2x2",
	"bayer-4x4": "Bayer 4x4",
	"bayer-8x8": "Bayer 8x8",
	noise: "Noise",
};

const COLOR_MODE_LABELS: Record<DitheringColorMode, string> = {
	monochrome: "Monochrome",
	source: "Source Color",
	"duo-tone": "Duo Tone",
};

const BLEND_MODE_OPTIONS = DITHERING_BLEND_MODES.map((mode) => ({
	value: mode,
	label: mode
		.split("-")
		.map((part) => part.charAt(0).toUpperCase() + part.slice(1))
		.join(" "),
}));

const COMPOSITE_MODE_OPTIONS = DITHERING_COMPOSITE_MODES.map((mode) => ({
	value: mode,
	label: mode.charAt(0).toUpperCase() + mode.slice(1),
}));
const PRESET_OPTIONS = DITHERING_PRESETS.map((preset) => ({ value: preset, label: PRESET_LABELS[preset] }));
const ALGORITHM_OPTIONS = DITHERING_ALGORITHMS.map((algorithm) => ({
	value: algorithm,
	label: ALGORITHM_LABELS[algorithm],
}));
const COLOR_MODE_OPTIONS = DITHERING_COLOR_MODES.map((mode) => ({
	value: mode,
	label: COLOR_MODE_LABELS[mode],
}));

export default function DitheringDemo() {
	const [sourceMode, setSourceMode] = useState<DitheringSourceMode>("field");
	const [imageSrc, setImageSrc] = useState<string | undefined>(undefined);
	const [opacity, setOpacity] = useState(1);
	const [blendMode, setBlendMode] = useState<DitheringBlendMode>("normal");
	const [compositeMode, setCompositeMode] = useState<DitheringCompositeMode>("filter");
	const [hue, setHue] = useState(0);
	const [saturation, setSaturation] = useState(1);
	const [preset, setPreset] = useState<DitheringPreset>("custom");
	const [algorithm, setAlgorithm] = useState<DitheringAlgorithm>("bayer-4x4");
	const [levels, setLevels] = useState(4);
	const [pixelSize, setPixelSize] = useState(1);
	const [spread, setSpread] = useState(0.5);
	const [dotScale, setDotScale] = useState(1);
	const [animateDither, setAnimateDither] = useState(false);
	const [ditherSpeed, setDitherSpeed] = useState(1);
	const [chromaticSplit, setChromaticSplit] = useState(false);
	const [colorMode, setColorMode] = useState<DitheringColorMode>("source");
	const [monoColor, setMonoColor] = useState("#f5f5f0");
	const [shadowColor, setShadowColor] = useState("#101010");
	const [highlightColor, setHighlightColor] = useState("#f5f2e8");
	const [speed, setSpeed] = useState(1);

	const handlePresetChange = useCallback((next: DitheringPreset) => {
		setPreset(next);

		const defaults = getDitheringPresetDefaults(next);
		if (defaults.algorithm) setAlgorithm(defaults.algorithm);
		if (defaults.colorMode) setColorMode(defaults.colorMode);
		if (typeof defaults.levels === "number") setLevels(defaults.levels);
		if (typeof defaults.pixelSize === "number") setPixelSize(defaults.pixelSize);
		if (typeof defaults.spread === "number") setSpread(defaults.spread);
		if (defaults.monoColor) setMonoColor(defaults.monoColor);
		if (defaults.shadowColor) setShadowColor(defaults.shadowColor);
		if (defaults.highlightColor) setHighlightColor(defaults.highlightColor);
	}, []);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="aspect-video w-full overflow-hidden rounded-lg border border-border"
			>
				<Dithering
					sourceMode={sourceMode}
					imageSrc={imageSrc}
					opacity={opacity}
					blendMode={blendMode}
					compositeMode={compositeMode}
					hue={hue}
					saturation={saturation}
					preset={preset}
					algorithm={algorithm}
					levels={levels}
					pixelSize={pixelSize}
					spread={spread}
					dotScale={dotScale}
					animateDither={animateDither}
					ditherSpeed={ditherSpeed}
					chromaticSplit={chromaticSplit}
					colorMode={colorMode}
					monoColor={monoColor}
					shadowColor={shadowColor}
					highlightColor={highlightColor}
					speed={speed}
				/>
			</div>

			<ControlledDialKit title={"Shader controls"} dials={[[
					dial.folder("Source", [
						dial.select({ label: "Source", value: sourceMode, options: SOURCE_MODE_OPTIONS, onChange: setSourceMode }),
						sourceMode === "image" ? (
							dial.image({ label: "Image", value: imageSrc, onChange: setImageSrc })
						) : (
							dial.slider({ label: "Source Speed", value: speed, defaultValue: 1, min: 0, max: 3, step: 0.05, onChange: setSpeed })
						),
					]),
					dial.folder("General", [
						dial.slider({ label: "Opacity", value: opacity, defaultValue: 1, min: 0, max: 1, step: 0.01, onChange: setOpacity }),
						dial.select({ label: "Blend", value: blendMode, options: BLEND_MODE_OPTIONS, onChange: (next) => setBlendMode(next as DitheringBlendMode) }),
						dial.select({ label: "Mode", value: compositeMode, options: COMPOSITE_MODE_OPTIONS, onChange: (next) => setCompositeMode(next as DitheringCompositeMode) }),
						dial.slider({ label: "Hue", value: hue, defaultValue: 0, min: -180, max: 180, step: 1, onChange: setHue }),
						dial.slider({ label: "Saturation", value: saturation, defaultValue: 1, min: 0, max: 2, step: 0.01, onChange: setSaturation }),
					]),
					dial.folder("Pattern", [
						dial.select({ label: "Preset", value: preset, options: PRESET_OPTIONS, onChange: (next) => handlePresetChange(next as DitheringPreset) }),
						dial.select({ label: "Algorithm", value: algorithm, options: ALGORITHM_OPTIONS, onChange: (next) => setAlgorithm(next as DitheringAlgorithm) }),
						dial.slider({ label: "Pixel Size", value: pixelSize, defaultValue: 1, min: 1, max: 24, step: 1, onChange: setPixelSize }),
						dial.slider({ label: "Strength", value: spread, defaultValue: 0.5, min: 0, max: 1, step: 0.01, onChange: setSpread }),
					]),
					dial.folder("Color", [
						dial.select({ label: "Color Mode", value: colorMode, options: COLOR_MODE_OPTIONS, onChange: (next) => setColorMode(next as DitheringColorMode) }),
						dial.slider({ label: "Levels", value: levels, defaultValue: 4, min: 2, max: 16, step: 1, onChange: setLevels }),
						colorMode === "monochrome" ? (
							dial.color({ label: "Color", value: monoColor, defaultValue: "#f5f5f0", onChange: setMonoColor })
						) : null,
						colorMode === "duo-tone" ? (
							[
								dial.color({ label: "Shadow", value: shadowColor, defaultValue: "#101010", onChange: setShadowColor }),
								dial.color({ label: "Highlight", value: highlightColor, defaultValue: "#f5f2e8", onChange: setHighlightColor }),
							]
						) : null,
					]),
					dial.folder("Effects", [
						dial.slider({ label: "Dot Scale", value: dotScale, defaultValue: 1, min: 0.1, max: 1, step: 0.1, onChange: setDotScale }),
						dial.toggle({ label: "Animate Dither", checked: animateDither, onChange: setAnimateDither }),
						animateDither ? (
							dial.slider({ label: "Dither Speed", value: ditherSpeed, defaultValue: 1, min: 0, max: 3, step: 0.5, onChange: setDitherSpeed })
						) : null,
						dial.toggle({ label: "Chromatic Split", checked: chromaticSplit, onChange: setChromaticSplit }),
					]),
				]]} />
		</div>
	);
}
