const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const MOCKS = {
	"@atlaskit/icon-lab/core/cursor": "export default function CursorIcon() { return <svg />; }",
};

test("RovoCursorTrackingIcon coalesces scroll and resize geometry reads into one rAF and cancels on unmount", async (t) => {
	const frames = new Map();
	let nextId = 0;
	let cancelled = 0;

	t.mock.method(window, "requestAnimationFrame", (callback) => {
		const id = ++nextId;
		frames.set(id, callback);
		return id;
	});
	t.mock.method(window, "cancelAnimationFrame", (id) => {
		if (frames.delete(id)) {
			cancelled += 1;
		}
	});

	let rectReads = 0;
	const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;
	t.mock.method(HTMLElement.prototype, "getBoundingClientRect", function () {
		if (this.getAttribute("data-slot") === "rovo-cursor-tracking-icon") {
			rectReads += 1;
			return { bottom: 120, height: 20, left: 100, right: 120, top: 100, width: 20, x: 100, y: 100 };
		}
		return originalGetBoundingClientRect.call(this);
	});

	const view = await renderComponent({
		entry: "components/projects/shared/components/rovo-cursor-tracking-icon.tsx",
		exportName: "RovoCursorTrackingIcon",
		mocks: MOCKS,
		props: { active: true },
	});

	assert.equal(rectReads, 1, "initial mount measures icon center once");

	const framesBeforeBurst = frames.size;
	window.dispatchEvent(new Event("scroll"));
	window.dispatchEvent(new Event("scroll"));
	window.dispatchEvent(new Event("resize"));
	window.dispatchEvent(new Event("scroll"));
	assert.equal(rectReads, 1, "scroll/resize listeners must not read getBoundingClientRect synchronously");
	assert.equal(frames.size - framesBeforeBurst, 1, "burst of scroll and resize events coalesces to a single pending rAF");

	const pending = Array.from(frames.entries());
	frames.clear();
	for (const [, callback] of pending) {
		callback(16);
	}
	assert.equal(rectReads, 2, "flushing the coalesced rAF performs exactly one geometry read");

	const framesBeforeUnmount = frames.size;
	const cancelledBeforeUnmount = cancelled;
	window.dispatchEvent(new Event("scroll"));
	assert.equal(frames.size - framesBeforeUnmount, 1);
	await view.unmount();
	assert.equal(cancelled - cancelledBeforeUnmount, 1, "unmounting cancels the pending animation frame");
	for (const [, callback] of Array.from(frames.entries())) {
		callback(32);
	}
	assert.equal(rectReads, 2, "no geometry read runs after unmount");
});
