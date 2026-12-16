"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useState } from "react";

import {
	ThinkingOrb,
	type OrbSize,
	type OrbState,
	type OrbTheme,
} from "@/components/visual/thinking-orbs";
import { useTheme } from "@/components/utils/theme-wrapper";
import { cn } from "@/lib/utils";

const ORB_STATES: readonly OrbState[] = [
	"working",
	"searching",
	"solving",
	"listening",
	"connecting",
	"weaving",
	"composing",
	"breathing",
	"shaping",
];

const ORB_SIZES: readonly OrbSize[] = [64, 20];

const STATE_OPTIONS = ORB_STATES.map((state) => ({
	value: state,
	label: state.charAt(0).toUpperCase() + state.slice(1),
}));

const SIZE_OPTIONS = ORB_SIZES.map((size) => ({
	value: String(size),
	label: `${size}px`,
}));

const THEME_OPTIONS: readonly { value: OrbTheme; label: string }[] = [
	{ value: "auto", label: "Auto" },
	{ value: "light", label: "Light" },
	{ value: "dark", label: "Dark" },
];

function formatState(state: OrbState): string {
	return state.charAt(0).toUpperCase() + state.slice(1);
}

function ThinkingOrbsStateDemo({ state }: Readonly<{ state: OrbState }>) {
	const { actualTheme } = useTheme();

	return (
		<div
			data-testid={`thinking-orbs-${state}-example`}
			className={cn(
				"flex min-h-48 w-full flex-col items-center justify-center gap-6 rounded-xl border px-0 py-6 sm:flex-row sm:gap-12 sm:p-8",
				actualTheme === "dark"
					? "border-white/10 bg-[#0C0D12]"
					: "border-black/10 bg-[#F7F8F9]",
			)}
		>
			{ORB_SIZES.map((size) => (
				<div key={size} className="flex flex-col items-center gap-3">
					<ThinkingOrb
						state={state}
						size={size}
						theme={actualTheme}
						gravity
					/>
					<span
						className={cn(
							"text-xs",
							actualTheme === "dark" ? "text-white/60" : "text-black/60",
						)}
					>
						{size}px
					</span>
				</div>
			))}
		</div>
	);
}

export function ThinkingOrbsDemoWorking() {
	return <ThinkingOrbsStateDemo state="working" />;
}

export function ThinkingOrbsDemoSearching() {
	return <ThinkingOrbsStateDemo state="searching" />;
}

export function ThinkingOrbsDemoSolving() {
	return <ThinkingOrbsStateDemo state="solving" />;
}

export function ThinkingOrbsDemoListening() {
	return <ThinkingOrbsStateDemo state="listening" />;
}

export function ThinkingOrbsDemoConnecting() {
	return <ThinkingOrbsStateDemo state="connecting" />;
}

export function ThinkingOrbsDemoWeaving() {
	return <ThinkingOrbsStateDemo state="weaving" />;
}

export function ThinkingOrbsDemoComposing() {
	return <ThinkingOrbsStateDemo state="composing" />;
}

export function ThinkingOrbsDemoBreathing() {
	return <ThinkingOrbsStateDemo state="breathing" />;
}

export function ThinkingOrbsDemoShaping() {
	return <ThinkingOrbsStateDemo state="shaping" />;
}

export default function ThinkingOrbsDemo() {
	const { actualTheme } = useTheme();
	const [state, setState] = useState<OrbState>("listening");
	const [size, setSize] = useState<OrbSize>(64);
	const [theme, setTheme] = useState<OrbTheme>("auto");
	const [speed, setSpeed] = useState(1);
	const [paused, setPaused] = useState(false);
	const [gravity, setGravity] = useState(true);
	const [gravityReach, setGravityReach] = useState(2.5);
	const [gravityPull, setGravityPull] = useState(0.12);
	const [cursorGravity, setCursorGravity] = useState(true);
	const [ariaLabel, setAriaLabel] = useState("");
	const resolvedTheme = theme === "auto" ? actualTheme : theme;

	return (
		<div className="mx-auto flex w-full max-w-5xl flex-col gap-4 p-4 sm:p-6">
			<div
				data-testid="thinking-orbs-preview"
				data-state={state}
				data-size={size}
				data-speed={speed}
				data-paused={paused}
				data-gravity={gravity}
				data-cursor-gravity={cursorGravity}
				data-theme={theme}
				className={cn(
					"flex min-h-72 items-center justify-center rounded-xl border p-8 transition-colors duration-medium motion-reduce:transition-none",
					resolvedTheme === "dark"
						? "border-white/10 bg-[#0C0D12]"
						: "border-black/10 bg-[#F7F8F9]",
				)}
			>
				<ThinkingOrb
					state={state}
					size={size}
					theme={theme === "auto" ? actualTheme : theme}
					speed={speed}
					paused={paused}
					gravity={
						gravity
							? { radius: size * gravityReach, pull: size * gravityPull }
							: false
					}
					cursorGravity={cursorGravity}
					aria-label={ariaLabel || undefined}
				/>
			</div>

			<ControlledDialKit title={"Thinking Orbs controls"} dials={[
				dial.folder("Variant", [
					dial.select({ label: "State", value: state, defaultValue: "listening", options: STATE_OPTIONS, onChange: setState }),
					dial.select({ label: "Size", value: String(size), options: SIZE_OPTIONS, onChange: (next) => setSize(Number(next) as OrbSize) }),
					dial.select({ label: "Theme", value: theme, options: THEME_OPTIONS, onChange: setTheme }),
				]),
				dial.folder("Animation", [
					dial.slider({ label: "Speed", value: speed, defaultValue: 1, min: 0.25, max: 3, step: 0.05, onChange: setSpeed }),
					dial.toggle({ label: "Paused", checked: paused, onChange: setPaused }),
				]),
				dial.folder("Dot gravity", [
					dial.toggle({ label: "Dots bend to cursor", checked: gravity, onChange: setGravity }),
					dial.slider({ label: "Reach", value: gravityReach, defaultValue: 2.5, min: 1, max: 6, step: 0.1, onChange: setGravityReach }),
					dial.slider({ label: "Pull", value: gravityPull, defaultValue: 0.12, min: 0, max: 0.4, step: 0.01, onChange: setGravityPull }),
				]),
				dial.folder("Cursor gravity", [dial.toggle({ label: "Pointer bends to orb", checked: cursorGravity, onChange: setCursorGravity })]),
				dial.folder("Accessibility", [dial.text({ label: "Accessible label", value: ariaLabel, placeholder: `${formatState(state)}…`, onChange: setAriaLabel })]),
			]} />
		</div>
	);
}
