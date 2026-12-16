"use client";

import { dial } from "@/components/utils/controlled-dialkit";

import type { Dispatch, SetStateAction } from "react";
import { voicePalettes, type VoiceBeamColorVariant, type VoiceBeamProps } from "@/components/visual/voice-glow";

type BandColors = NonNullable<VoiceBeamProps["bandColors"]>;
const BAND_COLORS = { core: "#c58bff", above: "#ff7ab6", mid: "#7ec4ff", below: "#2dffab" };

export function VoiceGlowColors({ colors, setColors, bandColors, setBandColors, palette, theme }: Readonly<{
	colors: string[] | undefined;
	setColors: Dispatch<SetStateAction<string[] | undefined>>;
	bandColors: BandColors | undefined;
	setBandColors: Dispatch<SetStateAction<BandColors | undefined>>;
	palette: VoiceBeamColorVariant;
	theme: "dark" | "light";
}>) {
	return (
		dial.folder("Custom colors", [
			dial.toggle({ label: "Custom lobe colors", checked: colors !== undefined, onChange: (enabled) => setColors(enabled ? [...voicePalettes[palette][theme]] : undefined) }),
			colors ? dial.palette({ label: "Lobe colors", value: colors, onChange: setColors, allowAddRemove: true, maxColors: 7 }) : null,
			dial.toggle({ label: "Custom band colors", checked: bandColors !== undefined, onChange: (enabled) => setBandColors(enabled ? { ...BAND_COLORS } : undefined) }),
			bandColors ? Object.entries(bandColors).map(([key, value]) => dial.color({ label: `Band ${key}`, value: value, onChange: (next) => setBandColors((current) => current ? { ...current, [key]: next } : undefined) })) : null,
		], false)
	);
}
