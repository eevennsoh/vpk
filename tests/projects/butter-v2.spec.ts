import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

const BUTTER_CARD_NAME = /\. ([A-Z][A-Z0-9]*-\d+)\./u;

type GrabWindow = Window & {
	__REACT_GRAB__?: {
		activate(): void;
		getState(): { targetElement: Element | null };
	};
};

test("VPK Grab targets a card inside the Full Butter frame", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace and Grab.");
	test.setTimeout(90_000);

	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const iframe = 'iframe[title="Full Butter"]';
	const card = page.frameLocator(iframe).getByRole("button", { name: BUTTER_CARD_NAME }).first();
	await expect(card).toBeVisible({ timeout: 30_000 });
	const cardLabel = await card.getAttribute("aria-label");
	assert.ok(cardLabel);
	await page.waitForFunction(() => Boolean((window as GrabWindow).__REACT_GRAB__), undefined, { timeout: 20_000 });

	await page.evaluate(() => (window as GrabWindow).__REACT_GRAB__?.activate());
	await card.hover({ force: true });
	await expect.poll(() => page.evaluate(({ selector, expectedLabel }) => {
		const target = (window as GrabWindow).__REACT_GRAB__?.getState().targetElement;
		const frame = document.querySelector<HTMLIFrameElement>(selector);
		return target?.ownerDocument === frame?.contentDocument && Boolean(target?.closest(`[aria-label="${CSS.escape(expectedLabel)}"]`));
	}, { selector: iframe, expectedLabel: cardLabel })).toBe(true);
});

test("Full Butter switches views and opens a work item inside VPK", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.goto(appUrl("/butter-v2"));
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.getByRole("tab", { name: "Board", exact: true });
	const list = workspace.getByRole("tab", { name: "List", exact: true });
	await expect(board).toHaveAttribute("aria-selected", "true", { timeout: 30_000 });
	const cardLabel = await workspace.getByRole("button", { name: BUTTER_CARD_NAME }).first().getAttribute("aria-label");
	const item = cardLabel?.match(BUTTER_CARD_NAME)?.[1];
	assert.ok(item);
	await list.click();
	await expect(list).toHaveAttribute("aria-selected", "true");
	await expect(page).toHaveURL(appUrl("/butter-v2"));

	const itemUrl = appUrl(`/butter-v2?item=${encodeURIComponent(item)}`);
	await page.goto(itemUrl);
	await expect(workspace.getByRole("region", { name: `Work item ${item}`, exact: true })).toBeVisible({ timeout: 30_000 });
	await expect(page).toHaveURL(itemUrl);
});

test("Full Butter reveals the pull request status color on card hover", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.getByRole("tab", { name: "Board", exact: true });
	const card = workspace.getByRole("button", { name: /\. R1S-14\./u });
	const cardRegion = workspace.locator("[data-agent-filter-card]").filter({ has: card });
	const pullRequest = cardRegion.getByRole("button", { name: "Pull request: Merged", exact: true });
	const glyph = pullRequest.locator("svg");

	await expect(glyph).toBeVisible({ timeout: 30_000 });
	await board.hover();
	const { restingColor, mergedColor } = await glyph.evaluate((element) => {
		const sample = document.createElement("span");
		element.after(sample);
		sample.style.color = "var(--ds-icon-subtle)";
		const restingColor = getComputedStyle(sample).color;
		sample.style.color = "var(--ds-icon-accent-purple)";
		const mergedColor = getComputedStyle(sample).color;
		sample.remove();
		return { restingColor, mergedColor };
	});
	await expect(glyph).toHaveCSS("color", restingColor);

	await card.hover();
	await expect(glyph).toHaveCSS("color", mergedColor);

	await board.hover();
	await expect(glyph).toHaveCSS("color", restingColor);
});

test("the gallery Filter keeps its search divider through theme changes", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.emulateMedia({ colorScheme: "light" });
	await page.goto(appUrl("/butter-v2"));
	const iframe = 'iframe[title="Full Butter"]';
	const frameSource = await page.locator(iframe).getAttribute("src");
	test.skip(frameSource !== "/prototypes/butter/teamwork/jira/full-butter", "Requires the gallery build.");
	const workspace = page.frameLocator(iframe);
	const account = workspace.getByRole("button", { name: "Account", exact: true });
	const filter = workspace.getByRole("button", { name: "Filter", exact: true });
	const divider = workspace.locator('[data-component="FilterFieldSearchB4"]').filter({
		has: workspace.getByPlaceholder("Search filters", { exact: true }),
	});

	for (const [mode, label] of [["light", "Light theme"], ["dark", "Dark theme"]]) {
		await account.click({ timeout: 30_000 });
		await workspace.getByText(label, { exact: true }).click();
		await expect(workspace.locator("html")).toHaveAttribute("data-color-mode", mode);
		await filter.click();
		await expect(divider).toHaveCSS("border-bottom-width", "1px");
		await expect(divider).toHaveCSS("border-bottom-style", "solid");
		await workspace.getByPlaceholder("Search filters", { exact: true }).press("Escape");
		await expect(divider).toBeHidden();
	}
});

test("Butter v2 gives the summary back its space and exposes editing on hover or focus", async ({ page }) => {
	await page.goto(appUrl("/preview/projects/butter-v2"));
	const row = page.getByRole("row").filter({ hasText: "DEMO-101" });
	const summary = row.getByRole("button", { name: /^Edit summary for DEMO-101/u });
	const edit = row.getByRole("button", { name: "Edit work item name for DEMO-101" });
	const summaryWidth = () => summary.evaluate((element) => element.getBoundingClientRect().width);

	await expect(summary).toBeVisible();
	await expect(edit).toBeHidden();
	const restingWidth = await summaryWidth();

	await summary.hover();
	await expect(edit).toBeVisible();
	await expect.poll(summaryWidth).toBeLessThan(restingWidth);

	await page.getByRole("heading", { name: "List summary" }).hover();
	await expect(edit).toBeHidden();
	await expect.poll(summaryWidth).toBeCloseTo(restingWidth);

	await summary.focus();
	await page.keyboard.press("Tab");
	await expect(edit).toBeFocused();
	await page.keyboard.press("Enter");
	const editor = row.getByRole("textbox", { name: "Summary for DEMO-101" });
	await expect(editor).toBeFocused();
	await editor.fill("Keep the payment draft available");
	await editor.press("Enter");
	await expect(summary).toHaveText("Keep the payment draft available");
});
