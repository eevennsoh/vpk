const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../../scripts/lib/render-component.js");

// `calls` records which abort ran. Each render passes a new callback, as a chat
// surface does when the provider's stop handler is rebuilt (for example once a
// tool approval is pending).
const PROBE = `import { useAbortOnUnmount } from "@/components/projects/shared/hooks/use-abort-on-unmount";
	export default function AbortProbe({ calls, enabled = true, version }) {
		useAbortOnUnmount(() => { calls.push(version); }, enabled);
		return <p>{version}</p>;
	}`;

test("a new abort callback does not stop the turn; unmounting calls the latest one once", async () => {
	const calls = [];
	const view = await renderComponent({ props: { calls, version: "first" }, source: PROBE });
	const mountCalls = calls.length;
	await view.rerender({ calls, version: "second" });
	await view.rerender({ calls, version: "third" });
	assert.equal(calls.length, mountCalls, "re-rendering with a new callback aborts nothing");
	await view.unmount();
	assert.deepEqual(calls.slice(mountCalls), ["third"]);
});

test("turning the option off aborts once, and a disabled surface never aborts on unmount", async () => {
	const calls = [];
	const view = await renderComponent({ props: { calls, enabled: true, version: "first" }, source: PROBE });
	const mountCalls = calls.length;
	await view.rerender({ calls, enabled: false, version: "second" });
	assert.equal(calls.length, mountCalls + 1, "disabling aborts once");
	await view.rerender({ calls, enabled: false, version: "third" });
	await view.unmount();
	assert.equal(calls.length, mountCalls + 1, "a disabled surface does not abort again");
});
