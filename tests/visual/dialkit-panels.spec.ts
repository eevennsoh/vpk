import { expect, test } from "@playwright/test";

import { dialKitPanel, dialKitSlider, dialKitToggle, fillDialKitSlider } from "@/tests/helpers/dialkit";
import { appUrl } from "@/tests/helpers/origin";

test("stock Noise randomizes its texture and skips locked controls", async ({ page }) => {
	await page.goto(appUrl("/components/visual/noise"));
	const panel = page.getByRole("region", { name: "DialKit controls" });
	const grain = panel.getByRole("slider", { name: "Grain Size", exact: true });
	const seed = panel.getByRole("slider", { name: "Seed", exact: true });
	await expect(grain).toHaveAttribute("aria-valuenow", "96");
	await expect(seed).toHaveAttribute("aria-valuenow", "7");
	await expect(panel.locator(".dialkit-root")).toHaveCount(1);
	await expect(panel.locator(".vpk-dialkit-control, [data-vpk-dialkit-panel]")).toHaveCount(0);
	await page.evaluate(() => { Math.random = () => 0.42; });

	await panel.getByRole("button", { name: "Roll Seed", exact: true }).click();
	await expect(seed).not.toHaveAttribute("aria-valuenow", "7");

	await grain.hover();
	await panel.getByRole("button", { name: "Lock Grain Size", exact: true }).click();
	await panel.getByRole("button", { name: "Texture", exact: true }).hover();
	await panel.getByRole("button", { name: "Randomize Texture", exact: true }).click();
	await expect(grain).toHaveAttribute("aria-valuenow", "96");
	await expect(page.locator('#preview [style*="mix-blend-mode"]')).toHaveCSS("opacity", "0.42");
});

test("Liquid Glass exposes the pointer radius only when stage tracking is off", async ({ page }) => {
	await page.goto(appUrl("/components/visual/liquid-glass"));
	const panel = dialKitPanel(page, "Glass controls");
	const radius = dialKitSlider(panel, "Pointer radius");
	const smoothing = dialKitSlider(panel, "Pointer smoothing");
	const stageOn = dialKitToggle(panel, "Stage tracking", "On");

	await expect(dialKitToggle(panel, "Advanced edge layer", "On")).toBeChecked();
	await expect(stageOn).toBeChecked();
	await expect(radius).toHaveCount(0);
	await expect(smoothing).toHaveAttribute("aria-valuenow", "0.2");
	await fillDialKitSlider(panel, "Pointer smoothing", "0.35");
	await expect(smoothing).toHaveAttribute("aria-valuenow", "0.35");

	await dialKitToggle(panel, "Stage tracking", "Off").press("Space");
	await expect(radius).toHaveAttribute("aria-valuenow", "180");
	await stageOn.press("Space");
	await expect(radius).toHaveCount(0);
});
