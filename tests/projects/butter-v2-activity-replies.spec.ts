import { expect, test } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

test("Full Butter uses the VPK chat for Activity messages", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });

	const frame = page.frameLocator('iframe[title="Full Butter"]');
	const canva = frame.locator('[data-reply-id="open-session-canva"]');
	const thread = canva.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
	const activityPrompt = "Please double-check the palette.";
	await canva.getByRole("button", { name: "Reply to Canva", exact: true }).press("Enter", { timeout: 30_000 });
	const activityComposer = frame.locator('[data-component="ButterNextComposer"]');
	await activityComposer.getByRole("combobox", { name: /^Add a comment/u }).fill(activityPrompt);
	await activityComposer.getByRole("button", { name: "Add comment", exact: true }).click();
	await thread.getByRole("button", { name: /^Share as comment\./u }).press("Enter", { timeout: 20_000 });

	await canva.getByText("Create the onboarding campaign assets", { exact: true }).click();
	const chat = frame.getByRole("dialog", { name: "Canva", exact: true });
	const messages = chat.getByRole("region", { name: "Messages", exact: true });
	await expect(messages.getByText(activityPrompt, { exact: false })).toBeVisible();
	await expect(messages.getByText(/I checked the palette against the brand refresh/u)).toBeVisible();
	await expect(messages.getByText("From the activity thread", { exact: true })).toHaveCount(0);
	await chat.getByRole("button", { name: "Dismiss questions", exact: true }).click();

	const composer = chat.locator("[data-rovo-vpk-composer]").getByRole("textbox", { name: "Chat message input" });
	await expect(chat.getByRole("button", { name: "Start dictation", exact: true })).toBeVisible();
	await composer.fill("Use the darker shade.");
	await composer.press("Enter");
	await expect(messages.getByText("Use the darker shade.", { exact: true })).toBeVisible();
	await composer.press("Escape");
	await expect(chat).toBeHidden();
});

test("an Activity session keeps its state label while its actions are visible", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires the native Butter Work Item preview.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.goto(appUrl("/butter-v1"), { waitUntil: "domcontentloaded" });
	await page.getByRole("button", { name: "Select Agent activity", exact: true }).click();

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const card = frame.locator('[data-work-item-activity-card]').filter({ hasText: "Create the onboarding campaign assets" });
	const label = card.getByText("Needs input", { exact: true });
	const more = card.getByRole("button", { name: "More actions for Create the onboarding campaign assets" });
	await expect(label).toBeVisible({ timeout: 60_000 });
	await expect(more).toBeHidden();
	const labelLeft = await label.evaluate((el) => el.getBoundingClientRect().left);

	await card.hover();
	await expect(more).toBeVisible();
	await expect(label).toBeVisible();
	expect(await label.evaluate((el) => el.getBoundingClientRect().left)).toBe(labelLeft);

	await more.press("Enter");
	const unlink = frame.getByRole("menuitem", { name: "Unlink", exact: true });
	await expect(unlink).toBeVisible();
	await page.mouse.move(0, 0);
	await expect(label).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(more).toBeFocused();
	await expect(label).toBeVisible();
});

test("a continued @mention session shares the prompt's Activity columns", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.goto(appUrl("/preview/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const composer = frame.locator('[data-component="ButterNextComposer"]');
	const field = composer.getByRole("combobox");
	await field.fill("@Claude", { timeout: 25_000 });
	await frame.getByRole("option", { name: "@Claude", exact: true }).click();
	await frame.getByRole("option", { name: "Continue in existing session", exact: true }).click();
	const text = "Check the first onboarding step.";
	await field.fill(text);
	await composer.getByRole("button", { name: "Add comment", exact: true }).click();

	const prompt = frame.locator(".wip-thread-message.is-comment-card").filter({ hasText: text }).first();
	const thread = prompt.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
	const session = thread.locator(".wip-thread-message.is-session-headline");
	await expect(session.getByText("Rewrite the incident postmortem", { exact: true }).first()).toBeVisible();
	await expect(session.locator('[data-component="PolishAgentSessionCard"]')).toBeVisible();
	await expect.poll(async () => {
		const [promptAvatar, promptText, sessionAvatar, sessionTitle, sessionCard] = await Promise.all([
			prompt.locator(".wip-thread-avatar").evaluate((el) => el.getBoundingClientRect().left),
			prompt.locator(".wip-thread-meta").evaluate((el) => el.getBoundingClientRect().left),
			session.locator(".wip-thread-avatar").evaluate((el) => el.getBoundingClientRect().left),
			session.locator(".wip-thread-headline").evaluate((el) => el.getBoundingClientRect().left),
			session.locator('[data-component="PolishAgentSessionCard"]').evaluate((el) => el.getBoundingClientRect().left),
		]);
		return Math.max(
			Math.abs(promptAvatar - sessionAvatar),
			Math.abs(promptText - sessionTitle),
			Math.abs(promptText - sessionCard),
		);
	}).toBeLessThanOrEqual(1);
});

test("Butter v2 shows the agent's eyes before the session resumes and updates its working metadata", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/preview/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const pinned = frame.locator('[data-reply-id="open-session-canva"]');
	const thread = pinned.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
	const card = pinned.locator('[data-component="PolishAgentSessionCard"]');
	const status = card.locator('[data-activity-status-part="label"]');
	await expect(status).toHaveText("Needs input", { timeout: 15_000 });
	await thread.evaluate((element) => {
		const read = () => {
			const hasEyes = element.querySelector('[aria-label*="Canva has seen this comment"]') !== null;
			const working = element.querySelector('[data-reply-id="open-session-canva"] [data-activity-status-part="label"]')?.textContent?.trim() === "Working";
			if (!working) return;
			element.setAttribute("data-observed-working", hasEyes ? "after-eyes" : "before-eyes");
			observer.disconnect();
		};
		const observer = new MutationObserver(read);
		observer.observe(element, { childList: true, subtree: true, characterData: true });
	});
	await pinned.getByRole("button", { name: "Reply to Canva", exact: true }).press("Enter");
	const composer = frame.locator('[data-component="ButterNextComposer"]');
	await composer.getByRole("combobox", { name: /^Add a comment/u }).fill("Please double-check the palette.");
	await composer.getByRole("button", { name: "Add comment", exact: true }).click();

	await expect(thread.getByRole("button", { name: /Canva has seen this comment/u })).toBeVisible();
	await expect(thread).toHaveAttribute("data-observed-working", "after-eyes");
	await expect(status).toHaveText("Working");
	await expect(card.locator("[data-activity-tool-call]")).toContainText(/Reading the work item|Checking the onboarding guide|Reviewing linked work|Drafting the handoff/u);
});

test("the first Activity reply posts publicly with its expanded disclosure", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v1"), { waitUntil: "domcontentloaded" });
	await page.getByRole("button", { name: "Select Agent activity", exact: true }).click();

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const pinnedSession = frame.locator('[data-reply-id="open-session-canva"]');
	const thread = pinnedSession.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
	const composer = frame.locator('[data-component="ButterNextComposer"]');
	await pinnedSession.getByRole("button", { name: "Reply to Canva", exact: true }).press("Enter");
	await expect(composer.getByRole("button", { name: "Stop replying to Canva", exact: true })).toBeVisible();

	const prompt = "Please double-check the palette.";
	await composer.getByRole("combobox", { name: /^Add a comment/u }).fill(prompt);
	await thread.evaluate((element, body) => {
		const observer = new MutationObserver(() => {
			const reply = Array.from(element.querySelectorAll('[data-reply-id^="wip-inline-reply-"]'))
				.find((row) => row.textContent?.includes(body));
			if (!reply) return;
			const disclosure = element.querySelector('[data-testid="wip-thread-replies-toggle"]');
			element.setAttribute("data-first-reply-commit", JSON.stringify({
				publicReply: !reply.textContent?.includes("Only visible to you"),
				disclosure: disclosure?.textContent?.trim(),
				expanded: disclosure?.getAttribute("aria-expanded"),
			}));
			observer.disconnect();
		});
		observer.observe(element, { childList: true, subtree: true });
	}, prompt);
	await composer.getByRole("button", { name: "Add comment", exact: true }).click();
	await expect(thread).toHaveAttribute("data-first-reply-commit", JSON.stringify({
		publicReply: true,
		disclosure: "1 reply",
		expanded: "true",
	}));

	const reply = thread.locator('[data-reply-id^="wip-inline-reply-"]').filter({ hasText: prompt });
	const disclosure = thread.getByTestId("wip-thread-replies-toggle");
	await expect(reply).toBeVisible();
	await disclosure.press("Enter");
	await expect(disclosure).toHaveAttribute("aria-expanded", "false");
	await expect(reply).toBeHidden();
	await disclosure.press("Enter");
	await expect(disclosure).toHaveAttribute("aria-expanded", "true");
	await expect(reply).toBeVisible();

	const share = thread.getByRole("button", { name: /^Share as comment\./u });
	await expect(share).toBeVisible({ timeout: 18_000 });
	await expect(share.locator('xpath=ancestor::*[@data-reply-id][1]')).toContainText("Only visible to you");
});
