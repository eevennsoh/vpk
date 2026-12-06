"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

import { Glassen, GlassenContent, GlassenSurface, type GlassenProps } from "@/components/visual/glassen";
import { createGlassenTextSource, GLASSEN_FONTS, type GlassenTypography } from "./text-source";

type Optics = Required<Pick<GlassenProps, "size" | "refraction" | "dispersion" | "shadow" | "highlights" | "interactive">>;
type Appearance = "light" | "dark";

function DemoLens({ index, instances, options }: Readonly<{
	index: number;
	instances: number;
	options: Optics & { appearance: Appearance };
}>) {
	const position = useRef({ x: 0, y: 0 });
	const columns = Math.min(instances, 4);
	const rows = Math.ceil(instances / columns);
	const row = Math.floor(index / columns);
	const columnsInRow = Math.min(columns, instances - row * columns);
	const left = ((index % columns + 0.5) / columnsInRow) * 100;
	const top = ((row + 0.5) / rows) * 100;
	const { size } = options;

	return (
		<Glassen
			{...options}
			label={`Glass lens ${index + 1}${options.interactive ? ". Use arrow keys to stretch. Hold Command to move." : ""}`}
			style={{
				position: "absolute",
				left: `${left}%`,
				top: `${top}%`,
				width: `min(${size}px, ${size / (4.8 * columns)}cqw, ${size / (3.4 * rows)}cqh)`,
				transform: "translate(-50%, -50%)",
				pointerEvents: options.interactive ? undefined : "none",
			}}
			onMove={(delta, element) => {
				position.current.x += delta.x;
				position.current.y += delta.y;
				element.style.translate = `${position.current.x}px ${position.current.y}px`;
			}}
		/>
	);
}

const sourceBounds: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%", aspectRatio: "auto" };

export function GlassenStage({ optics, instances, appearance, typography, resetKey }: Readonly<{
	optics: Optics;
	instances: number;
	appearance: Appearance;
	typography: GlassenTypography;
	resetKey: number;
}>) {
	const [ready, setReady] = useState(false);
	const [textSource] = useState(createGlassenTextSource);
	const color = appearance === "dark" ? "#ededed" : "#171717";

	useEffect(() => {
		textSource.update({ ...typography, color });
	}, [color, textSource, typography]);

	return (
		<GlassenSurface
			className="h-80 w-full overflow-hidden rounded-xl sm:h-[340px]"
			style={{ containerType: "size", colorScheme: appearance, backgroundColor: "Canvas", color }}
			onReady={() => setReady(true)}
		>
			<p
				className={ready ? "sr-only" : "pointer-events-none absolute inset-0 grid place-items-center px-4 text-center break-words whitespace-pre-wrap"}
				style={{
					fontFamily: GLASSEN_FONTS[typography.font],
					fontSize: `min(${typography.fontSize / 8}cqw, ${typography.fontSize / 4}cqh)`,
					fontWeight: typography.weight,
					lineHeight: typography.leading,
					letterSpacing: `${typography.tracking}em`,
					opacity: typography.opacity,
				}}
			>
				{typography.text}
			</p>
			{ready ? (
				<>
					<GlassenContent appearance={appearance} source={textSource.source} style={sourceBounds} label="Text backdrop" />
					{Array.from({ length: instances }, (_, index) => (
						<DemoLens key={`${resetKey}-${index}`} index={index} instances={instances} options={{ ...optics, appearance }} />
					))}
				</>
			) : null}
		</GlassenSurface>
	);
}
