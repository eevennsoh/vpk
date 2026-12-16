"use client";

import { DialStore, useDialKitController, type DialConfig } from "dialkit";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import BorderBeam, {
	BORDER_BEAM_COLOR_VARIANT_OPTIONS,
	BORDER_BEAM_CONTROL_RANGES,
	BORDER_BEAM_DEFAULTS,
	BORDER_BEAM_SIZE_OPTIONS,
	BORDER_BEAM_THEME_OPTIONS,
	getBorderBeamDefaultsForSize,
	type BorderBeamDemoConfig,
	type BorderBeamSize,
} from "@/components/visual/border-beam";
import { Button } from "@/components/ui/button";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useTheme } from "@/components/utils/theme-wrapper";
import { cn } from "@/lib/utils";

type ResolvedTheme = "dark" | "light";

// Preview stage backdrops, tuned per theme so the beam glow reads on both.
const PREVIEW_SURFACE: Record<ResolvedTheme, string> = {
	dark: "bg-[#0C0D12]",
	light: "bg-[#F7F8F9]",
};

// The wrapped element is intentionally an empty surface: these demos showcase the
// beam and the container shape only — no product copy or iconography.
const SHAPE_BY_SIZE: Record<BorderBeamSize, string> = {
	sm: "size-12 rounded-full",
	md: "h-16 w-full rounded-2xl",
	line: "h-11 w-72 rounded-full",
	"pulse-inner": "h-28 w-full rounded-2xl",
	"pulse-outside": "h-16 w-full rounded-2xl",
};

/**
 * Resolve a demo `theme` config to a concrete light/dark value. `"auto"` follows
 * the app's active theme (the light/dark toggle) rather than only the OS setting,
 * so every preview visibly reacts when the site theme is switched.
 */
function resolveDemoTheme(theme: BorderBeamDemoConfig["theme"], appTheme: ResolvedTheme): ResolvedTheme {
	return theme === "auto" ? appTheme : theme;
}

/**
 * Empty, opaque container the beam wraps. Themed so it reads on both preview
 * stages; `pulse-outside` uses this 1px border as its idle hairline, so the
 * border is always present.
 */
function BeamShape({ theme, className }: Readonly<{ theme: ResolvedTheme; className?: string }>) {
	return (
		<div
			aria-hidden
			className={cn(
				"border",
				theme === "light" ? "border-black/10 bg-white" : "border-white/10 bg-[#1D1D1D]",
				className,
			)}
		/>
	);
}

function renderBeamConfig(config: BorderBeamDemoConfig, themeOverride?: ResolvedTheme) {
	return {
		size: config.size,
		colorVariant: config.colorVariant,
		theme: themeOverride ?? config.theme,
		staticColors: config.staticColors,
		duration: config.duration,
		active: config.active,
		borderRadius: config.autoBorderRadius ? undefined : config.borderRadius,
		brightness: config.brightness,
		saturation: config.saturation,
		hueRange: config.hueRange,
		strength: config.strength,
	};
}

function BorderBeamPreview({
	config,
	children,
	className,
	resolvedTheme,
}: Readonly<{
	config: BorderBeamDemoConfig;
	children: React.ReactNode;
	className?: string;
	resolvedTheme?: ResolvedTheme;
}>) {
	return (
		<div className={cn("min-w-0 p-8", className)} data-border-beam-preview="true">
			<BorderBeam
				className={config.size === "sm" || config.size === "line" ? "mx-auto w-fit" : "mx-auto w-full max-w-md"}
				{...renderBeamConfig(config, resolvedTheme)}
			>
				{children}
			</BorderBeam>
		</div>
	);
}

function BorderBeamMiniDemo({
	config,
	children,
	className,
}: Readonly<{
	config: BorderBeamDemoConfig;
	children: (theme: ResolvedTheme) => React.ReactNode;
	className?: string;
}>) {
	const { actualTheme } = useTheme();
	const resolvedTheme = resolveDemoTheme(config.theme, actualTheme);
	return (
		<div
			className={cn(
				"flex min-h-40 w-full items-center justify-center rounded-lg p-8 transition-colors duration-medium motion-reduce:transition-none",
				PREVIEW_SURFACE[resolvedTheme],
				className,
			)}
		>
			<BorderBeam {...renderBeamConfig(config, resolvedTheme)}>{children(resolvedTheme)}</BorderBeam>
		</div>
	);
}

function dialRange(value: number, { min, max, step }: Readonly<{ min: number; max: number; step: number }>): [number, number, number, number] {
	return [value, min, max, step];
}

const borderBeamDials = {
	shape: { type: "select", default: BORDER_BEAM_DEFAULTS.size, options: [...BORDER_BEAM_SIZE_OPTIONS] },
	theme: { type: "select", default: BORDER_BEAM_DEFAULTS.theme, options: [...BORDER_BEAM_THEME_OPTIONS] },
	playback: {
		active: BORDER_BEAM_DEFAULTS.active,
		duration: dialRange(BORDER_BEAM_DEFAULTS.duration, BORDER_BEAM_CONTROL_RANGES.duration),
	},
	color: {
		variant: { type: "select", default: BORDER_BEAM_DEFAULTS.colorVariant, options: [...BORDER_BEAM_COLOR_VARIANT_OPTIONS] },
		staticColors: BORDER_BEAM_DEFAULTS.staticColors,
		brightness: dialRange(BORDER_BEAM_DEFAULTS.brightness, BORDER_BEAM_CONTROL_RANGES.brightness),
		saturation: dialRange(BORDER_BEAM_DEFAULTS.saturation, BORDER_BEAM_CONTROL_RANGES.saturation),
		hueRange: dialRange(BORDER_BEAM_DEFAULTS.hueRange, BORDER_BEAM_CONTROL_RANGES.hueRange),
	},
	geometry: {
		autoRadius: BORDER_BEAM_DEFAULTS.autoBorderRadius,
		manualRadius: dialRange(BORDER_BEAM_DEFAULTS.borderRadius, BORDER_BEAM_CONTROL_RANGES.borderRadius),
		strength: dialRange(BORDER_BEAM_DEFAULTS.strength, BORDER_BEAM_CONTROL_RANGES.strength),
	},
} satisfies DialConfig;

export default function BorderBeamDemo() {
	const id = useId();
	const { values, setValues } = useDialKitController("Border Beam", borderBeamDials, { id });
	const subscribe = useCallback((listener: () => void) => DialStore.subscribe(id, listener), [id]);
	const version = useSyncExternalStore(subscribe, () => DialStore.getActivePresetId(id), () => null);
	const size = BORDER_BEAM_SIZE_OPTIONS.find(({ value }) => value === values.shape)?.value ?? BORDER_BEAM_DEFAULTS.size;
	const previous = useRef({ size, version });

	useLayoutEffect(() => {
		const last = previous.current;
		previous.current = { size, version };
		if (last.size === size || last.version !== version) return;

		const { duration, borderRadius, brightness, saturation } = getBorderBeamDefaultsForSize(size);
		setValues({
			playback: { duration },
			color: { brightness, saturation },
			geometry: { manualRadius: borderRadius },
		});
	}, [setValues, size, version]);

	const { actualTheme, setTheme } = useTheme();
	const theme = BORDER_BEAM_THEME_OPTIONS.find(({ value }) => value === values.theme)?.value ?? BORDER_BEAM_DEFAULTS.theme;
	const resolvedTheme = resolveDemoTheme(theme, actualTheme);
	const { variant, ...color } = values.color;
	const config: BorderBeamDemoConfig = {
		...getBorderBeamDefaultsForSize(size),
		...values.playback,
		...color,
		theme,
		colorVariant: BORDER_BEAM_COLOR_VARIANT_OPTIONS.find(({ value }) => value === variant)?.value ?? BORDER_BEAM_DEFAULTS.colorVariant,
		autoBorderRadius: values.geometry.autoRadius,
		borderRadius: values.geometry.manualRadius,
		strength: values.geometry.strength,
	};

	const didForceDarkRef = useRef(false);
	useEffect(() => {
		if (didForceDarkRef.current) return;
		didForceDarkRef.current = true;
		setTheme("dark");
	}, [setTheme]);

	return (
		<div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
			<div className={cn(
				"overflow-hidden rounded-lg border border-border transition-colors duration-medium motion-reduce:transition-none",
				PREVIEW_SURFACE[resolvedTheme],
			)}>
				<BorderBeamPreview config={config} resolvedTheme={resolvedTheme} className="mx-auto max-w-2xl">
					<BeamShape theme={resolvedTheme} className={SHAPE_BY_SIZE[size]} />
				</BorderBeamPreview>
			</div>
			<StockDialKit theme={actualTheme} />
		</div>
	);
}

export function BorderBeamDemoRotateLarge() {
	const config = getBorderBeamDefaultsForSize("md");
	return (
		<BorderBeamMiniDemo config={{ ...config, strength: 0.8 }}>
			{(theme) => <BeamShape theme={theme} className="h-16 w-96 rounded-2xl" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoRotateSmall() {
	const config = getBorderBeamDefaultsForSize("sm");
	return (
		<BorderBeamMiniDemo config={{ ...config, strength: 0.9 }}>
			{(theme) => <BeamShape theme={theme} className="size-12 rounded-full" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoLineSearch() {
	const config = getBorderBeamDefaultsForSize("line");
	return (
		<BorderBeamMiniDemo config={{ ...config, strength: 0.95 }}>
			{(theme) => <BeamShape theme={theme} className="h-11 w-72 rounded-full" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoPulseInnerWorking() {
	const config = getBorderBeamDefaultsForSize("pulse-inner");
	return (
		<BorderBeamMiniDemo config={{ ...config, strength: 0.76 }}>
			{(theme) => <BeamShape theme={theme} className="h-28 w-96 rounded-2xl" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoPulsePill() {
	const config = getBorderBeamDefaultsForSize("pulse-inner");
	return (
		<BorderBeamMiniDemo config={{ ...config, strength: 0.82 }}>
			{(theme) => <BeamShape theme={theme} className="h-11 w-40 rounded-full" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoPulseOutside() {
	const config = getBorderBeamDefaultsForSize("pulse-outside");
	return (
		<BorderBeamMiniDemo config={{ ...config, strength: 0.8 }}>
			{(theme) => <BeamShape theme={theme} className="h-16 w-96 rounded-2xl" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoMonoPulseSearch() {
	const config = getBorderBeamDefaultsForSize("pulse-inner");
	return (
		<BorderBeamMiniDemo config={{ ...config, colorVariant: "mono", strength: 0.9 }}>
			{(theme) => <BeamShape theme={theme} className="h-11 w-72 rounded-full" />}
		</BorderBeamMiniDemo>
	);
}

export function BorderBeamDemoCompactGallery() {
	const rotate = getBorderBeamDefaultsForSize("md");
	const pulse = getBorderBeamDefaultsForSize("pulse-inner");
	const outside = getBorderBeamDefaultsForSize("pulse-outside");
	const { actualTheme } = useTheme();

	return (
		<div
			className={cn(
				"grid w-full gap-3 p-6 transition-colors duration-medium motion-reduce:transition-none md:grid-cols-3",
				PREVIEW_SURFACE[actualTheme],
			)}
		>
			<BorderBeamMiniDemo config={{ ...rotate, colorVariant: "ocean", strength: 0.8 }} className="min-h-36 p-5">
				{(theme) => <BeamShape theme={theme} className="h-16 w-44 rounded-2xl" />}
			</BorderBeamMiniDemo>
			<BorderBeamMiniDemo config={{ ...pulse, colorVariant: "sunset", strength: 0.85 }} className="min-h-36 p-5">
				{(theme) => <BeamShape theme={theme} className="h-11 w-40 rounded-full" />}
			</BorderBeamMiniDemo>
			<BorderBeamMiniDemo config={{ ...outside, colorVariant: "colorful", strength: 0.78 }} className="min-h-36 p-5">
				{(theme) => <BeamShape theme={theme} className="size-12 rounded-full" />}
			</BorderBeamMiniDemo>
		</div>
	);
}

export function BorderBeamDemoPlayPause() {
	const config = getBorderBeamDefaultsForSize("md");
	const { actualTheme } = useTheme();
	const resolvedTheme = resolveDemoTheme(config.theme, actualTheme);
	const [active, setActive] = useState(true);
	return (
		<div
			className={cn(
				"flex min-h-40 w-full flex-col items-center justify-center gap-4 rounded-lg p-8 transition-colors duration-medium motion-reduce:transition-none",
				PREVIEW_SURFACE[resolvedTheme],
			)}
		>
			<BorderBeam {...renderBeamConfig({ ...config, strength: 0.85, active }, resolvedTheme)}>
				<BeamShape theme={resolvedTheme} className="h-16 w-96 rounded-2xl" />
			</BorderBeam>
			<Button
				type="button"
				variant="secondary"
				aria-pressed={active}
				onClick={() => setActive((prev) => !prev)}
			>
				{active ? "Pause beam" : "Play beam"}
			</Button>
		</div>
	);
}

export function BorderBeamDemoStrengthLadder() {
	const config = getBorderBeamDefaultsForSize("md");
	const strengths = [0.35, 0.65, 1] as const;
	const { actualTheme } = useTheme();
	return (
		<div
			className={cn(
				"grid w-full gap-3 p-6 transition-colors duration-medium motion-reduce:transition-none md:grid-cols-3",
				PREVIEW_SURFACE[actualTheme],
			)}
		>
			{strengths.map((strength) => (
				<BorderBeamMiniDemo key={strength} config={{ ...config, strength }} className="min-h-36 p-5">
					{(theme) => <BeamShape theme={theme} className="h-16 w-44 rounded-2xl" />}
				</BorderBeamMiniDemo>
			))}
		</div>
	);
}

export function BorderBeamDemoReflection() {
	const config = getBorderBeamDefaultsForSize("pulse-outside");
	const { actualTheme } = useTheme();
	const resolvedTheme = resolveDemoTheme(config.theme, actualTheme);
	const variants = ["colorful", "ocean"] as const;
	return (
		<div
			className={cn(
				"flex min-h-52 w-full flex-col items-center justify-center gap-3 rounded-lg p-10 transition-colors duration-medium motion-reduce:transition-none",
				PREVIEW_SURFACE[resolvedTheme],
			)}
		>
			{variants.map((colorVariant) => (
				<BorderBeam
					key={colorVariant}
					{...renderBeamConfig({ ...config, colorVariant, strength: 0.95 }, resolvedTheme)}
				>
					<BeamShape theme={resolvedTheme} className="h-14 w-72 rounded-2xl" />
				</BorderBeam>
			))}
		</div>
	);
}
