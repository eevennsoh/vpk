import { expect, test, type Page } from "@playwright/test";

import { appUrl } from "@/tests/helpers/origin";

test.use({ ignoreHTTPSErrors: true });

const approval = {
	approvalId: "call-write",
	items: [
		{
			id: "call-write",
			toolCallId: "call-write",
			toolName: "create_file",
			title: "Allow create_file?",
			description: "Rovo requested permission to run this tool under the “prompt” scenario.",
			permissionScenario: "prompt",
			targetPath: "notes/release-plan.md",
		},
		{
			id: "call-bash",
			toolCallId: "call-bash",
			toolName: "bash",
			title: "Allow bash?",
			description: "Rovo requested permission to run this tool under the “prompt” scenario.",
			permissionScenario: "prompt",
			commandPreview: "pnpm run build",
		},
	],
};

function stream(messageId: string, events: object[]) {
	return [
		{ type: "start", messageId },
		...events,
		{ type: "data-turn-complete", data: { timestamp: new Date().toISOString() } },
		{ type: "finish" },
	].map((event) => `data: ${JSON.stringify(event)}`).concat("data: [DONE]", "").join("\n\n");
}

async function mockChat(page: Page) {
	const threads = new Map<string, Record<string, unknown>>();
	const requests: Array<Record<string, unknown>> = [];
	await page.route("**/api/rovo/threads**", async (route) => {
		const request = route.request();
		const id = decodeURIComponent(new URL(request.url()).pathname.split("/").at(-1) ?? "");
		if (request.method() === "GET" && id === "threads") {
			await route.fulfill({ json: { threads: [...threads.values()] } });
		} else if (request.method() === "POST" && id === "threads") {
			const thread: Record<string, unknown> = request.postDataJSON();
			threads.set(String(thread.id), thread);
			await route.fulfill({ status: 201, json: { thread } });
		} else if (request.method() === "PUT") {
			const thread = { ...threads.get(id), ...request.postDataJSON(), id };
			threads.set(id, thread);
			await route.fulfill({ json: { thread } });
		} else if (request.method() === "GET") {
			await route.fulfill({ json: { thread: threads.get(id) } });
		} else {
			await route.fulfill({ json: {} });
		}
	});
	await page.route("**/api/chat-title", (route) => route.fulfill({ json: { title: "Approval test" } }));
	await page.route("**/api/rovo/chat", (route) => {
		const body: Record<string, unknown> = route.request().postDataJSON();
		requests.push(body);
		return route.fulfill({
			headers: { "content-type": "text/event-stream", "x-vercel-ai-ui-message-stream": "v1" },
			body: body.toolApproval
				? stream(`reply-${requests.length}`, [
					{ type: "text-start", id: "text" },
					{ type: "text-delta", id: "text", delta: "Decisions applied" },
					{ type: "text-end", id: "text" },
				])
				: stream(`reply-${requests.length}`, [{ type: "data-tool-approval", id: approval.approvalId, data: approval }]),
		});
	});
	return requests;
}

for (const surface of [
	{ name: "sidebar", route: "/components/projects/sidebar-chat", composer: "Chat message input" },
	{ name: "fullscreen", route: "/rovo", composer: "Message" },
]) {
	test(`${surface.name} asks before a gated tool runs and sends every decision`, async ({ page }, testInfo) => {
		const requests = await mockChat(page);
		await page.goto(appUrl(surface.route));
		const composer = page.getByRole("textbox", { name: surface.composer });
		await composer.fill("Write the release plan and build it");
		await composer.press("Enter");

		const heading = page.getByRole("heading", { name: "Allow create_file?" });
		await expect(heading).toBeVisible();
		await expect(page.getByText("notes/release-plan.md")).toBeVisible();
		const card = page.locator('[data-slot="tool-approval"]');
		// The heading changes with each item, so the buttons are not looked up through the card.
		const approve = page.getByRole("button", { name: "Approve", exact: true });
		const deny = page.getByRole("button", { name: "Deny", exact: true });
		const stop = page.getByRole("button", { name: "Stop", exact: true });
		await expect(stop).toBeVisible();
		const geometry = await card.evaluate((section) => {
			const box = section.getBoundingClientRect();
			// A disabled button ignores pointer events, so it never hit-tests as itself.
			const buttons = [...section.querySelectorAll("button")].filter((button) => !button.disabled);
			return {
				insideViewport: box.left >= 0 && box.right <= window.innerWidth && box.top >= 0 && box.bottom <= window.innerHeight,
				noHorizontalOverflow: section.scrollWidth <= section.clientWidth + 1,
				buttonsReachable: buttons.every((button) => {
					const rect = button.getBoundingClientRect();
					const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
					return hit === button || button.contains(hit);
				}),
			};
		});
		expect(geometry).toEqual({ insideViewport: true, noHorizontalOverflow: true, buttonsReachable: true });
		await page.screenshot({ path: testInfo.outputPath("approval-card.png") });

		await deny.click();
		await expect(page.getByRole("heading", { name: "Allow bash?" })).toBeVisible();
		await expect(page.getByText("pnpm run build")).toBeVisible();
		expect(requests).toHaveLength(1);
		await approve.click();

		await expect(page.getByText("Decisions applied").first()).toBeVisible();
		await expect(page.getByRole("heading", { name: "Allow bash?" })).toHaveCount(0);
		expect(requests).toHaveLength(2);
		expect(requests[1].toolApproval).toEqual({
			approvalId: "call-write",
			decisions: [
				{ toolCallId: "call-write", approved: false },
				{ toolCallId: "call-bash", approved: true },
			],
		});
	});
}
