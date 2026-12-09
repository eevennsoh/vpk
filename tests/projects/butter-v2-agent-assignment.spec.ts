import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test("Full Butter keeps a newly assigned List agent Working in List and Board", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.clock.install();
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 25_000 });
	const row = workspace.getByRole("row", { name: /\bR1S-2\b/u });
	await row.getByRole("button", { name: "Add agent to R1S-2", exact: true }).press("Enter");
	await workspace.getByRole("button", { name: /Claude.*\(Recommended\)/u }).click();
	const cell = row.locator('[data-component="ListReferenceAgentCell"]');
	await expect(cell).toContainText("Working");

	await page.clock.fastForward(12_000);
	await expect(cell).toContainText("Working");
	await workspace.getByRole("tab", { name: "Board", exact: true }).click();
	await expect(workspace.getByRole("button", { name: "Claude: Working", exact: true })).toBeVisible();
});

test.describe("Full Butter agent-added nudge", () => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.use({ ignoreHTTPSErrors: true, reducedMotion: "no-preference" });

	test.beforeEach(async ({ page }) => {
		await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		const addAgent = workspace.getByRole("button", { name: "Add agent to R1S-2", exact: true });
		await expect(addAgent).toBeVisible({ timeout: 25_000 });
		await addAgent.press("Enter");
		await workspace.getByRole("button", { name: /Claude \(Recommended\)/u }).click();
	});

	test("reverses the last nudge without touching the Rovo button", async ({ page }) => {
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		const nudge = workspace.locator('[data-component="RovoSuggestionNudge"]');
		await expect(nudge).toHaveCSS("transform", /^(?:none|matrix\(1, 0, 0, 1, 0, 0\))$/u);
		const dismiss = nudge.getByRole("button", { name: "Dismiss Claude added", exact: true });
		await dismiss.focus();

		const movement = await dismiss.evaluate(async (button: HTMLButtonElement) => {
			const pill = button.closest("[data-nudge-id]");
			const container = pill?.closest('[data-component="RovoSuggestionNudge"]');
			const launcher = container?.closest(".rovo-fab")?.querySelector(".rovo-fab-btn");
			if (!pill || !container || !launcher) throw new Error("Expected the nudge and launcher");
			const before = pill.getBoundingClientRect();
			const launcherLeft = launcher.getBoundingClientRect().left;
			const delta = { right: 0, vertical: 0, smallestWidth: 1, visibleGap: launcherLeft - before.right, visibleUntil: 0 };
			const start = performance.now();
			button.click();
			while (pill.isConnected && performance.now() - start < 1_000) {
				await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
				if (!pill.isConnected) break;
				const bounds = pill.getBoundingClientRect();
				delta.right = Math.max(delta.right, bounds.left - before.left);
				delta.vertical = Math.max(delta.vertical, Math.abs(bounds.top - before.top));
				delta.smallestWidth = Math.min(delta.smallestWidth, bounds.width / before.width);
				if (Number(getComputedStyle(container).opacity) > 0.01) {
					delta.visibleGap = Math.min(delta.visibleGap, launcherLeft - bounds.right);
					delta.visibleUntil = performance.now() - start;
				}
			}
			return { ...delta, elapsed: performance.now() - start };
		});

		expect(movement.right).toBeGreaterThan(24);
		expect(movement.vertical).toBeLessThan(0.5);
		expect(movement.smallestWidth).toBeLessThan(0.7);
		expect(movement.visibleGap).toBeGreaterThan(1);
		expect(movement.visibleUntil).toBeGreaterThan(150);
		expect(movement.elapsed).toBeGreaterThan(215);
		expect(movement.elapsed).toBeLessThan(340);
		await expect(nudge).toHaveCount(0);
		await expect(workspace.getByRole("button", { name: "Open Rovo", exact: true })).toBeFocused();
	});

	test("opens the new assignment with the work item update", async ({ page }) => {
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		const nudge = workspace.getByRole("button", { name: "Claude added", exact: true });
		await nudge.click();
		const chat = workspace.getByRole("dialog", { name: "Rovo", exact: true });
		await expect(chat.getByText("I’m reviewing the context for Design ambient interior lighting zones. I’ll check the requirements and related work before getting started.", { exact: true })).toBeVisible();
		await expect(nudge).toHaveCount(0);

		await page.keyboard.press("Escape");
		const launcher = workspace.getByRole("button", { name: "Open Rovo", exact: true });
		await expect(launcher).toBeFocused();
		await launcher.press("Enter");
		await expect(chat.getByText("How can I help?", { exact: true })).toBeVisible();
	});
});
