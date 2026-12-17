const assert = require("node:assert/strict");
const path = require("node:path");
const { afterEach, test } = require("node:test");
const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const mocks = {
	"@/components/utils/theme-wrapper": 'export const useTheme = () => ({theme:"light",actualTheme:"light"});',
	"@/hooks/use-media-query": "export const useMediaQuery = () => globalThis.__guiTimelineTestReduced ?? false;",
};

const liveMediaMocks = { "@/components/utils/theme-wrapper": mocks["@/components/utils/theme-wrapper"] };

function reducedMotionPreference(context) {
	const queries = new Map();
	let reduced = false;
	context.mock.method(window, "matchMedia", (query) => {
		if (!queries.has(query)) {
			queries.set(query, Object.assign(new EventTarget(), { media: query, matches: query === "(prefers-reduced-motion: reduce)" && reduced }));
		}
		return queries.get(query);
	});
	return (value) => {
		reduced = value;
		for (const media of queries.values()) {
			if (media.media === "(prefers-reduced-motion: reduce)") {
				media.matches = value;
				media.dispatchEvent(new Event("change"));
			}
		}
	};
}

afterEach(() => { delete globalThis.__guiTimelineTestReduced; });

test("the stock timeline opens with a completed preview and scrubs the card", async () => {
	const view = await renderComponent({
		entry: "components/website/demos/utils/dialkit-timeline-demo.tsx",
		mocks,
	});
	const card = () => view.container.querySelector('[data-timeline-preview="card"]');
	assert.equal(card().style.opacity, "1");
	const playhead = view.getByRole("slider", { name: "Timeline current time" });
	await view.press(playhead, "Home");
	assert.equal(card().style.opacity, "0");
	await view.press(playhead, "ArrowRight", { shiftKey: true });
	assert.ok(Number(card().style.opacity) > 0);
	assert.ok(Number(card().style.opacity) < 1);
	await view.press(playhead, "End");
	assert.equal(card().style.opacity, "1");
});

test("the demo responds to real media-query changes without remounting", async (context) => {
	const changePreference = reducedMotionPreference(context);
	const view = await renderComponent({
		source: `
import DialKitTimelineDemo from "@/components/website/demos/utils/dialkit-timeline-demo";
export default function Example({onPreferenceChange}) {
	return <><button onClick={() => onPreferenceChange(true)}>Reduce motion</button><button onClick={() => onPreferenceChange(false)}>Allow motion</button><DialKitTimelineDemo/></>;
}`,
		props: { onPreferenceChange: changePreference },
		mocks: liveMediaMocks,
	});
	const preview = view.container.querySelector('[data-timeline-preview="card"]');
	const playhead = view.getByRole("slider", { name: "Timeline current time" });
	await view.press(playhead, "Home");
	assert.equal(preview.style.opacity, "0");
	await view.click(view.getByRole("button", { name: "Reduce motion" }));
	assert.equal(preview.style.opacity, "1");
	assert.equal(preview.style.transform, "translateY(0px)");
	assert.equal(view.getByRole("button", { name: "Play", exact: true }).disabled, false);
	await view.press(playhead, "ArrowRight", { shiftKey: true });
	assert.equal(preview.style.opacity, "1");
	await view.click(view.getByRole("button", { name: "Allow motion" }));
	assert.ok(Number(preview.style.opacity) > 0);
	assert.ok(Number(preview.style.opacity) < 1);
});

test("the reduced-motion demo reflects edited completed values", async () => {
	globalThis.__guiTimelineTestReduced = true;
	const view = await renderComponent({
		entry: "components/website/demos/utils/dialkit-timeline-demo.tsx",
		mocks,
	});
	const preview = view.container.querySelector('[data-timeline-preview="card"]');
	assert.equal(preview.style.opacity, "1");
	await view.press(view.getByRole("button", { name: "Edit Card" }), "Enter");
	const toFolder = view.getByRole("button", { name: "To" }).closest(".dialkit-folder");
	const opacity = toFolder.querySelector('[role="slider"][aria-label="Opacity"]');
	await view.press(opacity, "Enter");
	const input = opacity.querySelector("input");
	await view.fill(input, "0.4");
	await view.press(input, "Enter");
	assert.equal(preview.style.opacity, "0.4");
});
