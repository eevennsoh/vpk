const assert = require("node:assert/strict");
const React = require("react");
const test = require("node:test");
const { renderComponent } = require("../../scripts/lib/render-component.js");

function attachSsrThemeStyles() {
	const lightStyle = document.createElement("style");
	lightStyle.setAttribute("data-theme", "light");
	const darkStyle = document.createElement("style");
	darkStyle.setAttribute("data-theme", "dark");
	document.head.append(lightStyle, darkStyle);
	return () => {
		lightStyle.remove();
		darkStyle.remove();
	};
}

test("ThemeWrapper skips setGlobalTheme on initial mount when SSR styles exist, then syncs on toggle", async () => {
	const cleanupStyles = attachSsrThemeStyles();
	window.localStorage.setItem("theme-context-ssr-test", "dark");
	globalThis.__themeContextCalls = [];

	try {
		const view = await renderComponent({
			source: `
				import { ThemeWrapper, useTheme } from "@/components/utils/theme-context";
				function Controls() {
					const { theme, actualTheme, setTheme } = useTheme();
					return (
						<div>
							<span data-testid="state">{theme}:{actualTheme}</span>
							<button type="button" onClick={() => setTheme("light")}>To light</button>
							<button type="button" onClick={() => setTheme("system")}>To system</button>
						</div>
					);
				}
				export default function Probe() {
					return (
						<ThemeWrapper storageKey="theme-context-ssr-test">
							<Controls />
						</ThemeWrapper>
					);
				}
			`,
			mocks: {
				"@atlaskit/tokens/set-global-theme": `
					export const setGlobalTheme = async (config) => {
						globalThis.__themeContextCalls.push(config);
						return () => {};
					};
				`,
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(view.container.querySelector('[data-testid="state"]')?.textContent, "dark:dark");
		assert.equal(document.documentElement.getAttribute("data-color-mode"), "dark");
		assert.equal(document.documentElement.classList.contains("dark"), true);
		assert.equal(globalThis.__themeContextCalls.length, 0);

		await view.click(view.getByRole("button", { name: "To light" }));
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(view.container.querySelector('[data-testid="state"]')?.textContent, "light:light");
		assert.equal(document.documentElement.getAttribute("data-color-mode"), "light");
		assert.equal(document.documentElement.classList.contains("light"), true);
		assert.equal(window.localStorage.getItem("theme-context-ssr-test"), "light");
		assert.equal(globalThis.__themeContextCalls.length, 1);
		assert.equal(globalThis.__themeContextCalls[0].colorMode, "light");

		await view.click(view.getByRole("button", { name: "To system" }));
		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(window.localStorage.getItem("theme-context-ssr-test"), "system");
		assert.equal(globalThis.__themeContextCalls.length, 2);
		assert.equal(globalThis.__themeContextCalls[1].colorMode, "auto");
	} finally {
		window.localStorage.removeItem("theme-context-ssr-test");
		delete globalThis.__themeContextCalls;
		cleanupStyles();
	}
});

test("ThemeWrapper dynamically loads setGlobalTheme on mount when SSR theme styles are missing", async () => {
	globalThis.__themeContextMissingCalls = [];

	try {
		await renderComponent({
			source: `
				import { ThemeWrapper } from "@/components/utils/theme-context";
				export default function Probe() {
					return <ThemeWrapper storageKey="theme-context-missing-test"><span>Ready</span></ThemeWrapper>;
				}
			`,
			mocks: {
				"@atlaskit/tokens/set-global-theme": `
					export const setGlobalTheme = async (config) => {
						globalThis.__themeContextMissingCalls.push(config);
						return () => {};
					};
				`,
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.equal(globalThis.__themeContextMissingCalls.length, 1);
		assert.equal(globalThis.__themeContextMissingCalls[0].colorMode, "light");
	} finally {
		window.localStorage.removeItem("theme-context-missing-test");
		delete globalThis.__themeContextMissingCalls;
	}
});

test("ThemeWrapper syncs theme across parent-frame messages", async () => {
	const cleanupStyles = attachSsrThemeStyles();

	try {
		const view = await renderComponent({
			source: `
				import { ThemeWrapper, useTheme } from "@/components/utils/theme-context";
				function Status() {
					const { theme, actualTheme } = useTheme();
					return <span data-testid="synced">{theme}:{actualTheme}</span>;
				}
				export default function Probe() {
					return (
						<ThemeWrapper storageKey="theme-context-sync-test">
							<Status />
						</ThemeWrapper>
					);
				}
			`,
			mocks: {
				"@atlaskit/tokens/set-global-theme": "export const setGlobalTheme = async () => () => {};",
			},
		});

		assert.equal(view.container.querySelector('[data-testid="synced"]')?.textContent, "light:light");
		await React.act(async () => {
			window.dispatchEvent(new MessageEvent("message", {
				origin: window.location.origin,
				data: { type: "vpk:theme-sync", theme: "dark" },
			}));
		});
		assert.equal(view.container.querySelector('[data-testid="synced"]')?.textContent, "dark:dark");
		assert.equal(document.documentElement.getAttribute("data-color-mode"), "dark");
	} finally {
		window.localStorage.removeItem("theme-context-sync-test");
		cleanupStyles();
	}
});

test("ThemeWrapper hydrates cleanly when localStorage differs from SSR defaultTheme", async () => {
	const cleanupStyles = attachSsrThemeStyles();
	window.localStorage.setItem("theme-context-hydrate-test", "dark");
	globalThis.__themeContextHydrateCalls = [];

	try {
		const view = await renderComponent({
			hydrate: true,
			source: `
				import { ThemeWrapper, useTheme } from "@/components/utils/theme-context";
				function Status() {
					const { theme, actualTheme } = useTheme();
					return <span data-testid="hydrated">{[theme, actualTheme].join(":")}</span>;
				}
				export default function Probe() {
					return (
						<ThemeWrapper storageKey="theme-context-hydrate-test">
							<Status />
						</ThemeWrapper>
					);
				}
			`,
			mocks: {
				"@atlaskit/tokens/set-global-theme": `
					export const setGlobalTheme = async (config) => {
						globalThis.__themeContextHydrateCalls.push(config);
						return () => {};
					};
				`,
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 20));
		assert.match(view.serverHtml, /light:light/u);
		assert.equal(view.container.querySelector('[data-testid="hydrated"]')?.textContent, "dark:dark");
		assert.equal(document.documentElement.getAttribute("data-color-mode"), "dark");
		assert.equal(globalThis.__themeContextHydrateCalls.length, 0);
	} finally {
		window.localStorage.removeItem("theme-context-hydrate-test");
		delete globalThis.__themeContextHydrateCalls;
		cleanupStyles();
	}
});

test("theme-wrapper keeps re-exporting ThemeWrapper and useTheme alongside ThemeToggle", async () => {
	const cleanupStyles = attachSsrThemeStyles();

	try {
		const view = await renderComponent({
			source: `
				import { ThemeToggle, ThemeWrapper, useTheme } from "@/components/utils/theme-wrapper";
				function Status() {
					const { theme } = useTheme();
					return <span data-testid="theme">{theme}</span>;
				}
				export default function Probe() {
					return (
						<ThemeWrapper storageKey="theme-wrapper-reexport-test">
							<ThemeToggle />
							<Status />
						</ThemeWrapper>
					);
				}
			`,
			mocks: {
				"@atlaskit/tokens/set-global-theme": "export const setGlobalTheme = async () => () => {};",
			},
		});

		assert.equal(view.container.querySelector('[data-testid="theme"]')?.textContent, "light");
		await view.click(view.getByRole("button", { name: "Light theme" }));
		assert.equal(view.container.querySelector('[data-testid="theme"]')?.textContent, "dark");
	} finally {
		window.localStorage.removeItem("theme-wrapper-reexport-test");
		cleanupStyles();
	}
});
