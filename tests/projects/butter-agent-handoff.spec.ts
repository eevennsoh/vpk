import assert from "node:assert/strict";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { appUrl } from "@/tests/helpers/origin";

test.use({ viewport: { width: 1800, height: 1100 }, ignoreHTTPSErrors: true });

/** Waits until an element stops moving, e.g. while the board and its picker settle after a gallery switch. */
async function expectSettled(locator: Locator) {
	let previous = "";
	await expect.poll(async () => {
		const box = await locator.boundingBox();
		const current = box ? `${Math.round(box.x)},${Math.round(box.y)}` : "";
		const settled = current !== "" && current === previous;
		previous = current;
		return settled;
	}).toBe(true);
}

// A new session briefly holds focus in the card's chin, so retry until the Add agent trigger takes it.
async function openAgentPicker(page: Page, card: Locator, key: string) {
	const addAgent = card.getByRole("button", { name: `Add agent to ${key}` });
	await expect(async () => {
		await addAgent.focus();
		await expect(addAgent).toBeFocused({ timeout: 100 });
	}).toPass({ timeout: 5_000 });
	await page.keyboard.press("Enter");
}

const V1_HANDOFF_PAIR = '[data-slot="jira-issue-agent-invocation-handoff"] [data-slot="human-agent-avatar"]';
const V2_HANDOFF_PAIR = '[data-agent-invocation-handoff] [data-agent-owner-avatar-pair]';

// Seek the animation created by the click so a busy renderer can't skip the sample.
async function selectAgentAndSampleBadge(option: Locator, cardSelector: string, pairSelector: string) {
	const capture = await option.evaluateHandle((button, { cardSelector, pairSelector }) => {
		const doc = button.ownerDocument;
		type Frame = { opacity: number; scale: number; radius: number; agentWidth: number };
		const readFrame = (badge: Element, agent: Element): Frame => {
			const style = getComputedStyle(badge);
			return {
				opacity: Number(style.opacity),
				scale: new DOMMatrixReadOnly(style.transform).a,
				radius: Number(getComputedStyle(agent).maskImage.match(/rgba\(0, 0, 0, 0\)\s+([\d.]+)px/u)?.[1]),
				agentWidth: agent.getBoundingClientRect().width,
			};
		};
		const findPair = () => doc.querySelector(`${cardSelector} ${pairSelector}`);
		const frames = new Promise<{ lead: Frame | undefined; samples: Frame[] } | null>((resolve) => {
			let lead: Frame | undefined;
			const recordLead = () => {
				const pair = findPair();
				const badge = pair?.querySelector('[data-avatar-role="human"]');
				const agent = pair?.querySelector('[data-avatar-role="agent"]');
				const photo = badge instanceof HTMLImageElement ? badge : badge?.querySelector("img");
				const artwork = agent?.querySelector("img");
				if (badge && agent && photo?.complete && photo.naturalWidth > 0 &&
					(!artwork || (artwork.complete && artwork.naturalWidth > 0)) &&
					agent.checkVisibility({ opacityProperty: true, visibilityProperty: true }) &&
					pair?.getAnimations().length === 0) {
					lead = readFrame(badge, agent);
					return;
				}
				leadFrame = requestAnimationFrame(recordLead);
			};
			let leadFrame = requestAnimationFrame(recordLead);
			const stop = (result: { lead: Frame | undefined; samples: Frame[] } | null) => {
				cancelAnimationFrame(leadFrame);
				observer.disconnect();
				doc.removeEventListener("animationstart", sample);
				clearTimeout(timeout);
				resolve(result);
			};
			const sample = () => {
				const pair = findPair();
				const badge = pair?.querySelector('[data-avatar-role="human"]');
				const agent = pair?.querySelector('[data-avatar-role="agent"]');
				const animation = pair?.getAnimations().find((entry) => entry instanceof CSSAnimation);
				const duration = animation?.effect?.getComputedTiming().duration;
				if (!badge || !agent || !animation || typeof duration !== "number" || duration <= 0) return;

				const currentTime = animation.currentTime;
				animation.pause();
				const samples = [0, duration / 2, duration].map((time) => {
					animation.currentTime = time;
					return readFrame(badge, agent);
				});
				animation.currentTime = currentTime ?? 0;
				animation.play();
				stop({ lead, samples });
			};
			const observer = new MutationObserver(sample);
			const timeout = window.setTimeout(() => stop(null), 10_000);
			observer.observe(doc.body, { attributes: true, childList: true, subtree: true });
			doc.addEventListener("animationstart", sample);
		});
		return { frames };
	}, { cardSelector, pairSelector });
	try {
		await option.click();
		const frames = await capture.evaluate(({ frames }) => frames);
		if (!frames) throw new Error("The assignment did not start an owner avatar animation");
		const { lead, samples: [start, middle, end] } = frames;
		expect(lead, "The selected agent should be visible alone for a frame with both images loaded").toBeDefined();
		if (!lead) return;
		expect(lead.opacity).toBe(0);
		expect(lead.radius).toBe(0);
		expect(lead.agentWidth).toBeGreaterThan(0);
		for (const frame of [start, middle, end]) expect(frame.agentWidth).toBeCloseTo(lead.agentWidth);
		expect(start.opacity).toBeCloseTo(0);
		expect(start.scale).toBeCloseTo(0.35);
		expect(middle.opacity).toBeGreaterThan(0);
		expect(middle.opacity).toBeLessThan(1);
		expect(middle.scale).toBeCloseTo(0.35 + 0.65 * middle.opacity);
		expect(middle.radius).toBeCloseTo(7.5 * middle.opacity);
		expect(end.opacity).toBeCloseTo(1);
		expect(end.scale).toBeCloseTo(1);
	} finally {
		await capture.dispose();
	}
}

test("Butter v1 cycles the selected agent into Working", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Board", exact: true }).click();
	for (const { key, name, option } of [{ key: "PAY-105", name: "Claude", option: "Claude (Recommended)" }, { key: "PAY-105", name: "Cursor", option: "Cursor" }]) {
		const card = page.locator(`[data-issue-key="${key}"][data-board-column-title]`);
		// The gallery selection motion can move the board under a hover, so open the picker from the keyboard.
		await card.getByRole("button", { name: `Add agent to ${key}` }).focus();
		await page.keyboard.press("Enter");
		const agent = page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: option, exact: true });
		await agent.hover();
		await agent.click();
		await expect(card.locator('[data-handoff-label="outgoing"]')).toHaveText(`Add ${name}`);
		const incoming = card.locator('[data-handoff-label="incoming"]');
		await expect(incoming).toHaveText("Working");
		const opacity = await incoming.evaluate((label) => {
			const animation = label.getAnimations().find((entry) => entry instanceof CSSAnimation);
			const duration = animation?.effect?.getComputedTiming().duration;
			if (!animation || typeof duration !== "number" || duration <= 0) throw new Error("The Working label did not animate");
			const time = animation.currentTime;
			animation.currentTime = duration / 2;
			const midpoint = Number(getComputedStyle(label).opacity);
			animation.currentTime = time;
			return midpoint;
		});
		expect(opacity).toBeGreaterThan(0);
		expect(opacity).toBeLessThan(1);
		await expect(card.getByRole("button", { name: /Working/ })).toBeVisible();
		await expect(card.locator("[data-handoff-label]")).toHaveCount(0);
	}
});

test("Butter v1 starts a working session with reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Board", exact: true }).click();
	const card = page.locator('[data-issue-key="PAY-118"][data-board-column-title]');
	await card.getByRole("button", { name: "Add agent to PAY-118" }).focus();
	await page.keyboard.press("Enter");
	await page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: "Claude (Recommended)", exact: true }).click();
	await expect(card.getByRole("button", { name: "Claude: Working" })).toBeVisible();
	await expect(card.locator('[data-slot="jira-issue-agent-invocation-handoff"]')).toHaveCount(0);
	await expect(card.locator(".agent-loading-intro-front")).toHaveCount(0);
	await expect(card.locator('[data-slot="jira-issue-agent-invocation-actual"] [data-slot="human-agent-avatar"] [data-avatar-role="human"]')).toHaveCSS("opacity", "1");
});

test("the session owner appears during the agent handoff", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Board", exact: true }).click();
	const cardSelector = '[data-issue-key="PAY-203"][data-board-column-title]';
	const card = page.locator(cardSelector);
	await openAgentPicker(page, card, "PAY-203");
	const agent = page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: "Claude (Recommended)", exact: true });
	await selectAgentAndSampleBadge(agent, cardSelector, V1_HANDOFF_PAIR);
	await expect(card.locator('[data-slot="jira-issue-agent-invocation-actual"] [data-slot="human-agent-avatar"] [data-avatar-role="human"]')).toHaveCSS("opacity", "1");
});

test("the selected agent leads the cycling chin before its owner dot scales in", { tag: "@smoke" }, async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Board", exact: true }).click();
	const cardSelector = '[data-issue-key="PAY-105"][data-board-column-title]';
	const card = page.locator(cardSelector);
	await expect(card.getByRole("button", { name: "2 agents: Working", exact: true })).toBeVisible();
	await openAgentPicker(page, card, "PAY-105");
	const agent = page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: "Claude (Recommended)", exact: true });
	const pair = '.agent-loading-vertical [data-slot="human-agent-avatar"][aria-label^="Claude, used by "]';
	await selectAgentAndSampleBadge(agent, cardSelector, pair);
	const chin = card.getByRole("button", { name: "3 agents: Working", exact: true });
	await expect(chin.locator(pair).locator('[data-avatar-role="human"]')).toHaveCSS("opacity", "1");
	await expect(card.locator(pair)).toHaveCount(0);
});

test("the journey board shows the agent alone before the badge on the Needs input card", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v1"));
	const cardSelector = '[data-issue-key="PAY-112"][data-board-column-title]';
	const card = page.locator(cardSelector);
	await openAgentPicker(page, card, "PAY-112");
	const agent = page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: "Claude (Recommended)", exact: true });
	await agent.hover();
	await selectAgentAndSampleBadge(agent, cardSelector, V1_HANDOFF_PAIR);
	await expect(card.locator(V1_HANDOFF_PAIR)).toHaveCount(0);
	await expect(card.getByRole("button", { name: /Needs input/u })).toBeVisible();
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Butter v2 shows the session owner after assigning an agent (${reducedMotion})`, async ({ page }) => {
		const nativeUrl = process.env.VPK_BUTTER_V2_NATIVE_URL;
		test.skip(!nativeUrl && !process.env.VPK_BUTTER_V2_E2E, "Requires the Full Butter preview.");
		test.setTimeout(120_000);
		await page.emulateMedia({ reducedMotion });
		await page.goto(nativeUrl ?? appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
		const workspace = nativeUrl ? page : page.frameLocator('iframe[title="Full Butter"]');
		const cardSelector = '[data-card-id="agentic-claude"]';
		const card = workspace.locator(cardSelector);
		const trigger = card.getByRole("button", { name: "Add agent to R1S-16" });
		await expect(trigger).toBeAttached({ timeout: 90_000 });
		await trigger.press("Enter");
		const agent = workspace.locator("[data-agent-picker-menu]").getByRole("button", { name: /^Claude\b/u }).first();
		if (reducedMotion === "reduce") {
			await agent.click();
		} else {
			await selectAgentAndSampleBadge(agent, cardSelector, V2_HANDOFF_PAIR);
		}
		const pair = card.locator(V2_HANDOFF_PAIR);
		await expect(pair.locator('[data-avatar-role="human"]')).toHaveCSS("opacity", "1");
		if (reducedMotion === "reduce") {
			expect(await pair.evaluate((element) => element.getAnimations().length)).toBe(0);
		} else {
			await trigger.press("Enter");
			const cursor = workspace.locator("[data-agent-picker-menu]").getByRole("button", { name: /^Cursor\b/u }).first();
			await selectAgentAndSampleBadge(cursor, cardSelector, V2_HANDOFF_PAIR);
			await expect(pair.locator('[data-avatar-role="human"]')).toHaveCSS("opacity", "1");
		}
		await trigger.press("Enter");
		await expect(workspace.locator("[data-agent-picker-menu]")).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(workspace.locator("[data-agent-picker-menu]")).toBeHidden();
		await expect(pair.locator('[data-avatar-role="human"]')).toHaveCSS("opacity", "1");
	});
}

test("Full Butter List reveals the Add agent hex and placeholder", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
	await page.setViewportSize({ width: 1720, height: 1040 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"));
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const list = workspace.getByRole("tab", { name: "List", exact: true });
	await list.click({ timeout: 25_000 });

	const row = workspace.getByRole("row", { name: /\bR1S-16\b/u });
	const addAgent = row.getByRole("button", { name: "Add agent to R1S-16", exact: true });
	const reveal = row.locator("[data-list-empty-agent-action]");
	const visual = addAgent.locator("[data-agent-add-visual]");
	const preview = row.locator("[data-list-agent-ticker]");
	const label = preview.getByText("Add", { exact: true });
	await expect(reveal).toHaveCSS("opacity", "0");
	await expect(reveal).toHaveCSS("pointer-events", "none");
	await expect(reveal).toHaveCSS("transition-duration", "0.15s");
	await expect(reveal).toHaveCSS("transition-timing-function", "linear");
	await expect(visual).toHaveCSS("scale", "0.9");
	await expect(visual).toHaveCSS("transition-duration", "0.2s");
	await expect(visual).toHaveCSS("transition-timing-function", "cubic-bezier(0.4, 1, 0.6, 1)");
	const buttonBounds = await addAgent.boundingBox();
	assert.ok(buttonBounds);
	await expect(preview).toHaveText("Add agent");
	const colors = await label.evaluate((element) => {
		const probe = document.createElement("span");
		element.append(probe);
		probe.style.color = "var(--ds-text-disabled)";
		const muted = getComputedStyle(probe).color;
		probe.style.color = "var(--ds-text)";
		const hovered = getComputedStyle(probe).color;
		probe.remove();
		return { muted, hovered };
	});
	expect(colors.muted).not.toBe(colors.hovered);

	for (const column of ["work", "status"]) {
		await row.locator('[data-column-key="' + column + '"]').hover();
		await expect(reveal).toHaveCSS("opacity", "1");
		await expect(reveal).toHaveCSS("pointer-events", "auto");
		await expect(visual).toHaveCSS("scale", "1");
		await expect(preview).toBeVisible();
		await expect(label).toHaveCSS("color", colors.muted);
	}
	expect(await addAgent.boundingBox()).toEqual(buttonBounds);

	const assignedAvatar = workspace.getByRole("row", { name: /\bR1S-15\b/u })
		.locator('[data-list-agent-session-content] [data-avatar-role="agent"]').first();
	const avatarBounds = await assignedAvatar.boundingBox();
	assert.ok(avatarBounds);
	const labelStart = await label.evaluate((element) => {
		const text = element.ownerDocument.createRange();
		text.selectNodeContents(element);
		return text.getBoundingClientRect().left;
	});
	expect(labelStart).toBeCloseTo(avatarBounds.x, 1);

	const agentsCell = row.locator('[data-column-key="agentSessions"]');
	const cellBounds = await agentsCell.boundingBox();
	const actionBounds = await reveal.boundingBox();
	assert.ok(cellBounds && actionBounds);
	const actionEnd = actionBounds.x + actionBounds.width - cellBounds.x;
	assert.ok(actionEnd < cellBounds.width);
	const emptyCellPosition = { x: (actionEnd + cellBounds.width) / 2, y: cellBounds.height / 2 };
	await agentsCell.hover({ position: emptyCellPosition });
	await expect(preview).toBeVisible();
	await expect(label).toHaveCSS("color", colors.muted);
	await addAgent.hover();
	await expect(label).toHaveCSS("color", colors.hovered);
	await label.hover();
	await expect(label).toHaveCSS("color", colors.hovered);
	await agentsCell.hover({ position: emptyCellPosition });
	await expect(label).toHaveCSS("color", colors.muted);

	const recommended = workspace.getByRole("button", { name: /Claude.*\(Recommended\)/u });
	const avatar = row.locator("[data-list-agent-preview-avatar]");
	const transitions = await reveal.evaluateHandle((element) => {
		const observed: string[] = [];
		element.addEventListener("transitionrun", (event) => {
			if (event instanceof TransitionEvent && event.target instanceof Element &&
				event.propertyName === "width") {
				const state = event.target.getAttribute("data-list-agent-preview-avatar");
				if (state) observed.push(state);
			}
		});
		return observed;
	});
	await label.click();
	await expect(recommended).toBeVisible();
	await expect(avatar).toHaveCSS("width", "24px");
	const openLabelBounds = await preview.boundingBox();
	assert.ok(openLabelBounds);
	await recommended.hover();
	await expect(preview).toContainText("Claude");
	const hoveredLabelBounds = await preview.boundingBox();
	assert.ok(hoveredLabelBounds);
	expect(hoveredLabelBounds.x).toBeCloseTo(openLabelBounds.x, 1);
	expect(hoveredLabelBounds.width).toBeCloseTo(openLabelBounds.width, 1);
	await expect(label).toHaveCSS("color", colors.hovered);
	await expect(reveal).toHaveCSS("opacity", "1");
	await page.keyboard.press("Escape");
	await expect(recommended).toBeHidden();
	await expect(avatar).toHaveCSS("width", "0px");
	await expect(preview).toHaveText("Add agent");
	expect(await transitions.evaluate((observed) => observed)).toEqual(["open", "closed"]);
	await transitions.dispose();

	await list.focus();
	await list.hover();
	await expect(reveal).toHaveCSS("opacity", "0");
	await expect(visual).toHaveCSS("scale", "0.9");
	const activeRow = workspace.getByRole("button", { name: "Add agent to R1S-13", exact: true });
	await expect(activeRow).toBeVisible();
	await expect(activeRow).toHaveCSS("pointer-events", "auto");

	await row.getByRole("button", { name: "Expand R1S-16", exact: true }).focus();
	await expect(reveal).toHaveCSS("opacity", "1");
	await expect(label).toHaveCSS("color", colors.muted);
	await addAgent.press("Enter");
	await expect(recommended).toBeVisible();
	await expect(label).toHaveCSS("color", colors.hovered);
	await page.keyboard.press("Escape");
	await expect(recommended).toBeHidden();

	await page.emulateMedia({ reducedMotion: "reduce" });
	await list.focus();
	await list.hover();
	await expect(reveal).toHaveCSS("opacity", "0");
	await expect(reveal).toHaveCSS("transition-property", "none");
	await expect(visual).toHaveCSS("scale", "1");
	await row.locator('[data-column-key="status"]').hover();
	await expect(reveal).toHaveCSS("opacity", "1");
	await addAgent.press("Enter");
	await expect(recommended).toBeVisible();
	await expect(avatar).toHaveCSS("transition-duration", "0s");
	await expect(avatar).toHaveCSS("width", "24px");
	await page.keyboard.press("Escape");
	await expect(avatar).toHaveCSS("width", "0px");
});

for (const reducedMotion of ["no-preference", "reduce"] as const) test(`Full Butter List sweeps the entire assigned row (${reducedMotion})`, async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the Full Butter preview.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1440, height: 1040 });
	await page.emulateMedia({ reducedMotion });
	await page.goto(appUrl("/butter-v2"), { waitUntil: "domcontentloaded" });
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	const list = workspace.getByRole("tab", { name: "List", exact: true });
	await list.click({ timeout: 25_000 });
	const scroller = workspace.locator("[data-list-table-scroller]");
	await expect(scroller).toBeVisible();
	await scroller.evaluate((element) => { element.scrollLeft = element.scrollWidth - element.clientWidth; });
	const row = workspace.getByRole("row", { name: /\bR1S-2\b/u });
	const add = row.getByRole("button", { name: "Add agent to R1S-2", exact: true });
	const overlay = row.locator('[data-jira-linking-glow-backdrop][data-jira-linking-glow-direction="left-to-right"]');
	await add.press("Enter");
	await workspace.locator("[data-agent-picker-menu]").getByRole("button", { name: /^Claude\b/u }).first().click();

	if (reducedMotion === "no-preference") {
		await expect(overlay).toBeAttached();
		const sweep = await overlay.evaluate((element) => {
			const row = element.closest('[role="row"]');
			const pulse = element.firstElementChild;
			const effect = pulse?.getAnimations()[0]?.effect;
			const bounds = element.getBoundingClientRect();
			const rowBounds = row?.getBoundingClientRect();
			const reference = element.ownerDocument.createElement("div");
			reference.style.backgroundImage = "linear-gradient(90deg, transparent 0%, color-mix(in srgb, #d97757 28%, transparent) 50%, transparent 100%)";
			element.ownerDocument.body.append(reference);
			const usesClaudeAccent = pulse != null && getComputedStyle(pulse).backgroundImage === getComputedStyle(reference).backgroundImage;
			reference.remove();
			return {
				width: bounds.width, rowWidth: rowBounds?.width,
				duration: effect?.getTiming().duration,
				easing: effect?.getTiming().easing,
				keyframes: effect instanceof KeyframeEffect ? effect.getKeyframes().map(({ transform }) => transform) : [],
				usesClaudeAccent,
			};
		});
		expect(sweep.width).toBeCloseTo(sweep.rowWidth ?? 0, 0);
		expect(sweep.duration).toBe(800);
		expect(sweep.easing).toBe("cubic-bezier(0.4, 0, 0.2, 1)");
		expect(sweep.keyframes).toEqual(["translateX(0px)", "translateX(200%)"]);
		expect(sweep.usesClaudeAccent).toBe(true);
	}
	await expect(row.getByRole("button", { name: "Claude: Working", exact: true })).toBeVisible();
	await expect(overlay).toHaveCount(0);
	await workspace.getByRole("tab", { name: "Board", exact: true }).click();
	await list.click();
	await expect(row.getByRole("button", { name: "Claude: Working", exact: true })).toBeVisible();
	await expect(overlay).toHaveCount(0);
});

test("Butter v2 List rolls agent names in menu order", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the Full Butter preview.");
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/butter-v2"));
	const workspace = page.frameLocator('iframe[title="Full Butter"]');
	await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 25_000 });
	const menu = workspace.locator("[data-agent-picker-menu]");

	for (const key of ["R1S-4", "R1S-13"]) {
		const row = workspace.getByRole("row", { name: new RegExp(`\\b${key}\\b`, "u") });
		await row.locator('[data-column-key="work"]').hover();
		await row.getByRole("button", { name: `Add agent to ${key}`, exact: true }).click();
		const incoming = row.locator('[data-agent-invocation-preview-layer="incoming"]');
		const outgoing = row.locator('[data-agent-invocation-preview-layer="outgoing"]');
		const avatarSlot = row.locator("[data-list-agent-preview-avatar]");
		if (await avatarSlot.count()) await expect(avatarSlot).toHaveCSS("width", "24px");
		const prefix = row.getByText("Add", { exact: true });
		await prefix.evaluate(async (node) => { await node.ownerDocument.fonts.ready; });
		const measurePrefix = () => prefix.evaluate((node) => {
			const row = node.closest('[role="row"]');
			if (!row) throw new Error("Expected the prefix in a List row");
			const { x, y } = row.getBoundingClientRect();
			const text = node.ownerDocument.createRange();
			text.selectNodeContents(node);
			return [...text.getClientRects()].map((rect) => [
				Math.round(rect.x - x),
				Math.round(rect.y - y),
				Math.round(rect.width),
				Math.round(rect.height),
			]);
		});
		const initialPrefix = await measurePrefix();
		expect(initialPrefix).toHaveLength(1);
		for (const [name, previous, direction] of [
			["Jira Coding Agent", "agent", 1],
			["Cursor", "Jira Coding Agent", 1],
			["GitHub Copilot", "Cursor", 1],
			["Jira Coding Agent", "GitHub Copilot", -1],
		] as const) {
			await menu.getByRole("button", { name: new RegExp(`^${name}\\b`, "u") }).first().hover();
			await expect(incoming).toHaveText(name);
			await expect(outgoing).toHaveText(previous);
			expect(await measurePrefix()).toEqual(initialPrefix);
			const entry = await incoming.evaluate((element) => {
				const animation = element.getAnimations().find((candidate) => candidate instanceof CSSAnimation);
				if (!animation) throw new Error("Expected the agent name to roll");
				const time = animation.currentTime;
				animation.pause();
				animation.currentTime = 0;
				const transform = new DOMMatrixReadOnly(getComputedStyle(element).transform);
				animation.currentTime = time ?? 0;
				animation.play();
				return { direction: Math.sign(transform.m42), width: element.parentElement?.clientWidth ?? 0 };
			});
			expect(entry.width).toBeGreaterThan(30);
			expect(entry.direction).toBe(direction);
		}
		await page.keyboard.press("Escape");
		await expect(menu).toHaveCount(0);
	}
});

test.describe("Butter v2 List agent badges", () => {
	async function openList(page: Page) {
		test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the Full Butter preview.");
		await page.goto(appUrl("/butter-v2"));
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		await workspace.getByRole("tab", { name: "List", exact: true }).click({ timeout: 25_000 });
		return workspace;
	}

	test("keeps the whole human dot visible in the 24px avatar stack", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		const workspace = await openList(page);
		const row = workspace.getByRole("row", { name: /\bR1S-13\b/u });
		const badge = row.locator('[data-agent-owner-avatar-ready] > [data-avatar-role="human"]');
		await expect(badge).toBeVisible();
		const clipped = await badge.evaluate((element) => {
			const mask = element.closest("[data-team-eu-agent-window]");
			if (!mask || getComputedStyle(mask).maskImage === "none") return false;
			return element.getBoundingClientRect().right > mask.getBoundingClientRect().right + 0.5;
		});
		expect(clipped).toBe(false);

		const emptyRow = workspace.getByRole("row", { name: /\bR1S-2\b/u });
		await emptyRow.getByRole("button", { name: "Add agent to R1S-2", exact: true }).press("Enter");
		await workspace.getByRole("button", { name: /Claude.*\(Recommended\)/u }).click();
		const newPair = emptyRow.locator("[data-agent-owner-avatar-pair]");
		await expect(newPair.locator('[data-avatar-role="human"]')).toHaveCSS("opacity", "1");
		expect(await newPair.evaluate((element) => element.getAnimations().length)).toBe(0);
	});

	test("keeps the chosen List avatar visible as the picker closes", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		const workspace = await openList(page);
		const row = workspace.getByRole("row", { name: /\bR1S-2\b/u });
		const add = row.getByRole("button", { name: "Add agent to R1S-2", exact: true });
		await add.press("Enter");
		const option = workspace.getByRole("button", { name: /Claude.*\(Recommended\)/u });
		await option.hover();
		const previewSlot = row.locator("[data-list-agent-preview-avatar]");
		const previewAgent = previewSlot.locator('[data-agent-invocation-cell-avatar="claude"]');
		await expect(previewSlot).toHaveCSS("width", "24px");
		await expect(previewAgent).toHaveCSS("opacity", "1");
		const before = await previewAgent.boundingBox();
		assert.ok(before);

		const observation = await row.evaluateHandle((node) => {
			const frames = new Promise<{ hasAgent: boolean; caption: string }[]>((resolve) => {
				node.ownerDocument.addEventListener("click", () => {
					const samples: { hasAgent: boolean; caption: string }[] = [];
					const start = performance.now();
					const sample = (time: number) => {
						const trigger = node.querySelector("[data-card-agent-add-trigger]");
						const avatar = node.querySelector('[data-list-agent-session-content] [data-agent-id="claude"] [data-agent-hex]');
						const previewSlot = node.querySelector("[data-list-agent-preview-avatar]");
						const preview = previewSlot?.querySelector('[data-agent-invocation-cell-avatar="claude"]');
						if (trigger?.getAttribute("aria-expanded") !== "true") {
							samples.push({
								hasAgent: Boolean(avatar?.checkVisibility({ opacityProperty: true }) ||
									(previewSlot && preview?.checkVisibility({ opacityProperty: true }) &&
										previewSlot.getBoundingClientRect().width > 23.9)),
								caption: node.querySelector("[data-list-agent-ticker]")?.textContent?.replace(/\s+/gu, " ").trim() ?? "",
							});
						}
						if (avatar || time - start > 2_000) resolve(samples);
						else requestAnimationFrame(sample);
					};
					requestAnimationFrame(sample);
				}, { capture: true, once: true });
			});
			return { frames };
		});
		try {
			await option.click();
			const frames = await observation.evaluate(({ frames }) => frames);
			expect(frames.length).toBeGreaterThan(0);
			expect(frames.filter(({ hasAgent }) => !hasAgent)).toEqual([]);
			expect(frames.every(({ caption }) => caption === "" || caption === "Add agent")).toBe(true);
			const assigned = row.locator('[data-list-agent-session-content] [data-agent-id="claude"] [data-agent-hex]');
			const after = await assigned.boundingBox();
			assert.ok(after);
			expect(after.x).toBeCloseTo(before.x, 1);
			expect(after.width).toBeCloseTo(before.width, 1);
		} finally {
			await observation.dispose();
		}
	});

	test("shows the new List agent before its owner, including on a row that needs input", async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "no-preference" });
		const workspace = await openList(page);
		const row = workspace.getByRole("row", { name: /\bR1S-2\b/u });
		const rowSelector = await row.evaluate((element) => `[data-row-item-id="${CSS.escape(element.getAttribute("data-row-item-id") ?? "")}"]`);
		const add = row.getByRole("button", { name: "Add agent to R1S-2", exact: true });
		await add.press("Enter");
		const claudePair = '[data-list-agent-session-content] [data-agent-id="claude"] [data-agent-owner-avatar-pair]';
		await selectAgentAndSampleBadge(workspace.getByRole("button", { name: /Claude.*\(Recommended\)/u }), rowSelector, claudePair);
		await expect(row.getByRole("button", { name: "Claude: Needs input", exact: true })).toBeVisible({ timeout: 12_000 });

		await add.press("Enter");
		const cursorPair = '[data-list-agent-session-content] [data-agent-id="cursor"] [data-agent-owner-avatar-pair]';
		const cursor = workspace.locator("[data-agent-picker-menu]").getByRole("button", { name: /^Cursor\b/u }).first();
		await selectAgentAndSampleBadge(cursor, rowSelector, cursorPair);
	});
});

test("the human badge waits for its photo instead of flashing initials", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	let releasePhoto: () => void = () => {};
	const photoReady = new Promise<void>((resolve) => { releasePhoto = resolve; });
	await page.route("**/avatar-user/venn/venn.png", async (route) => {
		await photoReady;
		await route.continue();
	});
	try {
		await page.goto(appUrl("/butter-v1"), { waitUntil: "domcontentloaded" });
		await page.getByRole("button", { name: "Select Board", exact: true }).click();
		const card = page.locator('[data-issue-key="PAY-203"][data-board-column-title]');
		await openAgentPicker(page, card, "PAY-203");
		await page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: "Claude (Recommended)", exact: true }).click();
		const badge = card.locator('[data-slot="jira-issue-agent-invocation-handoff"] [data-avatar-role="human"]');
		await expect(badge).toBeAttached();
		await expect(badge).toHaveCSS("opacity", "0");
		await expect(card.locator('[data-slot="jira-issue-agent-invocation-handoff"] [data-avatar-role="agent"]')).toHaveCSS("mask-image", /rgba\(0, 0, 0, 0\) 0px/u);
		await expect(badge.locator('[data-slot="avatar-fallback"]')).toHaveCount(0);
		const start = Date.now();
		await expect.poll(async () => Date.now() - start >= 900 && await badge.count() === 1, { timeout: 2500 }).toBe(true);
		const samples = page.evaluate(async () => {
			const values: number[] = [];
			const start = performance.now();
			while (performance.now() - start < 1000) {
				const badge = document.querySelector<HTMLElement>('[data-issue-key="PAY-203"][data-board-column-title] [data-slot="jira-issue-agent-invocation-handoff"] [data-avatar-role="human"]');
				if (badge) values.push(Number(getComputedStyle(badge).opacity));
				await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			}
			return values;
		});
		releasePhoto();
		const opacity = await samples;
		expect(opacity.some((value) => value > 0 && value < 1), JSON.stringify(opacity)).toBe(true);
		await expect(card.locator('[data-slot="human-agent-avatar"] img[src="/avatar-user/venn/venn.png"]').first()).toBeVisible();
	} finally {
		releasePhoto();
	}
});

test("the cycling chin shows the selected agent and owner dot immediately with reduced motion", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/butter-v1"));
	await page.getByRole("button", { name: "Select Board", exact: true }).click();
	const card = page.locator('[data-issue-key="PAY-105"][data-board-column-title]');
	await openAgentPicker(page, card, "PAY-105");
	await page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("button", { name: "Claude (Recommended)", exact: true }).click();
	const chin = card.getByRole("button", { name: "3 agents: Working" });
	await expect(chin).toBeVisible();
	const slot = chin.locator(".agent-loading-vertical");
	const avatar = slot.locator("[data-agent-id]");
	await expect(avatar).toHaveCount(1);
	await expect(avatar).toBeVisible();
	const pair = avatar.locator('[data-slot="human-agent-avatar"][aria-label^="Claude, used by "]');
	await expect(pair.locator('[data-avatar-role="human"]')).toHaveCSS("opacity", "1");
	expect(await pair.evaluate((element) => element.getAnimations().length)).toBe(0);
	const bounds = await slot.boundingBox();
	expect(bounds?.width).toBeCloseTo(24, 0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	test(`Butter v1 previews the agent under the pointer while scrolling (${reducedMotion})`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion });
		await page.goto(appUrl("/butter-v1"));
		await page.getByRole("button", { name: "Select Board", exact: true }).click();
		const card = page.locator('[data-issue-key="PAY-105"][data-board-column-title]');
		await card.getByRole("button", { name: "Add agent to PAY-105" }).focus();
		await page.keyboard.press("Enter");
		const picker = page.getByRole("dialog", { name: "Agents", exact: true });
		const claude = picker.getByRole("button", { name: "Claude (Recommended)", exact: true });
		// A row that moves under a still pointer is not a hover change, so let the board and picker settle first.
		await expectSettled(claude);
		await claude.hover();
		const preview = card.locator('[data-slot="jira-issue-agent-invocation-preview"]');
		await expect(preview).toHaveAttribute("data-agent-id", "claude-code");
		const box = await claude.boundingBox();
		if (!box) throw new Error("Claude row is not visible");
		const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		await page.mouse.wheel(0, 120);
		const agentUnderPointer = () => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest<HTMLButtonElement>("button[data-agent-id]")?.dataset.agentId ?? "", point);
		// Wait for the scroll to settle on another agent row, then the preview must follow that row.
		await expect.poll(async () => {
			const hovered = await agentUnderPointer();
			return hovered && hovered !== "claude-code" && hovered === await preview.getAttribute("data-agent-id");
		}).toBe(true);
		const hovered = await agentUnderPointer();
		await expect(preview).toHaveAttribute("data-agent-id", hovered);
		await expect(preview).toHaveAttribute("data-direction", "forward");
		await expect(preview.locator("[data-preview-layer]")).toHaveCount(reducedMotion === "reduce" ? 0 : 2);
		await page.mouse.wheel(0, -120);
		await expect(preview).toHaveAttribute("data-agent-id", "claude-code");
		await expect(preview).toHaveAttribute("data-direction", "backward");
		await card.getByRole("button", { name: "Add agent to PAY-105" }).click();
		await expect(preview).toHaveCount(0);
	});
}

// Butter v0 starts a card's cloud session as "Needs input" while it waits for the first prompt.
// Once the card has a Jira Coding Agent session, choosing the agent again opens a submenu that asks
// whether to continue that session or start a new one, so a repeated selection starts a new session.
async function selectCodingAgent(page: Page, key: string, { repeat = false } = {}) {
	const card = page.locator(`[data-issue-key="${key}"][data-board-column-title]`);
	await openAgentPicker(page, card, key);
	const picker = page.getByRole("dialog", { name: "Agents", exact: true });
	// Once a card has a Jira Coding Agent session, "Other agents" also lists that session under the same name, so pick the directory row.
	const option = picker.locator('[role="option"][data-value="jira-coding"]');
	await option.hover();
	const observations = page.evaluate(async ({ issueKey, repeatSelection }) => {
		const results = { glow: false, handoff: false, overlap: false, agentScaled: false, dotScaled: false, status: "", shadow: "" };
		await new Promise<void>((resolve) => {
			const onClick = (event: MouseEvent) => {
				const target = event.target instanceof Element ? event.target : null;
				const selected = repeatSelection ? target?.closest('[role="menuitem"]')?.textContent?.includes("Start a new session") : target?.closest('[role="option"][data-value="jira-coding"]');
				if (!selected) return;
				document.removeEventListener("click", onClick, true);
				resolve();
			};
			document.addEventListener("click", onClick, true);
		});
		const start = performance.now();
		while (performance.now() - start < 3000) {
			const card = document.querySelector<HTMLElement>(`[data-issue-key="${issueKey}"][data-board-column-title]`);
			const handoff = card?.querySelector('[data-slot="jira-issue-agent-invocation-handoff"][data-agent-id="jira-coding"]');
			const preview = card?.querySelector('[data-slot="jira-issue-agent-invocation-preview"]');
			results.handoff ||= Boolean(handoff);
			// The handoff keeps the agent at its browsing size; only the invoker's dot scales in (project-butter-invocation-chin.tsx).
			const avatar = handoff?.querySelector<HTMLElement>('[data-slot="jira-issue-agent-invocation-handoff-avatar"]');
			if (avatar) results.agentScaled ||= new DOMMatrixReadOnly(getComputedStyle(avatar).transform).a < 0.99;
			const dot = avatar?.querySelector<HTMLElement>('[data-avatar-role="human"]');
			if (dot) { const style = getComputedStyle(dot); results.dotScaled ||= Number(style.opacity) < 1 || (style.transform !== "none" && new DOMMatrixReadOnly(style.transform).a < 0.99); }
			results.overlap ||= Boolean(handoff && preview);
			const halo = card?.querySelector<HTMLElement>('[data-jira-linking-glow-halo]');
			results.glow ||= Boolean(halo);
			if (halo) results.shadow = halo.style.boxShadow;
			results.status = card?.querySelector('[data-jira-issue-agent-row-handle]')?.textContent ?? "";
			if (results.glow && results.status.includes("Needs input") && performance.now() - start > 500) break;
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		}
		return results;
	}, { issueKey: key, repeatSelection: repeat });
	await option.click();
	if (repeat) await page.getByRole("menuitem", { name: "Start a new session" }).click();
	const result = await observations;
	await expect(picker).toHaveCount(0);
	await expect(card.locator('[data-slot="jira-issue-agent-invocation-handoff"]')).toHaveCount(0);
	return { card, result };
}

test("the first selection hands off with only the invoker dot scaling in; repeated selections start a new session with the avatar-colored glow", { tag: "@smoke" }, async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/preview/projects/butter-v0?embedded=1"));
	const { card, result } = await selectCodingAgent(page, "PAY-105");
	expect(result).toMatchObject({ glow: true, handoff: true, overlap: false, agentScaled: false, dotScaled: true });
	expect(result.status).toContain("Needs input");
	expect(result.shadow).toContain("rgb(148, 199, 72)");
	await expect(card.getByRole("button", { name: "2 agents: Needs input" }).getByRole("img", { name: "Jira Coding Agent" })).toBeVisible();
	await expect(card.locator('[data-jira-linking-glow-halo]')).toHaveCount(0);
	// A second session for an agent the card already shows joins the avatar puzzle instead of the single-agent handoff.
	const second = await selectCodingAgent(page, "PAY-105", { repeat: true });
	expect(second.result).toMatchObject({ glow: true, handoff: false, overlap: false });
	expect(second.result.status).toContain("Needs input");
	expect(second.result.shadow).toContain("rgb(148, 199, 72)");
	await expect(card.getByRole("button", { name: "3 agents: Needs input" })).toBeVisible();
	await expect(card.locator('[data-jira-linking-glow-halo]')).toHaveCount(0);
	await openAgentPicker(page, card, "PAY-105");
	const picker = page.getByRole("dialog", { name: "Agents", exact: true });
	await picker.getByRole("combobox", { name: "Search agents" }).fill("Figma");
	await picker.getByRole("option", { name: /^Figma/ }).click();
	await expect(card.getByRole("button", { name: "4 agents: Needs input" })).toBeVisible();
	await expect(card.locator('[data-jira-linking-glow-halo]')).toHaveCount(0);
	const repeated = await selectCodingAgent(page, "PAY-105", { repeat: true });
	expect(repeated.result.glow).toBe(true);
	await expect(card.getByRole("button", { name: "5 agents: Needs input" })).toBeVisible();
});

test("the handoff and glow survive a card moving into In progress", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(appUrl("/preview/projects/butter-v0?embedded=1"));
	const { card, result } = await selectCodingAgent(page, "PAY-118");
	await expect(card).toHaveAttribute("data-board-column-title", "In progress");
	expect(result.glow).toBe(true);
	expect(result.handoff).toBe(true);
	expect(result.status).toContain("Needs input");
	expect(result.overlap).toBe(false);
	await expect(card.getByRole("button", { name: "Jira Coding Agent: Needs input" })).toBeVisible();
});

test("reduced motion still replaces the preview and shows the new session", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto(appUrl("/preview/projects/butter-v0?embedded=1"));
	const card = page.locator('[data-issue-key="PAY-105"][data-board-column-title]');
	await card.getByRole("button", { name: "Add agent to PAY-105" }).focus();
	await page.keyboard.press("Enter");
	await page.getByRole("dialog", { name: "Agents", exact: true }).getByRole("option", { name: /^Jira Coding Agent/ }).click();
	await expect(card.locator('[data-slot="jira-issue-agent-invocation-preview"]')).toHaveCount(0);
	await expect(card.getByRole("button", { name: "2 agents: Needs input" })).toBeVisible();
	await expect(card.locator('[data-jira-linking-glow-halo]')).toHaveCount(0);
});
