const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const React = require("react");
const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

test("useHasHorizontalOverflow coalesces scroll/resize measurements per frame and avoids per-render reads", async (t) => {
	const originalRaf = window.requestAnimationFrame;
	const originalCancelRaf = window.cancelAnimationFrame;
	const originalResizeObserver = globalThis.ResizeObserver;

	const frames = new Map();
	let nextFrameId = 0;
	let resizeObserverCallback = null;

	window.requestAnimationFrame = (cb) => {
		const id = ++nextFrameId;
		frames.set(id, cb);
		return id;
	};
	window.cancelAnimationFrame = (id) => {
		frames.delete(id);
	};
	globalThis.ResizeObserver = class {
		constructor(callback) {
			resizeObserverCallback = callback;
		}
		observe() {}
		unobserve() {}
		disconnect() {}
	};

	t.after(() => {
		window.requestAnimationFrame = originalRaf;
		window.cancelAnimationFrame = originalCancelRaf;
		globalThis.ResizeObserver = originalResizeObserver;
	});

	let scrollWidthReads = 0;

	const view = await renderComponent({
		source: `
			import React from "react";
			import { useHasHorizontalOverflow } from "@/components/hooks/use-has-horizontal-overflow";

			export function Harness({ label }: { label: string }) {
				const { ref, canScrollLeft, canScrollRight } = useHasHorizontalOverflow<HTMLDivElement>();
				return (
					<div>
						<div ref={ref} data-testid="scroller">
							<span>{label}</span>
						</div>
						<output data-testid="state">{String(canScrollLeft)}:{String(canScrollRight)}</output>
					</div>
				);
			}
		`,
		exportName: "Harness",
		props: { label: "initial" },
	});

	const scroller = view.container.querySelector('[data-testid="scroller"]');
	let scrollLeftValue = 0;
	Object.defineProperties(scroller, {
		clientWidth: { configurable: true, get: () => 200 },
		scrollWidth: {
			configurable: true,
			get: () => {
				scrollWidthReads += 1;
				return 500;
			},
		},
		scrollLeft: {
			configurable: true,
			get: () => scrollLeftValue,
			set: (value) => {
				scrollLeftValue = value;
			},
		},
	});

	// No synchronous layout read occurred during ref attach or mount render.
	assert.equal(scrollWidthReads, 0);
	assert.equal(frames.size, 1, "initial measurement should be scheduled via requestAnimationFrame");

	// Flush the queued rAF and verify overflow state updates.
	await React.act(async () => {
		for (const [id, cb] of [...frames]) {
			frames.delete(id);
			cb(16);
		}
	});
	assert.equal(view.container.querySelector('[data-testid="state"]').textContent, "false:true");
	const readsAfterInitial = scrollWidthReads;

	// Re-rendering without scroll/resize must NOT trigger another layout read.
	await view.rerender({ label: "updated" });
	assert.equal(scrollWidthReads, readsAfterInitial, "re-render must not read layout synchronously or via bare effect");
	assert.equal(frames.size, 0, "re-render must not schedule a frame without geometry change");

	// Multiple scroll + resize bursts coalesce into a single rAF measurement.
	scrollLeftValue = 120;
	scroller.dispatchEvent(new Event("scroll"));
	scroller.dispatchEvent(new Event("scroll"));
	resizeObserverCallback?.([]);
	assert.equal(frames.size, 1, "burst of scroll and resize events should coalesce into one rAF");

	await React.act(async () => {
		for (const [id, cb] of [...frames]) {
			frames.delete(id);
			cb(32);
		}
	});
	assert.equal(view.container.querySelector('[data-testid="state"]').textContent, "true:true");
	assert.equal(scrollWidthReads, readsAfterInitial + 1, "coalesced burst should measure layout once");
});
