"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useMemo, useState } from "react";

import VisualTracing from "@/components/visual/visual-tracing";
import {
	DEFAULT_CONFIG,
	SPREAD_DEFAULTS,
	TRACING_PRESETS,
	type TracingConfig,
	type TracingMode,
} from "@/components/visual/visual-tracing/data";
import { token } from "@/lib/tokens";
import { ROVO_COLOR_SWATCHES } from "@/lib/rovo-colors";

const MODE_OPTIONS: readonly { value: TracingMode; label: string }[] = [
	{ value: "line", label: "Line" },
	{ value: "sweep", label: "Sweep" },
	{ value: "vertical", label: "Vertical" },
];

function spreadRangeForMode(mode: TracingMode) {
	return mode === "vertical"
		? { min: 0.5, max: 15, step: 0.5, unit: "lh" }
		: { min: 1, max: 60, step: 1, unit: "ch" };
}

export default function VisualTracingDemo() {
	const [preset, setPreset] = useState("rovo-spectrum");
	const [mode, setMode] = useState<TracingMode>(DEFAULT_CONFIG.mode);
	const [cps, setCps] = useState(DEFAULT_CONFIG.cps);
	const [textAlpha, setTextAlpha] = useState(DEFAULT_CONFIG.textAlpha);
	const [angle, setAngle] = useState(DEFAULT_CONFIG.angle);
	const [offset, setOffset] = useState(DEFAULT_CONFIG.offset);
	const [spread, setSpread] = useState(DEFAULT_CONFIG.spread);
	const [colors, setColors] = useState<readonly string[]>(DEFAULT_CONFIG.colors);
	const [autoLoop, setAutoLoop] = useState(DEFAULT_CONFIG.autoLoop);
	const [loopDelay, setLoopDelay] = useState(DEFAULT_CONFIG.loopDelay);

	// Spread units differ by mode (ch vs lh); reset to a sensible default when
	// crossing the vertical boundary so the band stays usable.
	const changeMode = (next: TracingMode) => {
		if ((next === "vertical") !== (mode === "vertical")) {
			setSpread(SPREAD_DEFAULTS[next]);
		}
		setMode(next);
	};

	const applyPreset = (value: string) => {
		const next = TRACING_PRESETS.find((entry) => entry.value === value);
		if (!next) return;
		setPreset(value);
		setMode(next.config.mode);
		setCps(next.config.cps);
		setTextAlpha(next.config.textAlpha);
		setAngle(next.config.angle);
		setOffset(next.config.offset);
		setSpread(next.config.spread);
		setColors(next.config.colors);
		setAutoLoop(next.config.autoLoop);
		setLoopDelay(next.config.loopDelay);
	};

	const config = useMemo<TracingConfig>(
		() => ({ mode, cps, textAlpha, angle, offset, spread, colors, autoLoop, loopDelay }),
		[mode, cps, textAlpha, angle, offset, spread, colors, autoLoop, loopDelay],
	);

	const spreadRange = spreadRangeForMode(mode);

	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="relative overflow-hidden border border-border"
				style={{ borderRadius: 28 }}
			>
				<div
					className="relative flex w-full items-center justify-center overflow-hidden px-8 py-12"
					style={{ minHeight: 360 }}
				>
					<VisualTracing config={config} />
				</div>
			</div>

			<ControlledDialKit title={"Tracing controls"} dials={[
				dial.folder("Preset", [dial.select({ label: "Preset", value: preset, options: TRACING_PRESETS.map((entry) => ({
							value: entry.value,
							label: entry.label,
						})), onChange: applyPreset })]),
				dial.folder("Animation", [
					dial.select({ label: "Mode", value: mode, options: MODE_OPTIONS, onChange: changeMode }),
					dial.slider({ label: "Speed", value: cps, defaultValue: DEFAULT_CONFIG.cps, min: 5, max: 300, step: 1, onChange: setCps }),
					dial.slider({ label: "Angle", value: angle, defaultValue: DEFAULT_CONFIG.angle, min: -45, max: 45, step: 1, disabled: mode !== "sweep", onChange: setAngle }),
					dial.toggle({ label: "Auto-loop", checked: autoLoop, onChange: setAutoLoop }),
					dial.slider({ label: "Loop delay", value: loopDelay, defaultValue: DEFAULT_CONFIG.loopDelay, min: 0.25, max: 4, step: 0.25, disabled: !autoLoop, onChange: setLoopDelay }),
				]),
				dial.folder("Appearance", [
					dial.swatches({ label: "Colors", value: colors, options: ROVO_COLOR_SWATCHES.map((swatch) => ({
							value: swatch.hex,
							label: swatch.label,
							color: swatch.hex,
						})), minSelected: 1, onChange: setColors }),
					dial.slider({ label: "Spread", value: spread, min: spreadRange.min, max: spreadRange.max, step: spreadRange.step, onChange: setSpread }),
					dial.slider({ label: "Text alpha", value: textAlpha, defaultValue: DEFAULT_CONFIG.textAlpha, min: 0, max: 1, step: 0.01, onChange: setTextAlpha }),
					dial.slider({ label: "Offset", value: offset, defaultValue: DEFAULT_CONFIG.offset, min: 0, max: 60, step: 1, onChange: setOffset }),
				]),
			]} />
		</div>
	);
}
