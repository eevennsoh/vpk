import { expect, test, type FrameLocator, type Page } from "@playwright/test";

import { appUrl } from "../helpers/origin";

test.use({ actionTimeout: 8000 });

async function checkDevelopmentPanel(page: Page, workspace: FrameLocator) {
	const development = workspace.locator('[data-component="TeamEUDevelopmentStart"]');
	const activity = development.getByRole("button", { name: "View development activity", exact: true });
	const openIn = development.getByRole("button", { name: "Open in", exact: true });
	await expect(activity).toHaveCSS("height", "36px", { timeout: 30_000 });
	await expect(openIn).toHaveCSS("height", "36px");
	await expect.poll(() => openIn.evaluate((row) => {
		const panel = row.closest(".panel");
		if (!panel) throw new Error("Development panel is missing");
		return panel.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(panel).borderBottomWidth) - row.getBoundingClientRect().bottom;
	})).toBeCloseTo(8, 1);
	const measure = (row: Element) => {
		const footer = row.parentElement;
		const panel = row.closest(".panel");
		if (!footer || !panel) throw new Error("Development panel layout is missing");
		const height = (element: Element) => element.getBoundingClientRect().height;
		return { row: height(row), footer: height(footer), panel: height(panel) };
	};
	const normal = await activity.evaluate(measure);
	const footer = activity.locator("..");
	const width = await footer.evaluate((element) => {
		const previous = element.style.inlineSize;
		element.style.inlineSize = "152px";
		return previous;
	});
	try {
		const narrow = await activity.evaluate(measure);
		const growth = narrow.row - normal.row;
		expect(growth).toBeGreaterThan(0);
		expect(narrow.footer - normal.footer).toBeCloseTo(growth, 1);
		await expect.poll(async () => (await activity.evaluate(measure)).panel - normal.panel).toBeCloseTo(growth, 1);
	} finally {
		await footer.evaluate((element, previous) => { element.style.inlineSize = previous; }, width);
	}

	await workspace.getByRole("button", { name: "Collapse Development", exact: true }).hover();
	await workspace.getByRole("button", { name: "Start coding", exact: true }).click();
	for (const name of [
		"Bitbucket Cloud",
		"GitHub",
		"Copy create branch command",
		"Copy create commit command",
		"Copy work item key",
		"Branch name settings",
	]) {
		await expect(workspace.getByRole("menuitem", { name, exact: true })).toBeVisible();
	}
	const branchSettingsItem = workspace.getByRole("menuitem", { name: "Branch name settings", exact: true });
	expect(await branchSettingsItem.evaluate((row) => row.getBoundingClientRect().right <= window.innerWidth)).toBe(true);
	await branchSettingsItem.click();
	const branchSettings = workspace.getByRole("dialog", { name: "Branch name settings", exact: true });
	await expect(branchSettings.getByRole("textbox", { name: "Branch name format" })).toHaveValue("r1s-14-feature");
	await page.keyboard.press("Escape");
	await expect(branchSettings).toBeHidden();

	await workspace.getByRole("button", { name: "Development settings", exact: true }).click();
	await expect(workspace.getByLabel("Auto-fix PR", { exact: true })).toBeChecked();
	await expect(workspace.getByLabel("Merge when ready", { exact: true })).toBeChecked();
	const autoArchive = workspace.getByLabel("Auto-archive on merge or close", { exact: true });
	await expect(autoArchive).not.toBeChecked();
	await autoArchive.press("Space");
	await expect(autoArchive).toBeChecked();
	await expect(workspace.getByLabel("Bitbucket", { exact: true })).toHaveCount(0);
	await workspace.getByRole("menuitem", { name: "Connections", exact: true }).click();
	const connections = workspace.getByRole("dialog", { name: "Connections", exact: true });
	await expect(connections.getByLabel("Bitbucket", { exact: true })).toBeChecked();
	await expect(connections.getByLabel("GitHub", { exact: true })).toBeDisabled();
}

const workItemPreview = {
	frame: 'iframe[aria-label="Project Butter v2 Work Item"]',
	enabled: process.env.VPK_BUTTER_WORK_ITEM_BUILD_E2E,
	skipReason: "Requires a saved Butter Work Item build.",
};

const previews = [
	{
		name: "Full Butter",
		path: "/butter-v2?item=R1S-14",
		frame: 'iframe[title="Full Butter"]',
		enabled: process.env.VPK_BUTTER_V2_E2E,
		skipReason: "Requires the locally built Full Butter workspace.",
	},
	{ name: "Catalog Work Item", path: "/components/blocks/jira-work-item", ...workItemPreview },
	{ name: "Fullscreen Work Item", path: "/preview/blocks/jira-work-item", ...workItemPreview },
] as const;

for (const preview of previews) {
	test(`${preview.name} Development fits its rows and separates the header menus`, async ({ page }) => {
		test.skip(!preview.enabled, preview.skipReason);
		test.setTimeout(90_000);
		await page.setViewportSize({ width: 1440, height: 1000 });
		await page.emulateMedia({ reducedMotion: "reduce" });
		await page.goto(appUrl(preview.path), { waitUntil: "domcontentloaded" });
		await checkDevelopmentPanel(page, page.frameLocator(preview.frame));
	});
}
