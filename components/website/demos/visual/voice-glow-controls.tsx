"use client";

import { dial } from "@/components/utils/controlled-dialkit";

import {
	VOICE_GLOW_CONTROLS, VOICE_GLOW_LOOKS, VOICE_GLOW_PALETTES, VOICE_GLOW_THEMES, VOICE_GLOW_TYPES,
	type VoiceGlowConfig, type VoiceGlowNumbers,
} from "@/components/visual/voice-glow/data";

export function VoiceGlowControls({ config, defaults, update, simulateVoice, onSimulateVoiceChange }: Readonly<{
	config: VoiceGlowConfig;
	defaults: VoiceGlowNumbers;
	update: <K extends keyof VoiceGlowConfig>(key: K, value: VoiceGlowConfig[K]) => void;
	simulateVoice: boolean;
	onSimulateVoiceChange: (enabled: boolean) => void;
}>) {
	const surface = config.look === "dots" || config.look === "lines";

	return (
		[
			dial.folder("Appearance", [
				dial.select({ label: "Look", value: config.look, options: VOICE_GLOW_LOOKS, onChange: (value) => update("look", value) }),
				dial.select({ label: "Shape", value: config.type, options: VOICE_GLOW_TYPES, onChange: (value) => update("type", value) }),
				surface ? (
					[
						dial.toggle({ label: "Tint ink", checked: config.tint !== undefined, onChange: (value) => update("tint", value ? "#7e65e8" : undefined) }),
						config.tint !== undefined ? dial.color({ label: "Ink color", value: config.tint, onChange: (value) => update("tint", value) }) : null,
					]
				) : (
					dial.select({ label: "Palette", value: config.colorVariant, options: VOICE_GLOW_PALETTES.map((value) => ({ value, label: value })), onChange: (value) => update("colorVariant", value) })
				),
				config.look === "dots" ? dial.select({ label: "Dot shape", value: config.dotShape, options: [{ value: "round", label: "Round" }, { value: "square", label: "Square" }], onChange: (value) => update("dotShape", value) }) : null,
				config.look === "lines" ? (
					[
						dial.select({ label: "Line pattern", value: config.linePattern, options: [{ value: "rows", label: "Rows" }, { value: "columns", label: "Columns" }, { value: "grid", label: "Grid" }], onChange: (value) => update("linePattern", value) }),
						dial.toggle({ label: "See through ridges", checked: config.seeThrough, onChange: (value) => update("seeThrough", value) }),
					]
				) : null,
				dial.select({ label: "Theme", value: config.theme, options: VOICE_GLOW_THEMES, onChange: (value) => update("theme", value) }),
				dial.toggle({ label: "Simulated voice", checked: simulateVoice, onChange: onSimulateVoiceChange }),
				dial.toggle({ label: "Active", checked: config.active, onChange: (value) => update("active", value) }),
				dial.toggle({ label: "Frequency bands", checked: config.bands, onChange: (value) => update("bands", value) }),
				surface ? null : dial.toggle({ label: "Static colors", checked: config.staticColors, onChange: (value) => update("staticColors", value) }),
				dial.toggle({ label: "Auto radius", checked: config.borderRadius === undefined, onChange: (value) => update("borderRadius", value ? undefined : 16) }),
				config.borderRadius !== undefined ? dial.slider({ label: "Border radius", value: config.borderRadius, defaultValue: 16, min: 0, max: 200, step: 1, onChange: (value) => update("borderRadius", value) }) : null,
			]),
			VOICE_GLOW_CONTROLS.filter(({ looks }) => !looks || looks.includes(config.look)).map(({ title, controls }) => (
				dial.folder(title, [controls.filter(([key]) => key !== "tintAmount" || config.tint !== undefined).map(([key, label, min, max, step]) => (
						dial.slider({ label: label, value: config[key] ?? defaults[key], defaultValue: defaults[key], min: min, max: max, step: step, disabled: key === "level" && simulateVoice, onChange: (value) => update(key, value) })
					))], title === "Audio response")
			)),
		]
	);
}
