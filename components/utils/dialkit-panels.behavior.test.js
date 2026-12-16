const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../scripts/lib/render-component");

test("independent registrations share one stock floating root", async () => {
	const view = await renderComponent({ source: `
import { useDialKit } from "dialkit";
import { StockDialKit } from "@/components/utils/stock-dialkit";

const config = { size: [16, 12, 96, 1] };
function Demo({ title }) {
	useDialKit(title, config);
	return <StockDialKit theme="light" />;
}
export default function Example() {
	return <><Demo title="First" /><Demo title="Second" /></>;
}` });
	const root = document.querySelectorAll('section[aria-label="DialKit controls"] .dialkit-root');
	assert.equal(root.length, 1);
	assert.equal(root[0].getAttribute("data-theme"), "light");
	assert.equal(view.getAllByRole("slider", { name: "Size" }).length, 2);
});

test("the stock avatar motion registration binds easing edits, reset, and replay", async () => {
	const view = await renderComponent({
		source: `
import { useState } from "react";
import { HumanAgentAvatarMotionControls } from "@/components/website/demos/ui-custom/human-agent-avatar-motion-controls";
import { resolveHumanAgentAvatarMotion } from "@/components/ui-custom/human-agent-avatar-motion-config";
import { DialStore } from "dialkit/vanilla";
export default function Example() {
	const [config, setConfig] = useState(() => resolveHumanAgentAvatarMotion());
	const [replays, setReplays] = useState(0);
	return <><HumanAgentAvatarMotionControls config={config} sizePx={32} onChange={(patch) => setConfig((current) => resolveHumanAgentAvatarMotion({...current,...patch}))} onReplay={() => setReplays((value) => value + 1)}/><button onClick={() => {
		const panel = DialStore.getPanels("panel").find(({ name }) => name === "Motion properties");
		DialStore.updateValue(panel.id, "controls.easing.easing curve", { type: "easing", duration: 1, ease: [0.7, 0, 0, 1] });
	}}>Edit registered easing</button><output id="value">{JSON.stringify({ease:config.ease,replays})}</output></>;
}`,
	});
	await view.click(view.getByRole("button", { name: "Edit registered easing" }));
	assert.deepEqual(JSON.parse(view.container.querySelector("output").textContent), { ease: [0.7, 0, 0, 1], replays: 0 });
	await view.click(view.getByRole("button", { name: "Reset Easing to original values" }));
	assert.deepEqual(JSON.parse(view.container.querySelector("output").textContent).ease, [0.4, 0, 0, 1]);
	await view.click(view.getByRole("button", { name: "Replay avatar animation" }));
	assert.equal(JSON.parse(view.container.querySelector("output").textContent).replays, 1);
	assert.equal(view.getByRole("slider", { name: "Turn duration" }).getAttribute("aria-valuenow"), "300");
});

test("a stock registration reflects edits, replay, and owner updates", async () => {
	const view = await renderComponent({ source: `
import { useState } from "react";
import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

export default function Example() {
	const [strength, setStrength] = useState(4);
	const [replays, setReplays] = useState(0);
	return <>
		<output>{strength}|{replays}</output>
		<button onClick={() => setStrength(8)}>Set from preview</button>
		<ControlledDialKit title="Example" replay={() => setReplays((count) => count + 1)}
			dials={dial.slider({ label: "Strength", value: strength, min: 0, max: 10, step: 1, onChange: setStrength })} />
	</>;
}` });
	await view.press(view.getByRole("slider", { name: "Strength" }), "ArrowRight");
	assert.equal(view.container.querySelector("output").textContent, "5|0");
	await view.click(view.getByRole("button", { name: "Replay" }));
	assert.equal(view.container.querySelector("output").textContent, "5|1");
	await view.click(view.getByRole("button", { name: "Set from preview" }));
	assert.equal(view.getByRole("slider", { name: "Strength" }).getAttribute("aria-valuenow"), "8");
	await view.click(view.getByRole("button", { name: "Reset Controls to original values" }));
	assert.equal(view.container.querySelector("output").textContent, "4|1");
});
