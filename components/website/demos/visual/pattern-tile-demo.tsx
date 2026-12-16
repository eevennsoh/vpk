"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useMemo, useState } from "react";

import { token } from "@/lib/tokens";

import PatternTile, {
	STROKE_LINE_CAP_TYPES,
	STROKE_LINE_JOIN_TYPES,
	STROKE_STYLE_TYPES,
	type PatternBlendMode,
	type PatternDirection,
	type PatternFill,
	type PatternPosition,
	type PatternStrokeLineCap,
	type PatternStrokeLineJoin,
	type PatternStrokeOptions,
	type PatternStrokeStyle,
	type PatternType,
} from "./pattern-tile";
import {
	ANIMATABLE_PATTERNS,
	BLEND_MODE_TYPES,
	FILL_TYPES,
	PATTERN_TYPES,
	POSITION_TYPES,
} from "./pattern-tile-options";

const DEFAULT_PATTERN_TYPE: PatternType = "grid";
const DEFAULT_FRONT = "#FFFFFF";
const DEFAULT_BACK = "#22DDDD";
const DEFAULT_SCALE = 10;
const DEFAULT_STROKE_STYLE: PatternStrokeStyle = "solid";
const DEFAULT_STROKE_WIDTH = 1;
const DEFAULT_STROKE_DASH = 6;
const DEFAULT_STROKE_GAP = 6;
const DEFAULT_STROKE_DASH_OFFSET = 0;
const DEFAULT_STROKE_DASH_ARRAY = "";
const DEFAULT_STROKE_LINE_CAP: PatternStrokeLineCap = "butt";
const DEFAULT_STROKE_LINE_JOIN: PatternStrokeLineJoin = "miter";
const DEFAULT_STROKE_MITER_LIMIT = 4;
const DEFAULT_OPACITY = 1;
const DEFAULT_BLEND_MODE: PatternBlendMode = "normal";
const DEFAULT_FILL: PatternFill = "tile";
const DEFAULT_POSITION: PatternPosition = "center";
const DEFAULT_ANIMATE = false;
const DEFAULT_DIRECTION: PatternDirection = "left";
const DEFAULT_DIAGONAL = true;
const DEFAULT_DURATION = 5;

const DIRECTION_OPTIONS = [
	{ value: "left", label: "Left" },
	{ value: "right", label: "Right" },
	{ value: "top", label: "Top" },
	{ value: "bottom", label: "Bottom" },
] as const;

const DIAGONAL_OPTIONS = [
	{ value: "true", label: "Top-Left" },
	{ value: "false", label: "Bottom-Right" },
] as const;

export default function PatternTileDemo() {
	const [patternType, setPatternType] = useState<PatternType>(DEFAULT_PATTERN_TYPE);
	const [front, setFront] = useState(DEFAULT_FRONT);
	const [backColor, setBackColor] = useState(DEFAULT_BACK);
	const [backTransparent, setBackTransparent] = useState(false);
	const back = backTransparent ? "transparent" : backColor;
	const [scale, setScale] = useState(DEFAULT_SCALE);
	const [strokeStyle, setStrokeStyle] = useState<PatternStrokeStyle>(DEFAULT_STROKE_STYLE);
	const [strokeWidth, setStrokeWidth] = useState(DEFAULT_STROKE_WIDTH);
	const [strokeDash, setStrokeDash] = useState(DEFAULT_STROKE_DASH);
	const [strokeGap, setStrokeGap] = useState(DEFAULT_STROKE_GAP);
	const [strokeDashOffset, setStrokeDashOffset] = useState(DEFAULT_STROKE_DASH_OFFSET);
	const [strokeDashArray, setStrokeDashArray] = useState(DEFAULT_STROKE_DASH_ARRAY);
	const [strokeLineCap, setStrokeLineCap] = useState<PatternStrokeLineCap>(DEFAULT_STROKE_LINE_CAP);
	const [strokeLineJoin, setStrokeLineJoin] = useState<PatternStrokeLineJoin>(DEFAULT_STROKE_LINE_JOIN);
	const [strokeMiterLimit, setStrokeMiterLimit] = useState(DEFAULT_STROKE_MITER_LIMIT);
	const [opacity, setOpacity] = useState(DEFAULT_OPACITY);
	const [blendMode, setBlendMode] = useState<PatternBlendMode>(DEFAULT_BLEND_MODE);
	const [fill, setFill] = useState<PatternFill>(DEFAULT_FILL);
	const [position, setPosition] = useState<PatternPosition>(DEFAULT_POSITION);
	const [shouldAnimate, setShouldAnimate] = useState(DEFAULT_ANIMATE);
	const [direction, setDirection] = useState<PatternDirection>(DEFAULT_DIRECTION);
	const [diagonal, setDiagonal] = useState(DEFAULT_DIAGONAL);
	const [duration, setDuration] = useState(DEFAULT_DURATION);

	const canAnimate = ANIMATABLE_PATTERNS.includes(patternType);
	const isWiggle = patternType === "wiggle";
	const isTile = fill === "tile";
	const isGrid = patternType === "grid";
	const normalizedStrokeDashArray = strokeDashArray.trim();

	const stroke = useMemo<PatternStrokeOptions>(
		() => ({
			style: strokeStyle,
			width: strokeWidth,
			dash: strokeDash,
			gap: strokeGap,
			dashArray: normalizedStrokeDashArray || undefined,
			dashOffset: strokeDashOffset,
			lineCap: strokeLineCap,
			lineJoin: strokeLineJoin,
			miterLimit: strokeMiterLimit,
		}),
		[
			strokeStyle,
			strokeWidth,
			strokeDash,
			strokeGap,
			normalizedStrokeDashArray,
			strokeDashOffset,
			strokeLineCap,
			strokeLineJoin,
			strokeMiterLimit,
		],
	);


	return (
		<div className="flex w-full max-w-2xl flex-col" style={{ gap: token("space.400") }}>
			<div
				className="w-full overflow-hidden rounded-lg border border-border"
			>
				<PatternTile
					patternType={patternType}
					front={front}
					back={back}
					scale={scale}
					stroke={isGrid ? stroke : undefined}
					opacity={opacity}
					blendMode={blendMode}
					fill={fill}
					position={position}
					shouldAnimate={shouldAnimate}
					direction={direction}
					diagonal={diagonal}
					duration={duration}
					style={{ height: 400 }}
				/>
			</div>

			<ControlledDialKit title={"Pattern controls"} dials={[
				dial.select({ label: "Type", value: patternType, options: PATTERN_TYPES, onChange: (next) => setPatternType(next as PatternType) }),
				dial.color({ label: "Front", value: front, defaultValue: DEFAULT_FRONT, onChange: setFront }),
				dial.color({ label: "Back", value: backColor, defaultValue: DEFAULT_BACK, onChange: setBackColor, disabled: backTransparent }),
				dial.toggle({ label: "Transparent back", checked: backTransparent, onChange: setBackTransparent }),
				dial.slider({ label: "Scale", value: scale, defaultValue: DEFAULT_SCALE, min: 1, max: 100, step: 1, onChange: setScale }),
				isGrid ? (
					dial.folder("Grid stroke", [
						dial.select({ label: "Style", value: strokeStyle, options: STROKE_STYLE_TYPES, onChange: (next) => setStrokeStyle(next as PatternStrokeStyle) }),
						dial.slider({ label: "Width", value: strokeWidth, defaultValue: DEFAULT_STROKE_WIDTH, min: 0.5, max: 12, step: 0.5, onChange: setStrokeWidth }),
						strokeStyle === "dashed" ? (
							[
								dial.slider({ label: "Dash", value: strokeDash, defaultValue: DEFAULT_STROKE_DASH, min: 1, max: 80, step: 1, onChange: setStrokeDash }),
								dial.slider({ label: "Gap", value: strokeGap, defaultValue: DEFAULT_STROKE_GAP, min: 1, max: 80, step: 1, onChange: setStrokeGap }),
								dial.text({ label: "Dash array", placeholder: "dash gap ...", value: strokeDashArray, onChange: setStrokeDashArray }),
								dial.slider({ label: "Dash offset", value: strokeDashOffset, defaultValue: DEFAULT_STROKE_DASH_OFFSET, min: 0, max: 80, step: 1, onChange: setStrokeDashOffset }),
							]
						) : null,
						dial.select({ label: "Line cap", value: strokeLineCap, options: STROKE_LINE_CAP_TYPES, onChange: (next) => setStrokeLineCap(next as PatternStrokeLineCap) }),
						dial.select({ label: "Line join", value: strokeLineJoin, options: STROKE_LINE_JOIN_TYPES, onChange: (next) => setStrokeLineJoin(next as PatternStrokeLineJoin) }),
						dial.slider({ label: "Miter limit", value: strokeMiterLimit, defaultValue: DEFAULT_STROKE_MITER_LIMIT, min: 1, max: 20, step: 1, onChange: setStrokeMiterLimit }),
					])
				) : null,
				dial.slider({ label: "Opacity", value: opacity, defaultValue: DEFAULT_OPACITY, min: 0, max: 1, step: 0.01, onChange: setOpacity }),
				dial.select({ label: "Blend", value: blendMode, options: BLEND_MODE_TYPES, onChange: (next) => setBlendMode(next as PatternBlendMode) }),
				dial.select({ label: "Fill", value: fill, options: FILL_TYPES, onChange: (next) => setFill(next as PatternFill) }),
				dial.select({ label: "Position", value: position, options: POSITION_TYPES, onChange: (next) => setPosition(next as PatternPosition) }),
				canAnimate && isTile ? (
					[
						dial.toggle({ label: "Animate", checked: shouldAnimate, onChange: setShouldAnimate }),
						shouldAnimate ? (
							[
								isWiggle ? (
									dial.select({ label: "Direction", value: String(diagonal), options: DIAGONAL_OPTIONS, onChange: (next) => setDiagonal(next === "true") })
								) : (
									dial.select({ label: "Direction", value: direction, options: DIRECTION_OPTIONS, onChange: (next) => setDirection(next as PatternDirection) })
								),
								dial.slider({ label: "Duration", value: duration, defaultValue: DEFAULT_DURATION, min: 0.1, max: 50, step: 0.1, onChange: setDuration }),
							]
						) : null,
					]
				) : null,
			]} />
		</div>
	);
}
