"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import { GUIPercentControl, useGUIValueKeys } from "@/components/utils/gui-components";
import { clamp } from "@/lib/math";

export type GUIPoint = readonly [number, number];

export type GUIPointControlProps = Readonly<{
	id: string;
	label: string;
	value: GUIPoint;
	defaultValue?: GUIPoint;
	onChange: (value: GUIPoint) => void;
	valueKeys?: string | readonly string[];
}>;

function pointAt(target: HTMLElement, clientX: number, clientY: number): GUIPoint {
	const { left, top, width, height } = target.getBoundingClientRect();
	return [
		Math.round(clamp((clientX - left) / Math.max(width, 1), 0, 1) * 100) / 100,
		Math.round(clamp((clientY - top) / Math.max(height, 1), 0, 1) * 100) / 100,
	];
}

export function GUIPointControl({ id, label, value, defaultValue, onChange, valueKeys }: GUIPointControlProps) {
	useGUIValueKeys(valueKeys);
	const [draft, setDraft] = useState<GUIPoint | null>(null);
	const frame = useRef(0);
	const [x, y] = draft ?? value;
	useEffect(() => () => cancelAnimationFrame(frame.current), []);

	const start = ({ currentTarget, pointerId, button, isPrimary, clientX, clientY }: PointerEvent<HTMLDivElement>) => {
		if (button !== 0 || !isPrimary) return;
		currentTarget.setPointerCapture(pointerId);
		setDraft(pointAt(currentTarget, clientX, clientY));
	};
	const move = ({ currentTarget, pointerId, clientX, clientY }: PointerEvent<HTMLDivElement>) => {
		if (!currentTarget.hasPointerCapture(pointerId)) return;
		cancelAnimationFrame(frame.current);
		frame.current = requestAnimationFrame(() => setDraft(pointAt(currentTarget, clientX, clientY)));
	};
	const finish = ({ currentTarget, pointerId, clientX, clientY }: PointerEvent<HTMLDivElement>) => {
		if (currentTarget.hasPointerCapture(pointerId)) {
			onChange(pointAt(currentTarget, clientX, clientY));
		}
	};
	const clear = () => {
		cancelAnimationFrame(frame.current);
		setDraft(null);
	};

	return (
		<fieldset className="@container/gui-point w-full min-w-0 max-w-sm space-y-3">
			<legend className="text-xs font-medium text-text">{label}</legend>
			<div className="rounded-lg bg-bg-neutral p-3">
				<div
					aria-hidden="true"
					data-slot="gui-point-grid"
					className="relative h-40 touch-none cursor-crosshair select-none border border-border active:cursor-grabbing"
					onPointerDown={start}
					onPointerMove={move}
					onPointerUp={finish}
					onLostPointerCapture={clear}
				>
					{[25, 50, 75].map((position) => (
						<div key={position} className="pointer-events-none absolute inset-0">
							<div className="absolute inset-y-0 border-l border-border" style={{ left: `${position}%` }} />
							<div className="absolute inset-x-0 border-t border-border" style={{ top: `${position}%` }} />
						</div>
					))}
					<div
						className="pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-bg-selected-bold shadow-sm"
						style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
					/>
				</div>
			</div>
			<div className="grid gap-3 @2xs/gui-point:grid-cols-2">
				<GUIPercentControl id={`${id}-x`} label={`Horizontal ${label.toLowerCase()}`} value={x} defaultValue={defaultValue?.[0]} onChange={(next) => onChange([clamp(next, 0, 1), value[1]])} />
				<GUIPercentControl id={`${id}-y`} label={`Vertical ${label.toLowerCase()}`} value={y} defaultValue={defaultValue?.[1]} onChange={(next) => onChange([value[0], clamp(next, 0, 1)])} />
			</div>
		</fieldset>
	);
}
