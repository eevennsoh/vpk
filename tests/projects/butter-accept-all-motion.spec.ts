import { expect, test } from "@playwright/test";
import { appUrl } from "@/tests/helpers/origin";

test("Accept all reveals the work-item fields in suggestion-list order", async ({ page }) => {
	test.setTimeout(45_000);
	await page.setViewportSize({ width: 1800, height: 1100 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Select AI suggestions", exact: true }).click();
	await page.getByRole("button", { name: "Review suggestions", exact: true }).click();
	const panel = page.getByRole("dialog", { name: /^Work item suggestions/ });
	const list = panel.getByRole("list", { name: "Suggestions" });
	await expect(list).toBeVisible();
	const order = await list.locator("[data-suggestion-field]").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-suggestion-field")));
	expect(order).toEqual(["description", "assignee", "dueDate", "parent", "labels"]);
	await page.mouse.move(0, 0);
	const observations = page.evaluate(() => new Promise<{ started: Record<string, number>; landed: Record<string, number> }>((resolve) => {
		const fields = ["assignee", "dueDate", "parent", "labels"];
		const started: Record<string, number> = {};
		const landed: Record<string, number> = {};
		const deadline = performance.now() + 8000;
		const sample = (now: number) => {
			for (const field of fields) {
				const row = document.querySelector<HTMLElement>(`[data-field-id="${field}"]`);
				const word = row?.querySelector<HTMLElement>("[data-suggestion-rainbow-word]");
				if (word && Number(getComputedStyle(word).opacity) > 0.05) started[field] ??= now;
				const control = row?.querySelector<HTMLElement>("[data-project-butter-field-control]");
				const tag = control?.querySelector<HTMLElement>('[data-slot="tag"]');
				if ((field === "parent" || field === "labels") && row?.dataset.fieldFilled === "true" && tag
					&& Number(getComputedStyle(control!).opacity) > 0.05 && Number(getComputedStyle(tag).opacity) > 0.05) landed[field] ??= now;
			}
			if ((fields.every((field) => started[field] !== undefined) && landed.parent !== undefined && landed.labels !== undefined) || now >= deadline) resolve({ started, landed });
			else requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
	}));
	await panel.getByRole("button", { name: "Accept all", exact: true }).click();
	const { started, landed } = await observations;
	for (const [before, after] of [["assignee", "dueDate"], ["dueDate", "parent"], ["parent", "labels"]] as const) {
		expect(started[before], `${before} starts before ${after}`).toBeLessThan(started[after]);
	}
	expect(landed.parent, "the parent tag lands before the labels").toBeLessThan(landed.labels);
});

test("Accept all follows newly suggested fields at the top of the list", async ({ page }) => {
	test.setTimeout(45_000);
	await page.setViewportSize({ width: 1800, height: 1100 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Select AI suggestions", exact: true }).click();
	await page.getByRole("button", { name: "Review suggestions", exact: true }).click();
	const panel = page.getByRole("dialog", { name: /^Work item suggestions/ });
	const list = panel.getByRole("list", { name: "Suggestions" });
	await expect(list).toBeVisible();
	await panel.getByRole("button", { name: "Check for new suggestions", exact: true }).click();
	await expect(list.locator('[data-suggestion-field="components"]')).toBeVisible({ timeout: 12_000 });
	await expect(list.locator('[data-suggestion-field="fixVersion"]')).toBeVisible();
	const order = await list.locator("[data-suggestion-field]").evaluateAll((cards) => cards.map((card) => card.getAttribute("data-suggestion-field")));
	expect(order.slice(0, 3)).toEqual(["components", "fixVersion", "description"]);
	await page.mouse.move(0, 0);
	const observations = page.evaluate(() => new Promise<Record<string, number>>((resolve) => {
		const fields = ["components", "fixVersion", "description", "assignee"];
		const started: Record<string, number> = {};
		const deadline = performance.now() + 8000;
		const sample = (now: number) => {
			for (const field of fields) {
				const selector = field === "description" ? "[data-description-reveal] [data-description-word]" : `[data-field-id="${field}"] [data-suggestion-rainbow-word]`;
				const word = document.querySelector<HTMLElement>(selector);
				if (word && Number(getComputedStyle(word).opacity) > 0.05) started[field] ??= now;
			}
			if (fields.every((field) => started[field] !== undefined) || now >= deadline) resolve(started);
			else requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
	}));
	await panel.getByRole("button", { name: "Accept all", exact: true }).click();
	const started = await observations;
	for (const [before, after] of [["components", "fixVersion"], ["fixVersion", "description"], ["description", "assignee"]] as const) {
		expect(started[before], `${before} starts before ${after}`).toBeLessThan(started[after]);
	}
});

test("Accept all applies the floating suggestions immediately with reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Select AI suggestions", exact: true }).click();
	await page.getByRole("button", { name: "Review suggestions", exact: true }).click();
	const panel = page.getByRole("dialog", { name: /^Work item suggestions/ });
	await panel.getByRole("button", { name: "Accept all", exact: true }).click();
	for (const field of ["assignee", "dueDate", "parent", "labels"]) {
		await expect(page.locator(`[data-field-id="${field}"]`)).toHaveAttribute("data-field-filled", "true");
	}
	await expect(page.getByRole("textbox", { name: "Work item description" })).toContainText("Help merchants adopt Payments SDK v2");
	await expect(page.locator("[data-suggestion-text-reveal], [data-description-reveal]")).toHaveCount(0);
});

test("Undo cancels the remaining staggered reveals", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Select AI suggestions", exact: true }).click();
	await page.getByRole("button", { name: "Review suggestions", exact: true }).click();
	const panel = page.getByRole("dialog", { name: /^Work item suggestions/ });
	await panel.getByRole("button", { name: "Accept all", exact: true }).click();
	await page.getByRole("button", { name: "Undo accepting 5 suggestions", exact: true }).click();
	await expect(page.locator('[data-field-id="parent"]')).toHaveAttribute("data-field-filled", "false");
	await expect(page.locator('[data-field-id="labels"]')).toHaveAttribute("data-field-filled", "false");
	await expect(page.getByRole("textbox", { name: "Work item description" })).toHaveText("");
	await expect(page.locator('[data-field-id] [data-suggestion-text-reveal], [data-description-reveal]')).toHaveCount(0);
	const staleReveal = await page.evaluate(() => new Promise<boolean>((resolve) => {
		const deadline = performance.now() + 2500;
		let seen = false;
		const sample = (now: number) => {
			seen ||= document.querySelector('[data-field-id] [data-suggestion-text-reveal], [data-description-reveal]') !== null;
			if (now >= deadline) resolve(seen);
			else requestAnimationFrame(sample);
		};
		requestAnimationFrame(sample);
	}));
	expect(staleReveal).toBe(false);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Accept all applies suggestions without the cards flying away (${reducedMotion})`, async ({ page }) => {
		test.setTimeout(45_000);
		await page.emulateMedia({ reducedMotion });
		await page.goto(appUrl("/butter"));
		await page.locator('[data-issue-key="PAY-999"][data-board-column-title] [data-slot="jira-issue-card"]').click();
		const item = page.getByRole("dialog", { name: "Project butter" });
		await item.getByRole("button", { name: /suggestions$/ }).click();
		const card = page.locator("[data-top-card]");
		await expect(card).toBeVisible();
		await page.mouse.move(0, 0);
		await page.waitForTimeout(700);
		await card.evaluate((element) => {
			const initial = element.getBoundingClientRect().x;
			const started = performance.now();
			let furthest = 0;
			function sample(now: number) {
				if (element.isConnected) furthest = Math.max(furthest, Math.abs(element.getBoundingClientRect().x - initial));
				if (now - started < 600) requestAnimationFrame(sample);
				else document.documentElement.dataset.acceptAllCardTravel = String(furthest);
			}
			requestAnimationFrame(sample);
		});
		await page.getByRole("button", { name: "Accept all" }).click();
		await expect.poll(() => page.locator("html").getAttribute("data-accept-all-card-travel")).not.toBeNull();
		const travel = Number(await page.locator("html").getAttribute("data-accept-all-card-travel"));
		expect(travel).toBeLessThan(20);
		await expect(item.getByRole("textbox", { name: "Work item description" })).toContainText("guided quickstart", { timeout: 12_000 });
		await expect(item.getByRole("button", { name: "Change due date" })).toContainText("Dec 15, 2026", { timeout: 12_000 });
		await expect(item.getByRole("button", { name: /Venn updated description/ })).toBeVisible();
		await page.getByRole("button", { name: "Undo accepting 5 suggestions" }).click();
		await expect(item.getByRole("textbox", { name: "Work item description" })).not.toContainText("guided quickstart");
	});
}
