"use client";

import Image from "next/image";
import { useEffect, useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GUI, type GUIPoint, type GUISelectOption } from "@/components/utils/gui";
import { rgbaUnitToCss, type GUIRGBAColor } from "@/lib/color-values";
import { clamp } from "@/lib/math";
import { cn } from "@/lib/utils";

const COVER_IMAGE = "/ambient/atlassian/pictorial/clouds/primary/blue.png";

const SURFACES = {
	raised: "var(--ds-surface-raised)",
	sunken: "var(--ds-surface-sunken)",
	neutral: "var(--ds-background-neutral)",
	blue: "var(--ds-background-accent-blue-subtlest)",
	purple: "var(--ds-background-accent-purple-subtlest)",
};

type Surface = keyof typeof SURFACES;

const SURFACE_OPTIONS: readonly GUISelectOption<Surface>[] = [
	{ value: "raised", label: "Raised", description: "Default card surface", swatch: SURFACES.raised },
	{ value: "sunken", label: "Sunken", swatch: SURFACES.sunken },
	{ value: "neutral", label: "Neutral", swatch: SURFACES.neutral },
	{ value: "blue", label: "Blue", swatch: SURFACES.blue },
	{ value: "purple", label: "Purple", swatch: SURFACES.purple },
];

const ALIGNMENT_OPTIONS = [
	{ value: "start", label: "Start" },
	{ value: "center", label: "Center" },
] as const;

const COVER_OPTIONS = [
	{ value: true, label: "Cover" },
	{ value: false, label: "Contain" },
] as const;

const SWATCH_SHAPES = [
	{ value: "circle", label: "Circle" },
	{ value: "square", label: "Square" },
] as const;

const TAGS = [
	{ value: "design", label: "Design", color: "#1868DB" },
	{ value: "prototype", label: "Prototype", color: "#AF59E1" },
	{ value: "review", label: "Review", color: "#6A9A23" },
] as const;

type Tag = (typeof TAGS)[number]["value"];

interface Settings {
	title: string;
	showDescription: boolean;
	alignment: "start" | "center";
	surface: Surface;
	radius: number;
	opacity: number;
	lockSize: boolean;
	cover: boolean;
	origin: GUIPoint;
	accent: string;
	titleColor: string;
	tint: GUIRGBAColor;
	palette: readonly string[];
	tags: readonly Tag[];
	swatchShape: "circle" | "square";
}

const DEFAULTS: Settings = {
	title: "Cloud study",
	showDescription: true,
	alignment: "start",
	surface: "raised",
	radius: 16,
	opacity: 1,
	lockSize: false,
	cover: true,
	origin: [0.5, 0.5],
	accent: "#1868DB",
	titleColor: "var(--ds-text)",
	tint: [0.3, 0.18, 0.6, 0],
	palette: ["#1868DB", "#AF59E1", "#6A9A23"],
	tags: ["design", "prototype"],
	swatchShape: "circle",
};

export default function GUIDemo() {
	const id = useId();
	const [settings, setSettings] = useState(DEFAULTS);
	const [upload, setUpload] = useState<{ name: string; url: string } | null>(null);
	const { title, showDescription, alignment, surface, radius, opacity, lockSize, cover, origin, accent, titleColor, tint, palette, tags, swatchShape } = settings;
	const objectPosition = origin.map((coordinate) => `${Number((coordinate * 100).toFixed(4))}%`).join(" ");

	function update<K extends keyof Settings>(key: K, value: Settings[K]) {
		setSettings((current) => ({ ...current, [key]: value }));
	}
	function reset() {
		setSettings(DEFAULTS);
		setUpload(null);
	}

	useEffect(() => {
		if (upload) return () => URL.revokeObjectURL(upload.url);
	}, [upload]);

	return (
		<div className="mx-auto grid w-full max-w-5xl min-w-0 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
			<div className="flex min-h-80 min-w-0 items-center justify-center rounded-lg border border-border bg-surface-sunken p-4 sm:p-8">
				<Card className="w-full max-w-sm overflow-hidden" style={{ borderRadius: radius, backgroundColor: SURFACES[surface] }}>
					<CardContent>
						<div className="relative aspect-video overflow-hidden rounded-lg bg-surface-sunken" data-gui-preview-cover>
							<Image
								src={upload?.url ?? COVER_IMAGE}
								alt={upload ? `Uploaded cover: ${upload.name}` : "Soft blue clouds"}
								fill
								loading="eager"
								unoptimized={Boolean(upload)}
								sizes="(max-width: 640px) 100vw, 352px"
								style={{ objectFit: cover ? "cover" : "contain", objectPosition, opacity }}
							/>
							<div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ backgroundColor: rgbaUnitToCss(tint) }} />
						</div>
						<div aria-hidden="true" className="mt-3 flex h-1 overflow-hidden rounded-full">
							{palette.map((color, index) => <span key={index} className="flex-1" style={{ backgroundColor: color }} />)}
						</div>
					</CardContent>
					<CardHeader className={alignment === "center" ? "text-center" : undefined}>
						<CardTitle className="break-words" style={{ color: titleColor }}>{title || "Untitled"}</CardTitle>
						{showDescription ? <CardDescription>A study in color and composition.</CardDescription> : null}
					</CardHeader>
					<CardContent className={cn("flex flex-wrap gap-2", alignment === "center" ? "justify-center" : null)}>
						{TAGS.filter((tag) => tags.includes(tag.value)).map((tag) => (
							<span key={tag.value} className="inline-flex items-center gap-1">
								<span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: accent }} />
								<Badge>{tag.label}</Badge>
							</span>
						))}
					</CardContent>
				</Card>
			</div>

			<GUI.Panel title="Card controls" values={{ ...settings, media: upload?.name ?? null }} playLabel="Reset preview" onPlay={reset}>
				<GUI.Section title="Content" borderTop={false}>
					<GUI.TextInput id={`${id}-title`} label="Card title" value={title} placeholder="Untitled" onChange={(value) => update("title", value)} valueKeys="title" />
					<GUI.Toggle id={`${id}-description`} label="Show description" checked={showDescription} onChange={(value) => update("showDescription", value)} valueKeys="showDescription" />
					<GUI.Select id={`${id}-alignment`} label="Alignment" value={alignment} defaultValue={DEFAULTS.alignment} options={ALIGNMENT_OPTIONS} onChange={(value) => update("alignment", value)} valueKeys="alignment" />
				</GUI.Section>
				<GUI.Section title="Layout">
					<GUI.Select id={`${id}-surface`} label="Surface" value={surface} defaultValue={DEFAULTS.surface} options={SURFACE_OPTIONS} stickyOptionValue="raised" onChange={(value) => update("surface", value)} valueKeys="surface" />
					<GUI.Control
						id={`${id}-radius`}
						label="Corner radius"
						value={radius}
						defaultValue={DEFAULTS.radius}
						min={0}
						max={32}
						step={1}
						unit="px"
						disabled={lockSize}
						onChange={(value) => update("radius", clamp(value, 0, 32))}
						valueKeys="radius"
					/>
					<GUI.Toggle id={`${id}-lock`} label="Lock corner radius" checked={lockSize} onChange={(value) => update("lockSize", value)} valueKeys="lockSize" />
				</GUI.Section>
				<GUI.Section title="Colors">
					<GUI.ColorInput id={`${id}-accent`} label="Tag accent" value={accent} defaultValue={DEFAULTS.accent} onChange={(value) => update("accent", value)} valueKeys="accent" />
					<GUI.ColorInput id={`${id}-title-color`} label="Title color" value={titleColor} defaultValue={DEFAULTS.titleColor} format="css" onChange={(value) => update("titleColor", value)} valueKeys="titleColor" />
					<GUI.ColorList id={`${id}-palette`} label="Cover palette" value={palette} defaultValue={DEFAULTS.palette} allowAddRemove addColor="#FCA700" maxColors={5} onChange={(value) => update("palette", value)} valueKeys="palette" />
					<GUI.RgbaColorInput id={`${id}-tint`} label="Cover tint" value={tint} defaultValue={DEFAULTS.tint} onChange={(value) => update("tint", value)} valueKeys="tint" />
				</GUI.Section>
				<GUI.Section title="Cover" defaultOpen={false}>
					<GUI.ImageInput
						id={`${id}-media`}
						label="Cover image"
						value={upload?.url}
						placeholder="Using the sample cover"
						previewAlt="Uploaded cover thumbnail"
						objectFit="contain"
						uploadLabel="Upload image"
						changeLabel="Replace image"
						clearLabel="Restore sample cover"
						onFile={(file) => {
							if (file.type.startsWith("image/")) setUpload({ name: file.name, url: URL.createObjectURL(file) });
						}}
						onClear={() => setUpload(null)}
						valueKeys="media"
					/>
					<GUI.SegmentedControl id={`${id}-fit`} label="Image fit" value={cover} options={COVER_OPTIONS} onChange={(value) => update("cover", value)} valueKeys="cover" />
					<GUI.PercentControl id={`${id}-opacity`} label="Image opacity" value={opacity} defaultValue={DEFAULTS.opacity} onChange={(value) => update("opacity", clamp(value, 0, 1))} valueKeys="opacity" />
					<GUI.PointControl id={`${id}-origin`} label="Crop origin" value={origin} defaultValue={DEFAULTS.origin} onChange={(value) => update("origin", value)} valueKeys="origin" />
				</GUI.Section>
				<GUI.Section title="Tags" defaultOpen={false}>
					<GUI.SegmentedControl id={`${id}-swatch-shape`} label="Swatch shape" value={swatchShape} options={SWATCH_SHAPES} onChange={(value) => update("swatchShape", value)} valueKeys="swatchShape" />
					<GUI.SwatchGroup id={`${id}-tags`} label="Visible tags" value={tags} options={TAGS} minSelected={1} shape={swatchShape} onChange={(value) => update("tags", value)} valueKeys="tags" />
				</GUI.Section>
			</GUI.Panel>
		</div>
	);
}
