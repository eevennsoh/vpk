const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../scripts/lib/render-component.js");

test("sunburst utility exports keep only the current enter timing contract", async () => {
	const view = await renderComponent({
		source: `
			import * as sunburst from "@/components/ui-charts/sunburst";
			export default function Example() {
				const current = "buildSunburstEnterTiming" in sunburst;
				const retired = ["SunburstRevealSchedule", "buildRevealSchedule", "segmentRevealFromRingSweep", "buildRevealDelays"]
					.filter((name) => name in sunburst);
				return <output>{JSON.stringify({ current, retired })}</output>;
			}
		`,
	});
	assert.equal(view.getByText('{"current":true,"retired":[]}').textContent, '{"current":true,"retired":[]}');
	await view.unmount();
});
