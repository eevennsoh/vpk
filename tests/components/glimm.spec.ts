import { expect, test } from "@playwright/test";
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

	const grid = preview.locator('[data-slot="gui-point-grid"]');
	await grid.scrollIntoViewIfNeeded();
	const bounds = await grid.boundingBox();
	expect(bounds).toBeTruthy();
	if (!bounds) return;
	const horizontal = preview.getByRole("textbox", { name: "Horizontal origin" });
	const vertical = preview.getByRole("textbox", { name: "Vertical origin" });
	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	await page.mouse.down();
	await page.mouse.move(bounds.x + bounds.width * 0.75, bounds.y + bounds.height * 0.25, { steps: 4 });
	await page.mouse.up();
	await expect(horizontal).toHaveValue("75");
	await expect(vertical).toHaveValue("25");
	await preview.getByRole("slider", { name: "Horizontal origin" }).press("ArrowRight");
	await expect(horizontal).toHaveValue("76");
	const useTrigger = preview.getByRole("switch", { name: "Use trigger position" });
	await useTrigger.click();
	await expect(grid).toBeHidden();
	await useTrigger.click();
	await expect(horizontal).toHaveValue("76");
	await expect(preview.getByRole("slider", { name: "Vertical offset" })).toBeVisible();
	await preview.getByRole("switch", { name: "Distort content" }).click();
	await preview.getByRole("switch", { name: "Fade during sweep" }).click();
	const fadeStart = preview.getByRole("textbox", { name: "Fade start" });
	await fadeStart.fill("99");
	await fadeStart.press("Tab");
	await expect(fadeStart).toHaveValue("63");

	await preview.getByRole("combobox", { name: "Palette" }).click();
	await page.getByRole("option", { name: "custom" }).click();
	const firstColor = preview.getByRole("textbox", { name: "Palette colors value 1" });
	await expect(firstColor).toHaveValue("var(--ds-text-brand)");
	await firstColor.fill("rgb(255, 0, 120)");
	await preview.getByRole("button", { name: "Add color" }).click();
	await expect(preview.getByRole("textbox", { name: "Palette colors value 3" })).toBeVisible();
	await preview.getByRole("button", { name: "Play transition" }).click();
	await expect(preview.getByRole("heading", { name: "Something new" })).toBeVisible();
});

test("Glimm origin grid clamps captured pointer input to its bounds", { tag: "@smoke" }, async ({ page }) => {
	await page.goto(appUrl("/components/visual/glimm"));

	const preview = page.locator("#preview");
	const grid = preview.locator('[data-slot="gui-point-grid"]');
	await grid.scrollIntoViewIfNeeded();
	const bounds = await grid.boundingBox();
	expect(bounds).toBeTruthy();
	if (!bounds) return;

	const horizontal = preview.getByRole("textbox", { name: "Horizontal origin" });
	const vertical = preview.getByRole("textbox", { name: "Vertical origin" });
	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	await page.mouse.down();
	await page.mouse.move(bounds.x - 24, bounds.y + bounds.height + 24, { steps: 3 });
	await page.mouse.up();
	await expect(horizontal).toHaveValue("0");
	await expect(vertical).toHaveValue("100");

	await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	await page.mouse.down();
	await page.mouse.move(bounds.x + bounds.width + 24, bounds.y - 24, { steps: 3 });
	await page.mouse.up();
	await expect(horizontal).toHaveValue("100");
	await expect(vertical).toHaveValue("0");
});
