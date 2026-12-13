const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const MOCKS = {
	"@/components/blocks/generative-card": `
export function GenerativeCard({ children }) { return <div>{children}</div>; }
export function GenerativeCardHeader({ title }) { return <div>{title}</div>; }
export function GenerativeCardBody({ children }) { return <div>{children}</div>; }
export function GenerativeCardContent({ children }) { return <div>{children}</div>; }
export function GenerativeCardFooter({ children }) { return <div>{children}</div>; }
`,
	"@/components/ui/dialog": `
export function Dialog({ children }) { return <div>{children}</div>; }
export function DialogClose({ children }) { return <button type="button">{children}</button>; }
export function DialogContent({ children }) { return <div>{children}</div>; }
export function DialogDescription({ children }) { return <p>{children}</p>; }
export function DialogHeader({ children }) { return <div>{children}</div>; }
export function DialogTitle({ children }) { return <h2>{children}</h2>; }
`,
	"@/components/projects/shared/components/content-type-tile": "export function ContentTypeTile() { return null; }",
	"@/components/projects/shared/components/genui-export-menu": "export function GenuiExportMenu() { return null; }",
	"@/components/projects/shared/components/preview-body-renderer": `
export function PreviewBodyRenderer({ cardSpecOverride, surface }) {
	if (surface === "card") {
		globalThis.__capturedCardSpecOverrides = globalThis.__capturedCardSpecOverrides || [];
		globalThis.__capturedCardSpecOverrides.push(cardSpecOverride);
	}
	return <div data-testid="preview-body" />;
}
`,
};

test("GenerativeWidgetCard skips Excalidraw JSON.stringify during render and serializes lazily on Download/Copy", async (t) => {
	const scene = {
		type: "excalidraw",
		version: 2,
		elements: [{ id: "el-1", type: "rectangle" }],
		appState: {},
	};
	const widgetData = {
		title: "System Architecture",
		description: "Architecture diagram",
		body: {
			kind: "excalidraw",
			scene,
		},
	};

	const stringifySpy = t.mock.method(JSON, "stringify");
	let copiedText = null;
	Object.defineProperty(navigator, "clipboard", {
		configurable: true,
		value: {
			writeText: async (value) => {
				copiedText = value;
			},
		},
	});
	t.mock.method(window.URL, "createObjectURL", () => "blob:mock-url");
	t.mock.method(window.URL, "revokeObjectURL", () => {});
	const clickSpy = t.mock.method(HTMLAnchorElement.prototype, "click", () => {});

	const view = await renderComponent({
		entry: "components/projects/shared/components/generative-widget-card.tsx",
		exportName: "GenerativeWidgetCard",
		mocks: MOCKS,
		props: { widgetType: "genui-preview", widgetData },
	});

	const sceneStringifyCallsDuringRender = stringifySpy.mock.calls.filter(
		(call) => call.arguments[0]?.type === "excalidraw",
	);
	assert.equal(sceneStringifyCallsDuringRender.length, 0, "Excalidraw scene must not be JSON.stringified during render");

	await view.click(view.getByRole("button", { name: "Copy JSON" }));
	assert.ok(copiedText, "Copy JSON writes serialized scene to clipboard");
	assert.equal(JSON.parse(copiedText).type, "excalidraw", "Copy JSON serializes lazily on click");
	assert.equal(
		stringifySpy.mock.calls.filter((call) => call.arguments[0]?.type === "excalidraw").length,
		1,
		"JSON.stringify runs once on Copy click",
	);

	await view.click(view.getByRole("button", { name: "Download .excalidraw" }));
	assert.equal(clickSpy.mock.callCount(), 1, "Download .excalidraw triggers download lazily on click");
	assert.equal(
		stringifySpy.mock.calls.filter((call) => call.arguments[0]?.type === "excalidraw").length,
		2,
		"JSON.stringify runs lazily on Download click",
	);
});

test("GenerativeWidgetCard memoizes createBodyOnlySpec across unrelated re-renders", async () => {
	globalThis.__capturedCardSpecOverrides = [];
	const widgetData = {
		title: "Sprint Summary",
		description: "Weekly overview",
		spec: {
			root: "root",
			elements: {
				root: {
					type: "Stack",
					props: {},
					children: ["body"],
				},
				body: {
					type: "Text",
					props: { content: "Hello" },
					children: [],
				},
			},
		},
	};

	const view = await renderComponent({
		entry: "components/projects/shared/components/generative-widget-card.tsx",
		exportName: "GenerativeWidgetCard",
		mocks: MOCKS,
		props: { widgetType: "genui-preview", widgetData, className: "first" },
	});

	await view.rerender({ widgetType: "genui-preview", widgetData, className: "second" });
	assert.equal(globalThis.__capturedCardSpecOverrides.length, 2);
	assert.equal(
		globalThis.__capturedCardSpecOverrides[0] === globalThis.__capturedCardSpecOverrides[1],
		true,
		"cardSpecOverride reference stays stable across unrelated re-renders",
	);
	delete globalThis.__capturedCardSpecOverrides;
});
