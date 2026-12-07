import { expect, test } from "@playwright/test";
import { appUrl } from "@/tests/helpers/origin";

for (const { route, cardButton, workingButton, nextStatus } of [
	{ route: "/butter-motion", cardButton: "Select Card", workingButton: "1 agent", nextStatus: "Ready for review" },
	{ route: "/butter-v1", cardButton: "Select Board (Card)", workingButton: "1 agent (Owner)", nextStatus: "Ready for review" },
	{ route: "/components/blocks/jira-issue#project-butter", cardButton: undefined, workingButton: "1 agent as owner", nextStatus: "Needs input" },
] as const) {
	test(`${route} blurs the outgoing and incoming card status`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(appUrl(route));
		if (cardButton) {
			await page.getByRole("button", { name: cardButton, exact: true }).click();
		}
		const playground = page.getByRole("region", { name: "Project butter playground" });
		const controls = cardButton ? page : playground;
		const row = playground.locator('[data-jira-issue-agent-row-handle]');
		await controls.getByRole("button", { name: workingButton, exact: true }).click();
		await expect(row.getByText("Working", { exact: true })).toBeVisible();

		const waitForBlur = (text: string) => page.waitForFunction((label) => {
			const spans = document.querySelectorAll('[data-project-butter-demo] [data-jira-issue-agent-row-handle] span');
			return Array.from(spans).some((span) => {
				if (!span.textContent?.startsWith(label)) return false;
				const { filter } = getComputedStyle(span);
				return filter.startsWith("blur(") && Number.parseFloat(filter.slice(5)) > 0.1;
			});
		}, text, { timeout: 4000 });

		await Promise.all([
			waitForBlur("Working"),
			controls.getByRole("button", { name: nextStatus, exact: true }).click(),
		]);
		await waitForBlur(nextStatus);
		await expect(row.getByText(nextStatus, { exact: true })).toBeVisible();
		await expect(row.getByText("Working", { exact: true })).toHaveCount(0);
	});
}

for (const { route, cardButton, agentStates } of [
	{
		route: "/butter-v1",
		cardButton: "Select Board (Card)",
		agentStates: [
			{ label: "1 agent (Owner)", glowColor: "217, 119, 87" },
			{ label: "1-n agents (Owner)", glowColor: "var(--color-icon)" },
			{ label: "1-n agent (Viewer)", glowColor: "var(--color-icon)" },
			{ label: "1-n agents (Owner + Viewer)", glowColor: "var(--color-icon)" },
		],
	},
	{
		route: "/butter-motion",
		cardButton: "Select Card",
		agentStates: [
			{ label: "1 agent", glowColor: "217, 119, 87" },
			{ label: "1-n agents", glowColor: "var(--color-icon)" },
		],
	},
] as const) {
	test(`${route} card presets play the agent assignment glow`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(appUrl(route));
		await page.getByRole("button", { name: cardButton, exact: true }).click();
		const playground = page.getByRole("region", { name: "Project butter playground" });
		const halo = playground.locator('[data-jira-linking-glow-halo]');
		const backdrop = playground.locator('[data-jira-linking-glow-backdrop]');
		await expect(halo).toHaveCount(0);
		for (const { label, glowColor } of agentStates) {
			await page.getByRole("button", { name: label, exact: true }).click();
			await expect(halo).toHaveCount(1);
			await expect(backdrop).toHaveAttribute("data-jira-linking-glow-direction", "bottom-to-top");
			expect(await halo.evaluate((element) => (element as HTMLElement).style.boxShadow)).toContain(glowColor);
			await expect(halo).toHaveCount(0);
			await expect(backdrop).toHaveCount(0);
		}
		await page.getByRole("button", { name: "Idle", exact: true }).click();
		await expect(halo).toHaveCount(0);
	});

	test(`${route} card presets skip the glow for reduced motion`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(appUrl(route));
		await page.getByRole("button", { name: cardButton, exact: true }).click();
		const playground = page.getByRole("region", { name: "Project butter playground" });
		for (const { label } of agentStates) {
			await page.getByRole("button", { name: label, exact: true }).click();
			await expect(playground.locator('[data-slot="jira-issue-agent-row"]')).toBeVisible();
			await expect(playground.locator('[data-jira-linking-glow-halo], [data-jira-linking-glow-backdrop]')).toHaveCount(0);
		}
	});
}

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
	await controls.getByRole("button", { name: "Ready for review", exact: true }).click();
	const label = chin.locator('[data-agent-session-lifecycle-label]');
	await expect(label).toHaveText(/^Ready for review/);
	await expect(label).toHaveCSS("filter", "none");
	await controls.getByRole("button", { name: "Idle", exact: true }).click();
	await expect(chin).toHaveCSS("height", "0px");
	await expect(chin.locator('[data-slot="jira-issue-agent-invocation-actual"]')).toHaveAttribute("inert", "");
});

test("the column drop zone covers work items underneath it", async ({ page }) => {
	await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
	await page.setViewportSize({ width: 1440, height: 760 });
	await page.goto(appUrl("/butter-motion"));
	await page.getByRole("button", { name: "Close gallery" }).click();
	const source = page.locator('[data-agent-session-column] [data-testid^="agent-session-row-"]').first();
	const column = page.locator('[data-jira-kanban-column="To do"]');
	const footer = await column.getByRole("button", { name: "Create in To do" }).boundingBox();
	const session = await source.boundingBox();
	if (!footer || !session) throw new Error("Expected a visible session and column footer");
	const x = session.x + session.width / 2;
	const y = session.y + session.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 20, y + 20, { steps: 5 });
	await page.mouse.move(footer.x + footer.width / 2, footer.y + footer.height / 2, { steps: 8 });
	const dropZone = column.getByRole("button", { name: "Drop to create work item in To do, selected drop target" });
	await expect.poll(async () => (await dropZone.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(64);

	const list = column.getByRole("region", { name: "To do work items" });
	const zone = await dropZone.boundingBox();
	const listBox = await list.boundingBox();
	if (!zone || !listBox) throw new Error("Expected to measure the drop zone and the work item list");
	const clip = { x: Math.ceil(zone.x + 12), y: Math.ceil(zone.y + 10), width: 60, height: 4 };
	expect(listBox.y + listBox.height).toBeGreaterThan(clip.y + clip.height);
	const overWorkItems = await page.screenshot({ clip });
	await list.evaluate((element) => { element.style.visibility = "hidden"; });
	const overEmptyColumn = await page.screenshot({ clip });
	expect(overWorkItems.equals(overEmptyColumn)).toBe(true);
});
