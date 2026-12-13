const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

test("UserInvalidSync lazily observes only tracked controls and disconnects when empty", async (t) => {
	const originalMutationObserver = globalThis.MutationObserver;
	const observations = [];
	const instances = [];

	class SpyMutationObserver {
		constructor(callback) {
			this.callback = callback;
			this.disconnected = false;
			instances.push(this);
		}
		observe(target, options) {
			this.disconnected = false;
			observations.push({ target, options });
		}
		disconnect() {
			this.disconnected = true;
		}
	}

	globalThis.MutationObserver = SpyMutationObserver;
	t.after(() => {
		globalThis.MutationObserver = originalMutationObserver;
	});

	await renderComponent({
		entry: "components/utils/user-invalid-sync.tsx",
		exportName: "UserInvalidSync",
	});

	assert.equal(instances.length, 0, "must not attach a MutationObserver on initial mount");

	const input = document.createElement("input");
	let isInvalid = true;
	input.matches = (selector) => selector === ":user-invalid" && isInvalid;
	document.body.appendChild(input);
	t.after(() => input.remove());

	input.dispatchEvent(new FocusEvent("blur"));

	assert.equal(input.getAttribute("aria-invalid"), "true");
	assert.equal(input.getAttribute("data-user-invalid-sync"), "true");
	assert.equal(observations.length, 1);
	assert.equal(observations[0].target, input, "must observe the tracked control directly");
	assert.equal(Boolean(observations[0].options.subtree), false, "must not observe with subtree: true");

	isInvalid = false;
	input.dispatchEvent(new Event("input", { bubbles: true }));

	assert.equal(input.hasAttribute("aria-invalid"), false);
	assert.equal(input.hasAttribute("data-user-invalid-sync"), false);
	assert.equal(instances[0].disconnected, true, "must disconnect observer when no controls are tracked");
});

test("UserInvalidSync releases bridge ownership on an external aria-invalid update right after first blur", async (t) => {
	const originalMutationObserver = globalThis.MutationObserver;
	const instances = [];

	class SpyMutationObserver {
		constructor(callback) {
			this.callback = callback;
			this.disconnected = false;
			instances.push(this);
		}
		observe() {
			this.disconnected = false;
		}
		disconnect() {
			this.disconnected = true;
		}
	}

	globalThis.MutationObserver = SpyMutationObserver;
	t.after(() => {
		globalThis.MutationObserver = originalMutationObserver;
	});

	await renderComponent({
		entry: "components/utils/user-invalid-sync.tsx",
		exportName: "UserInvalidSync",
	});

	const input = document.createElement("input");
	let isInvalid = true;
	input.matches = (selector) => selector === ":user-invalid" && isInvalid;
	document.body.appendChild(input);
	t.after(() => input.remove());

	// First blur establishes bridge ownership and attaches the observer.
	input.dispatchEvent(new FocusEvent("blur"));
	assert.equal(input.getAttribute("aria-invalid"), "true");
	assert.equal(input.getAttribute("data-user-invalid-sync"), "true");
	assert.equal(instances.length, 1);

	// Application immediately updates aria-invalid externally after first blur.
	input.setAttribute("aria-invalid", "false");
	instances[0].callback([
		{
			type: "attributes",
			attributeName: "aria-invalid",
			target: input,
		},
	]);

	assert.equal(
		input.hasAttribute("data-user-invalid-sync"),
		false,
		"external aria-invalid mutation after first blur must release bridge ownership",
	);
	assert.equal(instances[0].disconnected, true);

	// Subsequent input must not overwrite or remove the application's explicit state.
	isInvalid = false;
	input.dispatchEvent(new Event("input", { bubbles: true }));
	assert.equal(input.getAttribute("aria-invalid"), "false");
});
