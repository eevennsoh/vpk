"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useMemo, useState } from "react";

import SvgTracing from "@/components/visual/svg-tracing";
import {
	DEFAULT_SVG_SOURCE,
	DEFAULT_SVG_TRACE_CONFIG,
	SVG_TRACE_CAP_OPTIONS,
	SVG_TRACE_EASING_OPTIONS,
	SVG_TRACE_MODE_OPTIONS,
	SVG_TRACE_PRESETS,
	type SvgTraceConfig,
	type SvgTraceEasingId,
	type SvgTraceMode,
	type SvgTraceSegmentCap,
} from "@/components/visual/svg-tracing/data";
import {
	formatSvgTraceBezier,
	parseSvgTraceBezierInput,
	parseSvgTraceInput,
	type SvgTraceShape,
} from "@/components/visual/svg-tracing/lib";

const PRESET_OPTIONS: readonly { value: string; label: string }[] = [
	...SVG_TRACE_PRESETS.map((preset) => ({ value: preset.id, label: preset.label })),
	{ value: "custom", label: "Custom" },
];

function shapeToSvgSource(shape: SvgTraceShape): string {
	const paths = shape.paths.map((path) => `\t<path d="${path.d}" />`).join("\n");
	return `<svg viewBox="${shape.viewBox}" xmlns="http://www.w3.org/2000/svg">\n${paths}\n</svg>`;
}

export default function SvgTracingDemo() {
	const initialShape = SVG_TRACE_PRESETS[0];
	const [shape, setShape] = useState<SvgTraceShape>(initialShape);
	const [presetId, setPresetId] = useState(initialShape.id);
	const [svgSource, setSvgSource] = useState(DEFAULT_SVG_SOURCE);
	const [pasteError, setPasteError] = useState<string | null>(null);
	const [playing, setPlaying] = useState(true);
	const [resetKey, setResetKey] = useState(0);
	const [duration, setDuration] = useState(DEFAULT_SVG_TRACE_CONFIG.duration);
	const [traceLength, setTraceLength] = useState(DEFAULT_SVG_TRACE_CONFIG.traceLength);
	const [strokeWidth, setStrokeWidth] = useState(DEFAULT_SVG_TRACE_CONFIG.strokeWidth);
	const [colorStopCount, setColorStopCount] = useState(DEFAULT_SVG_TRACE_CONFIG.colorStopCount);
	const [segmentCap, setSegmentCap] = useState<SvgTraceSegmentCap>(
		DEFAULT_SVG_TRACE_CONFIG.segmentCap,
	);
	const [easingId, setEasingId] = useState<SvgTraceEasingId>(
		DEFAULT_SVG_TRACE_CONFIG.easingId,
	);
	const [customBezierInput, setCustomBezierInput] = useState(
		formatSvgTraceBezier(DEFAULT_SVG_TRACE_CONFIG.customBezier),
	);
	const [traceMode, setTraceMode] = useState<SvgTraceMode>(
		DEFAULT_SVG_TRACE_CONFIG.traceMode,
	);
	const [loop, setLoop] = useState(DEFAULT_SVG_TRACE_CONFIG.loop);
	const [repeatCount, setRepeatCount] = useState(DEFAULT_SVG_TRACE_CONFIG.repeatCount);
	const [showOutline, setShowOutline] = useState(DEFAULT_SVG_TRACE_CONFIG.showOutline);
	const customBezierParse = useMemo(
		() => parseSvgTraceBezierInput(customBezierInput),
		[customBezierInput],
	);

	const config = useMemo<SvgTraceConfig>(
		() => ({
			duration,
			traceLength,
			strokeWidth,
			colorStopCount,
			segmentCap,
			easingId,
			customBezier: customBezierParse.ok
				? customBezierParse.value
				: DEFAULT_SVG_TRACE_CONFIG.customBezier,
			traceMode,
			loop,
			repeatCount,
			showOutline,
		}),
		[
			duration,
			traceLength,
			strokeWidth,
			colorStopCount,
			segmentCap,
			easingId,
			customBezierParse,
			traceMode,
			loop,
			repeatCount,
			showOutline,
		],
	);

	const applyPreset = (nextPresetId: string) => {
		setPresetId(nextPresetId);
		const nextShape = SVG_TRACE_PRESETS.find((preset) => preset.id === nextPresetId);
		if (!nextShape) return;
		setShape(nextShape);
		setSvgSource(shapeToSvgSource(nextShape));
		setPasteError(null);
		setPlaying(true);
		setResetKey((current) => current + 1);
	};

	const applyPastedSvg = () => {
		const parsed = parseSvgTraceInput(svgSource);
		if (!parsed.ok) {
			setPasteError(parsed.error);
			return;
		}

		setShape({
			...parsed.shape,
			id: `${parsed.shape.id}-${resetKey + 1}`,
		});
		setPresetId("custom");
		setPasteError(null);
		setPlaying(true);
		setResetKey((current) => current + 1);
	};

	const resetAnimation = () => {
		setPlaying(true);
		setResetKey((current) => current + 1);
	};

	return (
		<div className="flex w-full max-w-3xl flex-col gap-4">
			<div className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface">
				<SvgTracing
					shape={shape}
					config={config}
					playing={playing}
					resetKey={resetKey}
					className="min-h-[420px]"
				/>
			</div>

			{pasteError ? <p role="status" className="text-sm text-text-danger">{pasteError}</p> : null}
			<ControlledDialKit title={"SVG tracing controls"} dials={[
				dial.folder("Playback", [
					[
						dial.action(playing ? "Pause" : "Play", () => setPlaying((current) => !current)),
						dial.action("Replay", resetAnimation),
					],
				]),
				dial.folder("Path", [
					dial.select({ label: "Preset", value: presetId, options: PRESET_OPTIONS, onChange: applyPreset }),
					dial.text({ label: "SVG markup", value: svgSource, onChange: setSvgSource }),
					dial.action("Apply SVG", applyPastedSvg),
				]),
				dial.folder("Animation", [
					dial.select({ label: "Mode", value: traceMode, options: SVG_TRACE_MODE_OPTIONS, onChange: setTraceMode }),
					dial.slider({ label: "Duration", value: duration, defaultValue: DEFAULT_SVG_TRACE_CONFIG.duration, min: 0.8, max: 10, step: 0.1, onChange: setDuration }),
					dial.select({ label: "Easing", value: easingId, options: SVG_TRACE_EASING_OPTIONS, onChange: setEasingId }),
					easingId === "custom" ? (
						dial.text({ label: "Custom bezier", value: customBezierInput, placeholder: "0.64, 0, 0.78, 0", onChange: setCustomBezierInput })
					) : null,
					dial.slider({ label: "Trace length", value: traceLength, defaultValue: DEFAULT_SVG_TRACE_CONFIG.traceLength, min: 0.02, max: 0.45, step: 0.01, disabled: traceMode === "draw-eat", onChange: setTraceLength }),
					dial.toggle({ label: "Infinite loop", checked: loop, onChange: setLoop }),
					dial.slider({ label: "Repeats", value: repeatCount, defaultValue: DEFAULT_SVG_TRACE_CONFIG.repeatCount, min: 1, max: 12, step: 1, disabled: loop, onChange: setRepeatCount }),
				]),
				dial.folder("Appearance", [
					dial.slider({ label: "Color stops", value: colorStopCount, defaultValue: DEFAULT_SVG_TRACE_CONFIG.colorStopCount, min: 1, max: 12, step: 1, onChange: setColorStopCount }),
					dial.slider({ label: "Stroke", value: strokeWidth, defaultValue: DEFAULT_SVG_TRACE_CONFIG.strokeWidth, min: 1, max: 9, step: 0.25, onChange: setStrokeWidth }),
					dial.select({ label: "Segment cap", value: segmentCap, options: SVG_TRACE_CAP_OPTIONS, onChange: setSegmentCap }),
					dial.toggle({ label: "Path outline", checked: showOutline, onChange: setShowOutline }),
				]),
			]} />
		</div>
	);
}
