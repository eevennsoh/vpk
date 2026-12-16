"use client";

import { createDialKit, DialStore, type DialConfig, type DialValue } from "dialkit/vanilla";
import { useLayoutEffect, useRef } from "react";

import { buildConfig, dial, type DialBinding, type Dials, type Values } from "@/components/utils/dialkit-controls";
import { StockDialKit } from "@/components/utils/stock-dialkit";

const sameValue = (left: DialValue | undefined, right: DialValue | undefined) =>
	Object.is(left, right) || (typeof left === "object" && typeof right === "object" && JSON.stringify(left) === JSON.stringify(right));

export function ControlledDialKit({ title, dials, replay, replayLabel = "Replay" }: Readonly<{
	title: string;
	dials: Dials;
	replay?: () => void;
	replayLabel?: string;
}>) {
	const controller = useRef<ReturnType<typeof createDialKit>>(null);
	const bindings = useRef(new Map<string, DialBinding>());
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
			const committed = new Set<DialBinding["change"]>();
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
		const inputs = new Map<string, DialBinding>();
		const config = buildConfig([dial.folder("Controls", dials), replay ? dial.action(replayLabel, replay) : null], inputs, defaults.current);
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
