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
	await card.hover({ force: true });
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
	await page.goto(appUrl("/butter-v2?feedback=off"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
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
	test.skip(frameSource !== "/prototypes/butter/teamwork/jira/full-butter", "Requires the gallery build.");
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
