import { expect, test } from "@playwright/test";
import { appUrl } from "@/tests/helpers/origin";

test.use({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 720 } });

test("collapsed nudges share the front shape and reveal their content widths on hover", async ({ page }) => {
	await page.goto(appUrl("/components/blocks/rovo-button#proactive-suggestion"));
	const example = page.locator("#proactive-suggestion");
	const launcher = example.getByRole("button", { name: "Show proactive suggestion demo" });
	for (let index = 0; index < 4; index += 1) await launcher.click();
	const stack = example.getByRole("region", { name: "Rovo suggestions" });
	const cards = stack.locator('button[aria-label^="Dismiss "]');
	await expect(cards).toHaveCount(4);
	await expect.poll(() => cards.evaluateAll((buttons) => {
		const [front, middle, back] = buttons.map((button) => button.parentElement!.firstElementChild!.getBoundingClientRect());
		return Math.abs((middle.left - front.left) - (front.right - middle.right)) < 1
			&& Math.abs((back.left - front.left) - (front.right - back.right)) < 1
			&& Math.abs(middle.width / front.width - 0.95) < 0.01
			&& Math.abs(back.width / front.width - 0.9) < 0.01
			&& Math.abs(new DOMMatrix(getComputedStyle(buttons[1].parentElement!).transform).m42 + 14) < 1
			&& Math.abs(new DOMMatrix(getComputedStyle(buttons[2].parentElement!).transform).m42 + 28) < 1
			&& getComputedStyle(buttons[1]).opacity === "0";
	})).toBe(true);
	await example.getByRole("button", { name: "Draft a status update", exact: true }).hover();
	await expect.poll(() => cards.evaluateAll((buttons) => {
		const [front, middle, back] = buttons.map((button) => button.parentElement!.getBoundingClientRect());
		return Math.abs(front.right - middle.right) < 1 && Math.abs(front.right - back.right) < 1
			&& middle.width > front.width && back.width > front.width
			&& Math.abs((front.top - middle.top) - 54) < 1
			&& Math.abs((front.top - back.top) - 108) < 1
			&& getComputedStyle(buttons[1]).opacity === "1";
	})).toBe(true);
});

test("a long expanded nudge stack grows without an internal scroll area", async ({ page }) => {
	await page.goto(appUrl("/components/blocks/rovo-button#proactive-suggestion"));
	const example = page.locator("#proactive-suggestion");
	const launcher = example.getByRole("button", { name: "Show proactive suggestion demo" });
	for (let index = 0; index < 10; index += 1) await launcher.click();
	const stack = example.getByRole("region", { name: "Rovo suggestions" });
	const dismissButtons = stack.getByRole("button", { name: /^Dismiss / });
	await expect(dismissButtons).toHaveCount(1);
	await stack.getByRole("button", { name: "Review the project timeline", exact: true }).hover();
	await expect(dismissButtons).toHaveCount(10);
	await expect.poll(() => stack.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(320);
	await expect.poll(() => stack.evaluate((element) => Array.from(element.querySelectorAll("*")).some((child) => {
			const style = getComputedStyle(child);
			return ["auto", "scroll"].includes(style.overflowY) && child.scrollHeight > child.clientHeight;
	}))).toBe(false);
});

test("card contents stay inside their surface while the stack collapses", async ({ page }) => {
	await page.goto(appUrl("/components/blocks/rovo-button#proactive-suggestion"));
	const example = page.locator("#proactive-suggestion");
	const launcher = example.getByRole("button", { name: "Show proactive suggestion demo" });
	for (let index = 0; index < 4; index += 1) await launcher.click();
	await example.getByRole("button", { name: "Draft a status update", exact: true }).hover();
	const label = example.locator('button[aria-label="Review the project timeline"] span.truncate');
	await expect(label).toBeVisible();
	await expect.poll(() => label.evaluate((element) => getComputedStyle(element.parentElement!).opacity)).toBe("1");
	await label.evaluate((element) => {
		const button = element.closest("button")!;
		const surface = button.parentElement!.firstElementChild!;
		const frames: { opacity: number; clipped: boolean; outside: boolean }[] = [];
		const end = performance.now() + 700;
		const sample = () => {
			const bounds = surface.getBoundingClientRect();
			const action = button.getBoundingClientRect();
			frames.push({
				opacity: Number(getComputedStyle(button).opacity),
				clipped: element.scrollWidth > element.clientWidth + 1,
				outside: action.left < bounds.left - 1 || action.right > bounds.right + 1,
			});
			if (performance.now() < end) requestAnimationFrame(sample);
			else element.setAttribute("data-motion-samples", JSON.stringify(frames));
		};
		requestAnimationFrame(sample);
	});
	await page.mouse.move(10, 100);
	await expect(label).toHaveAttribute("data-motion-samples", /\[/u);
	const frames: { opacity: number; clipped: boolean; outside: boolean }[] = JSON.parse(await label.getAttribute("data-motion-samples") ?? "[]");
	expect(frames.some((frame) => frame.opacity > 0.1 && frame.opacity < 0.9)).toBe(true);
	expect(frames.some((frame) => frame.opacity > 0.1 && (frame.clipped || frame.outside))).toBe(false);
});

test("the stack collapses when the pointer leaves after dismissing a nudge", async ({ page }) => {
	await page.goto(appUrl("/components/blocks/rovo-button#proactive-suggestion"));
	const example = page.locator("#proactive-suggestion");
	const launcher = example.getByRole("button", { name: "Show proactive suggestion demo" });
	for (let index = 0; index < 4; index += 1) await launcher.click();
	const stack = example.getByRole("region", { name: "Rovo suggestions" });
	await example.getByRole("button", { name: "Draft a status update", exact: true }).hover();
	await example.getByRole("button", { name: "Dismiss Review the project timeline" }).click();
	await page.mouse.move(10, 100);
	await expect.poll(() => stack.evaluate((element) => element.getBoundingClientRect().height)).toBe(40);
});

test("the last stacked nudge reverses without touching the launcher", async ({ page }) => {
	await page.goto(appUrl("/components/blocks/rovo-button#proactive-suggestion"));
	const example = page.locator("#proactive-suggestion");
	await example.getByRole("button", { name: "Show proactive suggestion demo" }).click();
	const stack = example.getByRole("region", { name: "Rovo suggestions" });
	await expect(stack).toHaveCSS("transform", /^(?:none|matrix\(1, 0, 0, 1, 0, 0\))$/u);
	const dismiss = stack.getByRole("button", { name: /^Dismiss /u });
	const movement = await dismiss.evaluate(async (button: HTMLButtonElement) => {
		const card = button.closest("[data-nudge-id]");
		const region = card?.closest('[role="region"]');
		const launcher = card?.closest("#proactive-suggestion")?.querySelector('[aria-label="Show proactive suggestion demo"]');
		if (!card || !region || !launcher) throw new Error("Expected the nudge and launcher");
		const before = card.getBoundingClientRect();
		const launcherLeft = launcher.getBoundingClientRect().left;
		const delta = { right: 0, vertical: 0, smallestWidth: 1, visibleGap: launcherLeft - before.right };
		const start = performance.now();
		button.click();
		while (card.isConnected && performance.now() - start < 800) {
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			if (!card.isConnected) break;
			const bounds = card.getBoundingClientRect();
			delta.right = Math.max(delta.right, bounds.left - before.left);
			delta.vertical = Math.max(delta.vertical, Math.abs(bounds.top - before.top));
			delta.smallestWidth = Math.min(delta.smallestWidth, bounds.width / before.width);
			if (Number(getComputedStyle(region).opacity) > 0.01) delta.visibleGap = Math.min(delta.visibleGap, launcherLeft - bounds.right);
		}
		return { ...delta, elapsed: performance.now() - start };
	});
	expect(movement.right).toBeGreaterThan(24);
	expect(movement.vertical).toBeLessThan(0.5);
	expect(movement.smallestWidth).toBeLessThan(0.7);
	expect(movement.visibleGap).toBeGreaterThan(1);
	expect(movement.elapsed).toBeGreaterThan(215);
	expect(movement.elapsed).toBeLessThan(340);
	await expect(stack).toHaveCount(0);
});

for (const version of ["v1", "v2"] as const) {
	test(`Butter ${version} keeps the front nudge above the rear and returns it to Rovo on expiry`, async ({ page }) => {
		const embedded = version === "v2";
		test.skip(embedded && !process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
		test.setTimeout(60_000);
		await page.setViewportSize({ width: 1800, height: 1300 });
		await page.emulateMedia({ reducedMotion: "no-preference" });
		await page.goto(appUrl(`/butter-${version}`));
		const workspace = embedded ? page.frameLocator('iframe[title="Full Butter"]') : page;
		if (!embedded) await page.getByRole("button", { name: "Select List", exact: true }).click();
		const add = workspace.getByRole("button", { name: embedded ? "Add agent to R1S-14" : "Add agent to PAY-118", exact: true });
		for (const agent of ["Claude", "Cursor"]) {
			if (embedded) {
				await add.press("Enter");
			} else {
				await add.locator("xpath=ancestor::*[@data-butter-agent-surface]").hover();
				await add.click();
			}
			await workspace.getByRole("button", { name: agent === "Claude" ? /^(Claude|Claude \(Recommended\))$/u : agent, exact: true }).click();
			await expect(workspace.getByRole("button", { name: `${agent} added`, exact: true })).toBeVisible();
		}
		await page.mouse.move(12, 68);
		const stack = workspace.getByRole("region", { name: "Rovo suggestions", exact: true });
		const cards = stack.locator("[data-nudge-id]");
		await expect(cards).toHaveCount(2);
		await expect(cards.first()).toHaveCSS("transform", /^(?:none|matrix\(1, 0, 0, 1, 0, 0\))$/u);
		const observed = await stack.evaluate(async (element) => {
			const [front, rear] = element.querySelectorAll("[data-nudge-id]");
			const rest = front.getBoundingClientRect();
			const result = { frontOnTop: null as boolean | null, right: 0, vertical: 0, smallestWidth: 1 };
			const start = performance.now();
			while (front.isConnected && performance.now() - start < 9_000) {
				await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
				if (!front.isConnected) break;
				const current = front.getBoundingClientRect();
				if (!rear.isConnected) {
					result.right = Math.max(result.right, current.left - rest.left);
					result.vertical = Math.max(result.vertical, Math.abs(current.top - rest.top));
					result.smallestWidth = Math.min(result.smallestWidth, current.width / rest.width);
					continue;
				}
				const style = getComputedStyle(rear);
				if (Number(style.opacity) >= 0.9 || Number(style.opacity) <= 0.1) continue;
				const outgoing = rear.getBoundingClientRect();
				if (outgoing.bottom <= current.top || outgoing.top >= current.bottom) continue;
				if (outgoing.right <= current.left || outgoing.left >= current.right) continue;
				const frontOnTop = Number(getComputedStyle(front).zIndex) > Number(style.zIndex);
				result.frontOnTop = result.frontOnTop === null ? frontOnTop : result.frontOnTop && frontOnTop;
			}
			return result;
		});
		expect(observed.frontOnTop).toBe(true);
		expect(observed.right).toBeGreaterThan(24);
		expect(observed.vertical).toBeLessThan(0.5);
		expect(observed.smallestWidth).toBeLessThan(0.7);
		await expect(stack).toHaveCount(0);
	});
}

test("keyboard focus expands the stack until focus leaves", async ({ page }) => {
	await page.goto(appUrl("/components/blocks/rovo-button#proactive-suggestion"));
	const example = page.locator("#proactive-suggestion");
	const launcher = example.getByRole("button", { name: "Show proactive suggestion demo" });
	for (let index = 0; index < 3; index += 1) await launcher.click();
	const stack = example.getByRole("region", { name: "Rovo suggestions" });
	await page.mouse.move(10, 100);
	await launcher.focus();
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Shift+Tab");
	await expect(example.getByRole("button", { name: "Dismiss Find outstanding decisions" })).toBeFocused();
	await expect.poll(() => stack.evaluate((element) => element.getBoundingClientRect().height)).toBeGreaterThan(40);
	await page.keyboard.press("Shift+Tab");
	await page.keyboard.press("Shift+Tab");
	await expect.poll(() => stack.evaluate((element) => element.getBoundingClientRect().height)).toBe(40);
});
