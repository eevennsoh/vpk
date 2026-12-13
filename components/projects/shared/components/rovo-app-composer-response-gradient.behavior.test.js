const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

function createMockCanvasContext() {
	const gradient = { addColorStop() {} };
	return {
		arc() {},
		beginPath() {},
		clearRect() {},
		createLinearGradient: () => gradient,
		createRadialGradient: () => gradient,
		fill() {},
		fillRect() {},
		filter: "none",
		fillStyle: "",
		globalAlpha: 1,
		globalCompositeOperation: "source-over",
		restore() {},
		save() {},
		scale() {},
		setTransform() {},
		translate() {},
	};
}

test("RovoAppComposerResponseGradient caches container dimensions on ResizeObserver and performs zero DOM layout reads inside rAF frames", async (t) => {
	let width = 640;
	let height = 160;
	let widthReads = 0;
	let heightReads = 0;
	let resizeCallback = null;
	const frames = new Map();
	let nextId = 0;

	const OriginalResizeObserver = globalThis.ResizeObserver;
	globalThis.ResizeObserver = class FakeResizeObserver {
		constructor(callback) {
			resizeCallback = callback;
		}
		observe(target) {
			Object.defineProperty(target, "clientWidth", {
				configurable: true,
				get() {
					widthReads += 1;
					return width;
				},
			});
			Object.defineProperty(target, "clientHeight", {
				configurable: true,
				get() {
					heightReads += 1;
					return height;
				},
			});
		}
		disconnect() {}
	};
	t.after(() => {
		globalThis.ResizeObserver = OriginalResizeObserver;
	});

	const mockContext = createMockCanvasContext();
	t.mock.method(HTMLCanvasElement.prototype, "getContext", () => mockContext);
	t.mock.method(window, "requestAnimationFrame", (callback) => {
		const id = ++nextId;
		frames.set(id, callback);
		return id;
	});
	t.mock.method(window, "cancelAnimationFrame", (id) => {
		frames.delete(id);
	});

	const view = await renderComponent({
		entry: "components/projects/shared/components/rovo-app-composer-response-gradient.tsx",
		exportName: "RovoAppComposerResponseGradient",
		props: { active: true, phase: "speaking", signal: [0.3, 0.7, 0.5] },
	});

	assert.equal(widthReads, 1, "initial resizeCanvas reads clientWidth once");
	assert.equal(heightReads, 1, "initial resizeCanvas reads clientHeight once");

	const flushOneFrame = (timestamp) => {
		const [entry] = frames.entries();
		assert.ok(entry, "expected an active animation frame");
		frames.delete(entry[0]);
		entry[1](timestamp);
	};

	flushOneFrame(16);
	flushOneFrame(32);
	flushOneFrame(48);
	assert.equal(widthReads, 1, "60fps rAF loop must perform zero clientWidth reads");
	assert.equal(heightReads, 1, "60fps rAF loop must perform zero clientHeight reads");

	width = 800;
	height = 200;
	resizeCallback();
	assert.equal(widthReads, 2, "ResizeObserver updates cached width");
	assert.equal(heightReads, 2, "ResizeObserver updates cached height");

	flushOneFrame(64);
	assert.equal(widthReads, 2, "post-resize rAF frames continue performing zero layout reads");
	assert.equal(heightReads, 2);

	await view.unmount();
});
