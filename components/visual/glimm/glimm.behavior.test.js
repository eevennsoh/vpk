const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

const source = `
import { useRef } from "react";
import { GlimmSweep } from "@/components/visual/glimm";
export default function Example({ onChange, onMidpoint, onComplete, brand }) {
	const ref = useRef(null);
	return <GlimmSweep ref={ref} style={{ "--brand": brand }} options={{ onMidpoint, onComplete, palette: brand ? "var(--brand)" : undefined }}>
		<button onClick={() => ref.current?.play(onChange)}>Play</button>
	</GlimmSweep>;
}`;

const mocks = {
	glimm: `
		export const createShader = ({ canvas, palette }) => palette.color ? { canvas, setAlpha() {}, destroy() {} } : null;
		export const createMeshShader = () => null;
		export const createNamedropShader = () => null;
		export const resolvePalette = (input, scope) => ({ color: input === "var(--brand)" ? scope.style.getPropertyValue("--brand") : "" });
		export const playSweep = (controller, { palette }) => {
			controller.canvas.dataset.color = palette.color;
			return { cancel() {}, done: new Promise(() => {}) };
		};
	`,
};

for (const reducedMotion of [true, false]) {
	test(`${reducedMotion ? "reduced motion" : "unavailable WebGL"} waits for midpoint work before completion`, async () => {
		const originalMatchMedia = window.matchMedia;
		window.matchMedia = () => ({ matches: reducedMotion });
		const events = [];
		let finishMidpoint;
		const midpoint = new Promise((resolve) => { finishMidpoint = resolve; });
		try {
			const view = await renderComponent({
				source,
				mocks,
				props: {
					onChange: () => events.push("change"),
					onMidpoint: () => { events.push("midpoint"); return midpoint; },
					onComplete: () => events.push("complete"),
				},
			});
			await view.click(view.getByRole("button", { name: "Play" }));
			assert.deepEqual(events, ["change", "midpoint"]);
			await React.act(async () => { finishMidpoint(); await midpoint; });
			assert.deepEqual(events, ["change", "midpoint", "complete"]);
			assert.equal(view.container.querySelectorAll("canvas").length, 0);
		} finally {
			window.matchMedia = originalMatchMedia;
		}
	});
}

test("a decorative sweep reads the scope’s current brand color on each play", async () => {
	const originalMatchMedia = window.matchMedia;
	window.matchMedia = () => ({ matches: false });
	try {
		const view = await renderComponent({ source, mocks, props: { brand: "#2255ff" } });
		const play = () => view.click(view.getByRole("button", { name: "Play" }));
		await play();
		assert.equal(view.container.querySelector("canvas")?.dataset.color, "#2255ff");

		await view.rerender({ brand: "#ff3355" });
		await play();
		assert.equal(view.container.querySelectorAll("canvas").length, 1);
		assert.equal(view.container.querySelector("canvas")?.dataset.color, "#ff3355");
	} finally {
		window.matchMedia = originalMatchMedia;
	}
});

test("the origin picker keeps the textbox and slider in sync at decimal percentages", async () => {
	const view = await renderComponent({
		source: `
import { useState } from "react";
import { GUIPointControl } from "@/components/utils/gui-point-control";
export default function Example() {
	const [origin, setOrigin] = useState([0.07, 0.15]);
	return <GUIPointControl id="origin" label="Origin" value={origin} onChange={setOrigin} />;
}`,
	});
	const input = view.getByRole("textbox", { name: "Horizontal origin" });
	const verticalInput = view.getByRole("textbox", { name: "Vertical origin" });
	const slider = view.getByRole("group", { name: "Horizontal origin" }).querySelector('input[type="range"]');
	assert.equal(input.value, "7");
	assert.equal(slider?.getAttribute("aria-valuenow"), "7");

	await view.focus(input);
	await view.fill(input, "33.3");
	await view.focus(verticalInput);
	assert.equal(input.value, "33.3");
	assert.equal(verticalInput.value, "15");
});
