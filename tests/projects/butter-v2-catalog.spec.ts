import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test("Jira block examples open the main Project Butter v2 workspace", async ({ page }) => {
	test.setTimeout(90_000);
	const examples = [
		{ slug: "jira-kanban", href: "/butter-v2" },
		{ slug: "jira-list", href: "/butter-v2" },
		{ slug: "jira-work-item", href: "/butter-v2?item=R1S-14" },
	];
	for (const { slug, href } of examples) {
		await page.goto(appUrl(`/components/blocks/${slug}`), { waitUntil: "domcontentloaded" });
		const example = page.locator("#examples #project-butter-v2");
		await expect(example.getByRole("heading", { name: "Project Butter v2", exact: true })).toBeVisible();
		const open = example.getByRole("link", { name: "Open Project Butter v2", exact: true });
		await expect(open).toHaveAttribute("href", href);
		await expect(open).toHaveCSS("border-top-width", "1px");
		await expect(open).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
		await open.press("Enter");
		await expect(page).toHaveURL(appUrl(href));
	}
});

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
	await expect(page.getByText("Starting Full Butter…", { exact: true })).toHaveCount(0);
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
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const workItem = workspace.getByRole("region", { name: "Work item R1S-14", exact: true });
	await expect(workItem).toBeVisible({ timeout: 30_000 });

	await page.getByLabel("Open butter-v2 preview fullscreen", { exact: true }).press("Enter");
	await expect(page).toHaveURL(appUrl(`/butter-v2${query}`));
	await expect(workItem).toBeVisible({ timeout: 30_000 });
	await expect(workspace.getByRole("navigation", { name: "Actions", exact: true })).toBeVisible();
	await expect(workspace.getByRole("navigation", { name: "Sidebar", exact: true })).toBeVisible();
});

test("the VPK Work Item sample renders when the saved native preview is unavailable", async ({ page }) => {
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1600, height: 1000 });
	const runtimeRequests: string[] = [];
	await page.route(/\/(?:prototypes\/butter|api\/butter-v2)(?:\/|\?|$)/u, (route) => {
		runtimeRequests.push(new URL(route.request().url()).pathname);
		return route.abort();
	});
	for (const path of ["/components/blocks/jira-work-item", "/preview/blocks/jira-work-item"]) {
		await page.route(appUrl(path), (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-host": "example.test" } }));
	}

	await page.goto(appUrl("/components/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });
	const preview = page.locator("#preview");
	const item = preview.getByRole("region", { name: "Work item R1S-14", exact: true });
	const summary = item.getByRole("textbox", { name: "Work item summary", exact: true });
	await expect(summary).toHaveText("Generate exterior lighting system design spec", { timeout: 30_000 });
	await expect(preview.locator("iframe")).toHaveCount(0);
	await expect(item.getByRole("navigation", { name: "Work item", exact: true })).toBeVisible();
	await expect(preview.getByRole("navigation", { name: "Actions", exact: true, includeHidden: true })).toHaveCount(0);
	await expect(preview.getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
	await expect(item.getByRole("region", { name: "Activity", exact: true })).toBeVisible();
	await expect(item.getByText("#1901", { exact: true })).toBeVisible();

	await summary.fill("Review exterior lighting design spec");
	await summary.press("Enter");
	await item.getByRole("button", { name: "Change status, Backlog", exact: true }).click();
	await page.getByRole("menuitem", { name: "In progress", exact: true }).click();
	await expect(item.getByRole("button", { name: "Change status, In progress", exact: true })).toBeVisible();
	await expect(summary).toHaveText("Review exterior lighting design spec");

	const attachments = item.getByRole("group", { name: "Work item sections" }).getByRole("button", { name: "20 attachments", exact: true });
	await attachments.click();
	await expect(attachments).toHaveAttribute("aria-expanded", "true");
	await attachments.click();

	await item.getByRole("button", { name: "R1S-21", exact: true }).click();
	const child = preview.getByRole("region", { name: "Work item R1S-21", exact: true });
	await expect(child.getByRole("textbox", { name: "Work item summary", exact: true })).toHaveText("Define daytime running light animation states");
	await child.getByRole("button", { name: "R1S-14", exact: true }).click();
	await expect(summary).toHaveText("Review exterior lighting design spec");

	await preview.getByLabel("Open jira-work-item preview fullscreen", { exact: true }).press("Enter");
	await expect(page).toHaveURL(appUrl("/preview/blocks/jira-work-item"));
	await expect(page.getByRole("region", { name: "Work item R1S-14", exact: true })).toBeVisible({ timeout: 30_000 });
	await expect(page.locator("iframe")).toHaveCount(0);
	await expect(page.getByRole("navigation", { name: "Work item", exact: true })).toBeVisible();
	await expect(page.getByRole("navigation", { name: "Actions", exact: true, includeHidden: true })).toHaveCount(0);
	await expect(page.getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
	expect(runtimeRequests).toEqual([]);
});

test("VPK serves the saved native Work Item without its preview server", async ({ page, request }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1440, height: 1000 });
	const query = "?previewRuntime=saved";
	const vpkOrigin = new URL(appUrl("/")).origin;
	const legacyRequests: string[] = [];
	await page.route("**/*", (route) => {
		const request = route.request();
		const url = new URL(request.url());
		const oldPreviewRoute = /^\/(?:prototypes\/butter|api\/butter-v2\/preview)(?:\/|$)/u.test(url.pathname);
		const iframeLocalService = url.origin !== vpkOrigin && /(?:^127\.0\.0\.1$|^\[::1\]$|(?:^|\.)localhost$)/u.test(url.hostname)
			&& request.frame().parentFrame() !== null;
		if (!oldPreviewRoute && !iframeLocalService) return route.continue();
		legacyRequests.push(request.url());
		return route.abort();
	});

	await page.goto(appUrl(`/components/blocks/jira-work-item${query}`), { waitUntil: "domcontentloaded" });
	const preview = page.locator("#preview");
	const selector = 'iframe[aria-label="Project Butter v2 Work Item"]';
	const savedFrame = preview.locator(selector);
	await expect(savedFrame).toHaveAttribute("src", /^\/api\/butter-v2\/work-item\/[a-z0-9-]+\/index\.html#/u);
	const src = await savedFrame.getAttribute("src");
	assert.ok(src);
	const document = await request.get(appUrl(src.split("#")[0]), { ignoreHTTPSErrors: true });
	expect(document.ok()).toBe(true);
	expect(document.headers()["content-type"]).toMatch(/text\/html/u);
	const external = await request.get(appUrl(src.split("#")[0]), { headers: { "x-forwarded-host": "example.test" }, ignoreHTTPSErrors: true });
	expect(external.status()).toBe(404);

	const frame = preview.frameLocator(selector);
	const item = frame.getByRole("region", { name: "Work item R1S-14", exact: true });
	await expect(item.getByRole("textbox", { name: "Work item summary", exact: true })).toHaveText("Generate exterior lighting system design spec", { timeout: 30_000 });
	await expect(frame.getByRole("navigation", { name: "Actions", exact: true, includeHidden: true })).toHaveCount(0);
	await expect(frame.getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
	await expect(frame.locator('[aria-label="Feedback and annotation tools"]')).toHaveCount(0);
	const attachments = item.getByRole("button", { name: /^Attachments,/u });
	await attachments.click();
	await expect(attachments).toHaveAttribute("aria-expanded", "true");

	await preview.getByLabel("Open jira-work-item preview fullscreen", { exact: true }).press("Enter");
	await expect(page).toHaveURL(appUrl(`/preview/blocks/jira-work-item${query}`));
	await expect(page.locator(selector)).toHaveAttribute("src", src);
	const fullscreen = page.frameLocator(selector);
	const fullscreenItem = fullscreen.getByRole("region", { name: "Work item R1S-14", exact: true });
	await expect(fullscreenItem).toBeVisible({ timeout: 30_000 });
	await expect(fullscreen.locator('[aria-label="Feedback and annotation tools"]')).toHaveCount(0);
	const details = fullscreenItem.locator(".right-panel .panel").filter({ has: fullscreen.getByText("Details", { exact: true }) });
	await expect(details).toHaveCSS("border-top-width", "1px");
	await expect(details).toHaveCSS("border-radius", "8px");
	await expect(fullscreenItem.locator(".resize-handle .dragger")).toHaveCSS("border-radius", "8px");
	await expect(fullscreenItem.locator(".subitems-list.is-child-work > .subitems-list-header:visible")).toHaveCSS("border-radius", "8px");
	await fullscreenItem.getByRole("button", { name: "5 agents", exact: true }).click();
	await expect(fullscreen.getByRole("dialog", { name: "Add agent", exact: true }).getByRole("button", { name: "Create agent", exact: true })).toBeVisible();
	expect(legacyRequests).toEqual([]);
});

test("the embedded Work Item uses the Butter v1 Rovo chat controls", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1000 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/preview/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const launcher = frame.getByRole("button", { name: "Open Rovo", exact: true });
	await launcher.press("Enter");
	const chat = frame.getByRole("dialog", { name: "Rovo", exact: true });
	const composer = chat.getByRole("textbox", { name: "Chat message input", exact: true });
	await expect(chat).toHaveAttribute("data-rovo-chat-placement", "floating");
	await expect(chat).toHaveCSS("height", "654px");
	await expect(chat.getByRole("heading", { name: "How can I help?", exact: true })).toBeVisible();
	await expect(chat.getByText("Uses AI. Verify results.", { exact: true })).toBeVisible();
	await expect(composer).toHaveAttribute("placeholder", "Ask, @mention, or / for skills");
	await chat.getByRole("button", { name: "Get Figma design context", exact: true }).click();
	await expect(composer).toHaveValue(/^Get Figma context/u);
	await expect(composer).toBeFocused();

	const more = chat.getByRole("button", { name: "More", exact: true });
	await more.press("Enter");
	await frame.getByRole("menuitem", { name: "Side panel", exact: true }).click();
	await expect(chat).toHaveAttribute("data-rovo-chat-placement", "sidebar");
	await expect(composer).toHaveValue(/^Get Figma context/u);
	await more.click();
	await frame.getByRole("menuitem", { name: "Full screen", exact: true }).click();
	await expect(chat).toHaveAttribute("data-rovo-chat-placement", "fullscreen");
	await expect(composer).toHaveValue(/^Get Figma context/u);
	await more.click();
	await frame.getByRole("menuitem", { name: "Floating", exact: true }).click();
	await expect(chat).toHaveAttribute("data-rovo-chat-placement", "floating");
	await expect(composer).toHaveValue(/^Get Figma context/u);
	await composer.press("Escape");
	await expect(chat).toBeHidden();
	await expect(launcher).toBeFocused();
});

test("the embedded Work Item matches the Butter v1 Rovo open and close transition", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1600, height: 1000 });
	await page.emulateMedia({ reducedMotion: "no-preference" });

	for (const embedded of [false, true]) {
		await page.goto(appUrl(embedded ? "/preview/blocks/jira-work-item" : "/butter-v1"), { waitUntil: "domcontentloaded" });
		if (!embedded) await page.getByRole("button", { name: "Select Work item", exact: true }).click();
		const surface = embedded ? page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]') : page;
		const launcherName = embedded ? "Open Rovo" : "Open Rovo chat";
		const launcher = surface.getByRole("button", { name: launcherName, exact: true });
		const chat = surface.locator('[data-rovo-chat-placement="floating"]');
		const close = chat.getByRole("button", { name: "Close", exact: true });

		const restingButton = await launcher.evaluate((element) => element.getBoundingClientRect().toJSON());
		await launcher.click();
		await expect(chat).toHaveCSS("opacity", "1");
		await expect(launcher).toHaveCount(0);
		const openPanel = await chat.evaluate((element) => element.getBoundingClientRect().toJSON());

		const trace = await close.evaluateHandle((button, name) => {
			const panel = button.closest('[data-rovo-chat-placement="floating"]')!;
			const snapshot = () => ({
				panel: panel.getBoundingClientRect().toJSON(),
				launchers: Array.from(button.ownerDocument.querySelectorAll(`button[aria-label="${name}"]`), (element) => element.getBoundingClientRect().toJSON()),
			});
			const frames: Array<ReturnType<typeof snapshot>> = [];
			const done = new Promise<void>((resolve) => {
				button.addEventListener("click", () => {
					const start = performance.now();
					const capture = () => {
						if (!panel.isConnected || performance.now() - start > 1_000) {
							resolve();
							return;
						}
						frames.push(snapshot());
						requestAnimationFrame(capture);
					};
					capture();
				}, { capture: true, once: true });
			});
			return { frames, done };
		}, launcherName);
		await close.click();
		const frames = await trace.evaluate(async ({ frames, done }) => {
			await done;
			return frames;
		});
		await trace.dispose();
		await expect(chat).toHaveCount(0);
		await expect(launcher).toHaveCount(1);
		expect(frames.some(({ launchers }) => launchers.length === 1)).toBe(true);
		for (const { panel, launchers } of frames) {
			expect(panel.width).toBeCloseTo(openPanel.width, 0);
			expect(panel.height).toBeCloseTo(openPanel.height, 0);
			expect(panel.right).toBeCloseTo(openPanel.right, 0);
			expect(Math.abs(panel.top - openPanel.top)).toBeLessThanOrEqual(8);
			expect(launchers.length).toBeLessThanOrEqual(1);
			if (launchers.length) expect(launchers[0]).toEqual(restingButton);
		}
		if (embedded) await expect(launcher).toBeFocused();
	}
});

test("the Canva chat uses VPK Needs input choices and keyboard controls", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1000 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/preview/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const open = frame.locator('[data-reply-id="open-session-canva"]')
		.getByRole("button", { name: /^Create the onboarding campaign assets/u });
	await open.press("Enter");
	const chat = frame.locator('aside[aria-label="Canva"]');
	const clarification = chat.getByRole("region", { name: "Clarification questions — answer or skip to continue chatting" });
	const card = clarification.getByRole("dialog");
	const customAnswer = card.getByRole("textbox", { name: /custom answer$/u });

	await expect(card).toBeFocused();
	await chat.screenshot();
	await expect(card).toHaveCSS("width", "376px");
	await expect(card).toHaveCSS("box-shadow", /^(?:none|(?:rgba\(0, 0, 0, 0\) 0px 0px 0px 0px(?:, )?)+)$/u);
	await expect(card.getByRole("button", { name: "Dismiss questions", exact: true })).toBeVisible();
	await expect(chat.locator('[data-slot="footer"]')).toContainText("Enter to select");
	await expect(chat.locator('[data-slot="footer"]')).toContainText("Esc to skip");
	await expect(chat.getByText("Uses AI. Verify results.", { exact: true })).toHaveCount(0);

	await card.press("4");
	await expect(customAnswer).toBeFocused();
	await customAnswer.press("Escape");
	await expect(card).toBeFocused();
	await card.press("2");
	await expect(clarification).toHaveCount(0);
	await expect(chat.getByText("Unblock design review first", { exact: true }).first()).toBeVisible();
	await expect(chat.getByText("Uses AI. Verify results.", { exact: true })).toBeVisible();
	await expect(chat.getByRole("textbox", { name: "Chat message input", exact: true })).toBeFocused();
	await chat.getByRole("button", { name: "Close", exact: true }).click();
	await expect(chat).toHaveCount(0);
	await expect(open).toBeFocused();
});

test("the pinned activity rail reaches the bottom of the Replying row", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v1"), { waitUntil: "domcontentloaded" });
	await page.getByRole("button", { name: "Select Agent activity", exact: true }).click();

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const pinnedSession = frame.locator('[data-reply-id="open-session-canva"]');
	const thread = pinnedSession.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
	await pinnedSession.getByRole("button", { name: "Reply to Canva", exact: true }).press("Enter");
	const replying = thread.locator('[data-component="ReplyingRow"][data-open]');
	await expect(replying).toBeVisible();
	await expect.poll(() => replying.evaluate((element) => {
		const thread = element.closest('[data-component="ExploreWipActivityThread"]')!;
		const railBottom = thread.getBoundingClientRect().bottom - parseFloat(getComputedStyle(thread, "::before").bottom);
		return Math.abs(element.getBoundingClientRect().bottom - railBottom);
	})).toBeLessThanOrEqual(1);

	await frame.getByRole("button", { name: "Stop replying to Canva", exact: true }).click();
	await expect(replying).toBeHidden();
});

test("the Agent activity gallery shows who a posted reply is for", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1000 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v1"), { waitUntil: "domcontentloaded" });
	await page.getByRole("button", { name: "Select Agent activity", exact: true }).click();
	await page.getByRole("button", { name: "Close gallery", exact: true }).click();

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	await frame.getByRole("button", { name: "Reply to Claude", exact: true }).click({ timeout: 30_000 });
	const composer = frame.locator('[data-component="ButterNextComposer"]');
	await expect(composer.getByRole("button", { name: "Stop replying to Claude", exact: true })).toBeVisible();
	const instruction = "Please review the first onboarding step.";
	await composer.getByRole("combobox", { name: /^Add a comment/u }).fill(instruction);
	await composer.getByRole("button", { name: "Add comment", exact: true }).click();

	const reply = frame.locator('[data-reply-id^="wip-inline-reply-"]').filter({ hasText: instruction });
	await expect(reply).toBeVisible();
	const mention = reply.locator('[data-component="TeamEUMentionChip"][data-mention-kind="agent"]');
	await expect(mention).toHaveText(["Claude"]);
	await expect(mention).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) test(`Canva's completed Activity reply reveals with ${reducedMotion} motion`, async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/preview/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });

	const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
	const pinnedSession = frame.locator('[data-reply-id="open-session-canva"]');
	const thread = pinnedSession.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
	const hexArtwork = '[data-slot="avatar-hexagon-artwork"]';
	await pinnedSession.getByRole("button", { name: "Reply to Canva", exact: true }).press("Enter");
	const pinnedAvatar = pinnedSession.locator(`.wip-thread-avatar ${hexArtwork} img`);
	const artwork = await pinnedAvatar.getAttribute("src");
	assert.ok(artwork);
	await expect(pinnedAvatar).toHaveAttribute("src", /\/agent-canva-[^/]+\.svg$/u);
	await expect(pinnedAvatar).toHaveCSS("object-fit", "cover");
	const cardAvatar = pinnedSession.locator(`[data-activity-avatar-agent] ${hexArtwork} img`);
	await expect(cardAvatar).toHaveAttribute("src", artwork);
	const figmaAvatar = frame.getByRole("group", { name: /^Figma with /u }).first().locator(`${hexArtwork} img`);
	await expect(figmaAvatar).toHaveCSS("object-fit", "cover");

	const composer = frame.locator('[data-component="ButterNextComposer"]');
	const prompt = "Please review the palette.";
	await composer.getByRole("combobox", { name: /^Add a comment/u }).fill(prompt);
	await composer.getByRole("button", { name: "Add comment", exact: true }).click();

	const working = thread.locator("[data-reply-id][data-agent-thinking]");
	await expect(working.getByRole("progressbar", { name: "Agent is preparing a reply" })).toBeVisible({ timeout: 8_000 });
	const id = await working.getAttribute("data-reply-id");
	assert.ok(id);
	const workingAvatar = working.locator(".wip-thread-avatar__face img");
	expect(await workingAvatar.getAttribute("src") === artwork, "The working reply uses the pinned avatar artwork").toBe(true);
	await expect(working.locator(`.wip-thread-avatar ${hexArtwork}`)).toHaveCSS("width", "24px");

	// Apply the preference after the prototype starts its simulated wait.
	if (reducedMotion === "reduce") await page.emulateMedia({ reducedMotion });
	const reply = frame.locator(`[data-reply-id="${id}"]`);
	const reveal = await reply.evaluate((row) => new Promise<{
		body: { delay: number; initialOpacity: string; moves: boolean } | null;
		action: { delay: number; initialOpacity: string; moves: boolean } | null;
	} | null>((resolve) => {
		const readAnimation = (element: Element) => {
			const effect = element.getAnimations()[0]?.effect;
			if (!(effect instanceof KeyframeEffect)) return null;
			const frames = effect.getKeyframes();
			return {
				delay: effect.getTiming().delay ?? 0,
				initialOpacity: String(frames[0]?.opacity ?? ""),
				moves: frames.some((frame) => Boolean(frame.transform && frame.transform !== "none")),
			};
		};
		const sample = () => {
			const body = row.querySelector(".wip-thread-body");
			const action = row.querySelector(".wip-thread-writeback");
			if (row.hasAttribute("data-agent-thinking") || !body || !action) return;
			observer.disconnect();
			window.clearTimeout(timeout);
			resolve({ body: readAnimation(body), action: readAnimation(action) });
		};
		const observer = new MutationObserver(sample);
		const timeout = window.setTimeout(() => {
			observer.disconnect();
			resolve(null);
		}, 15_000);
		observer.observe(row, { attributes: true, attributeFilter: ["data-agent-thinking"], childList: true, subtree: true });
		sample();
	}));
	expect(reveal).toEqual({
		body: { delay: 0, initialOpacity: "0", moves: reducedMotion !== "reduce" },
		action: { delay: reducedMotion === "reduce" ? 0 : 50, initialOpacity: "0", moves: false },
	});

	const share = reply.getByRole("button", { name: /^Share as comment\./u });
	await expect(share).toBeVisible({ timeout: 15_000 });
	const metadata = reply.locator("[data-visibility-metadata]");
	const person = reply.getByTestId("agent-user-dual-avatar-user-target");
	await expect(metadata.getByRole("status")).toHaveText("Only visible to you");
	await expect(person).toHaveCount(0);
	const mentionAvatar = thread.locator('[data-reply-id^="wip-inline-reply-"]').filter({ hasText: prompt })
		.locator('[data-mention-kind="agent"]').filter({ hasText: "Canva" }).locator(`${hexArtwork} img`);
	const agentAvatar = reply.getByTestId("agent-user-dual-avatar-agent-target").locator(`${hexArtwork} img`);
	await expect(mentionAvatar).toHaveAttribute("src", artwork);
	await expect(mentionAvatar).toHaveCSS("width", "16px");
	await expect(mentionAvatar).toHaveCSS("height", "16px");
	await expect(agentAvatar).toHaveAttribute("src", artwork);
	const geometry = () => reply.evaluate((row) => {
		const origin = row.getBoundingClientRect();
		const box = (element: Element) => {
			const { left, top, width, height } = element.getBoundingClientRect();
			return { x: left - origin.left, y: top - origin.top, width, height };
		};
		const avatar = row.querySelector(".wip-thread-avatar")!;
		const glyph = avatar.querySelector('[data-testid="agent-user-dual-avatar-agent-target"] img') ?? avatar.querySelector("img")!;
		return { avatar: box(avatar), glyph: box(glyph), author: box(row.querySelector(".wip-thread-meta")!.firstElementChild!) };
	});
	const privateGeometry = await geometry();

	await share.press("Enter");
	await expect(metadata.getByRole("status")).toHaveText("Visible to everyone");
	await expect(person).toBeVisible();
	await expect(agentAvatar).toHaveAttribute("src", artwork);
	expect(await geometry()).toEqual(privateGeometry);
	await expect(metadata).toHaveCount(0, { timeout: 5_000 });
	expect(await geometry()).toEqual(privateGeometry);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Butter v2 animates agent reply progress and sharing with ${reducedMotion} motion`, async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
		test.setTimeout(75_000);
		await page.setViewportSize({ width: 1600, height: 1000 });
		await page.emulateMedia({ reducedMotion });
		await page.goto(appUrl("/components/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });
		const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
		const composer = frame.locator('[data-component="ButterNextComposer"]');
		const field = composer.getByRole("combobox", { name: /^Add a comment/u });
		await field.fill("@Claude", { timeout: 30_000 });
		await frame.getByRole("option", { name: /Claude/u }).first().click();
		await frame.getByRole("option", { name: "Start a new session", exact: true }).click();
		const instruction = "Check the first onboarding step.";
		await field.fill(instruction);
		await composer.getByRole("button", { name: "Add comment", exact: true }).click();

		const prompt = frame.locator('[data-reply-id]').filter({
			hasText: instruction,
			has: frame.locator(".wip-thread-nested-session"),
		});
		const progress = prompt.getByRole("progressbar", { name: "Agent is preparing a reply" });
		await expect(progress).toBeVisible({ timeout: 8_000 });
		await expect(progress).toHaveAttribute("aria-valuetext", "Thinking...");
		await progress.scrollIntoViewIfNeeded();
		const glyph = progress.locator("svg path");
		const startingPath = await glyph.getAttribute("d");
		assert.ok(startingPath);
		if (reducedMotion === "no-preference") {
			await expect.poll(() => glyph.getAttribute("d")).not.toBe(startingPath);
		} else {
			await expect(progress.locator(".wip-thread-activity__line")).toHaveCSS("animation-name", "none");
		}

		const thread = prompt.locator('xpath=ancestor::*[@data-component="ExploreWipActivityThread"][1]');
		const share = thread.getByRole("button", { name: /^Share as comment\./u });
		await expect(share).toBeVisible({ timeout: 15_000 });
		await expect(progress).toHaveCount(0);
		const reply = share.locator('xpath=ancestor::*[@data-reply-id][1]');
		const replyId = await reply.getAttribute("data-reply-id");
		assert.ok(replyId);
		const posted = frame.locator(`[data-reply-id="${replyId}"]`);
		await expect.poll(async () => {
			const [promptText, sessionCard, replyText] = await Promise.all([
				prompt.locator(".wip-thread-meta").evaluate((el) => el.getBoundingClientRect().left),
				prompt.locator('.wip-thread-nested-session [data-component="PolishAgentSessionCard"]').evaluate((el) => el.getBoundingClientRect().left),
				posted.locator(".wip-thread-meta").evaluate((el) => el.getBoundingClientRect().left),
			]);
			return Math.max(Math.abs(promptText - sessionCard), Math.abs(promptText - replyText));
		}).toBeLessThanOrEqual(1);
		const metadata = posted.locator("[data-visibility-metadata]");
		const label = metadata.locator(".wip-thread-private__note");
		await expect(label).toHaveText("Only visible to you");
		const sampled = reducedMotion === "no-preference" ? metadata.evaluate((node) => new Promise<{ outgoing: boolean; incoming: boolean }>((resolve) => {
			const seen = { outgoing: false, incoming: false };
			const deadline = performance.now() + 2500;
			const sample = () => {
				const current = node.querySelector(".wip-thread-private__note");
				const filter = current ? getComputedStyle(current).filter : "";
				if (filter.startsWith("blur(") && Number.parseFloat(filter.slice(5)) > 0.1) {
					if (current?.textContent === "Only visible to you") seen.outgoing = true;
					if (current?.textContent === "Visible to everyone") seen.incoming = true;
				}
				if ((seen.outgoing && seen.incoming) || performance.now() >= deadline) resolve(seen);
				else requestAnimationFrame(sample);
			};
			requestAnimationFrame(sample);
		})) : null;
		await share.click();
		const sharedAt = Date.now();
		await expect(metadata.getByRole("status")).toHaveText("Visible to everyone");
		if (sampled) expect(await sampled).toEqual({ outgoing: true, incoming: true });
		else await expect(label).toHaveCSS("filter", "none");
		await expect(label).toHaveText("Visible to everyone");
		await expect.poll(async () => Date.now() - sharedAt >= 2_400 && await metadata.isVisible(), { timeout: 3_000, intervals: [100] }).toBe(true);
		await expect(metadata).toHaveCount(0, { timeout: 5_000 });
	});
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Work Item session cards hand off to tool calls with ${reducedMotion} motion`, async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E, "Requires a saved Butter Work Item build.");
		test.setTimeout(60_000);
		await page.setViewportSize({ width: 1600, height: 1100 });
		await page.emulateMedia({ reducedMotion });
		await page.goto(appUrl("/butter-v1"), { waitUntil: "domcontentloaded" });
		await page.getByRole("button", { name: "Select Agent activity", exact: true }).click();
		const frame = page.frameLocator('iframe[aria-label="Project Butter v2 Work Item"]');
		await frame.getByRole("button", { name: "5 agents", exact: true }).click({ timeout: 30_000 });
		await frame.getByRole("dialog", { name: "Add agent", exact: true })
			.getByRole("button", { name: "Jira Coding Agent", exact: true }).click();

		const card = frame.locator("[data-work-item-activity-card]").filter({ hasText: "Jira Coding Agent session 2" });
		const status = card.locator("[data-session-status]");
		const tool = card.locator("[data-activity-tool-call]");
		await expect(status).toHaveAttribute("data-session-status", "working");
		await expect(tool).toHaveAttribute("title", "Reading the work item", { timeout: 6_000 });
		await expect(card.getByText("Jira Coding Agent", { exact: true })).toHaveCount(0);
		if (reducedMotion === "no-preference") {
			const verticalSlide = await tool.evaluate(async (element) => {
				const deadline = performance.now() + 3_000;
				while (performance.now() < deadline && element.isConnected) {
					const label = element.querySelector(".work-item-activity-session-tool-label");
					if (label && Math.abs(new DOMMatrix(getComputedStyle(label).transform).m42) > 0.5) return true;
					await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
				}
				return false;
			});
			expect(verticalSlide).toBe(true);
			await expect(tool).toHaveAttribute("title", "Checking the onboarding guide");
		} else {
			await expect(tool.getByText("Reading the work item")).toHaveCSS("transform", "none");
			await expect(status.locator("[data-activity-status-part]")).toHaveCount(0);
		}

		await expect(status).toHaveAttribute("data-session-status", "needsInput", { timeout: 20_000 });
		await expect(status.getByText("Needs input", { exact: true })).toBeVisible();
		await expect(tool).toHaveCount(0);
		await expect(card.getByText("Jira Coding Agent", { exact: true })).toBeVisible();
	});
}

test("the saved Butter builds open Board and List as their catalog defaults", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_BOARD_LIST_BUILD_E2E, "Requires saved Butter Board and List builds.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1440, height: 1000 });
	const query = "?previewRuntime=saved";
	const previews = [
		{ slug: "jira-kanban", name: "Board", view: "board", content: "[data-board-column-content]" },
		{ slug: "jira-list", name: "List", view: "list", content: "[data-row-id]" },
	];
	const builds = new Set<string>();
	await page.route(/\/(?:prototypes\/butter|api\/butter-v2\/preview)(?:\/|\?|$)/u, (route) => route.abort());

	for (const { slug, name, view, content } of previews) {
		const catalog = appUrl(`/components/blocks/${slug}${query}`);
		const preview = page.locator("#preview");
		const selector = `iframe[aria-label="Project Butter v2 ${name}"]`;
		await page.goto(catalog, { waitUntil: "domcontentloaded" });
		const frame = page.frameLocator(selector);
		await expect(frame.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true", { timeout: 30_000 });
		await expect(frame.locator(content).first()).toBeVisible();
		await expect(frame.getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
		await expect(frame.getByRole("toolbar", { name: "Feedback and annotation tools", exact: true, includeHidden: true })).toHaveCount(0);
		const src = await preview.locator(selector).getAttribute("src");
		assert.ok(src);
		const build = new URL(src, catalog);
		expect(build.pathname).toMatch(new RegExp(`^/api/butter-v2/${view}/[a-z0-9-]+/index\\.html$`, "u"));
		builds.add(build.pathname);

		await preview.getByLabel(`Open ${slug} preview fullscreen`, { exact: true }).press("Enter");
		await expect(page).toHaveURL(appUrl(`/preview/blocks/${slug}${query}`));
		await expect(page.locator(selector)).toHaveAttribute("src", src);
		await expect(frame.locator(content).first()).toBeVisible({ timeout: 30_000 });
	}
	expect(builds.size).toBe(2);
});

test("the live Butter catalog opens Board and List on their named tabs", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_LIVE_E2E, "Requires a connected Butter live preview.");
	test.setTimeout(120_000);
	await page.setViewportSize({ width: 1440, height: 1000 });
	for (const { slug, name, view, content } of [
		{ slug: "jira-kanban", name: "Board", view: "board", content: "[data-board-column-content]" },
		{ slug: "jira-list", name: "List", view: "list", content: "[data-row-id]" },
	]) {
		const selector = `iframe[aria-label="Project Butter v2 ${name}"]`;
		const frame = page.frameLocator(selector);
		const assertLiveView = async () => {
			await expect(frame.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true", { timeout: 45_000 });
			await expect(frame.locator(content).first()).toBeVisible();
			const actual = await frame.locator("html").evaluate((element) => element.ownerDocument.URL);
			expect(actual).toBe(appUrl(`/prototypes/butter/teamwork/jira/full-butter?vpk-view=${view}`));
			await expect(frame.locator('script[src$="/@vite/client"]')).toHaveCount(1);
			await expect(frame.getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
			await expect(frame.getByRole("toolbar", { name: "Feedback and annotation tools", exact: true, includeHidden: true })).toHaveCount(0);
		};
		await page.goto(appUrl(`/components/blocks/${slug}`), { waitUntil: "domcontentloaded" });
		await assertLiveView();
		await page.locator("#preview").getByLabel(`Open ${slug} preview fullscreen`, { exact: true }).press("Enter");
		await expect(page).toHaveURL(appUrl(`/preview/blocks/${slug}`));
		await assertLiveView();
	}
});

test("a Butter clone shows on the project and component routes from its own saved build", async ({ page }) => {
	const clone = process.env.VPK_BUTTER_CLONE_E2E;
	test.skip(!clone, "Requires the slug of a built Butter project clone.");
	test.setTimeout(120_000);
	await page.setViewportSize({ width: 1440, height: 1000 });
	// A clone never needs the live checkout.
	await page.route(/\/prototypes\/butter(?:\/|\?|$)/u, (route) => route.abort());
	const cloneBuild = new RegExp(`^/api/butter-v2/clone-${clone}/[a-z0-9-]+/index\\.html$`, "u");
	const frameLocation = async (selector: string) => new URL(await page.locator(selector).evaluate((frame: HTMLIFrameElement) => frame.contentWindow?.location.href ?? ""));

	// The project route shows the whole clone, with Butter's own navigation.
	await page.goto(appUrl(`/butter-v2?clone=${clone}`), { waitUntil: "domcontentloaded" });
	const project = page.frameLocator('iframe[title="Full Butter"]');
	await expect(project.getByRole("tab", { name: "Board", exact: true })).toBeVisible({ timeout: 60_000 });
	await expect(project.getByRole("navigation", { name: "Sidebar", exact: true })).toBeVisible();
	expect((await frameLocation('iframe[title="Full Butter"]')).pathname).toMatch(cloneBuild);

	// Board and List come from the same build, each opening on its view without the product chrome.
	for (const { slug, name, content } of [
		{ slug: "jira-kanban", name: "Board", content: "[data-board-column-content]" },
		{ slug: "jira-list", name: "List", content: "[data-row-id]" },
	]) {
		await page.goto(appUrl(`/components/blocks/${slug}?clone=${clone}`), { waitUntil: "domcontentloaded" });
		const selector = `iframe[aria-label="Project Butter v2 ${name}"]`;
		const frame = page.frameLocator(selector);
		await expect(frame.getByRole("tab", { name, exact: true })).toHaveAttribute("aria-selected", "true", { timeout: 60_000 });
		await expect(frame.locator(content).first()).toBeVisible();
		await expect(frame.getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
		await expect(frame.getByRole("toolbar", { name: "Feedback and annotation tools", exact: true, includeHidden: true })).toHaveCount(0);
		expect((await frameLocation(selector)).pathname).toMatch(cloneBuild);

		await page.locator("#preview").getByLabel(`Open ${slug} preview fullscreen`, { exact: true }).press("Enter");
		await expect(page).toHaveURL(appUrl(`/preview/blocks/${slug}?clone=${clone}`));
		await expect(frame.locator(content).first()).toBeVisible({ timeout: 60_000 });
	}

	await page.goto(appUrl(`/preview/blocks/jira-work-item?clone=${clone}`), { waitUntil: "domcontentloaded" });
	const workItem = 'iframe[aria-label="Project Butter v2 Work Item"]';
	await expect(page.frameLocator(workItem).locator("[data-full-butter-work-item]")).toBeVisible({ timeout: 60_000 });
	await expect(page.frameLocator(workItem).getByRole("navigation", { name: "Sidebar", exact: true, includeHidden: true })).toHaveCount(0);
	const workItemUrl = await frameLocation(workItem);
	expect(workItemUrl.pathname).toMatch(cloneBuild);
	expect(workItemUrl.hash).toContain("preview=work-item");

	// The same route without the clone never shows it.
	await page.goto(appUrl("/components/blocks/jira-kanban?previewRuntime=saved"), { waitUntil: "load" });
	await expect(page.locator('iframe[src*="clone"]')).toHaveCount(0);

	// A name that isn't a clone says so in the frame.
	await page.goto(appUrl("/butter-v2?clone=no-such-clone"), { waitUntil: "domcontentloaded" });
	await expect(project.getByText("This VPK checkout has no Butter clone named no-such-clone.")).toBeVisible();
});
