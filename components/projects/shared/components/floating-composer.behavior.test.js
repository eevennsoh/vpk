const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../../scripts/lib/render-component.js");

const SOURCE = `import React from "react";
	import { FloatingComposer } from "@/components/projects/shared/components/floating-composer";
	import { PromptInputButton, PromptInputTextarea } from "@/components/ui-custom/prompt-input";
	export default function Probe({ allowOverflow }) {
		return <FloatingComposer actions={<button type="submit">Send</button>} addButton={<PromptInputButton aria-label="Add" size="icon-xs" variant="ghost">+</PromptInputButton>} allowOverflow={allowOverflow} onSubmit={() => {}}>
			<PromptInputTextarea placeholder="Comment" rows={1} />
		</FloatingComposer>;
	}`;

const groupClasses = () => document.querySelector('[data-slot="input-group"]').className.split(/\s+/u);

test("the floating composer leaves the flush + button's focus ring unclipped", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.focus(view.getByRole("button", { name: "Add" }));
	assert.equal(view.isFocused(view.getByRole("button", { name: "Add" })), true);
	assert.equal(groupClasses().includes("overflow-visible"), true, "the input group must not clip the leading button's outward ring");
	assert.equal(groupClasses().includes("overflow-hidden"), false);
	await view.rerender({ allowOverflow: false });
	assert.equal(groupClasses().includes("overflow-hidden"), true, "callers can still opt back into clipping");
});

const DEFERRED_FIELD_SOURCE = `import React from "react";
	import { FloatingComposer } from "@/components/projects/shared/components/floating-composer";
	export default function Probe({ mountField }) {
		return <FloatingComposer actions={<button type="submit">Send</button>} onSubmit={() => {}}>
			{mountField ? <div role="textbox" aria-label="Deferred draft" contentEditable suppressContentEditableWarning>Initial draft</div> : <span>Loading</span>}
		</FloatingComposer>;
	}`;

test("auto layout binds a late-mounted field via MutationObserver without setInterval polling", async (t) => {
	const setIntervalMock = t.mock.method(globalThis, "setInterval");
	const frames = [];
	t.mock.method(window, "requestAnimationFrame", (callback) => {
		frames.push(callback);
		return frames.length;
	});
	t.mock.method(HTMLElement.prototype, "getBoundingClientRect", function () {
		return { width: this.getAttribute("data-slot") === "floating-composer-row" ? 320 : 40 };
	});
	let lines = 2;
	t.mock.method(Range.prototype, "getClientRects", () =>
		Array.from({ length: lines }, (_, index) => ({ width: 100, height: 20, top: index * 20 })),
	);

	const view = await renderComponent({
		source: DEFERRED_FIELD_SOURCE,
		props: { mountField: false },
	});
	assert.equal(setIntervalMock.mock.callCount(), 0, "must not start a 50ms setInterval poll when no field is mounted yet");

	await view.rerender({ mountField: true });
	// Flush microtasks so MutationObserver delivers the childList mutation, then run the scheduled rAF.
	await new Promise((resolve) => setTimeout(resolve, 0));
	await require("react").act(async () => {
		while (frames.length > 0) {
			frames.shift()(0);
		}
	});
	const fieldContainer = view.getByRole("textbox", { name: "Deferred draft" }).parentElement;
	assert.equal(fieldContainer.classList.contains("basis-full"), true, "late-mounted field expands once measured across multiple lines");

	lines = 1;
	await view.unmount();
});

test("auto layout reuses a single off-screen probe element across measurements and removes it on unmount", async (t) => {
	const frames = [];
	t.mock.method(window, "requestAnimationFrame", (callback) => {
		frames.push(callback);
		return frames.length;
	});
	t.mock.method(HTMLElement.prototype, "getBoundingClientRect", function () {
		return { width: this.getAttribute("data-slot") === "floating-composer-row" ? 320 : 40 };
	});
	let lines = 2;
	t.mock.method(Range.prototype, "getClientRects", () =>
		Array.from({ length: lines }, (_, index) => ({ width: 100, height: 20, top: index * 20 })),
	);
	let resizeCallback = null;
	t.mock.method(globalThis, "ResizeObserver", class FakeResizeObserver {
		constructor(callback) {
			resizeCallback = callback;
		}
		observe() {}
		unobserve() {}
		disconnect() {}
	});

	const appendSpy = t.mock.method(document.body, "appendChild");
	const removeSpy = t.mock.method(document.body, "removeChild");
	const view = await renderComponent({
		source: DEFERRED_FIELD_SOURCE,
		props: { mountField: true },
	});
	const initialAppends = appendSpy.mock.callCount();
	const initialRemoves = removeSpy.mock.callCount();

	const flushFrames = async () => {
		await require("react").act(async () => {
			while (frames.length > 0) {
				frames.shift()(0);
			}
		});
	};

	await flushFrames();
	const fieldContainer = view.getByRole("textbox", { name: "Deferred draft" }).parentElement;
	assert.equal(fieldContainer.classList.contains("basis-full"), true);
	assert.equal(appendSpy.mock.callCount() - initialAppends, 1, "first measurement appends the single probe once");
	assert.equal(removeSpy.mock.callCount() - initialRemoves, 0, "probe stays mounted instead of churning document.body");

	lines = 1;
	resizeCallback();
	await flushFrames();
	assert.equal(fieldContainer.classList.contains("basis-full"), false);
	lines = 2;
	resizeCallback();
	await flushFrames();
	assert.equal(fieldContainer.classList.contains("basis-full"), true);
	assert.equal(appendSpy.mock.callCount() - initialAppends, 1, "subsequent measurements reuse the existing probe without re-appending");

	const probeCountBeforeUnmount = document.body.querySelectorAll('div[aria-hidden="true"]').length;
	assert.equal(probeCountBeforeUnmount >= 1, true);
	await view.unmount();
	const probeCountAfterUnmount = document.body.querySelectorAll('div[aria-hidden="true"]').length;
	assert.equal(probeCountAfterUnmount, probeCountBeforeUnmount - 1, "unmount cleans up the reused probe element");
});
