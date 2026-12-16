import { expect, test, type Locator } from "@playwright/test";
import { Resvg } from "@resvg/resvg-js";

import { chooseDialKitOption, dialKitPanel, dialKitSlider, dialKitToggle, fillDialKitSlider } from "@/tests/helpers/dialkit";
import { resolveAppOrigin } from "@/tests/helpers/origin";

const BASE_URL = resolveAppOrigin();

async function geometry(avatar: Locator) {
	return avatar.evaluate((frame) => {
		const rect = frame.getBoundingClientRect();
		const role = (name: string) => {
			const el = frame.querySelector(
				`[data-avatar-role="${name}"] [data-slot="avatar"]`,
			)!;
			const box = el.getBoundingClientRect();
			return { x: box.x - rect.x, y: box.y - rect.y, size: box.width };
		};
		return { size: rect.width, agent: role("agent"), human: role("human") };
	});
}

async function waitForOrbit(avatar: Locator) {
	await expect.poll(() => avatar.evaluate((frame) => {
		const slots = [...frame.querySelectorAll("[data-avatar-role]")];
		return slots.length === 2 && slots.every((slot) =>
			slot.getAnimations().some(({ effect }) =>
				effect instanceof KeyframeEffect && effect.getKeyframes().some(({ transform }) => transform !== undefined),
			),
		);
	})).toBe(true);
}

async function expectInsetPhotoBorder(human: Locator) {
	await expect(human).toHaveCSS("box-shadow", "none");
	await expect(human.locator('[data-slot="avatar-circle-border"], [data-slot="avatar-circle-ring"]')).toHaveCount(0);
	expect(await human.evaluate((element) => getComputedStyle(element, "::after").borderTopWidth)).toBe("1px");
}

test("target size controls change the swapped pose and preserve resting sizes", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#animated`);
	const playground = page.locator('[data-human-agent-avatar-playground]');
	const avatar = playground.locator('[data-slot="human-agent-avatar"]');
	const panel = dialKitPanel(page, "Motion properties");
	const agentTarget = dialKitSlider(panel, "Agent target size");
	const humanTarget = dialKitSlider(panel, "Human target size");
	for (const variant of [
		{ frame: 32, agent: 30, human: 16, defaultAgentTarget: 24, agentTarget: 18, humanTarget: 22 },
		{ frame: 24, agent: 24, human: 12, defaultAgentTarget: 24, agentTarget: 14, humanTarget: 18 },
	]) {
		await playground.getByRole('button', { name: `${variant.frame}×${variant.frame}`, exact: true }).click();
		await playground.getByRole('button', { name: 'Reset motion', exact: true }).click();
		await expect(agentTarget).toHaveAttribute("aria-valuenow", String(variant.defaultAgentTarget));
		await expect(humanTarget).toHaveAttribute("aria-valuenow", "20");
		await fillDialKitSlider(panel, "Agent target size", String(variant.agentTarget));
		await fillDialKitSlider(panel, "Human target size", String(variant.humanTarget));
		await avatar.scrollIntoViewIfNeeded();
		await waitForOrbit(avatar);
		for (const time of [0, 300, 650]) {
			await avatar.evaluate(async (frame, time) => {
				frame.getAnimations({ subtree: true }).forEach(animation => { animation.pause(); animation.currentTime = time; });
				await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
			}, time);
			const pose = await geometry(avatar);
			expect(pose.agent.size).toBeCloseTo(time === 300 ? variant.agentTarget : variant.agent, 1);
			expect(pose.human.size).toBeCloseTo(time === 300 ? variant.humanTarget : variant.human, 1);
		}
		await playground.getByRole('button', { name: 'Reset motion', exact: true }).click();
		await expect(agentTarget).toHaveAttribute("aria-valuenow", String(variant.defaultAgentTarget));
		await expect(humanTarget).toHaveAttribute("aria-valuenow", "20");
	}
});

test("12px human initials fit when the photo cannot load", async ({ page }) => {
	await page.route("**/avatar-user/ting-chen/color/asow-strategy-orange-64.png", route => route.abort());
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#sizes`);
	const fallback = page.locator('[data-human-agent-avatar-sizes] [data-avatar-size="24"] [data-avatar-role="human"] [data-slot="avatar-fallback"]');
	await expect(fallback).toHaveText("PR");
	await expect(fallback).toHaveCSS("font-size", "6px");
	const text = await fallback.evaluate(el => {
		const range = document.createRange();
		range.selectNodeContents(el);
		const rect = range.getBoundingClientRect();
		return { width: rect.width, height: rect.height };
	});
	expect(text.width).toBeLessThanOrEqual(12);
	expect(text.height).toBeLessThanOrEqual(12);
});

for (const variant of [
	{ frame: 24, agent: 24, human: 12, agentTarget: 24, inset: 0, badge: 14 },
	{ frame: 32, agent: 30, human: 16, agentTarget: 24, inset: 1, badge: 18 },
] as const) {
	test(`${variant.frame}px default swap reaches a 24px agent and 20px human, then restores resting sizes`, async ({ page }) => {
		await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#animated`);
		const playground = page.locator('[data-human-agent-avatar-playground]');
		await playground.getByRole('button', { name: `${variant.frame}×${variant.frame}`, exact: true }).click();
		const avatar = playground.locator('[data-slot="human-agent-avatar"]');
		await avatar.scrollIntoViewIfNeeded();
		await waitForOrbit(avatar);
		let previousHuman = variant.human as number;
		let previousAgent = variant.agent as number;
		for (const time of [0, 37.5, 75, 150, 225, 300, 425, 500, 650]) {
			await avatar.evaluate(async (frame, time) => {
				frame.getAnimations({ subtree: true }).forEach(animation => { animation.pause(); animation.currentTime = time; });
				await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
			}, time);
			const pose = await geometry(avatar);
			expect(pose.size).toBe(variant.frame);
			expect(pose.human.size).toBeLessThanOrEqual(20.1);
			expect(pose.human.size).toBeGreaterThanOrEqual(variant.human - 0.1);
			expect(pose.agent.size).toBeGreaterThanOrEqual(variant.agentTarget - 0.1);
			expect(pose.agent.size).toBeLessThanOrEqual(variant.agent + 0.1);
			if (time <= 300) {
				expect(pose.human.size).toBeGreaterThanOrEqual(previousHuman - 0.1);
				expect(pose.agent.size).toBeLessThanOrEqual(previousAgent + 0.1);
			} else {
				expect(pose.human.size).toBeLessThanOrEqual(previousHuman + 0.1);
				expect(pose.agent.size).toBeGreaterThanOrEqual(previousAgent - 0.1);
			}
			previousHuman = pose.human.size;
			previousAgent = pose.agent.size;
			if (time === 0 || time === 300 || time === 650) {
				const swapped = time === 300;
				expect(pose.agent.size).toBeCloseTo(swapped ? variant.agentTarget : variant.agent, 1);
				expect(pose.human.size).toBeCloseTo(swapped ? 20 : variant.human, 1);
				expect(pose.agent.x).toBeCloseTo(swapped ? variant.frame - variant.agentTarget + 2 : variant.inset, 1);
				expect(pose.human.x).toBeCloseTo(swapped ? variant.inset : variant.badge, 1);
				const box = (await avatar.boundingBox())!;
				await page.screenshot({ path: `output/agent-browser/human-agent-avatar/capped-original-${variant.frame}-${time}.png`, clip: { x: box.x-4, y: box.y-4, width: box.width+8, height: box.height+8 } });
			}
		}
		await expect(avatar.locator('[data-avatar-role]')).toHaveCount(2);
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await expect(avatar).toHaveAttribute('data-animated', 'false');
		expect(await geometry(avatar)).toEqual({ size: variant.frame, agent: { x: variant.inset, y: variant.inset, size: variant.agent }, human: { x: variant.badge, y: variant.badge, size: variant.human } });
	});
}

for (const variant of [
	{ size: 24, agent: 24, human: 12, inset: 0, badge: 14 },
	{ size: 32, agent: 30, human: 16, inset: 1, badge: 18 },
] as const) {
	test(`${variant.size}px variant uses the existing agent avatar on desktop and mobile`, async ({ page }) => {
		await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#sizes`);
		const avatar = page.locator(`[data-human-agent-avatar-sizes] [data-avatar-size="${variant.size}"] [data-slot="human-agent-avatar"]`);
		for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
			await page.setViewportSize(viewport);
			await avatar.scrollIntoViewIfNeeded();
			expect(await geometry(avatar)).toEqual({
				size: variant.size,
				agent: { x: variant.inset, y: variant.inset, size: variant.agent },
				human: { x: variant.badge, y: variant.badge, size: variant.human },
			});
			const leaf = await avatar.locator('[data-slot="avatar-hexagon-artwork"]').boundingBox();
			expect(leaf!.width).toBe(variant.agent);
			expect(leaf!.height).toBe(variant.agent);
			expect(await avatar.locator('[data-slot="avatar-hexagon-artwork"]').evaluate(el => getComputedStyle(el).clipPath)).toMatch(/^polygon\(/);
			await expect(avatar.locator("clipPath")).toHaveCount(0);
			await expect(avatar.locator('[data-avatar-role="agent"] [data-slot="avatar-hexagon-border"]')).toHaveCount(1);
			await expect(avatar.locator('[data-slot="avatar-hexagon-separator"]')).toHaveCount(0);
			await expectInsetPhotoBorder(avatar.locator('[data-avatar-role="human"] [data-slot="avatar"]'));
			const border = avatar.locator('[data-avatar-role="agent"] [data-slot="avatar-hexagon-border"]');
			await expect(border).toHaveCSS("padding", "0px");
			await expect(border.locator("..")).toHaveAttribute("data-slot", "avatar-hexagon-artwork");
			await expect(border).toHaveCSS("clip-path", /^polygon\(evenodd,/);
			expect(await border.boundingBox()).toEqual(leaf);
			await avatar.screenshot({ path: `output/agent-browser/human-agent-avatar/figma-${variant.size}-${viewport.width}.png` });
		}
	});

}

test("24px horizontal group uses two 12px avatars and restores the compact footprint", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#horizontal-group`);
	const playground = page.locator('[data-human-agent-avatar-group-playground]');
	const panel = dialKitPanel(page, "Horizontal group motion");
	await playground.getByRole('button', { name: '24×24', exact: true }).click();
	await fillDialKitSlider(panel, "Pause between turns", "1200");
	await panel.getByRole("button", { name: "Replay avatar animation", exact: true }).click();
	const group = playground.getByRole('group', { name: 'Cursor, used by Jordan Okafor', exact: true });
	await expect(async () => {
		expect(await geometry(group)).toEqual({ size: 20, agent: { x: 0, y: 0, size: 12 }, human: { x: 8, y: 0, size: 12 } });
	}).toPass({ timeout: 10000 });
	await expect(group.locator('[data-slot="avatar-hexagon-group-border"]')).toHaveCount(0);
	await expect(group.locator('[data-slot="avatar-group-visual"]')).toHaveCSS("mask-image", /^url\(/);
	await group.evaluate((element) => { element.style.backgroundColor = "rgb(30, 180, 90)"; });
	const screenshot = await group.screenshot({ scale: "css" });
	const png = "data:image/png;base64," + screenshot.toString("base64");
	const rendered = new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="12"><image href="' + png + '" width="20" height="12" /></svg>').render();
	const separatorPixel = (6 * rendered.width + 12) * 4;
	const pixel = [...rendered.pixels.slice(separatorPixel, separatorPixel + 3)];
	expect(pixel[1] - Math.max(pixel[0], pixel[2])).toBeGreaterThan(60);
	await playground.getByRole('button', { name: 'Pause animation', exact: true }).click();
	expect(await geometry(playground.locator('[data-slot="human-agent-avatar"]'))).toEqual({ size: 24, agent: { x: 0, y: 0, size: 24 }, human: { x: 14, y: 14, size: 12 } });
});


test("human-first gives the human the main footprint and the agent the badge footprint", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#human-first`);
	const avatar = page.locator('[data-slot="human-agent-avatar"]').last();
	for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
		await page.setViewportSize(viewport);
		await avatar.scrollIntoViewIfNeeded();
		await expect(avatar.locator('[data-avatar-role="agent"] [data-slot="avatar-hexagon-separator"]')).toHaveCount(0);
		await expect(avatar.locator('[data-avatar-role="human"]')).toHaveCSS("mask-image", /^url\(/);
		expect(await geometry(avatar)).toEqual({
			size: 32,
			human: { x: 1, y: 1, size: 30 },
			agent: { x: 18, y: 18, size: 16 },
		});
		await avatar.screenshot({ path: `output/agent-browser/human-agent-avatar/human-first-${viewport.width}.png` });
	}
});

test("the compact avatar reveals its actual background around the human badge", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#sizes`);
	const avatar = page.locator('[data-human-agent-avatar-sizes] [data-avatar-size="24"] [data-slot="human-agent-avatar"]');
	await avatar.evaluate((element) => { element.style.backgroundColor = "rgb(30, 180, 90)"; });
	const png = await avatar.screenshot({ scale: "css" });
	const image = `data:image/png;base64,${png.toString("base64")}`;
	const rendered = new Resvg(`<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24"><image href="${image}" width="24" height="24" /></svg>`).render();
	const pixel = (15 * rendered.width + 14) * 4;
	const actual = [...rendered.pixels.slice(pixel, pixel + 3)];
	for (const [index, expected] of [30, 180, 90].entries()) {
		expect(Math.abs(actual[index] - expected)).toBeLessThan(12);
	}
});

test("the default identity preserves the 32px static agent-first composition", async ({
	page,
}) => {
	await page.goto(`${BASE_URL}/preview/ui-custom/human-agent-avatar`);
	const avatar = page.getByRole("img", {
		name: "Cursor, used by Priya Raman",
		exact: true,
	});
	await expect(avatar).toHaveAttribute("data-animated", "false");
	expect(await geometry(avatar)).toEqual({
		size: 32,
		agent: { x: 1, y: 1, size: 30 },
		human: { x: 18, y: 18, size: 16 },
	});
	await expect(avatar.locator('[data-shape="hexagon"]')).toHaveCount(1);
	await expect(avatar.locator('[data-shape="circle"]')).toHaveCount(1);
	expect(
		await avatar.evaluate(
			(el) =>
				el
					.getAnimations({ subtree: true })
					.filter((animation) => animation.playState === "running").length,
		),
	).toBe(0);
	await page.setViewportSize({ width: 390, height: 844 });
	expect((await geometry(avatar)).size).toBe(32);
	await expect(avatar).toBeInViewport();
	await avatar.screenshot({
		path: "output/agent-browser/human-agent-avatar/static-mobile.png",
	});
});

test("the optional swap exchanges sizes, stays inside its frame, and returns", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar`);
	const avatar = page.locator(
		'[data-human-agent-avatar-playground] [data-slot="human-agent-avatar"][data-animated="true"]',
	);
	await avatar.scrollIntoViewIfNeeded();
	await expect(avatar).toHaveCount(1);

	const samples = await avatar.evaluate(async (frame) => {
		const samples: {
			human: number;
			agent: number;
			humanAngle: number;
			agentAngle: number;
			contained: boolean;
		}[] = [];
		const start = performance.now();
		while (performance.now() - start < 4_800) {
			const rect = frame.getBoundingClientRect();
			const human = frame
				.querySelector('[data-avatar-role="human"] [data-slot="avatar"]')!
				.getBoundingClientRect();
			const agent = frame
				.querySelector('[data-avatar-role="agent"] [data-slot="avatar"]')!
				.getBoundingClientRect();
			samples.push({
				human: human.width,
				agent: agent.width,
				humanAngle: Math.atan2(
					human.y + human.height / 2 - rect.y - rect.height / 2,
					human.x + human.width / 2 - rect.x - rect.width / 2,
				),
				agentAngle: Math.atan2(
					agent.y + agent.height / 2 - rect.y - rect.height / 2,
					agent.x + agent.width / 2 - rect.x - rect.width / 2,
				),
				contained: [human, agent].every(
					(box) =>
						box.left >= rect.left - 0.1 &&
						box.top >= rect.top - 0.1 &&
						box.right <= rect.right + 2.1 &&
						box.bottom <= rect.bottom + 2.1,
				),
			});
			await new Promise(requestAnimationFrame);
		}
		return samples;
	});
	const swapped = samples.findIndex(
		(sample) =>
			Math.abs(sample.human - 20) < 0.1 && Math.abs(sample.agent - 24) < 0.1,
	);
	expect(swapped).toBeGreaterThan(-1);
	expect(
		samples
			.slice(swapped + 1)
			.some(
				(sample) =>
					Math.abs(sample.human - 16) < 0.1 &&
					Math.abs(sample.agent - 30) < 0.1,
			),
	).toBe(true);
	expect(samples.every((sample) => sample.contained)).toBe(true);
	await avatar.screenshot({
		path: "output/agent-browser/human-agent-avatar/animated-browser-test.png",
	});
});

test("both turns complete in 300ms with matching easing", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar`);
	const avatar = page.locator(
		'[data-human-agent-avatar-playground] [data-slot="human-agent-avatar"][data-animated="true"]',
	);
	await avatar.scrollIntoViewIfNeeded();
	await waitForOrbit(avatar);

	const profiles = await avatar.evaluate(async (frame) => {
		const animations = frame.getAnimations({ subtree: true });
		animations.forEach((animation) => animation.pause());
		const size = (role: string) =>
			frame
				.querySelector(`[data-avatar-role="${role}"] [data-slot="avatar"]`)!
				.getBoundingClientRect().width;
		const profile = async (start: number, returning: boolean) => {
			const samples: { human: number; agent: number }[] = [];
			for (const elapsed of [0, 37.5, 75, 112.5, 150, 187.5, 225, 262.5, 300]) {
				animations.forEach((animation) => {
					animation.currentTime = start + elapsed;
				});
				await new Promise<void>((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
				);
				samples.push({
					human: returning
						? (20 - size("human")) / 4
						: (size("human") - 16) / 4,
					agent: returning
						? (size("agent") - 24) / 6
						: (30 - size("agent")) / 6,
				});
			}
			return samples;
		};
		return {
			first: await profile(0, false),
			second: await profile(350, true),
		};
	});
	for (const role of ["human", "agent"] as const) {
		expect(profiles.first[0][role]).toBeCloseTo(0, 2);
		expect(profiles.second[0][role]).toBeCloseTo(0, 2);
		expect(profiles.first.at(-1)![role]).toBeCloseTo(1, 2);
		expect(profiles.second.at(-1)![role]).toBeCloseTo(1, 2);
		profiles.first.forEach((sample, index) =>
			expect(profiles.second[index][role]).toBeCloseTo(sample[role], 2),
		);
	}
});

test("each turn keeps moving smoothly through its midpoint", async ({
	page,
}) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar`);
	const avatar = page.locator(
		'[data-human-agent-avatar-playground] [data-slot="human-agent-avatar"][data-animated="true"]',
	);
	await avatar.scrollIntoViewIfNeeded();
	await waitForOrbit(avatar);
	const turns = await avatar.evaluate(async (frame) => {
		const animations = frame.getAnimations({ subtree: true });
		animations.forEach((animation) => animation.pause());
		const turns: {
			human: { x: number; y: number };
			agent: { x: number; y: number };
		}[][] = [];
		for (const start of [0, 350]) {
			const points: {
				human: { x: number; y: number };
				agent: { x: number; y: number };
			}[] = [];
			for (const elapsed of [0, 142.5, 150, 157.5, 300]) {
				animations.forEach((animation) => {
					animation.currentTime = start + elapsed;
				});
				await new Promise<void>((resolve) =>
					requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
				);
				const center = (role: string) => {
					const rect = frame
						.querySelector(`[data-avatar-role="${role}"] [data-slot="avatar"]`)!
						.getBoundingClientRect();
					return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
				};
				points.push({ human: center("human"), agent: center("agent") });
			}
			turns.push(points);
		}
		return turns;
	});
	for (const points of turns) {
		for (const role of ["human", "agent"] as const) {
			const incoming = {
				x: points[2][role].x - points[1][role].x,
				y: points[2][role].y - points[1][role].y,
			};
			const outgoing = {
				x: points[3][role].x - points[2][role].x,
				y: points[3][role].y - points[2][role].y,
			};
			const incomingSpeed = Math.hypot(incoming.x, incoming.y);
			const outgoingSpeed = Math.hypot(outgoing.x, outgoing.y);
			// Compare motion to its travel distance so the smaller capped swap
			// has the same continuity requirement as main's larger movement.
			const minimumStep = Math.hypot(points[4][role].x - points[0][role].x, points[4][role].y - points[0][role].y) * 0.005;
			expect(incomingSpeed).toBeGreaterThan(minimumStep);
			expect(outgoingSpeed).toBeGreaterThan(minimumStep);
			expect(
				(incoming.x * outgoing.x + incoming.y * outgoing.y) /
					(incomingSpeed * outgoingSpeed),
			).toBeGreaterThan(0.98);
		}
	}
});

test("the animated and resting human photo use only the inset border", async ({ page }) => {
	await page.goto(BASE_URL + "/components/ui-custom/human-agent-avatar#animated");
	const playground = page.locator("[data-human-agent-avatar-playground]");
	const avatar = playground.locator('[data-slot="human-agent-avatar"]');
	const human = avatar.locator('[data-avatar-role="human"] [data-slot="avatar"]');
	await avatar.scrollIntoViewIfNeeded();
	await waitForOrbit(avatar);
	await expectInsetPhotoBorder(human);
	await playground.getByRole("button", { name: "Pause animation", exact: true }).click();
	await expectInsetPhotoBorder(human);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await playground.getByRole("button", { name: "Animate avatar", exact: true }).click();
	await expect(avatar).toHaveAttribute("data-animated", "false");
	await expectInsetPhotoBorder(human);
});

test("the offscreen animated identity stops and restores its starting composition", async ({
	page,
}) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar`);
	const avatar = page.locator(
		'[data-human-agent-avatar-playground] [data-slot="human-agent-avatar"][data-animated="true"]',
	);
	await avatar.scrollIntoViewIfNeeded();
	await expect
		.poll(async () => (await geometry(avatar)).human.size, { intervals: [16] })
		.toBeGreaterThan(16.5);
	await page
		.getByRole("heading", { name: "Human Agent Avatar", exact: true })
		.scrollIntoViewIfNeeded();
	await expect(avatar).not.toBeInViewport();
	await expect
		.poll(async () => (await geometry(avatar)).human.size, { intervals: [16] })
		.toBe(16);
	expect(
		await avatar.evaluate(
			(el) =>
				el
					.getAnimations({ subtree: true })
					.filter((animation) => animation.playState === "running").length,
		),
	).toBe(0);
});

test("pause and live reduced motion restore the static layout before restarting", async ({
	page,
}) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar`);
	const playground = page.locator("[data-human-agent-avatar-playground]");
	const pause = playground.getByRole("button", {
		name: "Pause animation",
		exact: true,
	});
	await pause.scrollIntoViewIfNeeded();
	await pause.focus();
	await page.keyboard.press("Enter");
	await expect(
		playground.getByRole("button", { name: "Animate avatar", exact: true }),
	).toBeFocused();
	await expect(playground.locator('[data-animated="true"]')).toHaveCount(0);
	await playground
		.getByRole("button", { name: "Animate avatar", exact: true })
		.press("Enter");
	const animated = page.locator(
		'[data-human-agent-avatar-playground] [data-slot="human-agent-avatar"][data-animated="true"]',
	);
	await expect(animated).toHaveCount(1);
	await expect
		.poll(async () => (await geometry(animated)).human.size, {
			intervals: [16],
		})
		.toBeGreaterThan(16.5);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect(animated).toHaveCount(0);
	const avatar = playground
		.getByRole("button", { name: "Pause animation", exact: true })
		.locator("..")
		.locator('[data-slot="human-agent-avatar"]');
	expect(await geometry(avatar)).toEqual({
		size: 32,
		agent: { x: 1, y: 1, size: 30 },
		human: { x: 18, y: 18, size: 16 },
	});
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect(animated).toHaveCount(1);
	expect((await geometry(animated)).human.size).toBeGreaterThanOrEqual(16);
	expect((await geometry(animated)).human.size).toBeLessThanOrEqual(20);
});

test("motion controls update the real timeline, orbit, and DialKit export", async ({
	page,
}) => {
	await page.goto(
		`${BASE_URL}/components/ui-custom/human-agent-avatar#animated`,
	);
	const playground = page.locator("[data-human-agent-avatar-playground]");
	const avatar = playground.locator('[data-slot="human-agent-avatar"]');
	const panel = dialKitPanel(page, "Motion properties");
	await fillDialKitSlider(panel, "Turn duration", "500");
	await expect(dialKitSlider(panel, "Turn duration")).toHaveAttribute("aria-valuenow", "500");
	await fillDialKitSlider(panel, "Initial delay", "0");
	await fillDialKitSlider(panel, "Pause between turns", "50");
	await avatar.scrollIntoViewIfNeeded();
	await waitForOrbit(avatar);
	await expect.poll(() => avatar.evaluate((element) => {
		const tracks = element.getAnimations({ subtree: true });
		return tracks.length > 0 && tracks.every(({ effect }) => {
			const timing = effect?.getTiming();
			return timing?.duration === 2_250 && timing.delay === 0;
		});
	})).toBe(true);

	const easing = panel.getByRole("textbox", { name: "Bézier coordinates", exact: true });
	await easing.fill("0.2, 0, 0, 1");
	await easing.press("Tab");
	await fillDialKitSlider(panel, "Size swap", "80");
	await chooseDialKitOption(panel, "Rotation direction", "Counter-clockwise");
	await avatar.scrollIntoViewIfNeeded();
	await waitForOrbit(avatar);
	await avatar.evaluate(async (el) => {
		el.getAnimations({ subtree: true }).forEach((animation) => {
			animation.pause();
			animation.currentTime = 125;
		});
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
		);
	});
	const position = await geometry(avatar);
	expect(position.agent.y).toBeGreaterThan(position.agent.x);
	await avatar.evaluate(async (el) => {
		el.getAnimations({ subtree: true }).forEach((animation) => {
			animation.currentTime = 500;
		});
		await new Promise<void>((resolve) =>
			requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
		);
	});
	expect((await geometry(avatar)).human.size).toBeCloseTo(19.2, 1);

	let copied = "";
	await page.exposeFunction(
		"captureHumanAvatarMotionValues",
		(text: string) => {
			copied = text;
		},
	);
	await page.evaluate(() =>
		Object.defineProperty(navigator.clipboard, "writeText", {
			value: (text: string) =>
				Reflect.get(window, "captureHumanAvatarMotionValues")(text),
		}),
	);
	await panel.getByRole("button", { name: "Copy prompt", exact: true }).click();
	await expect.poll(() => copied).not.toBe("");
	expect(JSON.parse(copied.split("```json\n")[1].split("\n```")[0])).toMatchObject({
		"controls.timing.turn duration": 500,
		"controls.timing.initial delay": 0,
		"controls.timing.pause between turns": 50,
		"controls.easing.easing curve": { type: "easing", ease: [0.2, 0, 0, 1] },
		"controls.orbit.rotation direction": "counter-clockwise",
		"controls.orbit.size swap": 80,
		"controls.playback.loop continuously": true,
	});
});

test("controls preserve edits across collapse and repeat modes, then reset and replay", async ({
	page,
}) => {
	await page.goto(
		`${BASE_URL}/components/ui-custom/human-agent-avatar#animated`,
	);
	const playground = page.locator("[data-human-agent-avatar-playground]");
	const pause = playground.getByRole("button", {
		name: "Pause animation",
		exact: true,
	});
	await pause.click();
	const panel = dialKitPanel(page, "Motion properties");
	const between = dialKitSlider(panel, "Pause between turns");
	await fillDialKitSlider(panel, "Pause between turns", "-100");
	await expect(between).toHaveAttribute("aria-valuenow", "0");
	const collapse = panel.getByRole("button", { name: "Motion properties", exact: true });
	await collapse.click();
	await expect(between).toBeHidden();
	await collapse.click();
	await expect(between).toHaveAttribute("aria-valuenow", "0");
	const loopOn = dialKitToggle(panel, "Loop continuously", "On");
	const loopOff = dialKitToggle(panel, "Loop continuously", "Off");
	await loopOff.click();
	const repeat = dialKitSlider(panel, "Repeat count");
	await fillDialKitSlider(panel, "Repeat count", "3");
	await loopOn.click();
	await expect(repeat).toHaveCount(0);
	await loopOff.click();
	await expect(repeat).toHaveAttribute("aria-valuenow", "3");
	await playground
		.getByRole("button", { name: "Reset motion", exact: true })
		.click();
	await expect(between).toHaveAttribute("aria-valuenow", "50");
	await expect(loopOn).toBeChecked();
	await expect(
		playground.getByRole("button", { name: "Animate avatar", exact: true }),
	).toHaveCount(1);
	await panel.getByRole("button", { name: "Replay avatar animation", exact: true }).click();
	await expect(playground.locator('[data-animated="true"]')).toHaveCount(1);
});

test("horizontal-group variation morphs into the shared agent-first 16px group", async ({
	page,
}) => {
	await page.goto(
		`${BASE_URL}/components/ui-custom/human-agent-avatar#horizontal-group`,
	);
	const playground = page.locator("[data-human-agent-avatar-group-playground]");
	const panel = dialKitPanel(page, "Horizontal group motion");
	await fillDialKitSlider(panel, "Pause between turns", "1200");
	const frame = playground.locator('[data-slot="human-agent-avatar"]');
	await frame.scrollIntoViewIfNeeded();
	await panel.getByRole("button", { name: "Replay avatar animation", exact: true }).click();
	const widths = await frame.evaluate(async (el) => {
		const widths: number[] = [];
		const start = performance.now();
		while (performance.now() - start < 1_100) {
			const agent = el.querySelector(
				'[data-slot="avatar-group"] [data-avatar-role="agent"] [data-slot="avatar"]',
			);
			if (agent) widths.push(agent.getBoundingClientRect().width);
			await new Promise(requestAnimationFrame);
		}
		return widths;
	});
	expect(widths.some((width) => width > 16.2 && width < 23.8)).toBe(true);
	const group = playground.getByRole("group", {
		name: "Cursor, used by Jordan Okafor",
		exact: true,
	});
	await expect(group).toHaveAttribute("data-slot", "avatar-group");
	await expect(async () => {
		const position = await geometry(group);
		expect(position).toEqual({
			size: 28,
			agent: { x: 0, y: 0, size: 16 },
			human: { x: 12, y: 0, size: 16 },
		});
	}).toPass({ timeout: 10_000 });
	const avatarSizes = await group
		.locator('[data-slot="avatar"]')
		.evaluateAll((avatars) =>
			avatars.map((avatar) => {
				const { width, height } = avatar.getBoundingClientRect();
				return { width, height };
			}),
		);
	expect(avatarSizes).toEqual([
		{ width: 16, height: 16 },
		{ width: 16, height: 16 },
	]);
	expect(
		await group
			.locator("[data-avatar-role]")
			.evaluateAll((avatars) =>
				avatars.map((el) => el.getAttribute("data-avatar-role")),
			),
	).toEqual(["agent", "human"]);
	expect(await frame.evaluate((el) => el.getBoundingClientRect().width)).toBe(
		32,
	);
	await group.screenshot({
		path: "output/agent-browser/human-agent-avatar/horizontal-group.png",
	});

	await playground
		.getByRole("button", { name: "Pause animation", exact: true })
		.click();
	await expect(playground.locator('[data-animated="true"]')).toHaveCount(0);
	const compact = playground.locator('[data-slot="human-agent-avatar"]');
	expect(await geometry(compact)).toEqual({
		size: 32,
		agent: { x: 1, y: 1, size: 30 },
		human: { x: 18, y: 18, size: 16 },
	});
	await page.emulateMedia({ reducedMotion: "reduce" });
	await playground
		.getByRole("button", { name: "Animate avatar", exact: true })
		.click();
	await expect(playground.locator('[data-animated="true"]')).toHaveCount(0);
	expect(await geometry(compact)).toEqual({
		size: 32,
		agent: { x: 1, y: 1, size: 30 },
		human: { x: 18, y: 18, size: 16 },
	});
});

test("the original playground can select the horizontal-group variation", async ({
	page,
}) => {
	await page.goto(
		`${BASE_URL}/components/ui-custom/human-agent-avatar#animated`,
	);
	const playground = page.locator("[data-human-agent-avatar-playground]");
	const panel = dialKitPanel(page, "Motion properties");
	await chooseDialKitOption(panel, "Animation variation", "Horizontal group");
	const frame = playground.locator('[data-slot="human-agent-avatar"]');
	await expect(frame).toHaveAttribute(
		"data-animation-variant",
		"horizontal-group",
	);
	await expect(dialKitSlider(panel, "Orbit curvature")).toHaveCount(0);
	await chooseDialKitOption(panel, "Animation variation", "Orbit");
	await expect(dialKitSlider(panel, "Orbit curvature")).toHaveAttribute("aria-valuenow", "2");
});

test("horizontal-group morph keeps one copy of each avatar and survives a busy main thread", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/ui-custom/human-agent-avatar#horizontal-group`);
	const playground = page.locator("[data-human-agent-avatar-group-playground]");
	const panel = dialKitPanel(page, "Horizontal group motion");
	await fillDialKitSlider(panel, "Pause between turns", "1200");
	const frame = playground.locator('[data-slot="human-agent-avatar"]');
	await frame.scrollIntoViewIfNeeded();
	await panel.getByRole("button", { name: "Replay avatar animation", exact: true }).click();
	const samples = await frame.evaluate(async (root) => {
		const out: { t: number; humans: number; width: number }[] = [];
		const start = performance.now();
		let blocked = false;
		const observer = new MutationObserver(() => {
			// The first swap: block the main thread for 120ms, like an expanding thread does in a dev build.
			if (blocked) return;
			blocked = true;
			const until = performance.now() + 120;
			while (performance.now() < until) { /* busy */ }
		});
		observer.observe(root, { attributes: true, attributeFilter: ["data-composition"] });
		await new Promise<void>((resolve) => {
			const tick = () => {
				const humans = [...root.querySelectorAll('[data-avatar-role="human"]')];
				const box = humans[0]?.getBoundingClientRect();
				const origin = root.getBoundingClientRect();
				// Position plus size: the dot travels and (at some sizes) shrinks, so this moves on every morph.
				out.push({ t: performance.now() - start, humans: humans.length, width: box ? box.left - origin.left + box.top - origin.top + box.width : 0 });
				if (performance.now() - start < 1200) requestAnimationFrame(tick);
				else resolve();
			};
			requestAnimationFrame(tick);
		});
		observer.disconnect();
		return out;
	});
	expect(samples.every((sample) => sample.humans === 1), "never a second, fading copy of the human avatar").toBe(true);
	const widths = samples.map((sample) => Math.round(sample.width * 10) / 10);
	expect(new Set(widths).size, `sampled: ${widths.join(",")}`).toBeGreaterThan(1);
	const low = Math.min(...widths);
	const high = Math.max(...widths);
	// The morph runs on the compositor, so after the blocked frame it is mid-flight rather than already at its end.
	const between = widths.filter((width) => width > low + 0.5 && width < high - 0.5);
	expect(between.length, `intermediate sizes: ${widths.join(",")}`).toBeGreaterThan(0);
});
