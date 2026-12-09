import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test("Full Butter stops vertical column scrolling at both edges without bouncing", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	await page.setViewportSize({ width: 1280, height: 650 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const column = workspace.locator('[data-column-id="Backlog"] [data-board-column-content]');
	await expect(column).toBeVisible({ timeout: 30_000 });

	const motionAtEdges = await column.evaluate((element) => {
		const cards = element.querySelector("[data-card-list]");
		const end = element.scrollHeight - element.clientHeight;
		if (!cards || end <= 0) throw new Error("Backlog must overflow vertically");
		const bounces = (position: number, deltaY: number) => {
			element.scrollTop = position;
			element.dispatchEvent(new WheelEvent("wheel", { deltaY, bubbles: true, cancelable: true }));
			return cards.getAnimations().some(({ effect }) => effect instanceof KeyframeEffect &&
				effect.getKeyframes().some(({ transform }) => transform && transform !== "none"));
		};
		const result = { top: bounces(0, -100), bottom: bounces(end, 100) };
		element.scrollTop = 0;
		return result;
	});
	expect(motionAtEdges).toEqual({ top: false, bottom: false });
	await expect(column).toHaveCSS("overscroll-behavior-y", "none");
	await column.hover();
	await page.mouse.wheel(0, 120);
	await expect.poll(() => column.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
});
