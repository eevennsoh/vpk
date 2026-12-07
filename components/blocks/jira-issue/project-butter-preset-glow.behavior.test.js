const assert = require("node:assert/strict");
const { test } = require("node:test");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

const source = `
	import { useProjectButterPresetGlow } from "@/components/blocks/jira-issue/project-butter-preset-glow";
	export default function Card({ state, agent }) {
		const ref = useProjectButterPresetGlow(state, agent);
		return <div ref={ref}>
			<div data-slot="jira-issue-surface" />
			<div data-slot="jira-issue-agent-backdrop" />
		</div>;
	}
`;

function mockAnimationFrames(t) {
	const frames = new Map();
	let nextId = 0;
	t.mock.method(globalThis, "requestAnimationFrame", (callback) => { frames.set(++nextId, callback); return nextId; });
	t.mock.method(globalThis, "cancelAnimationFrame", (id) => frames.delete(id));
	t.mock.method(Element.prototype, "animate", () => ({ onfinish: null, cancel() {} }));
	return () => {
		const pending = [...frames.values()];
		frames.clear();
		for (const callback of pending) callback();
	};
}

test("working presets play and clean up an agent-colored assignment glow", async (t) => {
	t.mock.method(window, "matchMedia", () => ({ matches: false }));
	const flushFrames = mockAnimationFrames(t);
	const claude = { id: "claude", name: "Claude", agentBrandName: "claude" };
	const cursor = { id: "cursor", name: "Cursor", agentBrandName: "cursor" };
	const view = await renderComponent({ source, props: { state: "default" } });
	const glow = () => view.container.querySelector('[data-jira-linking-glow-halo]');
	const backdrop = () => view.container.querySelector('[data-jira-linking-glow-backdrop]');
	assert.equal(glow() === null, true);

	for (const { state, agent, color } of [
		{ state: "single-agent-working", agent: claude, color: "#d97757" },
		{ state: "multiple-agents-working", agent: cursor, color: "var(--color-icon)" },
		{ state: "multiple-agents-working-viewer", agent: cursor, color: "var(--color-icon)" },
		{ state: "mixed-agents-working", agent: cursor, color: "var(--color-icon)" },
	]) {
		await view.rerender({ state, agent });
		flushFrames();
		assert.equal(glow() !== null, true);
		assert.equal(glow().style.boxShadow.includes(color), true);
		assert.equal(backdrop()?.getAttribute("data-jira-linking-glow-direction"), "bottom-to-top");
		assert.equal(view.container.querySelectorAll('[data-jira-linking-glow-halo]').length, 1);
	}
	await view.rerender({ state: "default" });
	assert.equal(glow() === null, true);
	assert.equal(backdrop() === null, true);
	await view.rerender({ state: "ready-for-review" });
	flushFrames();
	assert.equal(glow() === null, true);

	await view.rerender({ state: "single-agent-working", agent: claude });
	flushFrames();
	assert.equal(glow() !== null, true);
	await view.unmount();
	assert.equal(glow() === null, true);
});

test("working presets skip the glow when reduced motion is requested", async (t) => {
	t.mock.method(window, "matchMedia", () => ({ matches: true }));
	const flushFrames = mockAnimationFrames(t);
	const view = await renderComponent({ source, props: { state: "default" } });
	await view.rerender({ state: "single-agent-working", agent: { id: "claude", name: "Claude" } });
	flushFrames();
	assert.equal(view.container.querySelector('[data-jira-linking-glow-halo], [data-jira-linking-glow-backdrop]') === null, true);
});

test("a preset selected before the card mounts still glows in strict mode", async (t) => {
	t.mock.method(window, "matchMedia", () => ({ matches: false }));
	const flushFrames = mockAnimationFrames(t);
	const view = await renderComponent({ source, strictMode: true, props: { state: "single-agent-working", agent: { id: "claude", name: "Claude" } } });
	flushFrames();
	assert.equal(view.container.querySelector('[data-jira-linking-glow-halo]') !== null, true);
});
