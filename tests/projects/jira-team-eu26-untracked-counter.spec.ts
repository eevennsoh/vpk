import { expect, test, type Page } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

const JIRA_TEAM_EU26_URL = appUrl("/jira-team-eu26");

async function getUntrackedSessionCount(page: Page): Promise<number> {
	const label = await page.getByLabel(/^Unlink sessions,/u).getAttribute("aria-label");
	const count = Number(label?.match(/\d+/u)?.[0]);
	expect(Number.isFinite(count)).toBe(true);
	return count;
}

test("clearing an empty session filter rolls the count in the rebuilt header", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.clock.install();
	await page.goto(JIRA_TEAM_EU26_URL, { waitUntil: "domcontentloaded" });
	await expect(page.getByRole("heading", { name: "Jira Design" })).toBeVisible({ timeout: 15_000 });
	const filter = page.getByRole("button", { name: /^Needs input:/u });
	await expect(filter).toBeVisible();
	const now = await page.evaluate(() => Date.now());
	await page.clock.pauseAt(new Date(now + 100));
	await filter.dispatchEvent("click");
	await expect(page.getByRole("region", { name: "Unlink sessions, 0 sessions" })).toBeVisible();

	await page.clock.resume();
	const rolled = await filter.evaluate(async (button) => {
		const column = document.querySelector('[data-agent-session-column="Unlink sessions"]');
		if (!(button instanceof HTMLButtonElement) || !column) throw new Error("Session filter controls are missing");
		const began = performance.now();
		button.click();
		do {
			await new Promise<number>((resolve) => requestAnimationFrame(resolve));
			const glyphs = column.querySelectorAll<HTMLElement>('[data-agent-session-column-header] span[aria-label] span[aria-hidden="true"]');
			for (const glyph of glyphs) {
				const y = Math.abs(new DOMMatrix(getComputedStyle(glyph).transform).m42);
				if (y > 1 && y < glyph.offsetHeight) return true;
			}
		} while (performance.now() - began < 600);
		return false;
	});

	await expect.poll(() => getUntrackedSessionCount(page)).toBeGreaterThan(0);
	expect(rolled).toBe(true);
});

test("the collapsed local session icon yields to a rising count and returns when syncing pauses", async ({ page }) => {
	await page.goto(JIRA_TEAM_EU26_URL, { waitUntil: "domcontentloaded" });
	await expect(page.getByRole("heading", { name: "Jira Design" })).toBeVisible();
	// 5c96e6a9f opens the column expanded; collapse it to show the compact counter, then
	// move focus out of the column so focus does not pause the session sync.
	await page.getByRole("button", { name: "Collapse Unlink sessions column" }).click();
	await expect(page.getByRole("button", { name: "Expand Unlink sessions column" })).toBeVisible();
	await page.getByRole("heading", { name: "Jira Design" }).click();
	const count = page.locator("[data-agent-session-column-count]");
	const number = count.locator("[data-agent-session-column-number]");
	const icon = count.locator("[data-agent-session-column-local-icon]");
	await page.locator("[data-agent-session-column]").hover();
	const initialPausedCount = await getUntrackedSessionCount(page);
	await expect(count).toHaveAttribute("data-agent-session-column-counter-state", "local", { timeout: 6_000 });
	await expect(icon).toHaveCSS("opacity", "1");
	await expect(number).toHaveCSS("opacity", "0");
	expect(await getUntrackedSessionCount(page)).toBe(initialPausedCount);

	await page.getByRole("heading", { name: "Jira Design" }).hover();
	const beforeSync = await getUntrackedSessionCount(page);
	await expect.poll(() => getUntrackedSessionCount(page), { timeout: 5_000 }).toBeGreaterThan(beforeSync);
	await expect(count).toHaveAttribute("data-agent-session-column-counter-state", "count");
	await expect(number).toHaveCSS("opacity", "1");
	await expect(icon).toHaveCSS("opacity", "0");

	await page.locator("[data-agent-session-column]").hover();
	const pausedCount = await getUntrackedSessionCount(page);
	await expect(count).toHaveAttribute("data-agent-session-column-counter-state", "local", { timeout: 6_000 });
	await expect(icon).toHaveCSS("opacity", "1");
	await expect(number).toHaveCSS("opacity", "0");
	expect(await getUntrackedSessionCount(page)).toBe(pausedCount);
});

test("the collapsed counter returns to the monitor three times while new sessions sync", async ({ page }) => {
	test.setTimeout(120_000);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.clock.install();
	await page.goto(JIRA_TEAM_EU26_URL, { waitUntil: "domcontentloaded" });
	await expect(page.getByRole("heading", { name: "Jira Design" })).toBeVisible({ timeout: 15_000 });
	const initialCount = await getUntrackedSessionCount(page);
	const browserNow = await page.evaluate(() => Date.now());
	await page.clock.pauseAt(new Date(browserNow + 1_000));
	// 5c96e6a9f opens the column expanded; collapse it to show the compact counter, then
	// move focus out of the column so focus does not pause the session sync.
	await page.getByRole("button", { name: "Collapse Unlink sessions column" }).click();
	await expect(page.getByRole("button", { name: "Expand Unlink sessions column" })).toBeVisible();
	await page.getByRole("heading", { name: "Jira Design" }).click();
	await page.getByRole("heading", { name: "Jira Design" }).hover();
	const count = page.locator("[data-agent-session-column-count]");
	const number = count.locator("[data-agent-session-column-number]");
	const icon = count.locator("[data-agent-session-column-local-icon]");

	for (const added of [8, 16, 24]) {
		const milestoneCount = initialCount + added;
		for (let step = 0; step < 80 && await getUntrackedSessionCount(page) < milestoneCount; step += 1) {
			await page.clock.runFor(1_000);
		}
		expect(await getUntrackedSessionCount(page)).toBe(milestoneCount);
		await expect(count).toHaveAttribute("data-agent-session-column-counter-state", "count");

		await page.clock.runFor(4_300);
		await expect(count).toHaveAttribute("data-agent-session-column-counter-state", "local");
		await page.clock.resume();
		await expect(count).toHaveCSS("opacity", "1");
		await expect(icon).toHaveCSS("opacity", "1");
		await expect(number).toHaveCSS("opacity", "0");
		const resumedAt = await page.evaluate(() => Date.now());
		await page.clock.pauseAt(new Date(resumedAt + 1_000));
		for (let step = 0; step < 20 && await getUntrackedSessionCount(page) === milestoneCount; step += 1) {
			await page.clock.runFor(1_000);
		}
		expect(await getUntrackedSessionCount(page)).toBeGreaterThan(milestoneCount);
	}
});
