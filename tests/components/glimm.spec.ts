import { expect, test } from "@playwright/test";
import { chooseDialKitOption, dialKitPanel, dialKitSlider, dialKitToggle, fillDialKitSlider } from "@/tests/helpers/dialkit";
import { appUrl } from "@/tests/helpers/origin";

test("Glimm centers its preview and exposes the origin and palette controls", async ({ page }) => {
	await page.setViewportSize({ width: 1920, height: 1080 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/components/visual/glimm"));

	const preview = page.locator("#preview");
	const card = preview.getByRole("heading", { name: "A little change" });
	await expect(card).toBeVisible();
	const demo = await card.locator("../../..").boundingBox();
	const section = await preview.boundingBox();
	expect(demo).toBeTruthy();
	expect(section).toBeTruthy();
	if (!demo || !section) return;
	expect(section.width - demo.width).toBeGreaterThan(100);
	expect(Math.abs((demo.x + demo.width / 2) - (section.x + section.width / 2))).toBeLessThan(1);

	const panel = dialKitPanel(page, "Glimm controls");
	const grid = panel.getByRole("group", { name: /^Origin: X/ });
	const plane = grid.locator(".dialkit-pad-plane");
	await plane.scrollIntoViewIfNeeded();
	const bounds = await plane.boundingBox();
	expect(bounds).toBeTruthy();
	if (!bounds) return;
	const horizontal = panel.getByRole("spinbutton", { name: "Origin X" });
	const vertical = panel.getByRole("spinbutton", { name: "Origin Y" });
	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	await page.mouse.down();
	await page.mouse.move(bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.25, { steps: 4 });
	await page.mouse.up();
	await expect.poll(async () => Number(await horizontal.getAttribute("aria-valuenow"))).toBeCloseTo(0.75, 2);
	await expect.poll(async () => Number(await vertical.getAttribute("aria-valuenow"))).toBeCloseTo(0.75, 2);
	const beforeNudge = Number(await horizontal.getAttribute("aria-valuenow"));
	await horizontal.press("ArrowUp");
	await expect.poll(async () => Number(await horizontal.getAttribute("aria-valuenow"))).toBeCloseTo(beforeNudge + 0.001, 4);
	await dialKitToggle(panel, "Use trigger position", "On").click();
	await expect(grid).toBeHidden();
	await dialKitToggle(panel, "Use trigger position", "Off").click();
	await expect.poll(async () => Number(await horizontal.getAttribute("aria-valuenow"))).toBeCloseTo(beforeNudge + 0.001, 4);
	await expect(dialKitSlider(panel, "Vertical offset")).toBeVisible();
	await dialKitToggle(panel, "Distort content", "Off").click();
	await dialKitToggle(panel, "Fade during sweep", "On").click();
	await fillDialKitSlider(panel, "Fade start", "99");
	await expect(dialKitSlider(panel, "Fade start")).toHaveAttribute("aria-valuenow", "63");

	await chooseDialKitOption(panel, "Palette", "custom");
	const firstColor = panel.getByRole("textbox", { name: "Color 1 color value" });
	await expect(firstColor).toHaveValue("var(--ds-text-brand)");
	await firstColor.fill("rgb(255, 0, 120)");
	await panel.getByRole("button", { name: "Add color", exact: true }).click();
	await expect(panel.getByRole("textbox", { name: "Color 3 color value" })).toBeVisible();
	await preview.getByRole("button", { name: "Play transition" }).click();
	await expect(preview.getByRole("heading", { name: "Something new" })).toBeVisible();
});

test("Glimm origin grid clamps captured pointer input to its bounds", { tag: "@smoke" }, async ({ page }) => {
	await page.goto(appUrl("/components/visual/glimm"));

	const panel = dialKitPanel(page, "Glimm controls");
	const plane = panel.getByRole("group", { name: /^Origin: X/ }).locator(".dialkit-pad-plane");
	await plane.scrollIntoViewIfNeeded();
	const bounds = await plane.boundingBox();
	expect(bounds).toBeTruthy();
	if (!bounds) return;

	const horizontal = panel.getByRole("spinbutton", { name: "Origin X" });
	const vertical = panel.getByRole("spinbutton", { name: "Origin Y" });
	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	await page.mouse.down();
	await page.mouse.move(bounds.x - 24, bounds.y + bounds.height + 24, { steps: 3 });
	await page.mouse.up();
	await expect(horizontal).toHaveAttribute("aria-valuenow", "0");
	await expect(vertical).toHaveAttribute("aria-valuenow", "0");

	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	await page.mouse.down();
	await page.mouse.move(bounds.x + bounds.width + 24, bounds.y - 24, { steps: 3 });
	await page.mouse.up();
	await expect(horizontal).toHaveAttribute("aria-valuenow", "1");
	await expect(vertical).toHaveAttribute("aria-valuenow", "1");
});
