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
