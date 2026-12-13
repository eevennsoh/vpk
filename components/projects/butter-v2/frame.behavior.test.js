const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../scripts/lib/render-component.js");

const STYLE_SELECTOR = "style[data-vpk-hide-feedback-layer]";

function createFakeFrameDoc(readyState = "complete") {
	const doc = document.implementation.createHTMLDocument("Butter");
	Object.defineProperty(doc, "readyState", { configurable: true, value: readyState });
	return doc;
}

function createFakeFrameWindow() {
	const listeners = new Map();
	return {
		listeners,
		addEventListener(type, listener) {
			listeners.set(type, listener);
		},
		removeEventListener(type, listener) {
			if (listeners.get(type) === listener) listeners.delete(type);
		},
	};
}

test("ButterV2Frame injects feedback-suppression CSS on mount, on reload, and on pagehide replacement", async (t) => {
	let activeDoc = createFakeFrameDoc("complete");
	let activeWin = createFakeFrameWindow();
	const origDocDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentDocument");
	const origWinDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentWindow");
	Object.defineProperty(HTMLIFrameElement.prototype, "contentDocument", {
		configurable: true,
		get: () => activeDoc,
	});
	Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", {
		configurable: true,
		get: () => activeWin,
	});
	t.after(() => {
		if (origDocDesc) Object.defineProperty(HTMLIFrameElement.prototype, "contentDocument", origDocDesc);
		if (origWinDesc) Object.defineProperty(HTMLIFrameElement.prototype, "contentWindow", origWinDesc);
	});

	const view = await renderComponent({
		source: `
			import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
			export default function Probe(props) {
				return <ButterV2Frame {...props} />;
			}
		`,
		props: {
			src: "/prototypes/butter/teamwork/jira/full-butter?feedback=off",
			label: "Project Butter v2 Board",
		},
	});
	t.after(() => view.unmount());

	const iframe = view.container.querySelector('iframe[title="Full Butter"]');
	assert.ok(iframe !== null);
	assert.equal(iframe.getAttribute("src"), "/prototypes/butter/teamwork/jira/full-butter?feedback=off");
	assert.equal(iframe.getAttribute("aria-label"), "Project Butter v2 Board");
	assert.equal(iframe.getAttribute("referrerpolicy"), "no-referrer");

	// Initial same-origin document receives the injected stylesheet immediately on mount.
	const initialStyles = activeDoc.querySelectorAll(STYLE_SELECTOR);
	assert.equal(initialStyles.length, 1);
	const css = initialStyles[0].textContent ?? "";
	assert.match(css, /\[data-feedback-layer\]/u);
	assert.match(css, /\[data-component="ToolbarVisibilityNotice"\]/u);
	assert.match(css, /\[role="toolbar"\]\[aria-label="Feedback and annotation tools"\]/u);
	assert.match(css, /display:\s*none\s*!important/u);
	assert.equal(activeWin.listeners.has("pagehide"), true);

	// Subsequent load on the same document stays idempotent.
	iframe.dispatchEvent(new Event("load"));
	assert.equal(activeDoc.querySelectorAll(STYLE_SELECTOR).length, 1);

	// Simulate an internal reload replacing contentDocument (e.g. Vite HMR after `?feedback=off` was stripped).
	const reloadedViaLoad = createFakeFrameDoc("complete");
	const reloadedWin = createFakeFrameWindow();
	activeDoc = reloadedViaLoad;
	activeWin = reloadedWin;
	iframe.dispatchEvent(new Event("load"));
	assert.equal(reloadedViaLoad.querySelectorAll(STYLE_SELECTOR).length, 1);
	assert.equal(reloadedWin.listeners.has("pagehide"), true);

	// Swap to a third document during pagehide before `load` fires: rAF watcher catches it immediately.
	const scheduledFrames = [];
	const originalRaf = globalThis.requestAnimationFrame;
	const originalCancelRaf = globalThis.cancelAnimationFrame;
	globalThis.requestAnimationFrame = (cb) => {
		scheduledFrames.push(cb);
		return scheduledFrames.length;
	};
	globalThis.cancelAnimationFrame = () => {};
	t.after(() => {
		globalThis.requestAnimationFrame = originalRaf;
		globalThis.cancelAnimationFrame = originalCancelRaf;
	});

	const reloadedEarlyDoc = createFakeFrameDoc("loading");
	const reloadedEarlyWin = createFakeFrameWindow();
	const pageHideHandler = reloadedWin.listeners.get("pagehide");
	assert.equal(typeof pageHideHandler, "function");
	pageHideHandler();
	activeDoc = reloadedEarlyDoc;
	activeWin = reloadedEarlyWin;
	assert.equal(scheduledFrames.length, 1);
	scheduledFrames.shift()();
	assert.equal(reloadedEarlyDoc.querySelectorAll(STYLE_SELECTOR).length, 1);

	// Firing load after the early injection still leaves exactly one style tag.
	iframe.dispatchEvent(new Event("load"));
	assert.equal(reloadedEarlyDoc.querySelectorAll(STYLE_SELECTOR).length, 1);
});

test("ButterV2Frame ignores cross-origin SecurityError gracefully", async (t) => {
	const origDocDesc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, "contentDocument");
	Object.defineProperty(HTMLIFrameElement.prototype, "contentDocument", {
		configurable: true,
		get() {
			throw new DOMException("Blocked a frame with origin", "SecurityError");
		},
	});
	t.after(() => {
		if (origDocDesc) Object.defineProperty(HTMLIFrameElement.prototype, "contentDocument", origDocDesc);
	});

	const view = await renderComponent({
		source: `
			import { ButterV2Frame } from "@/components/projects/butter-v2/frame";
			export default function Probe(props) {
				return <ButterV2Frame {...props} />;
			}
		`,
		props: { src: "/prototypes/butter/teamwork/jira/full-butter?feedback=off" },
	});
	t.after(() => view.unmount());

	const iframe = view.container.querySelector('iframe[title="Full Butter"]');
	assert.ok(iframe !== null);
	assert.doesNotThrow(() => iframe.dispatchEvent(new Event("load")));
});
