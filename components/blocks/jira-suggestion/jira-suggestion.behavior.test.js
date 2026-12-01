// Behavioral contract for the card stack popover, rendered for real (Base UI popover, Motion) in happy-dom.
// It locks the keyboard path that once trapped focus: the reasoning card opened by keyboard focus must close
// on the first Escape without reopening, and the second Escape must close the deck and return focus to its trigger.
const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { act } = require("react");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const SOURCE = `import React from "react";
	import { ThemeWrapper } from "@/components/utils/theme-wrapper";
	import { JiraSuggestion } from "@/components/blocks/jira-suggestion";
	export default function JiraSuggestionTest() {
		return <ThemeWrapper><JiraSuggestion /></ThemeWrapper>;
	}`;

/** happy-dom has no :focus-visible heuristics; treat programmatic focus as keyboard focus, as a Tab would be. */
function withKeyboardFocusVisible() {
	const original = Element.prototype.matches;
	Element.prototype.matches = function matches(selector) {
		if (selector === ":focus-visible") return document.activeElement === this;
		return original.call(this, selector);
	};
	return () => {
		Element.prototype.matches = original;
	};
}

const whyIsOpen = (view) => view.getAllByRole("dialog").length > 1;
const deckIsOpen = (view) => view.getByRole("button", { name: /^\d+ suggestions?/ }).getAttribute("aria-expanded") === "true";

test("a tap on scrollable suggestion text opens the list, while a vertical gesture does not", async () => {
	const view = await renderComponent({ source: SOURCE });
	const text = document.querySelector("[data-top-card] p");
	assert.equal(text !== null, true);
	text.setAttribute("data-suggestion-value-scroll", "");
	const pointer = (type, y) => text.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, pointerId: 1, clientX: 50, clientY: y }));
	await act(() => { pointer("pointerdown", 50); pointer("pointermove", 90); pointer("pointerup", 90); });
	assert.equal(view.queryByRole("list", { name: "Suggestions" }) === null, true);
	await act(() => { pointer("pointerdown", 50); pointer("pointerup", 50); });
	assert.equal(view.queryByRole("list", { name: "Suggestions" }) !== null, true);
	await view.unmount();
});

test("the description fades only while more content remains below", async () => {
	const view = await renderComponent({ source: SOURCE });
	const text = document.querySelector("[data-top-card] p");
	assert.equal(text !== null, true);
	Object.defineProperties(text, {
		clientHeight: { configurable: true, value: 100 },
		scrollHeight: { configurable: true, value: 200 },
		scrollTop: { configurable: true, writable: true, value: 0 },
	});
	await act(async () => { text.dispatchEvent(new Event("scroll")); await new Promise((resolve) => setTimeout(resolve, 50)); });
	assert.equal(text.style.maskImage.includes("linear-gradient"), true);
	text.scrollTop = 100;
	await act(async () => { text.dispatchEvent(new Event("scroll")); await new Promise((resolve) => setTimeout(resolve, 50)); });
	assert.equal(text.style.maskImage, "none");
	await view.unmount();
});

test("Escape closes a keyboard-opened why card first, then the deck, returning focus to the trigger", async (t) => {
	t.after(withKeyboardFocusVisible());
	const view = await renderComponent({ source: SOURCE });
	assert.equal(deckIsOpen(view), true, "the deck opens by default");

	const why = view.getByRole("button", { name: "Why description was suggested" });
	await view.focus(why);
	assert.equal(whyIsOpen(view), true, "keyboard focus opens the reasoning card");

	await view.press(null, "Escape");
	assert.equal(whyIsOpen(view), false, "the first Escape closes the reasoning card");
	assert.equal(deckIsOpen(view), true, "…and leaves the deck open");
	assert.equal(view.isFocused(why), true, "focus stays on the Why trigger");

	// Focus returning to the trigger (as Base UI does after closing) must not bounce the card back open.
	why.dispatchEvent(new FocusEvent("focus"));
	assert.equal(whyIsOpen(view), false);

	await view.press(null, "Escape");
	assert.equal(deckIsOpen(view), false, "the second Escape closes the deck");
	assert.equal(view.isFocused(view.getByRole("button", { name: /^\d+ suggestions?/ })), true, "focus returns to the trigger");
});

const undoButtons = () => [...document.querySelectorAll("button[aria-label^=Undo]")];
const scrollport = () => document.querySelector("[data-scrollport]");

test("accepting a description and a detail reveals their text in rainbow", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.click(view.getByRole("button", { name: "Accept description" }));
	assert.equal(document.querySelectorAll("[data-description-word]").length > 0, true);
	await view.click(view.getByRole("button", { name: "Accept assignee" }));
	assert.equal(document.querySelector('[data-field-id="assignee"] [data-suggestion-text-reveal]') !== null, true);
	await view.unmount();
});

test("accept all moves the filling control through the details and undo cancels it", async (t) => {
	const view = await renderComponent({ source: SOURCE });
	t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
	const epoch = Date.now();
	const origin = performance.now();
	t.mock.method(performance, "now", () => origin + Date.now() - epoch);
	t.mock.method(window, "requestAnimationFrame", (callback) => window.setTimeout(() => callback(performance.now()), 16));
	t.mock.method(window, "cancelAnimationFrame", (timer) => window.clearTimeout(timer));
	const tick = (ms) => act(async () => t.mock.timers.tick(ms));
	const cursor = () => document.querySelector("[data-project-butter-suggestion-cursor]");
	const assigneeRevealing = () => document.querySelector('[data-field-id="assignee"] [data-suggestion-text-reveal]');
	try {
		await view.click(view.getByRole("button", { name: "Accept all" }));
		assert.equal(cursor() !== null, true);
		assert.equal(document.querySelector('[data-field-id="assignee"]').textContent.includes("Automatic"), true);
		for (let elapsed = 0; elapsed < 800 && !assigneeRevealing(); elapsed += 16) await tick(16);
		assert.equal(assigneeRevealing() !== null, true);
		await tick(250);
		assert.equal(document.querySelector('[data-field-id="dueDate"]').textContent.includes("Add due date"), true, "the cursor gives the assignee's color time to appear before continuing");
		await view.click(view.getByRole("button", { name: "Undo accepting 6 suggestions" }));
		await tick(500);
		assert.equal(document.querySelector('[data-field-id="assignee"]').textContent.includes("Automatic"), true);
	} finally {
		t.mock.restoreAll();
		t.mock.timers.reset();
	}
	await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
	assert.equal(cursor() === null, true);
	await view.unmount();
});

test("Undo only exists once there is a decision to undo, and leaves again when it is undone", async () => {
	const view = await renderComponent({ source: SOURCE });
	assert.equal(undoButtons(view).length, 0, "no Undo at rest");

	await view.click(view.getByRole("button", { name: "Discard description" }));
	assert.equal(undoButtons(view).length, 1, "Undo appears after a decision");

	await view.click(view.getByRole("button", { name: "Undo dismissing Description" }));
	await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
	assert.equal(undoButtons(view).length, 0, "…and goes once nothing is left to undo");
	assert.equal(view.getAllByRole("button", { name: "Accept description" }).length, 1, "the description is the top card again");
});

test("the stack unpacks into a list with per-card accept and dismiss, and gathers back", async () => {
	const view = await renderComponent({ source: SOURCE });
	// The opening morph keeps the top card in place until the review rows settle.
	const topCard = document.querySelector("[data-top-card]");
	const sheetCount = document.querySelectorAll("[aria-hidden=true] > [style*=border-radius]").length;
	assert.equal(sheetCount >= 2, true, "blank sheets wait behind the top card at rest");
	await view.click(view.getByRole("button", { name: "Show as list" }));
	assert.equal(topCard.isConnected, true, "the top card is the same element as the first row");
	assert.equal(view.queryByRole("list", { name: "Suggestions" }) !== null, true, "the list is showing");
	// The canvas behind the preview only hands the wheel to nested areas whose computed overflow scrolls.
	await act(() => new Promise((resolve) => setTimeout(resolve, 1500)));
	assert.equal(getComputedStyle(scrollport()).overflowY, "auto", "the settled list is a scroll container, so the wheel scrolls it");
	assert.equal(view.getAllByRole("button", { name: /^Accept / }).length > 2, true, "every pending card has its own Accept");
	assert.equal(undoButtons(view).length, 0, "no Undo before anything is decided");

	await view.click(view.getByRole("button", { name: "Accept assignee" }));
	await view.click(view.getByRole("button", { name: "Discard labels" }));
	assert.equal(view.queryByRole("button", { name: "Accept assignee" }) === null, true, "the accepted card folds");
	assert.equal(view.queryByRole("button", { name: "Undo assignee" }) !== null, true, "…and offers its own Undo");

	await view.click(view.getByRole("button", { name: "Undo labels" }));
	assert.equal(view.queryByRole("button", { name: "Discard labels" }) !== null, true, "Undo returns the card to pending in place");

	await view.click(view.getByRole("button", { name: "Show as stack" }));
	assert.equal(document.querySelector("[data-top-card]")?.textContent.includes("Description"), true, "the description returns to the top of the stack");
	assert.equal(view.queryByRole("list", { name: "Suggestions" }) === null, true, "the list gathers back into the stack");
	assert.equal(view.getAllByRole("button", { name: /^Accept / }).filter((button) => button.textContent !== "Accept all").length, 1, "one top card again");
	await act(() => new Promise((resolve) => setTimeout(resolve, 1500)));
	assert.notEqual(getComputedStyle(scrollport()).overflowY, "auto", "the stack at rest does not scroll");
});

test("Accept all can be undone in one step from the caught-up state", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.click(view.getByRole("button", { name: "Accept all" }));
	assert.equal(view.queryByRole("button", { name: "Check again" }) !== null, true, "the empty deck offers another check");
	assert.equal(view.queryByText("6 suggestions accepted") !== null, true, "…with one summary of what was decided");

	await view.click(view.getByRole("button", { name: "Undo accepting 6 suggestions" }));
	await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
	assert.equal(view.queryByRole("button", { name: "Check again" }) === null, true, "the caught-up state gives way to the deck");
	assert.equal(view.getAllByRole("button", { name: "Accept description" }).length, 1, "every card is back in the deck");
});

test("the reviewed total includes accepted and dismissed suggestions", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.click(view.getByRole("button", { name: "Show as list" }));
	await view.click(view.getAllByRole("button", { name: "Accept description" }).find((button) => button.closest('[role="list"]')));
	await view.click(view.getByRole("button", { name: "Discard all" }));
	assert.equal(view.queryByText("5 suggestions discarded") !== null, true);
});

test("arrow keys and undo work while focus is on the suggestion controls", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.focus(view.getByRole("button", { name: "Discard description" }));
	await view.press(null, "ArrowRight");
	assert.equal(view.queryByRole("button", { name: "Accept assignee" }) !== null, true);
	await view.press(null, "z", { metaKey: true });
	assert.equal(view.queryByRole("button", { name: "Accept description" }) !== null, true);
	await view.press(null, "ArrowLeft");
	assert.equal(view.queryByRole("button", { name: "Accept assignee" }) !== null, true);
	await view.unmount();
});

test("keyboard undo restores a completed batch from the caught-up controls", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.click(view.getByRole("button", { name: "Accept all" }));
	await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
	assert.equal(view.queryByRole("button", { name: "Accept description" }) === null, true);
	await view.focus(view.getByRole("button", { name: "Check again" }));
	await view.press(null, "z", { metaKey: true });
	assert.equal(view.queryByRole("button", { name: "Accept description" }) !== null, true);
	await view.unmount();
});

test("keyboard undo works in list view without changing text input behavior", async () => {
	const view = await renderComponent({ source: SOURCE });
	await view.click(view.getByRole("button", { name: "Show as list" }));
	await view.click(view.getByRole("button", { name: "Accept assignee" }));
	await view.focus(view.getByRole("button", { name: "Show as stack" }));
	await view.press(null, "z", { ctrlKey: true });
	assert.equal(view.queryByRole("button", { name: "Accept assignee" }) !== null, true);
	const input = document.createElement("input");
	view.getByRole("dialog").append(input);
	await view.focus(input);
	const event = new KeyboardEvent("keydown", { key: "z", ctrlKey: true, bubbles: true, cancelable: true });
	await act(() => input.dispatchEvent(event));
	assert.equal(event.defaultPrevented, false);
	assert.equal(view.queryByRole("button", { name: "Accept assignee" }) !== null, true);
	input.remove();
	await view.unmount();
});

const triggerName = () => {
	const trigger = document.querySelector("button[aria-labelledby]");
	return document.getElementById(trigger.getAttribute("aria-labelledby")).textContent;
};
const waitForRun = () => act(() => new Promise((resolve) => setTimeout(resolve, 3600)));

test("a check from the caught-up state runs in place and says when it found nothing new", async () => {
	const view = await renderComponent({ source: SOURCE });
	// The first re-run brings two more; the trigger announces them as separate words.
	await view.click(view.getByRole("button", { name: "Check for new suggestions" }));
	await waitForRun();
	assert.equal(triggerName(), "8 suggestions, 2 new", "the trigger's name reads as words, not '8 suggestions2 new'");

	await view.click(view.getByRole("button", { name: "Accept all" }));
	// Let the footer finish folding away, so what follows is about the check, not the exit.
	await act(() => new Promise((resolve) => setTimeout(resolve, 600)));
	assert.equal(view.queryByRole("button", { name: "Check for new suggestions" }) !== null, true, "the header keeps its check action when caught up");
	await view.click(view.getByRole("button", { name: "Check again" }));
	assert.equal(view.getByRole("button", { name: "Checking for new suggestions" }).getAttribute("aria-disabled"), "true");
	assert.equal(view.queryByRole("button", { name: "Check again" }) !== null, true, "the caught-up state holds while the check runs");
	assert.equal(view.getByRole("button", { name: "Check again" }).querySelector("svg")?.getAttribute("data-state"), "loading");
	assert.equal(view.queryByText("8 suggestions accepted") !== null, true, "the compact summary stays visible while checking");
	await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
	assert.equal(view.queryByRole("button", { name: /^Undo/ }) === null, true, "Undo steps aside while the check runs instead of sitting there disabled");
	await waitForRun();
	assert.equal(view.queryByRole("button", { name: /^Undo/ }) !== null, true, "…and comes back once the check is done");
	assert.equal(view.getByRole("button", { name: "Check again" }).querySelector("svg")?.getAttribute("data-state"), "done");
	assert.equal(view.queryByText("No new suggestions") !== null, true, "a quiet check is acknowledged in the body");
	assert.equal(view.queryByText("Checked just now") !== null, true, "…and in the header");
	await view.click(view.getByRole("button", { name: "Check for new suggestions" }));
	assert.equal(view.getByRole("button", { name: "Checking for new suggestions" }).getAttribute("aria-disabled"), "true", "the header action starts the same check");
	await waitForRun();
	await view.unmount();
});
