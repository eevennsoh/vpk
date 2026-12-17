import { expect, test } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

test("the crop inputs sit below their labels and stay within the controls panel", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto(appUrl("/components/utility/gui"));
	await page.getByRole("button", { name: "Cover", exact: true }).click();

	const origin = page.getByRole("group", { name: "Crop origin", exact: true });
	const measure = () => origin.evaluate((fieldset) => {
		const inputs = Array.from(fieldset.querySelectorAll<HTMLInputElement>('input[type="text"]'));
		return {
			right: fieldset.getBoundingClientRect().right,
			axes: inputs.map((input) => {
				const label = input.labels?.item(0)?.getBoundingClientRect();
				if (!label) throw new Error("Crop input has no label");
				const rect = input.getBoundingClientRect();
				return {
					labelLeft: label.left,
					labelTop: label.top,
					labelBottom: label.bottom,
					inputTop: rect.top,
					inputRight: rect.right,
					inputBottom: rect.bottom,
				};
			}),
		};
	});

	const desktop = await measure();
	expect(desktop.axes).toHaveLength(2);
	expect(desktop.axes[0].inputRight).toBeLessThanOrEqual(desktop.axes[1].labelLeft);
	await page.setViewportSize({ width: 360, height: 800 });
	await expect.poll(async () => {
		const { axes } = await measure();
		return axes[1].labelTop >= axes[0].inputBottom;
	}).toBe(true);

	for (const bounds of [desktop, await measure()]) {
		expect(bounds.axes).toHaveLength(2);
		for (const axis of bounds.axes) {
			expect(axis.inputTop).toBeGreaterThanOrEqual(axis.labelBottom);
			expect(axis.inputRight).toBeLessThanOrEqual(bounds.right);
		}
	}
});
