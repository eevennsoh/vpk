import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test("Full Butter plays the Board glow once per agent assignment", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const cardButton = workspace.getByRole("button", { name: /\. R1S-14\./u });
	const card = workspace.locator("[data-agent-filter-card]").filter({ has: cardButton });
	const glow = card.locator("[data-agent-addition-pulse]");
	const workItem = workspace.getByRole("region", { name: "Work item R1S-14", exact: true });
	await expect(cardButton).toBeVisible({ timeout: 30_000 });
	const observed = await card.evaluateHandle((node) => {
		const counts = { starts: 0 };
		node.addEventListener("animationstart", (event) => {
			if (event instanceof AnimationEvent && event.animationName === "jira-agent-addition-pulse") counts.starts++;
		});
		return counts;
	});
	const countStarts = () => observed.evaluate(({ starts }) => starts);
	const assign = async (agent: string) => {
		await card.getByRole("button", { name: "Add agent to R1S-14", exact: true }).press("Enter");
		await workspace.getByRole("button", { name: agent, exact: true }).click();
	};
	const openAndReturn = async () => {
		await cardButton.click();
		await expect(workItem).toBeVisible();
		await workItem.getByRole("button", { name: "R1S", exact: true }).click();
		await expect(cardButton).toBeVisible();
	};

	try {
		await assign("Codex");
		await expect.poll(countStarts).toBe(1);
		await expect.poll(() => card.evaluate((node) => node.getAnimations({ subtree: true }).some(
			(animation) => animation instanceof CSSAnimation &&
				animation.animationName === "jira-agent-addition-pulse" &&
				animation.playState === "running",
		))).toBe(false);
		await openAndReturn();
		await expect(glow).toHaveCount(0);
		expect(await countStarts()).toBe(1);

		await assign("Cursor");
		await expect.poll(countStarts).toBe(2);
		await openAndReturn();
		await expect(glow).toHaveCount(0);
		expect(await countStarts()).toBe(2);
	} finally {
		await observed.dispose();
	}
});
