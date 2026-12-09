import { expect, test } from "@playwright/test";

import { appUrl } from "../helpers/origin";

for (const reducedMotion of ["no-preference", "reduce"] as const) {
	const title = reducedMotion === "reduce"
		? "Full Butter skips the Work Item assignment glow with reduced motion"
		: "Full Butter plays the Butter v1 Work Item assignment glow once";
	test(title, async ({ page }) => {
		test.skip(!process.env.VPK_BUTTER_V2_E2E, "Requires the locally built Full Butter workspace.");
		test.setTimeout(60_000);
		await page.setViewportSize({ width: 1152, height: 1117 });
		await page.emulateMedia({ reducedMotion });
		await page.goto(appUrl("/butter-v2?item=R1S-14"), { waitUntil: "domcontentloaded" });
		const workspace = page.frameLocator('iframe[title="Full Butter"]');
		const item = workspace.getByRole("region", { name: "Work item R1S-14", exact: true });
		const activity = item.locator("#section-activity");
		const glowSelector = "[data-jira-linking-glow-backdrop]";
		const traceSelector = "[data-jira-linking-glow-trace]";
		const session = activity.locator("[data-work-item-activity-card]").filter({ hasText: "Jira Coding Agent session 2" });
		await expect(item).toBeVisible({ timeout: 30_000 });
		await item.getByRole("button", { name: "5 agents", exact: true }).click();
		const picker = workspace.getByRole("dialog", { name: "Add agent", exact: true });

		const observation = await activity.evaluateHandle((feed, { glowSelector, traceSelector }) => {
			const glows = new Map<Element, {
				title: string | null;
				timings: EffectTiming[];
				direction: string | null;
				gradient: string;
				traceGradient: string;
				widthDelta: number;
				radius: string;
				traceBorder: string;
				decorative: boolean;
				finished: boolean;
			}>();
			const observer = new MutationObserver((changes) => {
				for (const glow of changes.flatMap(({ addedNodes }) => [...addedNodes])) {
					if (!(glow instanceof HTMLElement) || !glow.matches(glowSelector) || glows.has(glow)) continue;
					const card = glow.parentElement?.closest("[data-work-item-activity-card]");
					if (!card?.closest("#section-activity")) continue;
					const trace = card.querySelector(traceSelector);
					const pulse = glow.firstElementChild;
					const arc = trace?.firstElementChild;
					if (!trace || !pulse || !arc) continue;
					const animations = [pulse, arc].flatMap((layer) => layer.getAnimations());
					const observed = {
						title: card.querySelector("[data-session-title]")?.textContent ?? null,
						timings: animations.flatMap((animation) => animation.effect?.getTiming() ?? []),
						direction: glow.getAttribute("data-jira-linking-glow-direction"),
						gradient: getComputedStyle(pulse).backgroundImage,
						traceGradient: getComputedStyle(arc).backgroundImage,
						widthDelta: glow.getBoundingClientRect().width - card.getBoundingClientRect().width,
						radius: getComputedStyle(glow).borderRadius,
						traceBorder: getComputedStyle(trace).borderTopWidth,
						decorative: [glow, trace].every((layer) => layer.getAttribute("aria-hidden") === "true" && getComputedStyle(layer).pointerEvents === "none"),
						finished: false,
					};
					for (const animation of animations) {
						animation.addEventListener("finish", () => { observed.finished = true; }, { once: true });
					}
					glows.set(glow, observed);
				}
			});
			observer.observe(feed.ownerDocument, { childList: true, subtree: true });
			return { glows, observer };
		}, { glowSelector, traceSelector });
		const glows = () => observation.evaluate(({ glows }) => [...glows.values()]);

		try {
			await picker.getByRole("button", { name: "Jira Coding Agent", exact: true }).click();
			await expect(session).toBeVisible();
			if (reducedMotion === "no-preference") {
				const timing = { duration: 800, easing: "cubic-bezier(0.4, 0, 0.2, 1)" };
				await expect.poll(glows).toEqual([expect.objectContaining({
					title: "Jira Coding Agent session 2",
					timings: [expect.objectContaining(timing), expect.objectContaining(timing)],
					direction: "left-to-right",
					gradient: expect.stringMatching(/0\.28\)/u),
					traceGradient: expect.stringContaining("148, 199, 72"),
					widthDelta: 0,
					radius: "8px",
					traceBorder: "1px",
					decorative: true,
				})]);
			} else {
				expect(await glows()).toEqual([]);
			}
			await expect(activity.locator(`${glowSelector}, ${traceSelector}`)).toHaveCount(0);
			if (reducedMotion === "no-preference") {
				await expect.poll(glows).toMatchObject([{ finished: true }]);
			}

			await item.getByRole("button", { name: "R1S", exact: true }).click();
			await workspace.getByRole("button", { name: /\. R1S-14\./u }).click();
			await expect(session).toBeVisible();
			await expect(activity.locator(`${glowSelector}, ${traceSelector}`)).toHaveCount(0);
			expect(await glows()).toHaveLength(reducedMotion === "reduce" ? 0 : 1);
		} finally {
			await observation.evaluate(({ observer }) => observer.disconnect());
			await observation.dispose();
		}
	});
}
