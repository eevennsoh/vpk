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

	await page.goto(appUrl("/components/blocks/jira-work-item"), { waitUntil: "domcontentloaded" });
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
	await expect(page).toHaveURL(appUrl("/preview/blocks/jira-work-item"));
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

test("the saved Butter build opens Board and List as their catalog defaults", async ({ page }) => {
	test.skip(!process.env.VPK_BUTTER_BOARD_LIST_BUILD_E2E, "Requires a saved Butter Board and List build.");
	test.setTimeout(90_000);
	await page.setViewportSize({ width: 1440, height: 1000 });
	const previews = [
		{ slug: "jira-kanban", name: "Board", view: "board", content: "[data-board-column-content]" },
		{ slug: "jira-list", name: "List", view: "list", content: "[data-row-id]" },
	];
	const builds = new Set<string>();
	await page.route(/\/(?:prototypes\/butter|api\/butter-v2\/preview)(?:\/|\?|$)/u, (route) => route.abort());

	for (const { slug, name, view, content } of previews) {
		const catalog = appUrl(`/components/blocks/${slug}`);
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
		expect(build.pathname).toMatch(/^\/api\/butter-v2\/board-list\/[a-z0-9-]+\/index\.html$/u);
		expect(build.searchParams.get("vpk-view")).toBe(view);
		builds.add(build.pathname);

		await preview.getByLabel(`Open ${slug} preview fullscreen`, { exact: true }).press("Enter");
		await expect(page).toHaveURL(appUrl(`/preview/blocks/${slug}`));
		await expect(page.locator(selector)).toHaveAttribute("src", src);
		await expect(frame.locator(content).first()).toBeVisible({ timeout: 30_000 });
	}
	expect(builds.size).toBe(1);
});
