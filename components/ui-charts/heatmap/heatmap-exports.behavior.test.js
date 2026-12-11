const assert = require("node:assert/strict");
const test = require("node:test");
const { renderComponent } = require("../../../scripts/lib/render-component.js");

test("heatmap exports keep canonical colors without the retired alias", async () => {
	const view = await renderComponent({
		source: `
			import * as heatmap from "@/components/ui-charts/heatmap";
			export default function Example() {
				const current = heatmap.HEATMAP_DEFAULT_LEVEL_COLORS.length === 5;
				const retired = "heatmapCssVars" in heatmap;
				return <output>{JSON.stringify({ current, retired })}</output>;
			}
		`,
	});
	assert.equal(
		view.getByText('{"current":true,"retired":false}').textContent,
		'{"current":true,"retired":false}',
	);
	await view.unmount();
});
