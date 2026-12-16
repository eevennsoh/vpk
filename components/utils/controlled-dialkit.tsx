"use client";

import { createDialKit, DialStore, type DialConfig, type DialValue } from "dialkit/vanilla";
import { useLayoutEffect, useRef } from "react";

import { StockDialKit } from "@/components/utils/stock-dialkit";
import { parseGUIColorToRgba, rgbaUnitToHex, type GUIRGBAColor } from "@/lib/color-values";

type Values = Readonly<Record<string, DialValue>>;
type Node = {
	label: string;
	config: DialConfig[string];
	value?: DialValue;
	change?: (value: DialValue, current: Values, prefix: string) => void;
	action?: () => void;
	children?: Dials;
	keepInitialDefault?: boolean;
};
export type Dials = Node | readonly Dials[] | null | undefined | false;
type Setting<T> = Readonly<{ label: string; value: T; defaultValue?: T; onChange: (value: T) => void; disabled?: boolean }>;
type NumericSetting = Setting<number> & Readonly<{ min?: number; max?: number; step?: number }>;
type Choice<T> = Readonly<{ value: T; label: string; icon?: unknown }>;

const sameValue = (left: DialValue | undefined, right: DialValue | undefined) =>
	Object.is(left, right) || (typeof left === "object" && typeof right === "object" && JSON.stringify(left) === JSON.stringify(right));

function valueDial<T>(setting: Setting<T>, config: DialConfig[string], encode: (value: T) => DialValue, decode: (value: DialValue) => T): Node | null {
	if (setting.disabled) return null;
	return { label: setting.label, config, value: encode(setting.value), change: (value) => setting.onChange(decode(value)), keepInitialDefault: setting.defaultValue === undefined };
}

function slider(setting: NumericSetting) {
	const { min = 0, max = 100, step = 1, defaultValue = setting.value } = setting;
	return valueDial(setting, [defaultValue, min, max, step], (value) => value, Number);
}

function percent(setting: NumericSetting) {
	return slider({ ...setting, value: setting.value * 100, defaultValue: setting.defaultValue === undefined ? undefined : setting.defaultValue * 100, min: (setting.min ?? 0) * 100, max: (setting.max ?? 1) * 100, step: (setting.step ?? 0.01) * 100, onChange: (value) => setting.onChange(value / 100) });
}

function toggle({ checked, ...setting }: Omit<Setting<boolean>, "value"> & { checked: boolean }) {
	return valueDial({ ...setting, value: checked }, setting.defaultValue ?? checked, (value) => value, Boolean);
}

function select<T extends string | boolean>(setting: Setting<T> & { options: readonly Choice<T>[] }) {
	return valueDial(setting, {
		type: "select",
		default: String(setting.defaultValue ?? setting.value),
		options: setting.options.map(({ value, label }) => ({ value: String(value), label })),
	}, String, (value) => setting.options.find((option) => String(option.value) === value)?.value ?? setting.value);
}

function color(setting: Setting<string>) {
	return valueDial(setting, { type: "color", default: setting.defaultValue ?? setting.value, allowGradient: false }, String, String);
}

function rgba(setting: Setting<GUIRGBAColor>) {
	return valueDial(setting, { type: "color", default: rgbaUnitToHex(setting.defaultValue ?? setting.value), allowGradient: false }, rgbaUnitToHex, (value) => parseGUIColorToRgba(String(value)) ?? setting.value);
}

function text(setting: Setting<string> & { placeholder?: string }) {
	return valueDial(setting, { type: "text", default: setting.defaultValue ?? setting.value, placeholder: setting.placeholder }, String, String);
}

function image(setting: Setting<string | undefined> & { accept?: string }) {
	if (setting.accept?.includes("video")) return null;
	return valueDial(setting, { type: "image", default: setting.defaultValue ?? setting.value ?? "" }, (value) => value ?? "", (value) => String(value) || undefined);
}

function point(setting: Setting<readonly [number, number]>) {
	const [x, y] = setting.defaultValue ?? setting.value;
	return valueDial(setting, { type: "pad", x: [x, 0, 1, 0.001], y: [1 - y, 0, 1, 0.001] }, ([xValue, yValue]) => ({ x: xValue, y: 1 - yValue }), (value): readonly [number, number] => {
		if (typeof value !== "object" || !value || !("x" in value) || typeof value.x !== "number" || typeof value.y !== "number") return setting.value;
		return [value.x, 1 - value.y];
	});
}

type Vector = [number, number] | [number, number, number];

function vector(setting: Setting<Vector> & { min: number; max: number; step: number }) {
	const { min, max, step } = setting;
	return valueDial(setting, { type: "vector", default: setting.defaultValue ?? setting.value, min, max, step }, (value) => value, (value) => Array.isArray(value) && value.length === setting.value.length ? value as Vector : setting.value);
}

function easing(setting: Setting<readonly [number, number, number, number]>) {
	const encode = (ease: readonly [number, number, number, number]) => ({ type: "easing" as const, duration: 1, ease: [...ease] as [number, number, number, number] });
	return valueDial(setting, encode(setting.defaultValue ?? setting.value), encode, (value) => typeof value === "object" && value !== null && "ease" in value ? value.ease : setting.value);
}

function folder(label: string, children: Dials, defaultOpen = true): Node {
	return { label, config: { _collapsed: !defaultOpen }, children };
}

function action(label: string, run: () => void): Node {
	return { label, config: { type: "action", label }, action: run };
}

const dialKey = (label: string) => label.replaceAll(".", " ").trim().toLowerCase();

function palette(setting: Omit<Setting<string[]>, "value" | "defaultValue"> & { value: readonly string[]; defaultValue?: readonly string[]; allowAddRemove?: boolean; addColor?: string; maxColors?: number }): Dials {
	if (setting.disabled) return null;
	const { value, onChange, defaultValue = value, maxColors = 8, addColor = "#ffffff" } = setting;
	const change = (_value: DialValue, current: Values, prefix: string) => {
		onChange(value.map((previous, index) => String(current[`${prefix}color ${index + 1}`] ?? previous)));
	};
	return folder(setting.label, [
		...value.map((valueAtIndex, index): Node => ({ label: `Color ${index + 1}`, config: { type: "color", default: defaultValue[index] ?? valueAtIndex, allowGradient: false }, value: valueAtIndex, change })),
		setting.allowAddRemove && value.length < maxColors && action("Add color", () => onChange([...value, addColor])),
		setting.allowAddRemove && value.length > 1 && action("Remove last color", () => onChange(value.slice(0, -1))),
	]);
}

function swatches<T extends string>(setting: Omit<Setting<T[]>, "value" | "defaultValue"> & { value: readonly T[]; options: readonly Choice<T>[]; minSelected?: number }): Dials {
	const change = (_value: DialValue, current: Values, prefix: string) => {
		const selected = setting.options.filter(({ label }) => current[prefix + dialKey(label)] === true).map(({ value }) => value);
		setting.onChange(selected.length >= (setting.minSelected ?? 0) ? selected : [...setting.value]);
	};
	return folder(setting.label, setting.options.map(({ value, label }): Node => ({ label, config: setting.value.includes(value), value: setting.value.includes(value), change, keepInitialDefault: true })));
}

export const dial = { slider, percent, toggle, select, color, rgba, text, image, point, vector, easing, folder, action, palette, swatches };

function buildConfig(dials: Dials, bindings: Map<string, Node>, defaults: Map<string, DialConfig[string]>, prefix = ""): DialConfig {
	const config: DialConfig = Object.create(null);
	function add(dial: Dials) {
		if (!dial) return;
		if (!("label" in dial)) {
			for (const child of dial) add(child);
			return;
		}
		const label = dialKey(dial.label);
		const key = Object.hasOwn(config, label) ? `${label} ${Object.keys(config).length + 1}` : label;
		const path = prefix + key;
		if (dial.children) {
			config[key] = { ...(dial.config as DialConfig), ...buildConfig(dial.children, bindings, defaults, `${path}.`) };
		} else {
			if (dial.keepInitialDefault && !defaults.has(path)) defaults.set(path, dial.config);
			const initial = dial.keepInitialDefault ? defaults.get(path) : undefined;
			const spec = dial.config;
			if (Array.isArray(initial) && Array.isArray(spec)) config[key] = [initial[0], spec[1], spec[2], spec[3]];
			else if (typeof initial === "object" && "default" in initial && typeof spec === "object" && "default" in spec) config[key] = { ...spec, default: initial.default } as DialConfig[string];
			else config[key] = initial ?? spec;
			bindings.set(path, dial);
		}
	}
	add(dials);
	return config;
}

export function ControlledDialKit({ title, dials, replay, replayLabel = "Replay" }: Readonly<{
	title: string;
	dials: Dials;
	replay?: () => void;
	replayLabel?: string;
}>) {
	const controller = useRef<ReturnType<typeof createDialKit>>(null);
	const bindings = useRef(new Map<string, Node>());
	const defaults = useRef(new Map<string, DialConfig[string]>());
	const configKey = useRef("");
	const syncing = useRef(false);

	useLayoutEffect(() => {
		const initialDefaults = defaults.current;
		const panel = createDialKit(title, {}, { onAction: (path) => bindings.current.get(path)?.action?.() });
		controller.current = panel;
		let previous: Values = {};
		const unsub = DialStore.subscribe(panel.id, () => {
			const current = DialStore.getValues(panel.id);
			const before = previous;
			previous = current;
			if (syncing.current) return;
			const committed = new Set<Node["change"]>();
			for (const [path, binding] of bindings.current) {
				const value = current[path];
				const change = binding.change;
				if (!change || value === undefined || sameValue(value, before[path]) || sameValue(value, binding.value) || committed.has(change)) continue;
				change(value, current, path.slice(0, path.lastIndexOf(".") + 1));
				committed.add(change);
			}
		});
		return () => {
			unsub();
			panel.destroy();
			controller.current = null;
			configKey.current = "";
			initialDefaults.clear();
		};
	}, [title]);

	useLayoutEffect(() => {
		const panel = controller.current;
		if (!panel) return;
		const inputs = new Map<string, Node>();
		const config = buildConfig([folder("Controls", dials), replay ? action(replayLabel, replay) : null], inputs, defaults.current);
		bindings.current = inputs;
		syncing.current = true;
		try {
			const key = JSON.stringify(config);
			const structureChanged = key !== configKey.current;
			if (structureChanged) {
				panel.updateConfig(config);
				configKey.current = key;
			}
			const values = DialStore.getValues(panel.id);
			const updates: Record<string, DialValue> = {};
			for (const [path, { value }] of inputs) {
				if (value !== undefined && !sameValue(value, values[path])) updates[path] = value;
			}
			if (Object.keys(updates).length) DialStore.updateValues(panel.id, updates);
		} finally {
			syncing.current = false;
		}
	});

	return <StockDialKit />;
}
