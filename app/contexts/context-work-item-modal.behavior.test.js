const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");

const { renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const WORK_ITEM_A = {
	title: "Optimize modal context",
	code: "VPK-101",
};

const WORK_ITEM_B = {
	title: "Updated work item title",
	code: "VPK-102",
};

test("WorkItemModalProvider isolates state, actions, and meta subscriptions across updates", async () => {
	const counts = {
		state: 0,
		actions: 0,
		data: 0,
		meta: 0,
		combined: 0,
	};

	const view = await renderComponent({
		props: { counts, initialWorkItem: WORK_ITEM_A, nextWorkItem: WORK_ITEM_B },
		source: `import React, { useState } from "react";
			import {
				WorkItemModalProvider,
				useWorkItemData,
				useWorkItemModal,
				useWorkItemModalActions,
				useWorkItemModalMeta,
				useWorkItemModalState,
			} from "@/app/contexts/context-work-item-modal";

			function StateReader({ counts }) {
				counts.state += 1;
				const state = useWorkItemModalState();
				return <output data-state>{String(state.isDetailsOpen)}|{String(state.isMoreFieldsOpen)}|{String(state.isAutomationOpen)}</output>;
			}

			function ActionsReader({ counts }) {
				counts.actions += 1;
				const actions = useWorkItemModalActions();
				return (
					<div>
						<button type="button" onClick={actions.toggleDetails}>Toggle details</button>
						<button type="button" onClick={actions.toggleMoreFields}>Toggle more</button>
						<button type="button" onClick={actions.toggleAutomation}>Toggle automation</button>
					</div>
				);
			}

			function DataReader({ counts }) {
				counts.data += 1;
				const workItem = useWorkItemData();
				return <output data-work-item>{workItem.code}:{workItem.title}</output>;
			}

			function MetaReader({ counts }) {
				counts.meta += 1;
				const meta = useWorkItemModalMeta();
				return <output data-meta>{String(meta.isOpen)}:{meta.workItem.code}</output>;
			}

			function CombinedReader({ counts }) {
				counts.combined += 1;
				const { state, meta } = useWorkItemModal();
				return <output data-combined>{meta.workItem.code}:{String(state.isDetailsOpen)}</output>;
			}

			const handleClose = () => {};

			export default function Probe({ counts, initialWorkItem, nextWorkItem }) {
				const [workItem, setWorkItem] = useState(initialWorkItem);
				return (
					<div>
						<button type="button" onClick={() => setWorkItem(nextWorkItem)}>Swap work item</button>
						<WorkItemModalProvider isOpen onClose={handleClose} workItem={workItem}>
							<StateReader counts={counts} />
							<ActionsReader counts={counts} />
							<DataReader counts={counts} />
							<MetaReader counts={counts} />
							<CombinedReader counts={counts} />
						</WorkItemModalProvider>
					</div>
				);
			}`,
	});

	assert.deepEqual(counts, { state: 1, actions: 1, data: 1, meta: 1, combined: 1 });
	assert.equal(view.container.querySelector("[data-state]").textContent, "true|false|false");

	await view.click(view.getByRole("button", { name: "Toggle details" }));
	await view.click(view.getByRole("button", { name: "Toggle more" }));
	await view.click(view.getByRole("button", { name: "Toggle automation" }));

	assert.equal(view.container.querySelector("[data-state]").textContent, "false|true|true");
	assert.equal(counts.state, 4, "state reader updates on every accordion toggle");
	assert.equal(counts.combined, 4, "combined reader remains reactive to state toggles");
	assert.equal(counts.actions, 1, "actions reader never re-renders on state toggles");
	assert.equal(counts.data, 1, "work item data reader never re-renders on state toggles");
	assert.equal(counts.meta, 1, "meta reader never re-renders on state toggles");

	await view.click(view.getByRole("button", { name: "Swap work item" }));
	assert.equal(view.container.querySelector("[data-work-item]").textContent, "VPK-102:Updated work item title");
	assert.equal(view.container.querySelector("[data-meta]").textContent, "true:VPK-102");
	assert.equal(view.container.querySelector("[data-combined]").textContent, "VPK-102:false");
	assert.equal(counts.actions, 2, "parent re-render ran children once; actions context identity itself stays stable");
	assert.equal(counts.data, 2);
	assert.equal(counts.meta, 2);
});

test("WorkItemModalProvider still skips rendering children when closed", async () => {
	const view = await renderComponent({
		props: { workItem: WORK_ITEM_A },
		source: `import React from "react";
			import { WorkItemModalProvider, useWorkItemData } from "@/app/contexts/context-work-item-modal";
			function Child() {
				const workItem = useWorkItemData();
				return <p>{workItem.title}</p>;
			}
			export default function Probe({ workItem }) {
				return (
					<WorkItemModalProvider isOpen={false} onClose={() => {}} workItem={workItem}>
						<Child />
					</WorkItemModalProvider>
				);
			}`,
	});

	assert.equal(view.container.textContent, "");
});
