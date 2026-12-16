"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

import { useMemo, useState, type Dispatch, type SetStateAction } from "react";

import {
	DEFAULT_DISTORTION_WAVE_CONFIG,
	DISTORTION_WAVE_APPEARANCE_OPTIONS,
	DISTORTION_WAVE_LIVE_OPTIONS,
	DISTORTION_WAVE_PALETTE_OPTIONS,
	DISTORTION_WAVE_REDUCED_MOTION_OPTIONS,
	DISTORTION_WAVE_STYLE_GROUPS,
	DISTORTION_WAVE_TYPE_OPTIONS,
	getDistortionWaveStyleDefaults,
	type DistortionWaveControlConfig,
	type DistortionWaveStyleKey,
	type WaveOptions,
	type WaveType,
} from "@/components/visual/distortion-waves";

import {
	DistortionWaveScene,
	DistortionWaveSingleViewScene,
	type DistortionWaveSceneWaveProps,
} from "./distortion-waves-demo-scenes";

type SetConfig = Dispatch<SetStateAction<DistortionWaveControlConfig>>;

const LIVE_VALUES: Readonly<Record<DistortionWaveControlConfig["live"], WaveOptions["live"]>> = {
	on: true,
	animations: "animations",
	off: false,
};

function toWaveProps(config: DistortionWaveControlConfig): DistortionWaveSceneWaveProps {
	const palette = config.palette === "type"
		? undefined
		: config.palette === "custom" ? config.customColor : config.palette;

	return {
		waveStyle: config.style,
		appearance: config.appearance,
		palette,
		scrub: config.scrubEnabled ? config.scrub : null,
		live: LIVE_VALUES[config.live],
		reducedMotion: config.reducedMotion,
	};
}

function setStyleValue(setConfig: SetConfig, key: DistortionWaveStyleKey, value: number) {
	setConfig((current) => ({ ...current, style: { ...current.style, [key]: value } }));
}

function DistortionWaveControls({
	config,
	onPlay,
	setConfig,
}: Readonly<{
	config: DistortionWaveControlConfig;
	onPlay: () => void;
	setConfig: SetConfig;
}>) {
	const typeDefaults = getDistortionWaveStyleDefaults(config.type);

	return (
		<ControlledDialKit title={"Distortion Wave controls"} dials={[
			dial.folder("Wave", [
				dial.select({ label: "Type", value: config.type, options: DISTORTION_WAVE_TYPE_OPTIONS, onChange: (type: WaveType) => setConfig((current) => ({
						...current,
						type,
						style: getDistortionWaveStyleDefaults(type),
					})) }),
				dial.select({ label: "Appearance", value: config.appearance, defaultValue: DEFAULT_DISTORTION_WAVE_CONFIG.appearance, options: DISTORTION_WAVE_APPEARANCE_OPTIONS, onChange: (appearance) => setConfig((current) => ({ ...current, appearance })) }),
				dial.select({ label: "Palette", value: config.palette, options: DISTORTION_WAVE_PALETTE_OPTIONS, onChange: (palette) => setConfig((current) => ({ ...current, palette })) }),
				config.palette === "custom" ? (
					dial.color({ label: "Colour", value: config.customColor, defaultValue: DEFAULT_DISTORTION_WAVE_CONFIG.customColor, onChange: (customColor) => setConfig((current) => ({ ...current, customColor })) })
				) : null,
			]),
			dial.folder("Playback", [
				dial.toggle({ label: "Hold at progress", checked: config.scrubEnabled, onChange: (scrubEnabled) => setConfig((current) => ({ ...current, scrubEnabled })) }),
				dial.slider({ label: "Progress", value: config.scrub, defaultValue: DEFAULT_DISTORTION_WAVE_CONFIG.scrub, min: 0, max: 1, step: 0.005, onChange: (scrub) => setConfig((current) => ({ ...current, scrub, scrubEnabled: true })) }),
				dial.select({ label: "Live picture", value: config.live, options: DISTORTION_WAVE_LIVE_OPTIONS, onChange: (live) => setConfig((current) => ({ ...current, live })) }),
				dial.select({ label: "Reduced motion", value: config.reducedMotion, options: DISTORTION_WAVE_REDUCED_MOTION_OPTIONS, onChange: (reducedMotion) => setConfig((current) => ({ ...current, reducedMotion })) }),
			]),
			DISTORTION_WAVE_STYLE_GROUPS.map((group) => (
				dial.folder(group.title, [group.controls.map((control) => (
						dial.slider({ label: control.label, value: config.style[control.key], defaultValue: typeDefaults[control.key], min: control.min, max: control.max, step: control.step, onChange: (value) => setStyleValue(setConfig, control.key, value) })
					))], group.title === "Wave")
			)),
		]} replay={onPlay} replayLabel={"Run wave"} />
	);
}

export function DistortionWavesDemoVertical() {
	return <DistortionWaveScene type="vertical" className="h-[420px] max-w-xs" />;
}

export function DistortionWavesDemoHorizontal() {
	return <DistortionWaveScene type="horizontal" className="h-[420px] max-w-xs" />;
}

export function DistortionWavesDemoCenter() {
	return <DistortionWaveScene type="center" className="h-[420px] max-w-xs" />;
}

export function DistortionWavesDemoSunset() {
	return <DistortionWaveScene type="vertical" waveProps={{ palette: "sunset" }} className="h-[420px] max-w-xs" />;
}

export function DistortionWavesDemoSingleView() {
	return <DistortionWaveSingleViewScene />;
}

export default function DistortionWavesDemo() {
	const [config, setConfig] = useState<DistortionWaveControlConfig>(DEFAULT_DISTORTION_WAVE_CONFIG);
	// Keyed by type so switching type always starts on the first view.
	const [revealedType, setRevealedType] = useState<WaveType | null>(null);
	const revealed = revealedType === config.type;
	const waveProps = useMemo(() => toWaveProps(config), [config]);

	return (
		<div className="mx-auto flex w-full max-w-2xl flex-col gap-8">
			<div className="flex min-h-[560px] w-full items-center justify-center rounded-3xl border border-border bg-surface-sunken px-6 py-8">
				<DistortionWaveScene
					// Re-key on type so the source element and layout swap cleanly.
					key={config.type}
					type={config.type}
					revealed={revealed}
					onRevealedChange={(next) => setRevealedType(next ? config.type : null)}
					waveProps={waveProps}
				/>
			</div>
			<DistortionWaveControls
				config={config}
				setConfig={setConfig}
				onPlay={() => setRevealedType((current) => (current === config.type ? null : config.type))}
			/>
		</div>
	);
}
