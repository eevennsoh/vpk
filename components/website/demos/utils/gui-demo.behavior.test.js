const assert = require("node:assert/strict");
const test = require("node:test");

const { renderComponent } = require("../../../../scripts/lib/render-component");

const entry = "components/website/demos/utils/gui-demo.tsx";

test("standalone GUI edits, locks, and resets the card", async () => {
	const view = await renderComponent({ entry });
	const title = view.getByRole("textbox", { name: "Card title" });
	const radius = view.getByRole("textbox", { name: "Corner radius" });
	const card = view.container.querySelector('[data-slot="card"]');
	await view.fill(title, "A new cover");
	assert.equal(card.querySelector('[data-slot="card-title"]').textContent, "A new cover");
	await view.fill(radius, "24");
	assert.equal(card.style.borderRadius, "24px");
	await view.click(view.getByRole("switch", { name: "Lock corner radius" }));
	assert.equal(radius.disabled, true);
	await view.click(view.getByRole("button", { name: "Reset preview" }));
	assert.equal(card.style.borderRadius, "16px");
	assert.equal(title.value, "Cloud study");
	assert.equal(radius.disabled, false);
	assert.equal(document.querySelectorAll(".dialkit-root").length, 0);
});

test("the cover controls preserve fractional percentages and copy mounted values", async (context) => {
	const copied = [];
	context.mock.method(navigator.clipboard, "writeText", async (text) => { copied.push(JSON.parse(text)); });
	const view = await renderComponent({ entry });
	const coverSection = view.getByRole("button", { name: "Cover", exact: true });
	const copy = () => view.click(view.getByRole("button", { name: "Copy values as JSON" }));
	await copy();
	assert.equal(Object.hasOwn(copied.at(-1), "origin"), false);
	await view.click(coverSection);
	const origin = view.getByRole("textbox", { name: "Horizontal crop origin" });
	await view.fill(origin, "33.3");
	const opacity = view.getByRole("textbox", { name: "Image opacity" });
	await view.fill(opacity, "75");
	const image = view.container.querySelector("[data-gui-preview-cover] img");
	assert.equal(image.style.objectPosition, "33.3% 50%");
	assert.equal(image.style.opacity, "0.75");
	await copy();
	assert.deepEqual(copied.at(-1).origin, [0.333, 0.5]);
	assert.equal(copied.at(-1).opacity, 0.75);
});
