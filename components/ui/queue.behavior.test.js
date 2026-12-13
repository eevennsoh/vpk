const assert = require("node:assert/strict");
const path = require("node:path");
const test = require("node:test");
const React = require("react");

const { accessibleName, renderComponent } = require(path.join(process.cwd(), "scripts/lib/render-component.js"));

const INLINE_SOURCE = `
import { Queue, QueueSection, QueueSectionContent, QueueSectionTrigger } from "@/components/ui/queue";

export default function Demo() {
	return (
		<Queue variant="inline">
			<QueueSection defaultOpen={false}>
				<QueueSectionTrigger disabled aria-label="2 to do" data-testid="trigger">
					2 to do
				</QueueSectionTrigger>
				<QueueSectionContent>Write tests</QueueSectionContent>
			</QueueSection>
		</Queue>
	);
}
`;

const PROJECT_BUTTER_SOURCE = `
import {
	Queue,
	QueueItem,
	QueueItemAction,
	QueueItemActions,
	QueueItemContent,
	QueueItemDragHandle,
	QueueList,
	QueueSection,
	QueueSectionContent,
	QueueSectionLabel,
	QueueSectionTrigger,
} from "@/components/ui/queue";

export default function Demo() {
	return (
		<Queue variant="project-butter">
			<QueueSection defaultOpen={false}>
				<QueueSectionTrigger data-testid="butter-trigger">
					<QueueSectionLabel
						count={2}
						label="messages queued"
						nextPreview="Review pull request #42"
					/>
				</QueueSectionTrigger>
				<QueueSectionContent>
					<QueueList>
						<QueueItem>
							<div className="flex min-w-0 items-center gap-2">
								<QueueItemDragHandle aria-label="Reorder Review pull request #42" />
								<QueueItemContent>Review pull request #42</QueueItemContent>
								<QueueItemActions>
									<QueueItemAction aria-label="Delete Review pull request #42">D</QueueItemAction>
									<QueueItemAction aria-label="Edit Review pull request #42">E</QueueItemAction>
									<QueueItemAction aria-label="Send Review pull request #42 immediately">S</QueueItemAction>
								</QueueItemActions>
							</div>
						</QueueItem>
					</QueueList>
				</QueueSectionContent>
			</QueueSection>
		</Queue>
	);
}
`;

const PROJECT_BUTTER_DEMO_SOURCE = `
import { ThemeWrapper } from "@/components/utils/theme-wrapper";
import { QueueDemoProjectButter } from "@/components/website/demos/ui/queue-project-butter-demo";

export default function Demo() {
	return (
		<ThemeWrapper>
			<QueueDemoProjectButter />
		</ThemeWrapper>
	);
}
`;

test("the inline Queue trigger keeps the button props it is given", async () => {
	const view = await renderComponent({ source: INLINE_SOURCE });
	const trigger = view.container.querySelector("[data-testid=trigger]");
	assert.equal(trigger !== null, true, "the trigger forwards data attributes");
	assert.equal(trigger.getAttribute("aria-label"), "2 to do");
	assert.equal(trigger.hasAttribute("disabled") || trigger.getAttribute("aria-disabled") === "true", true, "disabled reaches the trigger");
	await view.click(trigger);
	assert.equal(trigger.getAttribute("aria-expanded"), "false", "a disabled trigger does not open the section");
});

test("project-butter Queue shows Next preview while collapsed and keeps row actions reachable by Tab", async () => {
	const view = await renderComponent({ source: PROJECT_BUTTER_SOURCE });
	const root = view.container.querySelector("[data-slot=queue]");
	assert.equal(root?.getAttribute("data-variant"), "project-butter");

	const trigger = view.container.querySelector("[data-testid=butter-trigger]");
	assert.equal(trigger?.getAttribute("aria-expanded"), "false");
	assert.equal(
		accessibleName(trigger),
		"2 messages queued Next: Review pull request #42",
		"accessible trigger name reads cleanly without leaking slot digits",
	);
	assert.equal(trigger?.classList.contains("rounded-xl"), true, "collapsed trigger rounds all corners");
	assert.equal(trigger?.classList.contains("rounded-b-none"), false, "collapsed trigger does not flatten bottom corners");
	const countSlot = trigger?.querySelector("[data-slot=queue-section-count]");
	assert.equal(countSlot !== null, true, "renders the queue count wrapper");
	assert.equal(
		countSlot?.querySelector('[aria-hidden="true"]')?.querySelectorAll("[aria-hidden]").length,
		10,
		"renders the 0-9 vertical slot digit column inside the aria-hidden visual layer",
	);
	const nextPreview = view.container.querySelector("[data-slot=queue-next-preview]");
	assert.equal(nextPreview !== null, true, "collapsed strip displays Next preview");
	assert.equal(nextPreview?.textContent?.includes("Review pull request #42"), true);

	const collapsedTabLabels = view.tabOrder();
	assert.equal(
		collapsedTabLabels.includes("Reorder Review pull request #42"),
		false,
		"collapsed rows are not focusable by keyboard Tab",
	);
	assert.equal(
		collapsedTabLabels.includes("Delete Review pull request #42"),
		false,
		"collapsed row actions are not focusable by keyboard Tab",
	);

	await view.click(trigger);
	assert.equal(trigger?.getAttribute("aria-expanded"), "true");
	assert.equal(trigger?.classList.contains("rounded-t-xl"), true, "expanded trigger keeps rounded top corners");
	assert.equal(trigger?.classList.contains("rounded-b-none"), true, "expanded trigger squares bottom corners");
	const contentInner = view.container.querySelector("[data-slot=queue-section-content-inner]");
	assert.equal(contentInner !== null, true, "renders inner panel wrapper");
	assert.equal(
		contentInner?.className.includes("translate-y"),
		false,
		"inner panel wrapper avoids vertical translate offsets that skew Collapsible height measurement or snap on collapse",
	);
	assert.equal(
		contentInner?.classList.contains("transition-opacity"),
		true,
		"inner panel wrapper fades opacity cleanly while Collapsible animates height",
	);
	await React.act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 150));
	});
	assert.equal(
		view.container.querySelector("[data-slot=queue-next-preview]") === null,
		true,
		"expanded header hides Next preview",
	);
	assert.equal(accessibleName(trigger), "2 messages queued", "expanded trigger name reads cleanly as count + label");

	const tabLabels = view.tabOrder();
	assert.equal(
		tabLabels.includes("Reorder Review pull request #42"),
		true,
		"drag handle is reachable by keyboard Tab",
	);
	assert.equal(
		tabLabels.includes("Edit Review pull request #42"),
		true,
		"hover-revealed row actions remain in Tab order without prior pointer hover",
	);
});

test("QueueDemoProjectButter supports expand/collapse, keyboard reorder, edit, send immediately, and queueing", async () => {
	const view = await renderComponent({
		source: PROJECT_BUTTER_DEMO_SOURCE,
	});

	const trigger = view.container.querySelector("[data-slot=queue-section-trigger]");
	assert.equal(trigger?.getAttribute("aria-expanded"), "false", "starts collapsed as a single summary row");
	assert.equal(accessibleName(trigger), "3 Queued Next: Review pull request #42");
	assert.equal(trigger?.textContent?.includes("3"), true);
	assert.equal(trigger?.textContent?.includes("Queued"), true);
	assert.equal(trigger?.textContent?.includes("Next:Review pull request #42") || trigger?.textContent?.includes("Next: Review pull request #42"), true);

	// Expand the list
	await view.click(trigger);
	assert.equal(trigger?.getAttribute("aria-expanded"), "true");

	// Assert action button left-to-right order is Delete, Edit, Send
	const firstRow = view.container.querySelector("[data-slot=queue-item]");
	assert.equal(firstRow !== null, true);
	const actionLabels = Array.from(firstRow.querySelectorAll("[data-slot=queue-item-actions] button")).map((button) =>
		button.getAttribute("aria-label"),
	);
	assert.deepEqual(
		actionLabels,
		[
			"Delete Review pull request #42",
			"Edit Review pull request #42",
			"Send Review pull request #42 immediately",
		],
		"row actions are ordered left-to-right as Delete, Edit, Send",
	);

	// Reorder the first item down with keyboard ArrowDown on its drag handle
	const firstGrip = view.container.querySelector("[data-slot=queue-item-drag-handle]");
	assert.equal(firstGrip !== null, true);
	await view.focus(firstGrip);
	await view.press(firstGrip, "ArrowDown");

	const rowsAfterMove = Array.from(view.container.querySelectorAll("[data-slot=queue-item-content]")).map((el) =>
		el.textContent?.trim(),
	);
	assert.equal(rowsAfterMove[0]?.startsWith("Update documentation"), true, "second item moved to first");
	assert.equal(rowsAfterMove[1], "Review pull request #42", "first item moved to second");

	const liveRegion = view.container.querySelector("[role=status]");
	assert.equal(
		liveRegion?.textContent?.includes("moved to position 2 of 3"),
		true,
		"keyboard reorder announces the new position",
	);

	// Edit a queued item, verify Cancel editing icon sits next to Save, cancel, then edit again and save with Enter
	const editButton = view.container.querySelector('button[aria-label="Edit Fix CI pipeline"]');
	assert.equal(editButton !== null, true);
	await view.click(editButton);

	const editingBadge = view.container.querySelector("[data-slot=queue-item-editing-badge]");
	assert.equal(editingBadge?.textContent?.trim(), "Editing", "active row displays the neutral Editing lozenge");
	assert.equal(editingBadge?.getAttribute("data-variant"), "neutral", "editing lozenge uses neutral variant");

	const cancelEditButton = view.container.querySelector('button[aria-label="Cancel editing"]');
	const saveEditButton = view.container.querySelector('button[aria-label="Save queued message"]');
	assert.equal(cancelEditButton !== null, true, "renders Cancel editing cross icon button");
	assert.equal(saveEditButton !== null, true, "renders Save queued message button");
	assert.equal(
		cancelEditButton.nextElementSibling === saveEditButton,
		true,
		"Cancel editing button sits directly next to Save queued message button",
	);
	await view.click(cancelEditButton);
	assert.equal(view.container.querySelector("[data-slot=queue-item-editing-badge]") === null, true, "Cancel editing exits edit mode");

	await view.click(view.container.querySelector('button[aria-label="Edit Fix CI pipeline"]'));
	const textarea = view.container.querySelector("textarea");
	assert.equal(textarea !== null, true);
	assert.equal(textarea.value, "Fix CI pipeline");
	await view.fill(textarea, "Fix flaky CI pipeline");
	await view.press(textarea, "Enter");

	const rowsAfterEdit = Array.from(view.container.querySelectorAll("[data-slot=queue-item-content]")).map((el) =>
		el.textContent?.trim(),
	);
	assert.equal(rowsAfterEdit.includes("Fix flaky CI pipeline"), true, "Enter saves the edit in place");
	assert.equal(view.container.querySelector("[data-slot=queue-item-editing-badge]") === null, true);

	// Send immediately removes the item and reports status
	const sendNowButton = view.container.querySelector('button[aria-label="Send Fix flaky CI pipeline immediately"]');
	assert.equal(sendNowButton !== null, true);
	await view.click(sendNowButton);
	assert.equal(view.container.textContent?.includes("Sent immediately: Fix flaky CI pipeline"), true);
	assert.equal(view.container.querySelectorAll("[data-slot=queue-item]").length, 2);
	assert.equal(
		accessibleName(trigger).startsWith("2 Queued"),
		true,
		"count decrements to 2 after send immediately",
	);

	// Collapse again and queue a new message via Enter
	await view.click(trigger);
	assert.equal(trigger?.getAttribute("aria-expanded"), "false");
	await view.fill(textarea, "Follow up with design team");
	await view.press(textarea, "Enter");

	// Wait for the meteor arrival timer (~500ms) so the count increments to 3
	await React.act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 650));
	});
	assert.equal(
		accessibleName(trigger).startsWith("3 Queued"),
		true,
		"accessible count increments to 3 after meteor arrival",
	);
	assert.equal(trigger?.textContent?.includes("3"), true, "count increments after meteor arrival");

	// Expand and delete the first item
	await view.click(trigger);
	const deleteButton = view.container.querySelector('button[aria-label^="Delete "]');
	assert.equal(deleteButton !== null, true);
	await view.click(deleteButton);
	await React.act(async () => {
		await new Promise((resolve) => setTimeout(resolve, 300));
	});
	assert.equal(view.container.querySelectorAll("[data-slot=queue-item]").length, 2, "delete removes the row");
});

test("project-butter QueueItemContent reattaches ResizeObserver when switching between plain span and Tooltip", async () => {
	const TRUNCATION_SOURCE = `
import { Queue, QueueItem, QueueItemContent, QueueList } from "@/components/ui/queue";

export default function Demo() {
	return (
		<Queue variant="project-butter">
			<QueueList>
				<QueueItem>
					<QueueItemContent>Update documentation for the new queue interactions</QueueItemContent>
				</QueueItem>
			</QueueList>
		</Queue>
	);
}
`;

	const OriginalResizeObserver = globalThis.ResizeObserver;
	const activeObservers = new Set();
	let isOverflowing = false;
	const originalScrollWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollWidth");
	const originalClientWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "clientWidth");

	Object.defineProperty(HTMLElement.prototype, "scrollWidth", {
		configurable: true,
		get() {
			if (this.getAttribute?.("data-slot") === "queue-item-content") {
				return isOverflowing ? 240 : 120;
			}
			return originalScrollWidth?.get ? originalScrollWidth.get.call(this) : 0;
		},
	});
	Object.defineProperty(HTMLElement.prototype, "clientWidth", {
		configurable: true,
		get() {
			if (this.getAttribute?.("data-slot") === "queue-item-content") {
				return 120;
			}
			return originalClientWidth?.get ? originalClientWidth.get.call(this) : 0;
		},
	});

	class MockResizeObserver {
		constructor(callback) {
			this.callback = callback;
			this.targets = new Set();
			activeObservers.add(this);
		}
		observe(target) {
			this.targets.add(target);
		}
		unobserve(target) {
			this.targets.delete(target);
		}
		disconnect() {
			this.targets.clear();
			activeObservers.delete(this);
		}
	}

	globalThis.ResizeObserver = MockResizeObserver;
	try {
		const view = await renderComponent({ source: TRUNCATION_SOURCE });
		const initialSpan = view.container.querySelector("[data-slot=queue-item-content]");
		assert.equal(initialSpan !== null, true);
		assert.equal(initialSpan.getAttribute("data-slot"), "queue-item-content");
		assert.equal(activeObservers.size, 1, "attaches one ResizeObserver to initial span");

		// Shrink width so text overflows -> switches to TooltipTrigger-wrapped span
		isOverflowing = true;
		await React.act(async () => {
			for (const observer of Array.from(activeObservers)) {
				observer.callback([], observer);
			}
		});

		const tooltipSpan = view.container.querySelector("[data-slot=queue-item-content]");
		assert.equal(tooltipSpan !== null, true);
		assert.equal(tooltipSpan.isConnected, true, "replacement Tooltip span is connected");
		assert.equal(activeObservers.size, 1, "disconnects old observer and attaches one new observer");
		const [currentObserver] = Array.from(activeObservers);
		assert.equal(
			currentObserver.targets.has(tooltipSpan),
			true,
			"ResizeObserver is attached to the live Tooltip-wrapped span, not the detached span",
		);

		// Widen container again -> live observer clears truncation and reattaches to plain span
		isOverflowing = false;
		await React.act(async () => {
			currentObserver.callback([], currentObserver);
		});

		const restoredSpan = view.container.querySelector("[data-slot=queue-item-content]");
		assert.equal(restoredSpan !== null, true);
		assert.equal(activeObservers.size, 1);
		const [restoredObserver] = Array.from(activeObservers);
		assert.equal(
			restoredObserver.targets.has(restoredSpan),
			true,
			"ResizeObserver reattaches to the restored plain span after truncation clears",
		);
	} finally {
		globalThis.ResizeObserver = OriginalResizeObserver;
		if (originalScrollWidth) {
			Object.defineProperty(HTMLElement.prototype, "scrollWidth", originalScrollWidth);
		} else {
			delete HTMLElement.prototype.scrollWidth;
		}
		if (originalClientWidth) {
			Object.defineProperty(HTMLElement.prototype, "clientWidth", originalClientWidth);
		} else {
			delete HTMLElement.prototype.clientWidth;
		}
	}
});
