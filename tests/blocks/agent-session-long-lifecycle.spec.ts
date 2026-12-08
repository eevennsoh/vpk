import { expect, test } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

const AGENT_SESSION_URL = appUrl("/components/blocks/agent-session");

test("Butter session multiple PRs show an expandable preview", async ({ page }) => {
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Agent sessions" }).click();
	await expect(page.getByRole("button", { name: "Multiple PRs", exact: true })).toHaveCount(0);
	const row = page.getByTestId("agent-session-row-lw-night-suite-session");
	const trigger = row.getByRole("group", { name: "2 pull requests" });
	await trigger.hover();
	const preview = page.getByRole("region", { name: "Pull requests" });
	await expect(preview).toBeVisible();
	await expect(preview.getByRole("listitem")).toHaveCount(2);
	await preview.getByRole("button", { name: /1853/ }).click();
	const openCard = preview.getByRole("group", { name: /Pull request #1853/ });
	await expect(openCard.getByText("acme/storefront")).toBeVisible();
	await expect(openCard.getByText("0/3 builds passed")).toBeVisible();
	await preview.getByRole("button", { name: /1852/ }).click();
	await expect(preview.getByRole("group", { name: /Pull request #1852/ }).getByText("3/3 builds passed")).toBeVisible();
	await page.mouse.move(0, 0);
	await expect(preview).toBeHidden();
	await trigger.focus();
	await expect(preview).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(preview).toBeHidden();
	await page.getByTestId("agent-session-row-lw-scope-thread").getByRole("group", { name: /Pull request #1306/ }).hover();
	await expect(page.getByRole("region", { name: "Pull request #1306 details" }).getByText("0/3 builds passed")).toBeVisible();
});

test("multiple PR details animate open and closed, and respect reduced motion", async ({ page }) => {
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Agent sessions" }).click();
	await page.getByRole("group", { name: "2 pull requests" }).hover();
	const card = page.getByRole("group", { name: /Pull request #1853/ });
	const button = card.getByRole("button", { name: /1853/ });
	const panel = card.locator('[data-slot="collapsible-content"]');
	const opening = await button.evaluate(async (node) => {
		if (node instanceof HTMLElement) node.click();
		await new Promise<void>((resolve) => setTimeout(resolve, 70));
		const content = node.closest('[data-pull-request]')?.querySelector('[data-slot="collapsible-content"]');
		return { height: content?.getBoundingClientRect().height ?? 0, animations: content?.getAnimations().length ?? 0 };
	});
	await expect(panel).toBeVisible();
	await expect.poll(() => panel.evaluate((node) => node.getBoundingClientRect().height)).toBeGreaterThan(60);
	await expect.poll(() => panel.evaluate((node) => node.getAnimations().length)).toBe(0);
	expect(opening.animations).toBeGreaterThan(0);
	expect(opening.height).toBeGreaterThan(0);
	expect(opening.height).toBeLessThan(await panel.evaluate((node) => node.getBoundingClientRect().height));
	const closing = await panel.evaluate(async (node) => {
		const before = node.getBoundingClientRect().height;
		node.closest('[data-pull-request]')?.querySelector("button")?.click();
		await new Promise<void>((resolve) => setTimeout(resolve, 70));
		return { before, during: node.getBoundingClientRect().height, animations: node.getAnimations().length };
	});
	expect(closing.animations).toBeGreaterThan(0);
	expect(closing.during).toBeGreaterThan(0);
	expect(closing.during).toBeLessThan(closing.before);
	await expect(panel).toBeHidden();
	await page.emulateMedia({ reducedMotion: "reduce" });
	await button.click();
	await expect(panel).toBeVisible();
	await expect.poll(() => panel.evaluate((node) => node.getAnimations().length)).toBe(0);
	await page.getByRole("button", { name: /1852.*Merged/ }).click();
	await expect(button).toHaveAttribute("aria-expanded", "false");
	await expect(page.getByRole("button", { name: /1852.*Merged/ })).toHaveAttribute("aria-expanded", "true");
});

test("catalog compares session sizes and permissions", async ({ page }) => {
	await page.setViewportSize({ width: 1600, height: 1000 });
	await page.goto(`${AGENT_SESSION_URL}#session-sizes-and-permissions`);
	const example = page.locator("#session-sizes-and-permissions");
	const local = example.getByRole("region", { name: "Local sessions" });
	const cloud = example.getByRole("region", { name: "Cloud sessions" });
	await expect(local.locator("article")).toHaveCount(4);
	await expect(cloud.locator("article")).toHaveCount(4);
	const row = cloud.locator("ul").first();
	await expect.poll(async () => (await row.boundingBox())?.width).toBeGreaterThan(420);
	await example.getByRole("button", { name: "Medium", exact: true }).click();
	await expect(row).toHaveCSS("width", "420px");
	await example.getByRole("button", { name: "Small", exact: true }).click();
	await expect(row).toHaveCSS("width", "280px");
	await example.getByRole("button", { name: "Private session" }).click();
	await expect(local.getByRole("img", { name: /Private session by/ }).first()).toBeVisible();
	await example.getByRole("button", { name: "Team session" }).click();
	await expect(example.getByRole("region", { name: "Cloud (Owner) sessions" }).locator("article")).toHaveCount(4);
	await expect(example.getByRole("region", { name: "Cloud (Viewer) sessions" }).locator("article")).toHaveCount(4);
	await expect(example.getByRole("region", { name: "Local sessions" })).toHaveCount(0);
	await example.getByRole("region", { name: "Cloud (Viewer) sessions" }).locator("article").first().click();
	await expect(page.locator('[data-rovo-chat-placement="floating"]').getByRole("group", { name: "Claude, used by Priya Raman" })).toBeVisible();
});

test("team session examples open owner and viewer conversations", async ({ page }) => {
	await page.setViewportSize({ width: 1600, height: 1000 });
	await page.goto(`${AGENT_SESSION_URL}#team-sessions`);
	const example = page.getByRole("heading", { name: "Team sessions", exact: true }).locator("xpath=../../..");
	const rows = example.locator("article");
	await expect(rows).toHaveCount(6);
	const launcher = page.getByRole("button", { name: "Open Rovo chat" });
	await expect(launcher).toHaveCount(1);
	await launcher.click();
	await expect(page.getByRole("textbox", { name: "Chat message input" })).toBeVisible();
	await page.getByRole("button", { name: "Close", exact: true }).click();
	await rows.nth(0).click();
	await expect(page.getByText("Checking the related work", { exact: true })).toBeVisible();
	await expect(page.getByRole("textbox", { name: "Chat message input" })).toBeEnabled();
	await rows.nth(3).click();
	const chat = page.locator('[data-rovo-chat-placement="floating"]');
	await expect(chat.getByRole("group", { name: "Claude, used by Priya Raman" })).toBeVisible();
	await expect(chat.getByRole("group", { name: "Session owner and status" })).toHaveCount(0);
	await expect(page.getByRole("textbox", { name: "Chat message input" })).toHaveCount(0);
	await rows.nth(5).click();
	await expect(chat.getByRole("group", { name: "Figma, used by Austin Lee" })).toBeVisible();
	await expect(page.getByText("The work is complete. The relevant details are ready for the team to review.")).toBeVisible();
	await expect(page.getByRole("region", { name: "Generated artifacts" }).getByText("Off-road suspension controls", { exact: true })).toBeVisible();
	await rows.nth(4).click();
	await expect(chat.getByRole("group", { name: "Canva, used by Jordan Okafor" })).toBeVisible();
	await page.getByRole("button", { name: /Prioritize off-road performance/ }).click();
	await expect(page.getByText("Thanks — I’ll continue with that direction.")).toBeVisible();
	await rows.nth(1).click();
	await expect(page.getByRole("textbox", { name: "Chat message input" })).toBeEnabled();
});

for (const width of [1280, 1000]) {
	test(`team session rows do not show a row tooltip at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 720 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.clock.install();
		await page.goto(appUrl("/components/blocks/agent-assignment"));
		await page.getByRole("button", { name: "Edit agents", exact: true }).first().click();
		await page.getByRole("button", { name: /(?:\d+ )?using agents?/iu }).click();
		const card = page.getByTestId("agent-session-row-readiness-checker").locator("article");
		await page.mouse.move(0, 0);
		await card.hover({ position: { x: 8, y: 8 } });
		const tooltip = page.locator('[data-slot="tooltip-content"]').filter({ hasText: "only Priya Raman can act on it" });
		await page.clock.fastForward(1000);
		await expect(tooltip).toHaveCount(0);
	});
}

test("long session lifecycle glyphs match the short row's 24px slot", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(`${AGENT_SESSION_URL}#local-—-long`);
	for (const [section, states] of [
		["Local — Large", ["Complete"]],
		["Cloud — Large", ["Working", "Needs input", "Complete"]],
	] as const) {
		const example = page.getByRole("heading", { name: section }).locator("xpath=../../..");
		for (const state of states) {
			const indicator = example.getByRole("button", { name: state, exact: true }).first();
			const glyph = state === "Working" ? indicator.locator('[data-slot="spinner"]') : indicator.locator('[data-slot="icon-tile"]');
			const slot = state === "Working" ? glyph.locator("..") : glyph;
			await expect(slot).toHaveCSS("width", "24px");
			await expect(slot).toHaveCSS("height", "24px");
			if (state === "Working") {
				await expect(glyph).toHaveCSS("width", "16.75px");
				await expect(glyph).toHaveCSS("height", "16.75px");
			} else {
				await expect(glyph.locator("svg")).toHaveCSS("width", "12px");
				await expect(glyph.locator("svg")).toHaveCSS("height", "12px");
			}
		}
	}
});

test("viewer and owner working indicators stay centered in the assignment menu", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Board", exact: true }).click();
	const trigger = page.getByRole("button", { name: "2 agents: Working" });
	await trigger.focus();
	await page.keyboard.press("Enter");
	const menu = page.locator('[aria-label="Agent assignment"]');
	await expect(menu).toBeVisible();
	const indicators = menu.locator('[aria-label="Working"]');
	await expect(indicators).toHaveCount(2);
	for (const indicator of await indicators.all()) {
		const slot = await indicator.boundingBox();
		const spinner = await indicator.locator('[data-slot="spinner"]').boundingBox();
		if (slot === null || spinner === null) throw new Error("Working indicator must be visible");
		expect(spinner.x + spinner.width / 2).toBeCloseTo(slot.x + slot.width / 2, 1);
		expect(spinner.y + spinner.height / 2).toBeCloseTo(slot.y + slot.height / 2, 1);
	}
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Jira agent chin swaps its status for a chevron on hover and keyboard focus (${reducedMotion})`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion });
		const demo = page.locator("#agent-activity-states-experimental-v2");
		for (const state of ["1 agent as owner", "1-n agents as owner", "Needs input"]) {
			await page.goto(appUrl("/components/blocks/jira-issue#agent-activity-states-experimental-v2"));
			await demo.getByRole("button", { name: state, exact: true }).click();
			const row = demo.locator('[data-slot="jira-issue-agent-row"]').first();
			const status = row.locator('[data-slot="jira-issue-agent-status-icon"]');
			const chevron = row.locator('[data-slot="jira-issue-agent-chevron"]');
			await page.mouse.move(0, 0);
			await expect(status).toBeVisible();
			await expect(chevron).toBeHidden();
			const restingBox = await row.locator('[data-slot="jira-issue-agent-status-affordance"]').boundingBox();
			await row.hover();
			await expect(status).toBeHidden();
			await expect(chevron).toBeVisible();
			await expect(chevron.locator("svg")).toHaveCSS("width", "12px");
			await expect(chevron.locator("svg")).toHaveCSS("height", "12px");
			const hoveredBox = await row.locator('[data-slot="jira-issue-agent-status-affordance"]').boundingBox();
			if (restingBox === null || hoveredBox === null) throw new Error("Status affordance is not laid out");
			expect(await chevron.boundingBox()).toEqual(hoveredBox);
			expect(hoveredBox.width).toBeCloseTo(restingBox.width, 2);
			expect(hoveredBox.height).toBeCloseTo(restingBox.height, 2);
			await page.mouse.move(0, 0);
			await expect(status).toBeVisible();
			await expect(chevron).toBeHidden();
			const trigger = row.locator("button").first();
			await trigger.focus();
			await page.keyboard.press("Shift+Tab");
			await page.keyboard.press("Tab");
			await expect(trigger).toBeFocused();
			await expect(status).toBeHidden();
			await expect(chevron).toBeVisible();
			await page.keyboard.press("Enter");
			const flyout = page.locator('[data-slot="popover-content"][aria-label="Agent assignment"]');
			await expect(flyout).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(flyout).toBeHidden();
		}
	});
}

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	for (const width of [1440, 900]) {
		test(`Jira Expired option retains the session list while deleting at ${width}px (${reducedMotion})`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion });
			await page.setViewportSize({ width, height: 900 });
			await page.goto(appUrl("/components/blocks/jira-issue#agent-activity-states-experimental-v2"), { waitUntil: "domcontentloaded" });
			const demo = page.locator("#agent-activity-states-experimental-v2");
			await demo.getByRole("button", { name: "Expired", exact: true }).click();
			await demo.locator('[data-slot="jira-issue-agent-row"] button').click();
			const flyout = page.locator('[data-slot="popover-content"][aria-label="Agent assignment"]');
			await expect(flyout).toBeVisible();
			await expect(flyout.locator("article")).toHaveCount(4);
			await expect.poll(() => flyout.evaluate((node) => (
				node.getAnimations().filter((animation) => animation.playState === "running").length
			))).toBe(0);
			await expect(flyout.getByRole("button", { name: "New session", exact: true })).toBeVisible();
			const viewer = flyout.locator("li").filter({ hasText: "Cursor with Andrew Park" });
			const info = viewer.getByRole("button", { name: "Someone is using an agent. Only they can see the work.", exact: true });
			await page.mouse.move(0, 0);
			await expect(info).toBeVisible();
			await expect(info).toHaveCSS("opacity", "1");
			await expect(info.locator("..")).toHaveCSS("opacity", "1");
			await expect(viewer.getByRole("button", { name: /^(Working|Needs input|Complete)$/u })).toHaveCount(0);
			await expect(viewer.locator('[data-agent-session-lifecycle-current]')).toHaveCount(0);
			await viewer.locator("article").hover({ position: { x: 8, y: 8 } });
			const viewerTooltip = page.locator('[data-slot="tooltip-content"]').filter({ hasText: "Someone is using an agent." });
			await expect(viewerTooltip).toBeVisible();
			await expect(viewerTooltip).toHaveCSS("width", "240px");
			await expect(viewerTooltip).toHaveCSS("white-space", "normal");
			await expect(viewerTooltip).toHaveText("Someone is using an agent. Only they can see the work.");
			await expect(viewerTooltip).toHaveJSProperty("textContent", "Someone is using an agent. Only they can see the work.");
			await page.mouse.move(0, 0);
			await expect(viewerTooltip).toBeHidden();
			await info.focus();
			await page.keyboard.press("Tab");
			await page.keyboard.press("Shift+Tab");
			await expect(info).toBeFocused();
			await expect(viewerTooltip).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(viewerTooltip).toBeHidden();
			await expect(flyout).toBeVisible();
			const expired = flyout.getByTestId("agent-session-row-claude-expired-session");
			await expect(expired).toContainText("Claude session expired");
			await expect(expired).toContainText("29d");
			await expired.locator("article").hover();
			const tooltip = page.locator('[data-slot="tooltip-content"]').filter({
				hasText: "Agent sessions are only kept for 28 days. This session can't be resumed.",
			});
			await expect(tooltip).toBeVisible();
			const more = expired.getByRole("button", { name: "More actions for Claude session expired" });
			const size = await more.boundingBox();
			expect(size?.width).toBe(24);
			expect(size?.height).toBe(24);
			await more.click();
			await expect(tooltip).toBeHidden();
			await expect(page.getByRole("menuitem")).toHaveText(["Delete"]);
			await expect(flyout).toBeVisible();
			await page.keyboard.press("Escape");
			await expect(more).toBeFocused();
			await page.keyboard.press("Enter");
			await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
			await expect(expired).toHaveCount(0);
			await expect(flyout.locator("article")).toHaveCount(3);
			await expect(flyout).toBeVisible();
		});

		test(`expired row explains retention and offers Delete at ${width}px (${reducedMotion})`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion });
			await page.setViewportSize({ width, height: 900 });
			await page.goto(`${AGENT_SESSION_URL}#cloud-—-long`, { waitUntil: "domcontentloaded" });
			const cloudLong = page.getByRole("heading", { name: "Cloud — Large" }).locator("xpath=../../..");
			const expired = cloudLong.locator("section").filter({
				has: page.getByText("Expired", { exact: true }),
			}).getByTestId("agent-session-row-cloud-figma-with-austin");
			const more = expired.getByRole("button", { name: "More actions for Hand off the off-road suspension controls to engineering" });
			await expect(more).toBeVisible();
			const size = await more.boundingBox();
			expect(size?.width).toBe(24);
			expect(size?.height).toBe(24);
			const tooltip = page.locator('[data-slot="tooltip-content"]').filter({
				hasText: "Agent sessions are only kept for 28 days. This session can't be resumed.",
			});
			await expired.locator("article").hover({ position: { x: 8, y: 8 } });
			await expect(tooltip).toBeVisible();
			await expect(tooltip).toHaveText("Agent sessions are only kept for 28 days. This session can't be resumed.");
			await expect(tooltip).toHaveCSS("width", "240px");
			await expect(tooltip).toHaveCSS("white-space", "normal");
			await expect(tooltip).toHaveJSProperty("textContent", "Agent sessions are only kept for 28 days. This session can't be resumed.");
			await more.click();
			await expect(tooltip).toBeHidden();
			await expect(page.getByRole("menuitem")).toHaveText(["Delete"]);
			await page.keyboard.press("Escape");
			await expect(more).toBeFocused();
			await page.keyboard.press("Enter");
			await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
			await expect(expired).toHaveCount(0);
		});
	}
}

test("the manual cloud demo blurs status in and out of Idle", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(`${AGENT_SESSION_URL}#cloud-session-animation`, { waitUntil: "domcontentloaded" });
	const demo = page.locator("#cloud-session-animation");
	const controls = demo.getByRole("group", { name: "Cloud session state" });
	const idle = controls.getByRole("button", { name: "Idle", exact: true });
	const needsInput = controls.getByRole("button", { name: "Needs input", exact: true });
	const working = controls.getByRole("button", { name: "Working", exact: true });
	const complete = controls.getByRole("button", { name: "Complete", exact: true });
	const cloud = demo.getByRole("region", { name: "Manual cloud session" });
	const name = cloud.locator('[data-agent-session-agent] [title="Claude"]');
	const status = cloud.locator("[data-agent-session-lifecycle-label]");
	const activity = cloud.locator("[data-agent-session-tool-call]");
	async function expectBlur(action: () => Promise<void>) {
		const [blurred] = await Promise.all([
			cloud.evaluate(async (element) => {
				const started = performance.now();
				while (performance.now() - started < 5_000) {
					const label = element.querySelector("[data-agent-session-lifecycle-label]");
					if (label && Number.parseFloat(getComputedStyle(label).filter.slice(5)) > 0) return true;
					await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
				}
				return false;
			}),
			action(),
		]);
		expect(blurred).toBe(true);
	}

	await expect(controls.getByRole("button")).toHaveText(["Idle", "Needs input", "Working", "Complete"]);
	await expect(idle).toHaveAttribute("aria-pressed", "true");
	await expect(name).toBeVisible();
	await expect(status).toHaveCount(0);
	await expectBlur(() => needsInput.press("Enter"));
	await expect(needsInput).toHaveAttribute("aria-pressed", "true");
	await expect(status).toHaveCSS("filter", "blur(0px)");
	await expectBlur(() => idle.click());
	await expect(status).toHaveCount(0);

	await expectBlur(() => working.click());
	await expect(activity).toHaveText("Reading suspension code");
	await expect(activity).toHaveText("Running off-road test suite", { timeout: 7_000 });
	await expect(activity).toHaveText("Reading suspension code");
	await expect(working).toHaveAttribute("aria-pressed", "true");
	await expectBlur(() => idle.click());
	await expect(status).toHaveCount(0);
	await expect(activity).toHaveCount(0);
	await expect(name).toBeVisible();

	await working.click();
	await expect(activity).toHaveText("Reading suspension code");
	await working.press("ArrowRight");
	await expect(complete).toBeFocused();
	await complete.press("Enter");
	await expect(complete).toHaveAttribute("aria-pressed", "true");
	await expect(status).toHaveText("Complete");
	await expect(activity).toHaveCount(0);
});

test("Needs input and Complete blur out before Working blurs in", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(`${AGENT_SESSION_URL}#cloud-session-animation`, { waitUntil: "domcontentloaded" });
	const demo = page.locator("#cloud-session-animation");
	const controls = demo.getByRole("group", { name: "Cloud session state" });
	const cloud = demo.getByRole("region", { name: "Manual cloud session" });

	for (const [state, label] of [["needs-input", "Needs input"], ["complete", "Complete"]] as const) {
		await controls.getByRole("button", { name: label, exact: true }).click();
		await expect(cloud.locator(`[data-agent-session-lifecycle-label="${state}"]`)).toHaveCSS("filter", "blur(0px)");

		const transition = await demo.evaluate(async (example, state) => {
			const card = example.querySelector('[aria-label="Manual cloud session"]');
			const outgoing = card?.querySelector(`[data-agent-session-lifecycle-label="${state}"]`);
			const working = Array.from(example.querySelectorAll<HTMLButtonElement>('[aria-label="Cloud session state"] button'))
				.find((button) => button.textContent?.trim() === "Working");
			if (!card || !outgoing || !working) throw new Error("The cloud session transition could not start");

			let exitBlur = false;
			let enterBlur = false;
			let overlap = false;
			const started = performance.now();
			working.click();
			while (performance.now() - started < 5_000) {
				await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
				if (outgoing.isConnected) {
					exitBlur ||= Number.parseFloat(getComputedStyle(outgoing).filter.slice(5)) > 0;
				}
				const incoming = card.querySelector('[data-agent-session-lifecycle-label="running"]');
				if (!incoming) continue;
				overlap ||= outgoing.isConnected;
				const { filter, opacity } = getComputedStyle(incoming);
				enterBlur ||= Number.parseFloat(filter.slice(5)) > 0;
				if (filter === "blur(0px)" && opacity === "1") return { exitBlur, enterBlur, overlap };
			}
			throw new Error("The Working label did not finish entering");
		}, state);
		expect.soft(transition, label + " → Working").toEqual({ exitBlur: true, enterBlur: true, overlap: false });
	}
});

test("Complete to Working keeps the agent name visible when the pull request leaves", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(`${AGENT_SESSION_URL}#cloud-session-animation`, { waitUntil: "domcontentloaded" });
	const demo = page.locator("#cloud-session-animation");
	const card = demo.getByRole("region", { name: "Manual cloud session" });
	const controls = demo.getByRole("group", { name: "Cloud session state" });
	await controls.getByRole("button", { name: "Complete", exact: true }).click();
	await expect(card.getByRole("group", { name: "Pull request #124: Cargo retract" })).toBeVisible();
	await expect(card.locator('[data-agent-session-lifecycle-label="complete"]')).toHaveCSS("opacity", "1");

	const stayedVisible = await demo.evaluate(async (example) => {
		const card = example.querySelector('[aria-label="Manual cloud session"]');
		const nameSelector = '[data-agent-session-agent] [title="Claude"]';
		const name = card?.querySelector(nameSelector);
		const working = Array.from(example.querySelectorAll<HTMLButtonElement>('[aria-label="Cloud session state"] button'))
			.find((button) => button.textContent?.trim() === "Working");
		if (!card || !name || !working) throw new Error("Cloud session controls or agent name did not mount");
		const startX = name.getBoundingClientRect().left;
		let steady = true;
		working.click();
		const started = performance.now();
		while (performance.now() - started < 3_000) {
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			steady &&= card.querySelector(nameSelector) === name && Math.abs(name.getBoundingClientRect().left - startX) <= 1;
			for (let element: Element | null = name; element && element !== card; element = element.parentElement) {
				steady &&= getComputedStyle(element).opacity === "1" && !element.hasAttribute("inert");
			}
			if (!card.querySelector("[data-session-pr-title]")) return steady;
		}
		throw new Error("The pull request did not leave the Working metadata");
	});
	expect(stayedVisible).toBe(true);
});

test("the manual cloud demo fades metadata while keeping the avatar stack steady", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(`${AGENT_SESSION_URL}#cloud-session-animation`, { waitUntil: "domcontentloaded" });
	const demo = page.locator("#cloud-session-animation");
	const card = demo.getByRole("region", { name: "Manual cloud session" });
	const controls = demo.getByRole("group", { name: "Cloud session state" });
	await controls.getByRole("button", { name: "Needs input", exact: true }).click();
	await expect(card.getByText("Needs input", { exact: true })).toBeVisible();

	const transitions = await demo.evaluate(async (example) => {
		const card = example.querySelector('[aria-label="Manual cloud session"]');
		const avatarSelector = '[data-slot="avatar-group"]';
		const avatars = card?.querySelector(avatarSelector);
		if (!card || !avatars) throw new Error("Cloud session identity did not mount");
		const avatarBounds = avatars.getBoundingClientRect();
		const avatarsStayedSteady = () => {
			if (card.querySelector(avatarSelector) !== avatars || avatars.closest("[inert]")) return false;
			for (let element: Element | null = avatars; element && element !== card; element = element.parentElement) {
				const { opacity, visibility } = getComputedStyle(element);
				if (opacity !== "1" || visibility !== "visible" || element.getAttribute("aria-hidden") === "true") return false;
			}
			const bounds = avatars.getBoundingClientRect();
			return Math.abs(bounds.x - avatarBounds.x) <= 1 && Math.abs(bounds.y - avatarBounds.y) <= 1
				&& Math.abs(bounds.width - avatarBounds.width) <= 1 && Math.abs(bounds.height - avatarBounds.height) <= 1;
		};

		const metadata = () => card.querySelector("[data-agent-session-metadata]");
		const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		const timestampX = (row: Element) => {
			const timestamp = row.querySelector("[data-last-update]");
			if (!timestamp) throw new Error("Cloud session timestamp did not mount");
			return timestamp.getBoundingClientRect().left;
		};
		const selectState = (state: string) => {
			const control = Array.from(example.querySelectorAll<HTMLButtonElement>('[aria-label="Cloud session state"] button'))
				.find((button) => button.textContent?.trim() === state);
			if (!control) throw new Error("Missing state control: " + state);
			control.click();
		};
		const sample = async (state: string) => {
			const previous = metadata();
			if (!previous) throw new Error("Outgoing metadata did not mount");
			const oldX = timestampX(previous);
			let newX: number | undefined;
			let exitStarted: number | undefined;
			let entryStarted: number | undefined;
			let maxDrift = 0;
			let sawExit = false;
			let sawEntry = false;
			let sawInert = false;
			let steadyAvatars = true;
			let toolSlideIn = false;
			let toolSlideOut = false;
			const started = performance.now();
			selectState(state);
			while (performance.now() - started < 5_000) {
				await nextFrame();
				steadyAvatars &&= avatarsStayedSteady();
				const row = metadata();
				const time = row?.querySelector('[data-agent-session-metadata-field="time"]');
				if (!row || !time) continue;
				const opacity = Number(getComputedStyle(time).opacity);
				const x = timestampX(row);
				const tool = row.querySelector('[data-agent-session-metadata-field="tool-call"]');
				const byline = tool?.querySelector('[data-slot="cycling-byline"]');
				const toolLabel = byline?.querySelector(".truncate");
				if (tool && byline && toolLabel && Number(getComputedStyle(tool).opacity) * Number(getComputedStyle(toolLabel).opacity) > 0.05) {
					const offset = toolLabel.getBoundingClientRect().top - byline.getBoundingClientRect().top;
					toolSlideIn ||= state === "Working" && offset < -1;
					toolSlideOut ||= state === "Complete" && offset > 1;
				}
				if (newX === undefined && Math.abs(x - oldX) <= 1) {
					sawExit ||= opacity > 0 && opacity < 1;
					if (time.matches('[inert][aria-hidden="true"]')) {
						exitStarted ??= performance.now();
						sawInert = true;
					}
					maxDrift = Math.max(maxDrift, Math.abs(x - oldX));
					continue;
				}
				newX ??= x;
				entryStarted ??= performance.now();
				maxDrift = Math.max(maxDrift, Math.abs(x - newX));
				sawEntry ||= opacity > 0 && opacity < 1;
				if (opacity === 1) {
					return {
						sawExit,
						sawEntry,
						sawInert,
						steadyAvatars,
						toolSlideIn,
						toolSlideOut,
						exitMs: exitStarted === undefined ? 0 : entryStarted - exitStarted,
						enterMs: performance.now() - entryStarted,
						maxDrift,
						slotChange: x - oldX,
						hasName: Boolean(row.querySelector('[title="Claude"]')),
						hasPullRequest: Boolean(row.querySelector("[data-session-pr-title]")),
						hasToolCall: Boolean(row.querySelector("[data-agent-session-tool-call]")),
					};
				}
			}
			throw new Error(state + " metadata did not settle");
		};

		const working = await sample("Working");
		const complete = await sample("Complete");
		const needsInput = await sample("Needs input");
		selectState("Complete");
		const started = performance.now();
		while (!metadata()?.querySelector(":scope > [inert]")) {
			if (performance.now() - started > 2_000) throw new Error("Complete metadata did not start its exit");
			await nextFrame();
		}
		selectState("Idle");
		return { working, complete, needsInput };
	});

	for (const transition of Object.values(transitions)) {
		expect(transition).toMatchObject({ sawExit: true, sawEntry: true, sawInert: true, steadyAvatars: true });
		expect(transition.maxDrift).toBeLessThanOrEqual(1);
		expect(transition.exitMs).toBeGreaterThan(175);
		expect(transition.enterMs).toBeGreaterThan(275);
	}
	expect(transitions.working).toMatchObject({ hasName: false, hasPullRequest: false, hasToolCall: true, toolSlideIn: true });
	expect(transitions.working.slotChange).toBeLessThan(-20);
	expect(transitions.complete).toMatchObject({ hasName: true, hasPullRequest: true, hasToolCall: false, toolSlideOut: true });
	expect(transitions.complete.slotChange).toBeGreaterThan(20);
	expect(transitions.needsInput).toMatchObject({ hasName: true, hasPullRequest: false, hasToolCall: false });
	expect(transitions.needsInput.slotChange).toBeLessThan(-20);
	await expect(controls.getByRole("button", { name: "Idle", exact: true })).toHaveAttribute("aria-pressed", "true");
	await expect(card.locator("[data-agent-session-lifecycle-label]")).toHaveCount(0);
	await expect(card.locator("[data-agent-session-metadata]")).toHaveCSS("opacity", "1");
	await expect(card.locator("[data-session-pr-title]")).toHaveCount(0);
});

test("State change drives the cloud card's updated tool-call handoff", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(`${AGENT_SESSION_URL}#state-change`, { waitUntil: "domcontentloaded" });
	const demo = page.locator("#state-change");
	const controls = demo.getByLabel("Session state", { exact: true });
	const cloud = demo.getByRole("region", { name: "Cloud card in State change" });
	const local = demo.getByRole("region", { name: "Local card in State change" });
	const standardCloud = page.getByRole("region", { name: "Manual cloud session" }).locator("ul");
	const activity = cloud.locator("[data-agent-session-tool-call]");
	await expect(demo.locator('[data-testid^="agent-session-row-"]')).toHaveCount(2);
	await expect(cloud.locator("ul")).toHaveCSS("width", await standardCloud.evaluate((card) => getComputedStyle(card).width));
	await expect(cloud.locator("ul")).toHaveCSS("border-top-width", "1px");
	await expect(cloud.locator("ul")).toHaveCSS("border-radius", "8px");
	await expect(local.locator("ul")).toHaveCSS("width", "280px");
	await expect(local.getByText("Working", { exact: true })).toHaveCount(0);
	await expect(local.getByRole("img", { name: "Working", exact: true })).toBeVisible();
	await expect(activity).toHaveText("Reading suspension code");
	await controls.getByRole("button", { name: "Needs input", exact: true }).click();
	await expect(local.getByText("Needs input", { exact: true })).toHaveCount(0);
	await expect(local.getByRole("img", { name: "Needs input", exact: true })).toBeVisible();
	await expect(cloud.getByRole("button", { name: "Needs input", exact: true })).toBeVisible();
	await expect(activity).toHaveCount(0);
	await expect(cloud.locator('[data-agent-session-agent] [title="Claude"]')).toBeVisible();
	await controls.getByRole("button", { name: "Working", exact: true }).click();
	await expect(activity).toHaveText("Reading suspension code");
	await expect(activity).toHaveText("Updating damping logic");
	await controls.getByRole("button", { name: "Complete", exact: true }).click();
	await expect(local.getByText("Complete", { exact: true })).toBeVisible();
	await expect(local.getByRole("button", { name: "Complete", exact: true })).toBeVisible();
	await expect(cloud.getByText("Complete", { exact: true })).toBeVisible();
});

test("the Cloud sessions example reveals Working before handing off to tool calls", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(AGENT_SESSION_URL, { waitUntil: "domcontentloaded" });
	const example = page.locator("#session-sizes-and-permissions");
	const row = example.getByRole("region", { name: "Cloud sessions" }).getByTestId("agent-session-row-cloud-suspension-refactor");
	const name = row.locator('[data-agent-session-agent] [title="Claude"]');
	const activity = row.locator("[data-agent-session-tool-call]");
	await expect(name).toBeVisible();
	await expect(row.locator('[data-agent-session-lifecycle-label="running"]')).toHaveCount(0);
	await expect(row.locator("[data-agent-session-lifecycle-glyph]")).toHaveCount(0);
	await expect(activity).toHaveCount(0);
	await row.scrollIntoViewIfNeeded();
	const handoff = await row.evaluate(async (element) => {
		const outgoing = element.querySelector('[data-agent-session-metadata-field="agent"]');
		if (!outgoing) throw new Error("Missing cloud session agent name");
		const started = performance.now();
		let sawBlur = false;
		let sawGlyph = false;
		let sawExit = false;
		let sawToolCallFadeIn = false;
		let exitedBeforeWorkingSettled = false;
		while (performance.now() - started < 5_000) {
			const working = element.querySelector('[data-agent-session-lifecycle-label="running"]');
			const glyph = element.querySelector("[data-agent-session-lifecycle-glyph]");
			const style = working ? getComputedStyle(working) : null;
			sawBlur ||= Boolean(style && style.filter !== "none" && style.filter !== "blur(0px)" && Number(style.opacity) < 0.99);
			sawGlyph ||= Boolean(glyph);
			const metadata = element.querySelector("[data-agent-session-metadata]");
			if (outgoing.isConnected && Number(getComputedStyle(outgoing).opacity) < 1) {
				sawExit = true;
				exitedBeforeWorkingSettled ||= style?.filter !== "blur(0px)" || Number(style.opacity) < 0.99;
			}
			const toolField = metadata?.querySelector('[data-agent-session-metadata-field="tool-call"]');
			const toolCall = toolField?.querySelector("[data-agent-session-tool-call]");
			const label = toolCall?.querySelector(".truncate");
			const timestamp = metadata?.querySelector("[data-last-update]");
			if (metadata && toolField && toolCall && label && timestamp) {
				const opacity = Number(getComputedStyle(toolField).opacity);
				sawToolCallFadeIn ||= opacity > 0 && opacity < 1;
				if (opacity === 1) return {
					sawBlur,
					sawGlyph,
					sawExit,
					sawToolCallFadeIn,
					exitedBeforeWorkingSettled,
					namePresent: Boolean(metadata.querySelector('[title="Claude"]')),
					fullyShown: label.clientWidth >= label.scrollWidth,
					afterTimestamp: Boolean(timestamp.compareDocumentPosition(toolCall) & Node.DOCUMENT_POSITION_FOLLOWING),
				};
			}
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		}
		throw new Error("The Working entrance did not reach the tool calls");
	});
	expect(handoff).toMatchObject({
		sawBlur: true,
		sawGlyph: true,
		sawExit: true,
		sawToolCallFadeIn: true,
		exitedBeforeWorkingSettled: false,
		namePresent: false,
		fullyShown: true,
		afterTimestamp: true,
	});
	await expect(activity).toHaveText("Reading suspension code");
	await expect(name).toHaveCount(0);
	await expect(row.getByRole("group", { name: "Claude, used by Priya Raman" })).toBeVisible();
	await example.getByRole("button", { name: "Medium", exact: true }).click();
	await expect(activity).toHaveCount(0);
	await example.getByRole("button", { name: "Large", exact: true }).click();
	await expect(name).toBeVisible();
});

test("the first tool call fits after the timestamp on a narrow cloud session", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(AGENT_SESSION_URL, { waitUntil: "domcontentloaded" });
	const example = page.locator("#session-sizes-and-permissions");
	const row = example.getByRole("region", { name: "Cloud sessions" }).getByTestId("agent-session-row-cloud-suspension-refactor");
	await row.locator("..").evaluate((list) => { list.style.width = "320px"; });
	await row.scrollIntoViewIfNeeded();
	await expect(row.locator("[data-agent-session-tool-call]")).toHaveText("Reading suspension code");
	const fitsAfterTimestamp = await row.evaluate((element) => {
		const timestamp = element.querySelector("[data-last-update]");
		const activity = element.querySelector("[data-agent-session-tool-call]");
		const metadata = element.querySelector("[data-agent-session-metadata]");
		if (!timestamp || !activity || !metadata) throw new Error("Missing Working metadata");
		const bounds = activity.getBoundingClientRect();
		return bounds.width > 0 && bounds.left >= timestamp.getBoundingClientRect().right && bounds.right <= metadata.getBoundingClientRect().right + 1;
	});
	expect(fitsAfterTimestamp).toBe(true);
});

test("Jira for you keeps the timestamp steady and shows the full tool label during its entrance", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1411, height: 1138 });
	await page.goto(`${AGENT_SESSION_URL}#jira-for-you`, { waitUntil: "domcontentloaded" });
	const row = page.locator("#jira-for-you").getByTestId("agent-session-row-cloud-suspension-refactor");
	await expect(row.locator('[title="Claude"]')).toBeVisible();
	const handoff = await row.evaluate(async (element) => {
		const started = performance.now();
		let workingTimestampX: number | undefined;
		let timestampDrift = 0;
		let runningStarted: number | undefined;
		let visibleFrames = 0;
		let overflow = 0;
		while (performance.now() - started < 9_000) {
			const metadata = element.querySelector("[data-agent-session-metadata]");
			const timestamp = metadata?.querySelector("[data-last-update]");
			const activity = metadata?.querySelector("[data-agent-session-tool-call]");
			if (activity && timestamp) {
				const x = timestamp.getBoundingClientRect().left;
				workingTimestampX ??= x;
				timestampDrift = Math.max(timestampDrift, Math.abs(x - workingTimestampX));
			}
			const label = activity?.querySelector('[data-slot="cycling-byline"] .truncate');
			if (label?.textContent === "Running off-road test suite") {
				runningStarted ??= performance.now();
				if (Number(getComputedStyle(label).opacity) > 0.1) {
					visibleFrames += 1;
					overflow = Math.max(overflow, label.scrollWidth - label.clientWidth);
				}
				if (performance.now() - runningStarted >= 250) return { timestampDrift, visibleFrames, overflow };
			}
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		}
		throw new Error("The tool calls did not reach the test-suite label");
	});
	expect(handoff.timestampDrift).toBeLessThanOrEqual(1);
	expect(handoff.visibleFrames).toBeGreaterThan(0);
	expect(handoff.overflow).toBe(0);
});

test("the cloud comparison loops its tool calls and stays Working", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(`${AGENT_SESSION_URL}#session-sizes-and-permissions`, { waitUntil: "domcontentloaded" });
	const row = page.locator("#session-sizes-and-permissions").getByRole("region", { name: "Cloud sessions" }).getByTestId("agent-session-row-cloud-suspension-refactor");
	await row.scrollIntoViewIfNeeded();
	const toolCall = row.locator("[data-agent-session-tool-call]");
	for (const label of ["Reading suspension code", "Updating damping logic", "Running off-road test suite", "Reading suspension code"]) {
		await expect(toolCall).toHaveText(label);
	}
	await expect(row.getByRole("button", { name: "Working", exact: true })).toBeVisible();
});

test("owner cloud tool calls loop and resize after the timestamp", async ({ page }) => {
	const hookWarnings: string[] = [];
	page.on("console", (message) => {
		if (message.text().includes("final argument passed to useEffect changed size")) {
			hookWarnings.push(message.text());
		}
	});
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto(AGENT_SESSION_URL, { waitUntil: "domcontentloaded" });
	const cloudLongHeading = page.getByRole("heading", { name: "Cloud — Large" });
	await expect(cloudLongHeading).toBeVisible();

	const workingRows = cloudLongHeading
		.locator("xpath=../../..")
		.getByTestId("agent-session-row-cloud-suspension-refactor");
	await expect(workingRows).toHaveCount(2);

	for (const row of await workingRows.all()) {
		await expect(row.locator('[data-agent-session-agent] [title="Claude"]')).toBeVisible();
		await expect(row.getByRole("group", { name: "Claude, used by Priya Raman" })).toBeVisible();
	}

	const ownerRow = workingRows.first();
	await ownerRow.scrollIntoViewIfNeeded();
	await expect(ownerRow.locator("[data-agent-session-tool-call]")).toBeVisible();
	const working = await ownerRow.getByRole("button", { name: "Working", exact: true }).boundingBox();
	const article = await ownerRow.locator("article").boundingBox();
	if (!working || !article) throw new Error("Cloud session metadata is not laid out");
	expect(Math.abs(working.y + working.height / 2 - article.y - article.height / 2)).toBeLessThanOrEqual(1);
	const cycle = await ownerRow.evaluate(async (row) => {
		const avatars = row.querySelector('[data-slot="avatar-group"]');
		const call = row.querySelector("[data-agent-session-tool-call]");
		const byline = call?.querySelector('[data-slot="cycling-byline"]');
		const separator = call?.previousElementSibling;
		const timestamp = row.querySelector("[data-last-update]");
		if (!avatars || !call || !byline || !separator || !timestamp) {
			throw new Error("Working session byline is missing");
		}

		const steps: Array<{ label: string; width: number }> = [];
		const textRange = document.createRange();
		const started = performance.now();
		let maxOffset = 0;
		let maxGap = 0;
		let maxBoundaryOffset = 0;
		let maxTimestampDrift = 0;
		const initialTimestampX = timestamp.getBoundingClientRect().left;
		let toolSlideIn = false;
		let toolSlideOut = false;
		let sawLabelFade = false;
		while (performance.now() - started < 9_000) {
			const callRect = call.getBoundingClientRect();
			const avatarRect = avatars.getBoundingClientRect();
			const separatorX = separator.getBoundingClientRect().left;
			const timestampRect = timestamp.getBoundingClientRect();
			maxOffset = Math.max(maxOffset, Math.abs((callRect.top + callRect.bottom - avatarRect.top - avatarRect.bottom) / 2));
			maxBoundaryOffset = Math.max(maxBoundaryOffset, Math.abs(separatorX - timestampRect.right - 4));
			maxTimestampDrift = Math.max(maxTimestampDrift, Math.abs(timestampRect.left - initialTimestampX));
			const text = byline.firstElementChild?.firstElementChild;
			const label = text?.textContent;
			if (text && label) {
				const y = text.getBoundingClientRect().top - byline.getBoundingClientRect().top;
				const opacity = Number(getComputedStyle(text).opacity);
				toolSlideIn ||= y < -1 && opacity > 0.05;
				toolSlideOut ||= y > 1 && opacity > 0.05;
				sawLabelFade ||= opacity > 0 && opacity < 1;
				if (opacity === 1 && steps.at(-1)?.label !== label) {
					steps.push({ label, width: callRect.width });
					textRange.selectNodeContents(text);
					maxGap = Math.max(maxGap, callRect.right - textRange.getBoundingClientRect().right);
				}
			}
			if (steps.length === 4) break;
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		}
		return { steps, maxOffset, maxGap, maxBoundaryOffset, maxTimestampDrift, toolSlideIn, toolSlideOut, sawLabelFade };
	});
	expect(cycle.steps.map(({ label }) => label)).toEqual([
		"Reading suspension code", "Updating damping logic", "Running off-road test suite", "Reading suspension code",
	]);
	expect(cycle.sawLabelFade).toBe(true);
	expect(cycle.toolSlideIn).toBe(true);
	expect(cycle.toolSlideOut).toBe(true);
	expect(cycle.maxOffset).toBeLessThanOrEqual(1);
	expect(cycle.maxGap).toBeLessThanOrEqual(1);
	expect(cycle.maxBoundaryOffset).toBeLessThanOrEqual(1);
	expect(cycle.maxTimestampDrift).toBeLessThanOrEqual(1);
	expect(cycle.steps[1].width).toBeLessThan(cycle.steps[0].width);
	expect(cycle.steps[2].width).toBeGreaterThan(cycle.steps[1].width);
	expect(hookWarnings).toEqual([]);
});

test("viewer and private cloud sessions retain the agent name during Working", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.clock.install();
	await page.goto(AGENT_SESSION_URL, { waitUntil: "domcontentloaded" });
	const cloudLong = page.locator('[id="cloud-—-long"]');
	const viewer = cloudLong.getByTestId("agent-session-row-cloud-suspension-refactor").last();
	const example = page.locator("#session-sizes-and-permissions");
	await example.getByRole("button", { name: "Private session", exact: true }).click();
	const privateSession = example.getByRole("region", { name: "Cloud sessions" }).getByTestId("agent-session-row-cloud-suspension-refactor");
	for (const row of [viewer, privateSession]) {
		await expect(row.getByRole("img", { name: "Working", exact: true })).toBeVisible();
		await row.scrollIntoViewIfNeeded();
		await page.clock.fastForward(5_000);
		await expect(row.locator('[data-agent-session-agent] [title="Claude"]')).toBeVisible();
		await expect(row.getByRole("img", { name: "Private session by Priya Raman", exact: true })).toBeVisible();
		await expect(row.locator("[data-agent-session-tool-call]")).toHaveCount(0);
	}
});

test("the Working cloud byline stays still with reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.clock.install();
	await page.goto(AGENT_SESSION_URL, { waitUntil: "domcontentloaded" });
	const cloudLong = page.locator('[id="cloud-—-long"]');
	const row = cloudLong.getByTestId("agent-session-row-cloud-suspension-refactor").first();
	const byline = row.locator("[data-agent-session-tool-call]");
	await expect(row.locator('[data-agent-session-agent] [title="Claude"]')).toBeVisible();
	await expect(row.locator('[data-agent-session-lifecycle-label="running"]')).toHaveCount(0);
	await expect(byline).toHaveCount(0);
	await row.scrollIntoViewIfNeeded();
	await expect(byline).toHaveAttribute("title", "Reading suspension code");
	await expect(row.locator('[data-agent-session-lifecycle-label="running"]')).toHaveCSS("filter", "none");
	await page.clock.fastForward(5_000);
	await expect(byline).toHaveAttribute("title", "Reading suspension code");
	await expect(byline.locator('[data-slot="cycling-byline"]')).toHaveCount(0);
	await row.locator("..").evaluate((list) => { list.style.width = "320px"; });
	const activity = byline.getByText("Reading suspension code", { exact: true });
	await expect(activity).toHaveCSS("text-overflow", "ellipsis");
	await expect.poll(() => activity.evaluate((label) => label.scrollWidth - label.clientWidth)).toBeGreaterThan(0);
	await expect(activity).toBeVisible();
	await expect(row.getByRole("group", { name: "Pull request #124: Cargo retract" })).toBeVisible();
	await expect(row.locator("[data-last-update]")).toBeVisible();
	const reviewedAgent = cloudLong.getByTestId("agent-session-row-cloud-suspension-tuning-review").first().locator("[data-agent-session-agent]");
	await expect(reviewedAgent.getByRole("group", { name: "Cursor, used by Andrea Wilson" })).toBeVisible();
	const name = reviewedAgent.getByText("Cursor", { exact: true });
	await expect(name).toHaveAttribute("title", "Cursor");
	await expect(name).toHaveCSS("text-overflow", "ellipsis");
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	for (const width of [1440, 900]) {
		test(`long session status and hover controls center in each row at ${width}px (${reducedMotion})`, async ({ page }) => {
			await page.emulateMedia({ reducedMotion });
			await page.setViewportSize({ width, height: 900 });
			await page.goto(`${AGENT_SESSION_URL}#cloud-—-long`, { waitUntil: "domcontentloaded" });
			for (const section of ["Local — Large", "Cloud — Large"]) {
				const rows = page.getByRole("heading", { name: section }).locator("xpath=../../..")
					.locator('[data-testid^="agent-session-row-"]');
				await expect(rows).toHaveCount(section === "Local — Large" ? 6 : 9);
				for (const row of await rows.all()) {
					const article = row.locator("article");
					await article.scrollIntoViewIfNeeded();
					let restingTextWidth: number | undefined;
					for (const hovered of [false, true]) {
						if (hovered) {
							await article.hover();
						} else {
							await page.mouse.move(0, 0);
						}
						const geometry = await article.evaluate((node) => {
							const bounds = node.getBoundingClientRect();
							const title = node.querySelector("[data-agent-list-title]")?.parentElement;
							const metadata = title?.nextElementSibling;
							if (!title || !metadata) throw new Error("Missing session title or metadata");
							const titleBounds = title.getBoundingClientRect();
							const metadataBounds = metadata.getBoundingClientRect();
							const offsets = Array.from(node.querySelectorAll("button[aria-label]")).map((button) => {
								const control = button.getBoundingClientRect();
								return Math.abs(control.y + control.height / 2 - bounds.y - bounds.height / 2);
							});
							return { offsets, textWidth: titleBounds.width, textEdgeOffset: Math.abs(titleBounds.right - metadataBounds.right) };
						});
						expect(geometry.textEdgeOffset).toBeLessThanOrEqual(1);
						if (restingTextWidth === undefined) restingTextWidth = geometry.textWidth;
						expect(Math.abs(geometry.textWidth - restingTextWidth)).toBeLessThanOrEqual(1);
						for (const offset of geometry.offsets) {
							expect(offset, `${section} ${await row.getAttribute("data-testid")} hover=${hovered}`).toBeLessThanOrEqual(1);
						}
					}
				}
			}
		});
	}
}
