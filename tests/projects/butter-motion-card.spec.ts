import { expect, test } from "@playwright/test";
import { appUrl } from "@/tests/helpers/origin";

test("Card smoothly closes its agent row when returning to Idle", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Select Card", exact: true }).click();
	await page.getByRole("button", { name: "1 agent", exact: true }).click();
	const chin = page.getByRole("region", { name: "Project butter playground" }).locator('[data-slot="jira-issue-agent-invocation-chin"]');
	await expect.poll(() => chin.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(39);
	const exit = await page.evaluate(async () => {
		const chin = document.querySelector('[aria-label="Project butter playground"] [data-slot="jira-issue-agent-invocation-chin"]');
		const actual = chin?.querySelector('[data-slot="jira-issue-agent-invocation-actual"]');
		const idle = Array.from(document.querySelectorAll("button")).find((button) => button.textContent?.trim() === "Idle");
		if (!chin || !idle) throw new Error("Card controls or agent row are missing");
		const heights: number[] = [];
		const start = performance.now();
		idle.click();
		await new Promise<void>((resolve) => {
			const sample = (now: number) => {
				heights.push(chin.getBoundingClientRect().height);
				if (now - start < 450) requestAnimationFrame(sample);
				else resolve();
			};
			requestAnimationFrame(sample);
		});
		return { heights, hidden: actual?.getAttribute("aria-hidden"), inert: actual?.hasAttribute("inert") };
	});
	expect(exit.heights[0]).toBeGreaterThan(20);
	expect(exit.heights.some((height) => height > 2 && height < 38)).toBe(true);
	expect(exit.heights.at(-1)).toBeLessThan(1);
	expect(exit.hidden).toBe("true");
	expect(exit.inert).toBe(true);

	await page.getByRole("button", { name: "1 agent", exact: true }).click();
	await expect.poll(() => chin.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(39);
	const interrupted = await page.evaluate(async () => {
		const chin = document.querySelector('[aria-label="Project butter playground"] [data-slot="jira-issue-agent-invocation-chin"]');
		const buttons = Array.from(document.querySelectorAll("button"));
		const idle = buttons.find((button) => button.textContent?.trim() === "Idle");
		const agent = buttons.find((button) => button.textContent?.trim() === "1 agent");
		if (!chin || !idle || !agent) throw new Error("Card controls or agent row are missing");
		idle.click();
		const before = await new Promise<number>((resolve, reject) => {
			const start = performance.now();
			const sample = (now: number) => {
				const height = chin.getBoundingClientRect().height;
				if (height > 5 && height < 35) resolve(height);
				else if (now - start > 500) reject(new Error("Closing animation did not reach an intermediate height"));
				else requestAnimationFrame(sample);
			};
			requestAnimationFrame(sample);
		});
		agent.click();
		const after = await new Promise<number>((resolve) => requestAnimationFrame(() => resolve(chin.getBoundingClientRect().height)));
		return { before, after };
	});
	expect(interrupted.after).toBeGreaterThan(2);
	expect(Math.abs(interrupted.after - interrupted.before)).toBeLessThan(20);
	await expect.poll(() => chin.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(39);
});

test("Card exposes five presets and respects reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Select Card", exact: true }).click();
	const controls = page.locator('[aria-label="Board card state"]:visible');
	await expect(controls.getByRole("button")).toHaveText(["Idle", "1 agent", "1-n agents", "Ready for review", "Complete"]);
	const chin = page.getByRole("region", { name: "Project butter playground" }).locator('[data-slot="jira-issue-agent-invocation-chin"]');
	await controls.getByRole("button", { name: "1 agent", exact: true }).click();
	await expect(chin).toHaveCSS("height", "40px");
	await controls.getByRole("button", { name: "Idle", exact: true }).click();
	await expect(chin).toHaveCSS("height", "0px");
	await expect(chin.locator('[data-slot="jira-issue-agent-invocation-actual"]')).toHaveAttribute("inert", "");
});
