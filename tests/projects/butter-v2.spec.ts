import assert from "node:assert/strict";
import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

const BUTTER_CARD_NAME = /\. ([A-Z][A-Z0-9]*-\d+)\./u;

type GrabWindow = Window & {
	__REACT_GRAB__?: {
		activate(): void;
		getState(): { targetElement: Element | null };
	};
};

test("VPK Grab targets a card inside the Full Butter frame", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace and Grab.");
	test.setTimeout(90_000);

	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const iframe = 'iframe[title="Full Butter"]';
	const card = page.frameLocator(iframe).getByRole("button", { name: BUTTER_CARD_NAME }).first();
	await expect(card).toBeVisible({ timeout: 30_000 });
	const cardLabel = await card.getAttribute("aria-label");
	assert.ok(cardLabel);
	await page.waitForFunction(() => Boolean((window as GrabWindow).__REACT_GRAB__), undefined, { timeout: 20_000 });

	await page.evaluate(() => (window as GrabWindow).__REACT_GRAB__?.activate());
	await card.hover({ force: true, position: { x: 96, y: 56 } });
	await expect.poll(() => page.evaluate(({ selector, expectedLabel }) => {
		const target = (window as GrabWindow).__REACT_GRAB__?.getState().targetElement;
		const frame = document.querySelector<HTMLIFrameElement>(selector);
		return target?.ownerDocument === frame?.contentDocument && Boolean(target?.closest(`[aria-label="${CSS.escape(expectedLabel)}"]`));
	}, { selector: iframe, expectedLabel: cardLabel })).toBe(true);
});

test("Full Butter switches views and opens a work item inside VPK", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.goto(appUrl("/butter-v2"));
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.getByRole("tab", { name: "Board", exact: true });
	const list = workspace.getByRole("tab", { name: "List", exact: true });
	await expect(board).toHaveAttribute("aria-selected", "true", { timeout: 30_000 });
	const cardLabel = await workspace.getByRole("button", { name: BUTTER_CARD_NAME }).first().getAttribute("aria-label");
	const item = cardLabel?.match(BUTTER_CARD_NAME)?.[1];
	assert.ok(item);
	await list.click();
	await expect(list).toHaveAttribute("aria-selected", "true");
	await expect(page).toHaveURL(appUrl("/butter-v2"));

	const itemUrl = appUrl(`/butter-v2?item=${encodeURIComponent(item)}`);
	await page.goto(itemUrl);
	await expect(workspace.getByRole("region", { name: `Work item ${item}`, exact: true })).toBeVisible({ timeout: 30_000 });
	await expect(page).toHaveURL(itemUrl);
});

test("Full Butter moves a Board work item between columns by dragging its card face", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1540, height: 900 });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const backlog = workspace.locator('[data-column-id="Backlog"]');
	const planning = workspace.locator('[data-column-id="Planning"]');
	const workItemName = /\. R1S-14\./u;
	const source = backlog.getByRole("button", { name: workItemName });
	const target = planning.getByRole("button", { name: /\. R1S-15\./u });
	await expect(source).toBeVisible({ timeout: 30_000 });
	const sourceBox = await source.boundingBox();
	const targetBox = await target.boundingBox();
	assert.ok(sourceBox && targetBox);

	const x = sourceBox.x + sourceBox.width / 3;
	const y = sourceBox.y + 56;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 38, y + 6, { steps: 6 });
	await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + 74, { steps: 18 });
	await page.mouse.up();

	await expect(planning.getByRole("button", { name: workItemName })).toBeVisible();
	await expect(source).toHaveCount(0);
});

test("Full Butter resets the Details panel width on double-click", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	await page.setViewportSize({ width: 1600, height: 900 });
	await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });
	const workItem = page.frameLocator('iframe[title="Full Butter"]').getByRole("main", { name: "Work item full screen view", exact: true });
	const details = workItem.locator(".panels-row > .right-panel");
	const grip = workItem.locator(".panels-row > .resize-handle > .dragger");
	const panelWidth = () => details.evaluate((element) => element.getBoundingClientRect().width);
	const defaultWidth = 440;

	await expect(details).toBeVisible({ timeout: 30_000 });
	await expect.poll(panelWidth).toBe(defaultWidth);
	const gripCenter = async () => {
		const bounds = await grip.boundingBox();
		assert.ok(bounds, "The Details resize grip must be visible");
		return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
	};

	for (const offset of [-72, 72]) {
		const { x, y } = await gripCenter();
		await page.mouse.move(x, y);
		await page.mouse.down();
		try {
			await page.mouse.move(x + offset, y, { steps: 8 });
			await expect.poll(panelWidth).toBeCloseTo(defaultWidth - offset, 0);
		} finally {
			await page.mouse.up();
		}
		const resizedGrip = await gripCenter();
		await page.mouse.dblclick(resizedGrip.x, resizedGrip.y);
		await expect.poll(panelWidth).toBe(defaultWidth);
	}
});

test("Full Butter matches the Board Working label in List", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	await page.goto(appUrl("/butter-v2"));
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const snapshot = async (view: "Board" | "List") => {
		await workspace.getByRole("tab", { name: view, exact: true }).click({ timeout: 25_000 });
		const label = workspace.getByRole("button", { name: "Codex: Working", exact: true }).locator(
			view === "Board" ? "[data-agent-status-shimmer]" : '[data-list-agent-status-animation="working"]',
		);
		await expect(label).toBeVisible();
		return label.evaluate((element) => {
			const shimmer = element.querySelector("[data-agent-status-shimmer]") ?? element;
			const text = shimmer.matches("[data-agent-status-shimmer]") ? shimmer : shimmer.firstElementChild ?? shimmer;
			const paint = getComputedStyle(shimmer);
			const font = getComputedStyle(text);
			return {
				text: text.textContent,
				font: [font.fontFamily, font.fontSize, font.fontWeight, font.lineHeight],
				color: font.color,
				textFill: font.webkitTextFillColor,
				gradient: paint.backgroundImage,
				backgroundSize: paint.backgroundSize,
				clip: paint.backgroundClip,
				motion: paint.animationName === "none" ? null : [
					paint.animationDuration,
					paint.animationTimingFunction,
					paint.animationIterationCount,
				],
			};
		});
	};
	for (const reducedMotion of ["no-preference", "reduce"] as const) {
		await page.emulateMedia({ reducedMotion });
		const board = await snapshot("Board");
		expect(board.text).toBe("Working");
		expect(board.motion).toEqual(reducedMotion === "reduce" ? null : ["2.4s", "linear", "infinite"]);
		expect(await snapshot("List")).toEqual(board);
	}
});

test.describe("Full Butter List inline create", () => {
	test.use({ ignoreHTTPSErrors: true, viewport: { width: 1152, height: 1100 } });

	test("keeps a click on the agent option when it overlaps a create seam", async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
		await page.setViewportSize({ width: 1152, height: 780 });
		await page.goto(appUrl("/butter-v2"));
		const frame = page.locator('iframe[title="Full Butter"]');
		const workspace = frame.contentFrame();
		await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 25_000 });
		await workspace.getByRole("button", { name: "Add agent to R1S-15", exact: true }).click();
		const option = workspace.getByRole("button", { name: /Claude.*\(Recommended\)/u });
		await expect(option).toBeVisible();
		const overlap = await option.evaluate((element) => {
			const optionBox = element.getBoundingClientRect();
			const rowBounds = [...document.querySelectorAll("[data-list-table-scroller] [data-row-item-id]")]
				.map((row) => row.getBoundingClientRect());
			const seam = rowBounds.find(({ bottom, height }) => height > 0 && bottom >= optionBox.top && bottom <= optionBox.bottom);
			return seam ? { x: optionBox.left + 42, y: seam.bottom } : null;
		});
		const bounds = await frame.boundingBox();
		assert.ok(overlap && bounds, "The recommended row must overlap a List create seam");
		const x = bounds.x + overlap.x;
		const y = bounds.y + overlap.y - 1;
		await page.mouse.move(x, y, { steps: 8 });
		await expect(workspace.locator('[data-slot="agent-lanyard"]').getByRole("heading", { name: "Claude", exact: true })).toBeVisible();
		await page.mouse.click(x, y);
		await expect(workspace.locator("[data-list-create-row]")).toHaveCount(0);
		await expect(workspace.getByRole("button", { name: "Claude added", exact: true })).toBeVisible();
		await expect(option).toHaveCount(0);

		await page.mouse.move(x, y + 45);
		await page.mouse.move(x, y, { steps: 8 });
		await expect(workspace.locator("[data-list-inserter]")).toBeVisible();
		await page.mouse.click(x, y);
		await expect(workspace.locator("[data-list-create-row]")).toBeVisible();
	});

	test("keeps inline create off the open agent session flyout", async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
		await page.setViewportSize({ width: 1152, height: 900 });
		await page.goto(appUrl("/butter-v2"));
		const frame = page.locator('iframe[title="Full Butter"]');
		const workspace = frame.contentFrame();
		await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 25_000 });
		const trigger = workspace.getByRole("row", { name: /\bR1S-15\b/u }).locator("[data-list-agent-sessions-trigger]");
		await trigger.click();
		const flyout = workspace.getByRole("dialog", { name: "Agent assignment", exact: true });
		const actions = flyout.getByRole("button", { name: /^More actions for Draft R1S infotainment sprint planning doc/u });
		await expect(actions).toBeVisible();
		const overlap = await actions.evaluate((element) => {
			const button = element.getBoundingClientRect();
			const rows = [...document.querySelectorAll("[data-list-table-scroller] [data-row-item-id]")];
			const seam = rows.map((row) => row.getBoundingClientRect()).find(({ bottom, height }) =>
				height > 0 && bottom > button.top + 2 && bottom < button.bottom - 2,
			);
			return seam ? { x: button.left + button.width / 2, y: seam.bottom - 1 } : null;
		});
		const bounds = await frame.boundingBox();
		assert.ok(overlap && bounds, "The session’s More actions button must overlap a List create seam");
		const x = bounds.x + overlap.x;
		const y = bounds.y + overlap.y;
		const inserter = workspace.locator("[data-list-inserter]");
		const draft = workspace.locator("[data-list-create-row]");

		await page.keyboard.press("Escape");
		await expect(flyout).toBeHidden();
		await page.mouse.move(x, y + 18);
		await page.mouse.move(x, y, { steps: 8 });
		await expect(inserter).toBeVisible();

		await trigger.press("Enter");
		await expect(actions).toBeVisible();
		await page.mouse.move(x - 12, y, { steps: 4 });
		await page.mouse.move(x, y, { steps: 8 });
		await expect(inserter).toHaveCount(0);
		await page.mouse.click(x, y);
		const dismiss = workspace.getByRole("menuitem", { name: "Dismiss", exact: true });
		await expect(dismiss).toBeVisible();
		await expect(draft).toHaveCount(0);

		await page.keyboard.press("Escape");
		await expect(dismiss).toBeHidden();
		await page.keyboard.press("Escape");
		await expect(flyout).toBeHidden();
		await page.mouse.move(x, y + 18);
		await page.mouse.move(x, y, { steps: 8 });
		await expect(inserter).toBeVisible();
		await page.mouse.click(x, y);
		await expect(draft).toBeVisible();
	});

	test("scrolls horizontally from the inline-create separator", async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
		await page.goto(appUrl("/butter-v2"));
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 25_000 });
		const scroller = workspace.locator("[data-list-table-scroller]");
		const row = workspace.getByRole("row", { name: /\bR1S-14\b/u });
		const tableBounds = await scroller.boundingBox();
		const rowBounds = await row.boundingBox();
		assert.ok(tableBounds && rowBounds);
		const x = tableBounds.x + tableBounds.width / 2;
		const y = rowBounds.y + rowBounds.height - 1;
		await page.mouse.move(x, y - 16);
		await page.mouse.move(x, y, { steps: 8 });
		const separator = workspace.locator("[data-list-inserter-shield]");
		await expect(separator).toBeVisible();
		const scrollLeft = () => scroller.evaluate((element) => element.scrollLeft);

		await page.mouse.wheel(265, 0);
		await expect.poll(scrollLeft).toBeGreaterThan(200);
		await expect(separator).toBeVisible();

		await page.keyboard.down("Shift");
		try {
			await page.mouse.wheel(0, -500);
			await expect.poll(scrollLeft).toBe(0);
		} finally {
			await page.keyboard.up("Shift");
		}
		await expect(separator).toBeVisible();
		await page.mouse.click(x, y);
		await expect(workspace.locator("[data-list-create-row]")).toBeVisible();
	});
});

test("Full Butter keeps a new Work Item Activity session through Board sync", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(60_000);
	await page.setViewportSize({ width: 1152, height: 1117 });
	await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const item = workspace.getByRole("region", { name: "Work item R1S-14", exact: true });
	await expect(item).toBeVisible({ timeout: 30_000 });
	const activity = item.locator("#section-activity");
	const session = activity.getByText("Jira Coding Agent session 2", { exact: true });
	await item.getByRole("button", { name: "5 agents", exact: true }).click();
	const picker = workspace.getByRole("dialog", { name: "Add agent", exact: true });

	const observation = await activity.evaluateHandle((feed) => {
		const runIds: (string | null)[] = [];
		const read = () => {
			const card = [...feed.querySelectorAll("[data-agent-session-id]")].find(
				(element) => element.textContent?.includes("Jira Coding Agent session 2"),
			);
			const id = card?.getAttribute("data-agent-session-id") ?? null;
			if (id !== runIds.at(-1)) runIds.push(id);
		};
		const observer = new MutationObserver(read);
		observer.observe(feed, { attributes: true, attributeFilter: ["data-agent-session-id"], childList: true, subtree: true, characterData: true });
		read();
		return { runIds, observer };
	});
	await picker.getByRole("button", { name: "Jira Coding Agent", exact: true }).click();
	const runIds = await observation.evaluate(async ({ runIds, observer }) => {
		const start = performance.now();
		while (performance.now() - start < 2_000) {
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		}
		observer.disconnect();
		return runIds;
	});
	await observation.dispose();
	expect(runIds).toEqual([null, expect.stringMatching(/^session-run-/u)]);
	await expect(session).toBeVisible();
	await expect(item.getByRole("button", { name: "6 agents", exact: true })).toBeVisible();
});

test("Full Butter Activity cards use the Butter v1 byline and status layout", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(60_000);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const feed = workspace.locator("#near-term-activity-feed-scroll");
	const cards = feed.locator("[data-work-item-activity-card]");
	const canva = cards.filter({ hasText: "Create the onboarding campaign assets" });
	await expect(canva).toBeVisible({ timeout: 30_000 });
	await expect(canva).toHaveCSS("height", "62px");
	await expect(canva.locator("[data-activity-avatar]")).toHaveCSS("width", "28px");
	await expect(canva.getByText("Needs input", { exact: true })).toBeVisible();
	const indicator = canva.locator("[data-activity-status-icon]");
	const reducedPulse = indicator.locator("[data-needs-input-pulse-line]");
	await expect(reducedPulse).toHaveCSS("animation-name", "none");
	await expect(reducedPulse).toHaveCSS("opacity", "1");
	const dot = indicator.locator("[data-needs-input-beacon-center-dot]");
	await expect.poll(() => dot.evaluate((element) => element.getBoundingClientRect().width)).toBeCloseTo(5.5, 1);

	await canva.hover();
	await expect(canva.getByText("Needs input", { exact: true })).toBeVisible();
	const more = canva.getByRole("button", { name: "More actions for Create the onboarding campaign assets" });
	await expect(more).toBeVisible();
	await expect(canva.locator("[data-activity-status-icon]")).toHaveCSS("visibility", "hidden");
	await more.click();
	const unlink = workspace.getByRole("menuitem", { name: "Unlink", exact: true });
	await expect(unlink.getByText("Unlink", { exact: true })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(unlink).toBeHidden();

	const figma = cards.filter({ hasText: "Design the marketplace listing page" });
	await expect(figma).toHaveCSS("height", "62px");
	await expect(figma.getByLabel("Private session by Annika Rangarajan", { exact: true })).toBeVisible();
	await figma.hover();
	await expect(figma.locator("[data-activity-status-icon]")).toBeVisible();
	await expect(figma.getByRole("button")).toHaveCount(0);

	const cursor = cards.filter({ hasText: "Compare the Q3 revenue forecast" });
	await expect(cursor).toHaveCSS("height", "62px");
	await expect(cursor.getByText("Complete", { exact: true })).toBeVisible();
});

test("Full Butter uses the Unlinked Needs input pulse in linked sessions and Activity", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const unlinked = workspace.getByRole("region", { name: "Unlinked agent sessions", exact: true });
	const referenceRow = unlinked.locator('[data-unattached-session-row][aria-label$=", Needs input"]').first();
	const reference = referenceRow.locator("[data-needs-input-pulse-line]");
	await expect(reference).toHaveCSS("animation-duration", "4s", { timeout: 30_000 });
	const outline = await reference.getAttribute("d");
	assert.ok(outline);
	await referenceRow.focus();
	const unlinkedPreview = workspace.locator("[data-unattached-session-flyout]");
	const previewPulse = unlinkedPreview.locator("[data-needs-input-pulse-line]");
	await expect(previewPulse).toHaveAttribute("d", outline, { timeout: 15_000 });
	await expect(previewPulse).toHaveCSS("animation-duration", "4s");
	await page.keyboard.press("Escape");
	await expect(unlinkedPreview).toBeHidden();

	const workItem = workspace.getByRole("button", { name: /\. R1S-14\./u });
	const card = workspace.locator("[data-agent-filter-card]").filter({ has: workItem });
	await card.getByRole("button", { name: "Add agent to R1S-14", exact: true }).press("Enter");
	await workspace.getByRole("button", { name: "Codex", exact: true }).click();

	const linkedMenu = workspace.locator("[data-board-overlay-surface]");
	const linkedStatus = linkedMenu.getByRole("img", { name: "Needs input", exact: true });
	const linkedPulse = linkedStatus.locator("[data-needs-input-pulse-line]");
	const boardSession = card.getByRole("button", { name: /Needs input/iu });
	await expect(boardSession).toBeVisible({ timeout: 35_000 });
	await boardSession.click();
	await expect(linkedPulse).toHaveAttribute("d", outline);
	await expect(linkedPulse).toHaveCSS("animation-duration", "4s");
	await expect(linkedMenu.getByLabel("Private session by Annika Rangarajan", { exact: true })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(linkedStatus).toBeHidden();

	await workspace.getByRole("tab", { name: "List", exact: true }).click();
	const listRow = workspace.getByRole("row", { name: /\bR1S-14\b/u });
	await listRow.getByRole("button", { name: /Needs input/iu }).click();
	await expect(linkedPulse).toHaveAttribute("d", outline);
	await expect(linkedPulse).toHaveCSS("animation-duration", "4s");
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(linkedPulse).toHaveCSS("animation-name", "none");
	await expect(linkedPulse).toHaveCSS("opacity", "1");
	await page.emulateMedia({ reducedMotion: "no-preference" });

	await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });
	const activity = workspace.locator("#section-activity");
	const canva = activity.locator("[data-work-item-activity-card]").filter({ hasText: "Create the onboarding campaign assets" });
	const activityPulse = canva.locator("[data-needs-input-pulse-line]");
	await expect(activityPulse).toHaveAttribute("d", outline, { timeout: 30_000 });
	await expect(activityPulse).toHaveCSS("animation-duration", "4s");
	const timelinePulse = activity.locator(".is-session-rail-needs-input > .wip-thread-rail-status [data-needs-input-pulse-line]").first();
	await expect(timelinePulse).toHaveAttribute("d", outline);
	await expect(timelinePulse).toHaveCSS("animation-duration", "4s");
	await canva.hover();
	await activity.getByRole("button", { name: /^Filter(?: activity)?$/u }).click();
	await workspace.getByRole("button", { name: /^Agent (?:state|status)/u }).click();
	const filter = workspace.getByRole("menuitemcheckbox", { name: "Needs input", exact: true });
	const filterPulse = filter.locator("[data-needs-input-pulse-line]");
	await expect(filterPulse).toHaveAttribute("d", outline);
	await expect(filterPulse).toHaveCSS("animation-duration", "4s");
});

test("Full Butter aligns the leading pull request icon in List and Development", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1600, height: 1100 });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 30_000 });
	const listPR = workspace.getByRole("button", { name: "Pull request #1901: Generate exterior lighting system design spec", exact: true });
	const listIcon = listPR.locator('[data-slot="icon-tile"]');
	await expect(listIcon).toHaveCSS("width", "24px", { timeout: 20_000 });
	await expect(listIcon).toHaveCSS("height", "24px");
	await expect(listIcon.locator("svg")).toHaveCSS("width", "16px");
	await expect(listIcon.locator("svg")).toHaveCSS("height", "16px");
	await expect(listPR).toHaveCSS("column-gap", "8px");
	await listPR.press("Enter");
	const listFlyout = workspace.getByRole("dialog", { name: "Pull request #1901 details", exact: true });
	await expect(listFlyout).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(listFlyout).toBeHidden();

	await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });
	const development = workspace.locator('[data-component="TeamEUDevelopmentStart"]');
	const developmentPR = development.locator("[data-full-butter-deliver-pr]").filter({ hasText: "#1901" });
	await expect(developmentPR).toHaveAccessibleName("#1901 Generate exterior lighting system design spec", { timeout: 30_000 });
	await expect(developmentPR).toHaveAccessibleDescription("Merged");
	const developmentIcon = developmentPR.locator(":scope > span").first();
	await expect(developmentIcon).toHaveCSS("width", "24px");
	await expect(developmentIcon).toHaveCSS("height", "24px");
	const glyph = developmentIcon.locator("svg");
	await expect(glyph).toHaveCSS("width", "16px");
	await expect(glyph).toHaveCSS("height", "16px");
	await expect(developmentPR).toHaveCSS("column-gap", "8px");
	await expect(developmentPR.getByText("Merged", { exact: true }).locator("..")).toHaveCSS("position", "absolute");
	const bounds = await glyph.boundingBox();
	assert.ok(bounds);
	for (const name of ["View development activity", "Open in"]) {
		const actionGlyph = development.getByRole("button", { name, exact: true }).locator("svg").first();
		await expect(actionGlyph).toHaveCSS("width", "16px");
		expect((await actionGlyph.boundingBox())?.x).toBeCloseTo(bounds.x, 1);
	}
	await developmentPR.press("Enter");
	const developmentFlyout = workspace.locator('[data-component="WorkItemDeliverFlyout"]');
	await expect(developmentFlyout).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(developmentPR).toBeFocused();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Full Butter settles the Development build summary on merge (${reducedMotion})`, async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
		test.setTimeout(90_000);
		await page.setViewportSize({ width: 1600, height: 1100 });
		await page.emulateMedia({ reducedMotion });
		await page.goto(appUrl("/butter-v2?item=R1S-11"), { waitUntil: "domcontentloaded" });
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		const request = workspace.locator('[data-component="TeamEUDevelopmentStart"] [data-full-butter-deliver-pr]');
		await request.press("Enter", { timeout: 30_000 });
		const flyout = workspace.locator('[data-component="WorkItemDeliverFlyout"]');
		await flyout.getByRole("button", { name: "Fix PR", exact: true }).click();
		await expect(request.getByText("3/3 builds passed", { exact: true })).toBeVisible({ timeout: 20_000 });
		await flyout.getByRole("button", { name: "Review", exact: true }).click();
		const merge = workspace.getByRole("button", { name: "Merge pull request", exact: true });
		await expect(merge).toBeEnabled();
		const observation = await request.evaluateHandle((button) => {
			const initialHeight = button.getBoundingClientRect().height;
			const result = (async () => {
				const deadline = performance.now() + 8_000;
				const frames: { height: number; opacity: number }[] = [];
				while (performance.now() < deadline) {
					await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
					if (!button.textContent?.includes("Merged")) continue;
					const height = button.getBoundingClientRect().height;
					const byline = button.querySelector("[data-development-checks-byline]");
					if (!byline) return { initialHeight, finalHeight: height, frames };
					frames.push({ height, opacity: Number(getComputedStyle(byline).opacity) });
				}
				throw new Error("The merged pull request did not settle its build summary");
			})();
			return { result };
		});
		await merge.click();
		const { initialHeight, finalHeight, frames } = await observation.evaluate(({ result }) => result);
		await observation.dispose();
		expect(initialHeight).toBeGreaterThan(finalHeight);
		if (reducedMotion === "reduce") {
			expect(frames).toHaveLength(0);
		} else {
			expect(frames.some(({ height, opacity }) => height >= initialHeight - 0.5 && opacity < 0.95), JSON.stringify(frames)).toBe(true);
			expect(frames.some(({ height, opacity }) => height < initialHeight - 0.5 && height > finalHeight + 0.5 && opacity < 0.05), JSON.stringify(frames)).toBe(true);
		}
	});
}

test("Full Butter reveals the pull request status color on card hover", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.getByRole("tab", { name: "Board", exact: true });
	const card = workspace.getByRole("button", { name: /\. R1S-14\./u });
	const cardRegion = workspace.locator("[data-agent-filter-card]").filter({ has: card });
	const pullRequest = cardRegion.getByRole("button", { name: "Pull request: Merged", exact: true });
	const glyph = pullRequest.locator("svg");

	await expect(glyph).toBeVisible({ timeout: 30_000 });
	await board.hover();
	const { restingColor, mergedColor } = await glyph.evaluate((element) => {
		const sample = document.createElement("span");
		element.after(sample);
		sample.style.color = "var(--ds-icon-subtle)";
		const restingColor = getComputedStyle(sample).color;
		sample.style.color = "var(--ds-icon-accent-purple)";
		const mergedColor = getComputedStyle(sample).color;
		sample.remove();
		return { restingColor, mergedColor };
	});
	await expect(glyph).toHaveCSS("color", restingColor);

	await card.hover();
	await expect(glyph).toHaveCSS("color", mergedColor);

	await board.hover();
	await expect(glyph).toHaveCSS("color", restingColor);
});

test("Full Butter reaches both horizontal scroll limits without moving the pinned sessions column", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.locator("[data-board-columns-scroll]");
	const sessions = board.locator('[data-column-id="untracked-work"]');
	await expect(sessions).toBeVisible({ timeout: 30_000 });
	const maxScroll = await board.evaluate((element) => element.scrollWidth - element.clientWidth);
	expect(maxScroll).toBeGreaterThan(0);
	const bounds = await board.boundingBox();
	assert.ok(bounds);
	await page.mouse.move(bounds.x + bounds.width - 96, bounds.y + 48);

	for (const limit of [maxScroll, 0]) {
		const movement = await sessions.evaluateHandle((column) => {
			const scroller = column.closest("[data-board-columns-scroll]");
			if (!scroller) throw new Error("The sessions column must be inside the board scroller.");
			const startX = column.getBoundingClientRect().x;
			const result = new Promise<number>((resolve) => {
				scroller.addEventListener("wheel", () => {
					const start = performance.now();
					let distance = 0;
					const sample = (time: number) => {
						distance = Math.max(distance, Math.abs(column.getBoundingClientRect().x - startX));
						if (time - start < 450) requestAnimationFrame(sample);
						else resolve(distance);
					};
					requestAnimationFrame(sample);
				}, { capture: true, once: true });
			});
			return { result };
		});
		await page.mouse.wheel(limit === 0 ? -2 * maxScroll : 2 * maxScroll, 0);
		const displacement = await movement.evaluate(({ result }) => result);
		await movement.dispose();
		expect(await board.evaluate((element) => element.scrollLeft)).toBeCloseTo(limit, 0);
		expect(displacement).toBeLessThan(1);
	}
});

test("Full Butter fits the collapsed sessions rail to its markers as new sessions arrive", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.setViewportSize({ width: 1440, height: 1040 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const rail = workspace.getByRole("region", { name: "Unlinked agent sessions", exact: true });
	await rail.getByRole("button", { name: "Collapse unlinked agent sessions column", exact: true }).click({ timeout: 45_000 });
	const markers = rail.locator("[data-untracked-session-line]");
	const measure = () => rail.evaluate((element) => {
		const bounds = element.getBoundingClientRect();
		const lastMarker = element.querySelector("li:last-child [data-untracked-session-line]");
		if (!lastMarker) throw new Error("The collapsed rail must show session markers.");
		return { height: bounds.height, bottomGap: bounds.bottom - lastMarker.getBoundingClientRect().bottom };
	});
	const initialCount = await markers.count();
	const initial = await measure();
	expect(initial.bottomGap).toBeLessThanOrEqual(16);

	await workspace.getByRole("tab", { name: "Board", exact: true }).click();
	await expect.poll(() => markers.count(), { timeout: 12_000 }).toBeGreaterThan(initialCount);
	const afterArrival = await measure();
	expect(afterArrival.height).toBeGreaterThan(initial.height);
	expect(afterArrival.bottomGap).toBeLessThanOrEqual(16);
});

test("Full Butter lifts a clipped sessions rail when work items scroll underneath", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.setViewportSize({ width: 1280, height: 550 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.locator("[data-board-columns-scroll]");
	const rail = workspace.getByRole("region", { name: "Unlinked agent sessions", exact: true });
	await rail.getByRole("button", { name: "Collapse unlinked agent sessions column", exact: true }).click({ timeout: 45_000 });
	await rail.getByRole("button", { name: "Expand unlinked agent sessions column", exact: true }).focus();
	await expect(rail).toHaveCSS("width", "32px");
	const list = rail.locator("[data-board-column-content]");
	const marker = rail.locator("[data-untracked-session-line]").first();

	for (const [height, growth] of [[980, 0], [650, 16]]) {
		await page.setViewportSize({ width: 1280, height });
		await expect.poll(() => list.evaluate(element => element.scrollHeight > element.clientHeight)).toBe(growth > 0);
		const bounds = await board.boundingBox();
		const resting = await rail.boundingBox();
		const restingMarker = await marker.boundingBox();
		assert.ok(bounds && resting && restingMarker);
		await page.mouse.move(bounds.x + bounds.width - 96, bounds.y + 48);

		await page.mouse.wheel(220, 0);
		await expect(board).toHaveAttribute("data-board-sessions-underlap", "");
		const raised = { ...resting, y: resting.y - 8, height: resting.height + growth };
		await expect.poll(() => rail.boundingBox()).toEqual(raised);
		await expect.poll(() => marker.boundingBox()).toEqual({ ...restingMarker, y: restingMarker.y - 8 });

		await page.mouse.wheel(-100, 0);
		await expect.poll(() => board.evaluate(element => element.scrollLeft)).toBe(120);
		await expect.poll(() => rail.boundingBox()).toEqual(raised);

		await page.mouse.wheel(-300, 0);
		await expect(board).not.toHaveAttribute("data-board-sessions-underlap", "");
		await expect.poll(() => rail.boundingBox()).toEqual(resting);
		await expect.poll(() => marker.boundingBox()).toEqual(restingMarker);
	}
});

test("Full Butter lifts the expanded sessions column without clipping its shadow", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.locator("[data-board-columns-scroll]");
	const column = workspace.getByRole("region", { name: "Unlinked agent sessions", exact: true });
	await expect(column.getByRole("button", { name: "Collapse unlinked agent sessions column", exact: true })).toBeVisible({ timeout: 45_000 });
	const geometry = () => column.evaluate((element) => {
		const scroller = element.closest("[data-board-columns-scroll]");
		const adjacent = element.nextElementSibling;
		if (!scroller || !adjacent) throw new Error("Expected the Board scroller and an adjacent work column");
		const well = element.getBoundingClientRect();
		return {
			left: well.left,
			top: well.top,
			bottom: well.bottom,
			adjacentTop: adjacent.getBoundingClientRect().top,
			shadowGap: scroller.getBoundingClientRect().bottom - well.bottom,
			shadowOpacity: getComputedStyle(element, "::after").opacity,
			topVisible: element.contains(document.elementFromPoint(well.left + 16, well.top + 2)),
		};
	});
	const resting = await geometry();
	const bounds = await board.boundingBox();
	assert.ok(bounds);
	await page.mouse.move(bounds.x + bounds.width - 96, bounds.y + 48);

	await page.mouse.wheel(220, 0);
	await expect(board).toHaveAttribute("data-board-sessions-underlap", "");
	await expect.poll(geometry).toEqual({
		...resting, top: resting.top - 8, bottom: resting.bottom + 8,
		shadowGap: 16, shadowOpacity: "1", topVisible: true,
	});

	await page.mouse.wheel(-300, 0);
	await expect(board).not.toHaveAttribute("data-board-sessions-underlap", "");
	await expect.poll(geometry).toEqual(resting);
});

test("Full Butter keeps inline create off the pinned sessions column", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.setViewportSize({ width: 1280, height: 980 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const board = workspace.locator("[data-board-columns-scroll]");
	const buttons = workspace.locator('[data-card-insert-button-portal][data-visible="true"]');
	const gap = (column: string) => board.locator(`[data-column-id="${column}"] [data-card-insert-gap]:not([data-trailing-card-gap])`).first();
	await gap("Backlog").waitFor({ state: "visible", timeout: 45_000 });
	const hoverGap = async (column: string) => {
		const bounds = await gap(column).boundingBox();
		assert.ok(bounds);
		await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
	};

	await hoverGap("Backlog");
	await expect(buttons.getByRole("button", { name: "Create work item between cards in Backlog" })).toBeVisible();
	await page.mouse.wheel(70, 0);
	await expect.poll(() => board.evaluate(element => element.scrollLeft)).toBe(70);
	await expect(buttons).toHaveCount(0);

	await hoverGap("Planning");
	await buttons.getByRole("button", { name: "Create work item between cards in Planning" }).click();
	await expect(board.locator("[data-board-create-card]")).toBeVisible();
});

test("Full Butter uses the v1 sessions column width motion in both directions", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const column = workspace.getByRole("region", { name: "Unlinked agent sessions", exact: true });
	await expect(column).toHaveCSS("width", "280px", { timeout: 45_000 });
	for (const [action, targetWidth] of [["Collapse", "32px"], ["Expand", "280px"]]) {
		const probe = await column.evaluateHandle((element) => {
			const card = element.closest("[data-board-columns-scroll]")?.querySelector("[data-card-id]");
			if (!card) throw new Error("The Board must show a work item beside the sessions column.");
			const gap = () => card.getBoundingClientRect().left - element.getBoundingClientRect().right;
			const initialGap = gap();
			const result = new Promise<{ duration: number; width: number; gapChange: number } | null>((resolve) => {
				element.addEventListener("click", () => requestAnimationFrame(() => {
					const animation = element.getAnimations().find((candidate) => candidate instanceof CSSTransition && candidate.transitionProperty === "width");
					if (!animation?.effect) return resolve(null);
					animation.pause();
					animation.currentTime = 100;
					resolve({
						duration: Number(animation.effect.getTiming().duration),
						width: element.getBoundingClientRect().width,
						gapChange: gap() - initialGap,
					});
					animation.finish();
				}), { capture: true, once: true });
			});
			return { result };
		});
		const toggle = column.getByRole("button", { name: `${action} unlinked agent sessions column`, exact: true });
		await toggle.press("Enter");
		const midpoint = await probe.evaluate(({ result }) => result);
		await probe.dispose();
		assert.ok(midpoint);
		expect(midpoint.duration).toBe(200);
		expect(midpoint.width).toBeGreaterThan(32);
		expect(midpoint.width).toBeLessThan(280);
		expect(midpoint.gapChange).toBeCloseTo(0, 0);
		await expect(column).toHaveCSS("width", targetWidth);
	}
});

test("Full Butter drags an unlinked session with the v1 pill and carry motion", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.setViewportSize({ width: 1440, height: 980 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.addInitScript(() => {
		const attachShadow = Element.prototype.attachShadow;
		Element.prototype.attachShadow = function (init) {
			const options: ShadowRootInit = this.hasAttribute("data-board-drag-honey-pot-host") ? { ...init, mode: "open" } : init;
			return attachShadow.call(this, options);
		};
	});
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	await expect(workspace.getByRole("toolbar", { name: "Feedback and annotation tools", exact: true, includeHidden: true })).toHaveCount(0);
	const row = workspace.locator('[data-column-id="untracked-work"] [data-unattached-session-row][draggable="true"]').first();
	await row.hover({ timeout: 50_000 });
	await expect(workspace.locator('[data-unattached-session-flyout-layer] [data-butter-native="deliver-agent-picker"]')).toBeVisible({ timeout: 20_000 });
	const cursor = await row.evaluate((element) => getComputedStyle(element).cursor);
	const source = await row.boundingBox();
	assert.ok(source);
	const x = source.x + 90;
	const y = source.y + 17;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x + 42, y + 16, { steps: 5 });
	await page.mouse.move(x + 235, y + 70, { steps: 8 });

	const preview = workspace.locator("[data-unattached-session-drag-preview]");
	const pill = preview.locator("[data-session-drag-pill]");
	const pointerSurface = workspace.locator("[data-board-pointer-drag-surface]");
	await expect(pill).toBeVisible();
	await expect(pointerSurface).toHaveCSS("cursor", cursor);
	await expect(row).toHaveCSS("cursor", cursor);
	await expect(pill).toHaveCSS("gap", "6px");
	await expect(pill).toHaveCSS("padding-right", "12px");
	await expect(preview.locator("[data-session-carry-frame]")).toHaveAttribute("data-session-carry-ready", "true");

	await page.mouse.move(x + 290, y + 130, { steps: 3 });
	await page.mouse.move(x + 290, y + 130);
	const paint = preview.locator("[data-session-carry-paint]");
	await expect.poll(() => paint.evaluate((element) => {
		const pose = getComputedStyle(element).transform;
		return pose.startsWith("matrix3d(") && new DOMMatrix(pose).m13 !== 0;
	})).toBe(true);
	await expect.poll(async () => {
		const bounds = await preview.boundingBox();
		return bounds ? Math.abs(bounds.x + bounds.width / 2 - x - 290) : Infinity;
	}).toBeLessThan(1);

	const workItem = workspace.locator("[data-card-id]").filter({
		has: workspace.getByText("R1S-14", { exact: true }),
	}).first();
	const workItemBounds = await workItem.boundingBox();
	assert.ok(workItemBounds);
	await page.mouse.move(workItemBounds.x + 100, workItemBounds.y + 32, { steps: 4 });
	const standby = workItem.locator("[data-chin-drawer]");
	await expect.poll(async () => (await standby.boundingBox())?.height ?? 0).toBeGreaterThan(8);

	const createTarget = workspace.locator('[data-session-create-drop-target][data-column-id="Backlog"]');
	const createBounds = await createTarget.boundingBox();
	assert.ok(createBounds);
	await page.mouse.move(createBounds.x + createBounds.width / 2, createBounds.y - 12, { steps: 5 });
	await expect(createTarget).toHaveCSS("height", "68px");
	const ring = createTarget.locator("svg[data-session-create-drop-ring] rect");
	await expect.poll(() => ring.evaluate((element) => element instanceof SVGGraphicsElement ? element.getBBox().height : 0)).toBe(67);

	await page.mouse.move(x + 290, 85, { steps: 5 });
	await page.mouse.move(x + 290, 85);
	const released = await row.evaluateHandle((element) => {
		const document = element.ownerDocument;
		const result = new Promise<boolean>((resolve) => {
			document.addEventListener("dragend", () => requestAnimationFrame(() => {
				const host = document.querySelector("[data-board-drag-honey-pot-host]");
				resolve(Boolean(host?.shadowRoot?.querySelector("[data-unattached-session-drag-preview]")));
			}), { capture: true, once: true });
		});
		return { result };
	});
	await page.mouse.up();
	expect(await released.evaluate(({ result }) => result)).toBe(false);
	await released.dispose();
	await expect(preview).toHaveCount(0);
	await expect(pointerSurface).toHaveCount(0);
});

test("Full Butter shows the v1 unlinked sessions and scrolls to a steady stop", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.setViewportSize({ width: 1440, height: 850 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const rail = workspace.getByRole("region", { name: "Unlinked agent sessions", exact: true });
	const row = rail.locator('[data-unattached-session-row][data-unattached-session-id="lw-scope-thread"]');
	await expect(row.getByText("Keep or delete the adapter", { exact: true })).toBeVisible({ timeout: 45_000 });
	await expect(row.getByText("#1839 Call-site inventory across four services", { exact: true })).toBeVisible();
	await expect(row.getByText("Last week", { exact: true })).toBeVisible();
	await expect(row).toHaveAttribute("aria-label", /Claude with Priya, Last week, Completed/u);
	const codex = rail.locator('[data-unattached-session-row][data-unattached-session-id="lw-ship-p95-session"]');
	await expect(codex.getByText("Codex", { exact: true })).toHaveText("Codex");
	await expect(codex).toHaveAttribute("aria-label", /Codex with Maya, 18m, Completed/u);
	await expect(codex.getByRole("img", { name: "Local session" })).toHaveCount(1);

	await row.focus();
	const preview = workspace.locator("[data-unattached-session-flyout]");
	await expect(preview.getByText("Reviewers: 3", { exact: true })).toBeVisible({ timeout: 15_000 });
	await expect(preview.getByText("Updated 5h", { exact: true })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(preview).toHaveCount(0);

	const viewport = rail.locator("[data-board-column-content]");
	const bounds = await viewport.boundingBox();
	assert.ok(bounds);
	await page.mouse.move(bounds.x + 80, bounds.y + 40);
	for (const direction of [-1, 1]) {
		const probe = await viewport.evaluateHandle((element, direction) => {
			element.scrollTop = direction < 0 ? 0 : element.scrollHeight;
			const list = element.querySelector("[data-unattached-inline-list]");
			if (!list) throw new Error("The sessions column must have a list.");
			const result = new Promise<number>((resolve) => {
				element.addEventListener("wheel", () => {
					const initialY = list.getBoundingClientRect().top;
					const start = performance.now();
					let excursion = 0;
					const sample = (time: number) => {
						excursion = Math.max(excursion, Math.abs(list.getBoundingClientRect().top - initialY));
						if (time - start < 450) requestAnimationFrame(sample);
						else resolve(excursion);
					};
					requestAnimationFrame(sample);
				}, { capture: true, once: true });
			});
			return { result };
		}, direction);
		await page.mouse.wheel(0, direction * 180);
		expect(await probe.evaluate(({ result }) => result)).toBeLessThan(1);
		await probe.dispose();
	}
});

test("the gallery Filter keeps its search divider through theme changes", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	test.setTimeout(90_000);

	await page.emulateMedia({ colorScheme: "light" });
	await page.goto(appUrl("/butter-v2"));
	const iframe = 'iframe[title="Full Butter"]';
	const frameSource = await page.locator(iframe).getAttribute("src");
	test.skip(!frameSource || new URL(frameSource, appUrl("/")).pathname !== "/prototypes/butter/teamwork/jira/full-butter", "Requires the gallery build.");
	const workspace = page.frameLocator(iframe);
	const account = workspace.getByRole("button", { name: "Account", exact: true });
	const filter = workspace.getByRole("button", { name: "Filter", exact: true });
	const divider = workspace.locator('[data-component="FilterFieldSearchB4"]').filter({
		has: workspace.getByPlaceholder("Search filters", { exact: true }),
	});

	for (const [mode, label] of [["light", "Light theme"], ["dark", "Dark theme"]]) {
		await account.click({ timeout: 30_000 });
		await workspace.getByText(label, { exact: true }).click();
		await expect(workspace.locator("html")).toHaveAttribute("data-color-mode", mode);
		await filter.click();
		await expect(divider).toHaveCSS("border-bottom-width", "1px");
		await expect(divider).toHaveCSS("border-bottom-style", "solid");
		await workspace.getByPlaceholder("Search filters", { exact: true }).press("Escape");
		await expect(divider).toBeHidden();
	}
});

test("Butter v2 gives the summary back its space and exposes editing on hover or focus", async ({ page }) => {
	await page.goto(appUrl("/preview/projects/butter-v2"));
	const row = page.getByRole("row").filter({ hasText: "DEMO-101" });
	const summary = row.getByRole("button", { name: /^Edit summary for DEMO-101/u });
	const edit = row.getByRole("button", { name: "Edit work item name for DEMO-101" });
	const summaryWidth = () => summary.evaluate((element) => element.getBoundingClientRect().width);

	await expect(summary).toBeVisible();
	await expect(edit).toBeHidden();
	const restingWidth = await summaryWidth();

	await summary.hover();
	await expect(edit).toBeVisible();
	await expect.poll(summaryWidth).toBeLessThan(restingWidth);

	await page.getByRole("heading", { name: "List summary" }).hover();
	await expect(edit).toBeHidden();
	await expect.poll(summaryWidth).toBeCloseTo(restingWidth);

	await summary.focus();
	await page.keyboard.press("Tab");
	await expect(edit).toBeFocused();
	await page.keyboard.press("Enter");
	const editor = row.getByRole("textbox", { name: "Summary for DEMO-101" });
	await expect(editor).toBeFocused();
	await editor.fill("Keep the payment draft available");
	await editor.press("Enter");
	await expect(summary).toHaveText("Keep the payment draft available");
});
