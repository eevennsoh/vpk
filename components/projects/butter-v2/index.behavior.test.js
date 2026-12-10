const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../scripts/lib/render-component.js");

test("the saved Butter preview starts on mount and offers a retry after failure", async (t) => {
	let finishRequest;
	const start = t.mock.method(globalThis, "fetch", () => new Promise((resolve) => {
		finishRequest = resolve;
	}));
	const props = { runtimeUnavailable: true, canStartPreview: true };
	const view = await renderComponent({
		entry: "components/projects/butter-v2/index.tsx",
		mocks: {
			"@/components/blocks/jira-list": "export const JiraList = () => null;",
			"next/navigation": "const router = { refresh() {} }; export const useRouter = () => router;",
		},
		props,
	});
	t.after(() => view.unmount());

	assert.equal(start.mock.callCount(), 1);
	const [url, options] = start.mock.calls[0].arguments;
	assert.equal(url, "/api/butter-v2/preview");
	assert.equal(options.method, "POST");
	assert.equal(view.getByRole("status").textContent, "Starting Full Butter…");
	assert.ok(view.queryByRole("button", { name: "Try again" }) === null);

	finishRequest(new Response(null, { status: 503 }));
	await view.rerender(props);
	assert.equal(view.getByRole("status").textContent, "Couldn’t start Full Butter.");
	assert.equal(start.mock.callCount(), 1);

	await view.click(view.getByRole("button", { name: "Try again" }));
	assert.equal(start.mock.callCount(), 2);
	assert.equal(view.getByRole("status").textContent, "Starting Full Butter…");
});
