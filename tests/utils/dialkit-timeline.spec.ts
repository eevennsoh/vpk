import { expect, test } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

const route = "/components/utility/dialkit-timeline";

for (const viewport of [{ width: 1280, height: 800 }, { width: 390, height: 844 }]) {
	test(`the stock timeline fits the viewport at ${viewport.width}px`, async ({ page }) => {
		await page.setViewportSize(viewport);
		await page.goto(appUrl(route));

		const dock = page.locator(".dialkit-root.dialkit-timeline");
		await expect(dock).toBeVisible();
		const insets = () => dock.evaluate((element) => {
			const bounds = element.getBoundingClientRect();
			return {
				start: Math.round(bounds.left),
				end: Math.round(document.documentElement.clientWidth - bounds.right),
			};
		});
		expect((await insets()).end).toBeGreaterThanOrEqual(16);
		await page.getByRole("button", { name: "Card preview", exact: true }).click();
		await expect.poll(insets).toEqual({ start: 16, end: 16 });
	});
}

test("the stock panel toggles the timeline dock", async ({ page }) => {
	await page.goto(appUrl(route));

	const dock = page.locator(".dialkit-root.dialkit-timeline");
	await expect(dock).toBeVisible();
	await page.getByRole("button", { name: "Hide timeline" }).click();
	await expect(dock).toBeHidden();
	await page.getByRole("button", { name: "Show timeline" }).click();
	await expect(dock).toBeVisible();
});

test("the stock Text Effects timeline scrubs the text reveal", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/components/visual/text-effects"));

	const dock = page.locator(".dialkit-root.dialkit-timeline");
	await page.getByRole("button", { name: "Show timeline" }).click();
	await expect(dock.getByRole("button", { name: "Edit Text reveal" })).toBeVisible();
	await dock.getByRole("button", { name: "Pause", exact: true }).click();

	const playhead = dock.getByRole("slider", { name: "Timeline current time" });
	const glyphs = page.locator('#preview [lang="en"] > span[aria-hidden="true"] > .block > span');
	await playhead.press("Home");
	await expect(glyphs.first()).toHaveCSS("opacity", "0");
	await playhead.press("Shift+ArrowRight");
	await expect.poll(() => glyphs.first().evaluate((element) => {
		const opacity = Number(getComputedStyle(element).opacity);
		return opacity > 0 && opacity < 1;
	})).toBe(true);
	await expect(glyphs.nth(5)).toHaveCSS("opacity", "0");
	await playhead.press("End");
	await expect(glyphs.first()).toHaveCSS("opacity", "1");
});

test("the collapsed button and timeline dock follow the system theme on a light VPK page", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "dark" });
	await page.goto(appUrl(route));

	const panel = page.getByRole("region", { name: "DialKit controls" });
	const dock = page.locator(".dialkit-root.dialkit-timeline");
	await expect(page.locator("html")).toHaveAttribute("data-color-mode", "light");
	await expect(dock).toHaveAttribute("data-theme", "system");
	await panel.getByRole("button", { name: "Card preview", exact: true }).click();
	const bubble = panel.locator(".dialkit-panel-inner[data-bubble]");
	await expect(bubble).toBeVisible();
	const darkBubble = await bubble.evaluate((element) => getComputedStyle(element).backgroundColor);
	const darkDock = await dock.locator(".dialkit-timeline-dock").evaluate((element) => getComputedStyle(element).backgroundColor);

	await page.emulateMedia({ colorScheme: "light" });
	await expect(bubble).not.toHaveCSS("background-color", darkBubble);
	await expect(dock.locator(".dialkit-timeline-dock")).not.toHaveCSS("background-color", darkDock);
	await expect(page.locator("html")).toHaveAttribute("data-color-mode", "light");
});
