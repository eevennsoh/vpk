import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test("Butter v2 shows offline status without sample content", async ({ page }) => {
	const url = appUrl("/butter-v2");
	await page.route(url, (route) => route.continue({
		headers: { ...route.request().headers(), "x-forwarded-host": "example.test" },
	}));

	await page.goto(url);
	await expect(page.getByRole("heading", { name: "Project Butter v2", exact: true })).toBeVisible();
	await expect(page.locator('iframe[title="Full Butter"]')).toHaveCount(0);
	await expect(page.getByRole("heading", { name: "List summary", exact: true })).toHaveCount(0);
	await expect(page.getByText("DEMO-101", { exact: true })).toHaveCount(0);
	await expect(page.getByText("The local Full Butter workspace is offline.", { exact: true })).toBeVisible();
	await expect(page.getByRole("button", { name: "Start preview", exact: true })).toHaveCount(0);
});

test("the Butter v2 launcher refuses requests from another origin", async ({ request }) => {
	const response = await request.post(appUrl("/api/butter-v2/preview"), {
		headers: { origin: "https://example.test", "sec-fetch-site": "cross-site" },
		ignoreHTTPSErrors: true,
	});
	expect([403, 404]).toContain(response.status());
});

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

test("the Butter v2 catalog preserves the work item and role in Fullscreen", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	const query = "?item=R1S-14&role=member";
	await page.goto(appUrl(`/components/projects/butter-v2${query}`), { waitUntil: "domcontentloaded" });
	const workItem = page.frameLocator('iframe[title="Full Butter"]').getByRole("region", { name: "Work item R1S-14", exact: true });
	await expect(workItem).toBeVisible({ timeout: 30_000 });

	await page.getByLabel("Open butter-v2 preview fullscreen", { exact: true }).press("Enter");
	await expect(page).toHaveURL(appUrl(`/butter-v2${query}`));
	await expect(workItem).toBeVisible({ timeout: 30_000 });
});
