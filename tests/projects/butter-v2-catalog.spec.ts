import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test("the Butter v2 catalog shows the Full Butter workspace inline and fullscreen", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	const frameSelector = 'iframe[title="Full Butter"]';
	const frame = page.locator(frameSelector);
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	await expect(frame).toBeVisible({ timeout: 30_000 });
	const workspaceSrc = await frame.getAttribute("src");
	assert.ok(workspaceSrc);

	await page.addInitScript(() => {
		const observer = new MutationObserver(() => {
			const workspace = document.querySelector('iframe[title="Full Butter"]');
			if (!workspace) return;
			workspace.setAttribute("data-react-grab-same-origin-frame", "");
			observer.disconnect();
		});
		observer.observe(document, { childList: true, subtree: true });
	});
	const hydrationWarnings: string[] = [];
	page.on("console", (message) => {
		if (message.type() === "error" && message.text().includes("data-react-grab-same-origin-frame")) {
			hydrationWarnings.push(message.text());
		}
	});

	await page.goto(appUrl("/preview/projects/butter-v2?embedded=1"), { waitUntil: "load" });
	await expect(frame).toHaveAttribute("src", workspaceSrc);
	await expect(frame).toHaveAttribute("data-react-grab-same-origin-frame", "");
	const board = page.frameLocator(frameSelector).getByRole("tab", { name: "Board", exact: true });
	await expect(board).toHaveAttribute("aria-selected", "true", { timeout: 30_000 });

	await page.goto(appUrl("/components/projects/butter-v2"), { waitUntil: "domcontentloaded" });
	const catalogPreview = page.locator("#preview");
	await expect(catalogPreview.locator(frameSelector)).toHaveAttribute("src", workspaceSrc);
	await expect(board).toHaveAttribute("aria-selected", "true", { timeout: 30_000 });

	await catalogPreview.getByLabel("Open butter-v2 preview fullscreen", { exact: true }).click();
	await expect(page).toHaveURL(appUrl("/butter-v2"));
	await expect(board).toHaveAttribute("aria-selected", "true", { timeout: 30_000 });
	expect(hydrationWarnings).toEqual([]);
});
