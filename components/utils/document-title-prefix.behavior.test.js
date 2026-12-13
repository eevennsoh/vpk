const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

test("DocumentTitlePrefix observes <title> without subtree observation on document.head and ignores script/link injections", async (t) => {
	const originalMutationObserver = globalThis.MutationObserver;
	const originalTitle = document.title;
	const observations = [];
	const instances = [];

	class SpyMutationObserver {
		constructor(callback) {
			this.callback = callback;
			this.records = [];
			this.disconnected = false;
			instances.push(this);
		}
		observe(target, options) {
			this.target = target;
			this.options = options;
			observations.push({ targetTag: target.tagName, options });
		}
		disconnect() {
			this.disconnected = true;
		}
	}

	globalThis.MutationObserver = SpyMutationObserver;
	let titleEl = document.head.querySelector("title");
	if (!titleEl) {
		titleEl = document.createElement("title");
		document.head.appendChild(titleEl);
	}
	document.title = "V—P—K: Venn Prototype Kit";

	t.after(() => {
		globalThis.MutationObserver = originalMutationObserver;
		document.title = originalTitle;
	});

	await renderComponent({
		entry: "components/utils/document-title-prefix.tsx",
		exportName: "DocumentTitlePrefix",
		props: { projectNamesBySlug: { studio: "Studio" } },
	});

	const headObs = observations.find((obs) => obs.targetTag === "HEAD");
	const titleObs = observations.find((obs) => obs.targetTag === "TITLE");

	assert.ok(headObs, "expected a childList observer on document.head");
	assert.equal(headObs.options.childList, true);
	assert.equal(Boolean(headObs.options.subtree), false, "document.head must not use subtree: true");

	assert.ok(titleObs, "expected an observer attached directly to <title>");
	assert.equal(titleObs.options.childList, true);
	assert.equal(titleObs.options.characterData, true);

	// Verify injecting a <script> into head does not re-trigger title mutation
	const headInstance = instances.find((inst) => inst.target === document.head);
	const scriptNode = document.createElement("script");
	const titleBefore = document.title;
	headInstance.callback([{ addedNodes: [scriptNode], removedNodes: [] }]);
	assert.equal(document.title, titleBefore);

	// Verify replacing <title> re-attaches title observer
	const replacementTitle = document.createElement("title");
	replacementTitle.textContent = "Studio — Projects — VPK";
	titleEl.remove();
	document.head.appendChild(replacementTitle);
	const countBefore = observations.length;
	headInstance.callback([{ addedNodes: [replacementTitle], removedNodes: [titleEl] }]);
	assert.ok(observations.length > countBefore, "expected title observer to re-attach on <title> replacement");
});
