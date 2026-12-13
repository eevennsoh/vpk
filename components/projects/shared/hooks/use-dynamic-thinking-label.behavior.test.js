const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const HARNESS = `
import React from "react";
import { useDynamicThinkingLabel } from "@/components/projects/shared/hooks/use-dynamic-thinking-label";

export default function Harness(props) {
	const result = useDynamicThinkingLabel(props);
	return <div data-label={result.label} data-fallback={String(result.isFallbackActive)} />;
}
`;

function createTimerQueue(t) {
	const timers = new Map();
	let nextId = 0;
	const scheduledDelays = [];
	t.mock.method(globalThis, "setTimeout", (callback, delay) => {
		const id = ++nextId;
		scheduledDelays.push(delay);
		timers.set(id, { callback, delay });
		return id;
	});
	t.mock.method(globalThis, "clearTimeout", (id) => {
		timers.delete(id);
	});
	return {
		scheduledDelays,
		get pendingCount() {
			return timers.size;
		},
		async fireAll() {
			const entries = Array.from(timers.entries());
			timers.clear();
			await require("react").act(async () => {
				for (const [, entry] of entries) {
					entry.callback();
				}
			});
		},
	};
}

test("useDynamicThinkingLabel avoids setTimeout(0) cascades and derives fallback state from signal", async (t) => {
	const timers = createTimerQueue(t);
	const view = await renderComponent({
		source: HARNESS,
		props: {
			baseLabel: "Searching docs",
			fallbackLabel: "Thinking",
			isStreaming: true,
			staleAfterMs: 5000,
			updateSignal: "sig-1",
		},
	});

	const readState = () => {
		const el = view.container.querySelector("[data-label]");
		return {
			fallback: el.getAttribute("data-fallback"),
			label: el.getAttribute("data-label"),
		};
	};

	assert.deepEqual(timers.scheduledDelays, [5000], "only the staleAfterMs timer is scheduled (no 0ms reset timer)");
	assert.deepEqual(readState(), { fallback: "false", label: "Searching docs" });

	await timers.fireAll();
	assert.deepEqual(readState(), { fallback: "true", label: "Thinking" });

	// Updating updateSignal clears fallback synchronously on render without scheduling a 0ms timer.
	await view.rerender({
		baseLabel: "Drafting answer",
		fallbackLabel: "Thinking",
		isStreaming: true,
		staleAfterMs: 5000,
		updateSignal: "sig-2",
	});
	assert.deepEqual(readState(), { fallback: "false", label: "Drafting answer" });
	assert.deepEqual(timers.scheduledDelays, [5000, 5000], "signal updates still schedule only staleAfterMs");

	// Firing fallback and stopping streaming clears fallback immediately with zero timers scheduled.
	await timers.fireAll();
	assert.deepEqual(readState(), { fallback: "true", label: "Thinking" });

	await view.rerender({
		baseLabel: "Drafting answer",
		fallbackLabel: "Thinking",
		isStreaming: false,
		staleAfterMs: 5000,
		updateSignal: "sig-2",
	});
	assert.deepEqual(readState(), { fallback: "false", label: "Drafting answer" });
	assert.equal(timers.pendingCount, 0, "no timers remain active when not streaming");
	assert.deepEqual(timers.scheduledDelays, [5000, 5000], "stopping streaming schedules zero timers");
});
