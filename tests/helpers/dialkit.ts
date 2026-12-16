import type { Locator, Page } from "@playwright/test";

export function dialKitPanel(page: Page, title: string) {
	return page.getByRole("region", { name: "DialKit controls" })
		.locator(".dialkit-panel-controls")
		.filter({ has: page.getByRole("button", { name: title, exact: true }) });
}

export function dialKitSlider(panel: Locator, label: string) {
	return panel.getByRole("slider", { name: label, exact: true });
}

export async function fillDialKitSlider(panel: Locator, label: string, value: string) {
	await dialKitSlider(panel, label).press("Enter");
	const input = panel.getByRole("textbox", { name: `${label} value`, exact: true });
	await input.fill(value);
	await input.press("Enter");
}

export async function chooseDialKitOption(panel: Locator, label: string, option: string) {
	await panel.getByRole("button", { name: new RegExp(`^${RegExp.escape(label)} `, "u") }).press("Enter");
	await panel.page().getByRole("region", { name: "DialKit controls" })
		.getByRole("option", { name: option, exact: true }).click();
}

export function dialKitToggle(panel: Locator, label: string, value: "On" | "Off") {
	return panel.locator(".dialkit-labeled-control")
		.filter({ has: panel.page().getByText(label, { exact: true }) })
		.getByRole("radio", { name: value, exact: true });
}
