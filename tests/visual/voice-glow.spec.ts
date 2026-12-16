import { expect, test } from "@playwright/test";

import { chooseDialKitOption, dialKitPanel, dialKitSlider, dialKitToggle } from "@/tests/helpers/dialkit";
import { resolveAppOrigin } from "@/tests/helpers/origin";

const BASE_URL = resolveAppOrigin();
test.use({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 900 } });

test("reset and switching to simulation clear stale microphone denial messages", async ({ page }) => {
	await page.addInitScript(() => {
		navigator.mediaDevices.getUserMedia = () => new Promise((_resolve, reject) => {
			Object.defineProperty(window, "rejectVoiceGlowPermission", { value: reject, configurable: true });
		});
	});
	await page.goto(`${BASE_URL}/preview/visual/voice-glow`);
	const demo = page.locator("[data-voice-glow-demo]");
	const rejectPermission = () => page.evaluate(() => Reflect.get(window, "rejectVoiceGlowPermission")(new DOMException("Permission denied", "NotAllowedError")));
	await demo.getByRole("button", { name: "Use microphone", exact: true }).click();
	await expect(demo.getByRole("button", { name: "Requesting microphone…", exact: true })).toBeVisible();
	await demo.getByRole("button", { name: "Reset", exact: true }).click();
	await rejectPermission();
	await expect(demo.getByRole("status")).toContainText("Simulated voice input");
	await expect(demo.getByRole("button", { name: "Use microphone", exact: true })).toBeEnabled();
	await demo.getByRole("button", { name: "Use microphone", exact: true }).click();
	await rejectPermission();
	await expect(demo.getByRole("status")).toHaveText("Permission denied");
	await dialKitToggle(dialKitPanel(page, "Voice Glow controls"), "Simulated voice", "On").click();
	await expect(demo.getByRole("status")).toContainText("Simulated voice input");
});

test("simulated voice rises and settles by default without requesting microphone access", async ({ page }) => {
	await page.addInitScript(() => {
		navigator.mediaDevices.getUserMedia = async () => { throw new Error("Unexpected microphone request"); };
	});
	await page.goto(`${BASE_URL}/preview/visual/voice-glow`);
	const demo = page.locator("[data-voice-glow-demo]");
	const panel = dialKitPanel(page, "Voice Glow controls");
	const simulated = dialKitToggle(panel, "Simulated voice", "On");
	await expect(simulated).toBeChecked();
	await expect(dialKitSlider(panel, "Manual intensity")).toHaveCount(0);
	const beam = demo.locator("[data-voice-beam]");
	await expect(beam).toBeVisible();
	const levels = await beam.evaluate(async (element) => {
		const host = element as HTMLElement;
		const property = `--vb-level-${host.dataset.voiceBeam}`;
		const samples: number[] = [];
		for (let sample = 0; sample < 45; sample++) {
			await new Promise((resolve) => setTimeout(resolve, 100));
			samples.push(Number(host.style.getPropertyValue(property)));
		}
		return samples;
	});
	expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(0.25);
	await expect(demo.getByRole("status")).toContainText("Simulated voice input");
	await dialKitToggle(panel, "Simulated voice", "Off").click();
	await expect(dialKitSlider(panel, "Manual intensity")).toBeVisible();
	await demo.getByRole("button", { name: "Reset", exact: true }).click();
	await expect(simulated).toBeChecked();
});

test("all shapes align the effect boundary with the visible surface, including narrow screens", async ({ page }) => {
	await page.goto(`${BASE_URL}/components/visual/voice-glow`);
	const demo = page.locator("[data-voice-glow-demo]");
	const beam = demo.locator("[data-voice-beam]");
	const panel = dialKitPanel(page, "Voice Glow controls");
	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 900 });
		if (width < 768) await page.getByRole("button", { name: "Close sidebar", exact: true }).click();
		for (const [name, type] of [["Chat input", "default"], ["Recording pill", "pill"], ["Mobile screen", "mobile"]]) {
			await chooseDialKitOption(panel, "Shape", name);
			await expect(beam).toHaveAttribute("data-voice-type", type);
			const geometry = await beam.evaluate((element) => {
				const host = element.getBoundingClientRect();
				const child = element.firstElementChild!.getBoundingClientRect();
				return { widthDifference: host.width - child.width, xDifference: host.x - child.x };
			});
			expect(Math.abs(geometry.widthDifference), `${width}/${name}/width`).toBeLessThan(0.5);
			expect(Math.abs(geometry.xDifference), `${width}/${name}/x`).toBeLessThan(0.5);
		}
		await page.screenshot({ path: `output/agent-browser/voice-glow/mobile-shape-${width}.png` });
	}
});

test("pause freezes the painted frame and reset restores the chat preset", async ({ page }) => {
	await page.goto(`${BASE_URL}/preview/visual/voice-glow`);
	const demo = page.locator("[data-voice-glow-demo]");
	const beam = demo.locator("[data-voice-beam]");
	await expect(beam).toBeVisible();
	await demo.getByRole("button", { name: "Pause glow", exact: true }).click();
	await expect(beam).toHaveAttribute("data-paused", "");
	const frozen = await beam.getAttribute("style");
	await page.waitForTimeout(300);
	expect(await beam.getAttribute("style")).toBe(frozen);
	await demo.getByRole("button", { name: "Resume glow", exact: true }).click();
	await chooseDialKitOption(dialKitPanel(page, "Voice Glow controls"), "Shape", "Recording pill");
	await expect(beam).toHaveAttribute("data-voice-type", "pill");
	await demo.getByRole("button", { name: "Reset", exact: true }).click();
	await expect(beam).toHaveAttribute("data-voice-type", "default");
	await page.screenshot({ path: "output/agent-browser/voice-glow/preview-light.png" });
});

test("the look picker renders the four canvas styles and resets to Glow", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
	await page.goto(`${BASE_URL}/preview/visual/voice-glow`);
	const demo = page.locator("[data-voice-glow-demo]");
	const beam = demo.locator("[data-voice-beam]");
	const panel = dialKitPanel(page, "Voice Glow controls");
	await expect(beam).toHaveAttribute("data-voice-look", "glow");

	const paintedCounts = new Set<number>();
	for (const name of ["Dither", "Mosaic", "Dots", "Lines"]) {
		await chooseDialKitOption(panel, "Look", name);
		await expect(beam).toHaveAttribute("data-voice-look", name.toLowerCase());
		const canvas = beam.locator("canvas[data-voice-beam-surface]");
		await expect(canvas).toHaveAttribute("aria-hidden", "true");
		const paintedPixelCount = () => canvas.evaluate((element: HTMLCanvasElement) => {
			const context = element.getContext("2d");
			if (!context || !element.width || !element.height) return 0;
			const pixels = context.getImageData(0, 0, element.width, element.height).data;
			let count = 0;
			for (let alpha = 3; alpha < pixels.length; alpha += 4) {
				if (pixels[alpha] > 16) count++;
			}
			return count;
		});
		await expect.poll(paintedPixelCount).toBeGreaterThan(20);
		paintedCounts.add(await paintedPixelCount());
	}
	expect(paintedCounts.size).toBe(4);
	await chooseDialKitOption(panel, "Line pattern", "Grid");
	await expect(panel.getByRole("button", { name: "Line pattern Grid", exact: true })).toBeVisible();
	await expect(panel.getByRole("button", { name: /^Palette /u })).toHaveCount(0);
	await chooseDialKitOption(panel, "Shape", "Recording pill");
	await expect(beam).toHaveAttribute("data-voice-type", "pill");
	await expect(beam).toHaveAttribute("data-voice-look", "lines");
	await demo.getByRole("button", { name: "Reset", exact: true }).click();
	await expect(beam).toHaveAttribute("data-voice-look", "glow");
	await expect(beam.locator("canvas[data-voice-beam-surface]")).toHaveCount(0);
});

test("reduced motion holds decorative travel and hue while retaining a visible glow", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
	await page.addInitScript(() => localStorage.setItem("ui-theme", "dark"));
	await page.goto(`${BASE_URL}/preview/visual/voice-glow`);
	const demo = page.locator("[data-voice-glow-demo]");
	const beam = demo.locator("[data-voice-beam]");
	await expect.poll(() => beam.evaluate((element) => {
		const host = element as HTMLElement;
		const id = host.dataset.voiceBeam;
		return [host.style.getPropertyValue(`--vb-cx-${id}`), host.style.getPropertyValue(`--vb-hue-${id}`)];
	})).toEqual(["0.0px", "0.00deg"]);
	await page.waitForTimeout(300);
	await expect(beam).toBeVisible();
	await page.screenshot({ path: "output/agent-browser/voice-glow/preview-dark-reduced-motion.png" });
});
