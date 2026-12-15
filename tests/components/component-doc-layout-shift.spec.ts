import { expect, test } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

test("Accordion documentation returns to the Projects catalog", { tag: "@smoke" }, async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 720 });
	await page.goto(appUrl("/components/ui/accordion"));
	await expect(page).toHaveURL(appUrl("/components/ui/accordion"));
	await expect(page.getByRole("heading", { name: "Accordion", exact: true, level: 1 })).toBeVisible();
	await expect(page.getByRole("heading", { name: "Import", exact: true })).toBeVisible();

	const breadcrumb = page.getByRole("navigation", { name: "Catalog breadcrumb", exact: true });
	await expect(breadcrumb).toHaveCount(1);
	const components = breadcrumb.getByRole("link", { name: "Components", exact: true });
	await expect(components).toHaveCount(1);
	await expect(components).toHaveAttribute("href", "/");
	await components.click();

	await expect(page).toHaveURL(appUrl("/"));
	await expect(page.locator("#home-category-tab-projects")).toHaveAttribute("aria-selected", "true");
});

// Measured on the production export: every doc page has a 0.0024 shift from the site header, and
// demos settling inside their own preview frame add up to about 0.02. Editor Palette scored 0.61
// when its late demo pushed the sections below it down. 0.05 sits between the two, at half of
// Google's 0.1 limit for "good" CLS.
const MAX_LAYOUT_SHIFT = 0.05;

type ShiftWindow = Window & { docLayoutShifts: number[]; docLayoutShiftObserver: PerformanceObserver };

test("a component doc page does not jump when its preview demo loads", { tag: "@smoke" }, async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.addInitScript(() => {
		const shifts: number[] = [];
		const record = (entries: PerformanceEntryList) => {
			for (const entry of entries as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
				if (!entry.hadRecentInput) shifts.push(entry.value);
			}
		};
		const observer = new PerformanceObserver((list) => record(list.getEntries()));
		observer.observe({ type: "layout-shift", buffered: true });
		Object.assign(window, { docLayoutShifts: shifts, docLayoutShiftObserver: observer });
	});
	// Editor Palette has a tall demo that arrives after the page paints.
	await page.goto(appUrl("/components/blocks/editor-palette"));
	await expect(page.locator("#preview .rich-text-command-menu").first()).toBeVisible({ timeout: 15_000 });
	await expect(page.locator("[data-doc-preview-pending]")).toHaveCount(0);
	await expect(page.locator("#installation")).toBeVisible();
	const total = await page.evaluate(() => new Promise<number>((resolve) => {
		// Two frames let the demo's own layout land, then takeRecords() flushes entries not yet delivered.
		requestAnimationFrame(() => requestAnimationFrame(() => {
			const target = window as unknown as ShiftWindow;
			for (const entry of target.docLayoutShiftObserver.takeRecords() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) {
				if (!entry.hadRecentInput) target.docLayoutShifts.push(entry.value);
			}
			resolve(target.docLayoutShifts.reduce((sum, value) => sum + value, 0));
		}));
	}));
	expect(total).toBeLessThan(MAX_LAYOUT_SHIFT);
	// Once the demo has rendered, the hold rule is gone, so its :has() selectors cost nothing while the demo runs.
	// (Text locators skip <style> contents, so this reads textContent directly.)
	await expect.poll(() => page.evaluate(() => [...document.querySelectorAll("style")]
		.filter((style) => style.textContent?.includes("doc-preview-hold-release")).length)).toBe(0);
});
