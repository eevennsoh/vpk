export const loom = "https://www.loom.com/share/83dbcb357b644eab91e4851116db478d"
const repo = "https://bitbucket.org/atlassian/prototyping/src/"
const list = "/packages/prototypes/butter/experiences/source-list/"
const thread = "https://atlassian.enterprise.slack.com/archives/C0CAYK6SR4L/"
const comment = id => loom+"?replyToComment=00000000-0b94-8000-8000-0000000"+id
const ideas = "https://www.loom.com/share/977d4fda09e04c90b483ddb003bb859b"
export const story = {
	eyebrow: "Project Butter v2 / List",
	title: "Reorder or nest?",
	description: "One drag can change a task’s position or give it a new parent. The updated List shows you which move you’re about to make before you let go.",
	readingHint: "Follow the title as it lifts, pause to preview the parent, then drop to see the task beside its new siblings. Esc cancels a drag. ⌘Z undoes a drop.",
	suggestedSteps: [
		"Agree with Magda and Andrew whether butter/main keeps the nesting changes",
		"Choose the pending parent’s outline: neutral or blue",
		"Tell Matt when the final drag and drop is on butter/main",
	],
	updates: [
		{ text: "Drag, undo, inline create and nest states landed on butter/main", author: "Ee Venn Soh", date: "2026-12-13", source: "Bitbucket PR #2901", href: "https://bitbucket.org/atlassian/prototyping/pull-requests/2901" },
		{ text: "The team keeps butter/main as the source of truth and work in progress on branches", author: "Tim Swan", date: "2026-12-14", href: thread+"p1797207667579489" },
		{ text: "The reorder-or-nest behaviour should hold. Visual details stay open", author: "Ee Venn Soh", date: "2026-12-14", href: thread+"p1797210081525819?thread_ts=1797205608.841919&cid=C0CAYK6SR4L" },
		{ text: "Magda asked to roll back from main until the team aligns, with a before-and-after spec of the logic", author: "Magda Bytnerowicz", date: "2026-12-14", href: thread+"p1797205608841919" },
		{ text: "Matt needs the final treatment on butter/main for the changeboarding vignettes", author: "Matt Merrison", date: "2026-12-14", href: thread+"p1797222484452569?thread_ts=1797205608.841919&cid=C0CAYK6SR4L" },
	],
	steps: [
		{
			id: "lift", time: 0, title: "The title gets room to move",
			description: "The lifted row keeps the key and reveals the title in the direction of the drag.",
			body: "The earlier row carried its other columns along, leaving the title cut short. Now those fields fade out. As R1S-9 moves up, its title rolls up into view. Esc cancels the drag.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=41", source: "Walkthrough",
				text: "the work item key and the work item label, keeping them visible.",
			},
			href: loom+"?t=24", source: "Lifting a row",
		},
		{
			id: "hover", time: 5.4, title: "The parent stays closed",
			description: "A dashed blue outline and R1S-9 → R1S-14 preview the relationship.",
			body: "Previously, holding over the epic for 600 ms brought its children up over nearby rows. Now a brief pause highlights the epic, then the two keys appear together. Move away to keep reordering.",
			quote: {
				author: "Emily Yeung", href: loom+"?t=138", source: "Loom comment",
				text: "I like this idea to confirm user intent first.",
			},
			suggestedSteps: [
				"Try a neutral dashed outline for the pending parent",
				"Confirm the earlier hold with Magda: 600 ms in code, 400 ms in her comment",
			],
			updates: [
				{ text: "Emily proposed a neutral outline for the draft state instead of blue", author: "Emily Yeung", date: "2026-12-14", source: "Loom comment", href: comment("0542c") },
				{ text: "Magda recalled a 400 ms delay before the parent opened", author: "Magda Bytnerowicz", date: "2026-12-14", source: "Loom comment", href: comment("010d1") },
				{ text: "A drag either reorders or moves into a parent, so the group stays closed", author: "Ee Venn Soh", date: "2026-12-14", source: "Loom reply", href: ideas+"?t=94" },
			],
			href: repo+"94cc7d9cddce929cb8cc19d09b5c32df55f8849d"+list+"list-row-drag.ts", source: "Before · jira/butter/main",
		},
		{
			id: "drop", time: 7.3, title: "Drop to make R1S-9 a child",
			description: "R1S-14 opens with the moved task indented beneath it.",
			body: "Both versions put R1S-9 first among the epic’s children. In the update, the blue highlight follows the task into place. Its new siblings, including R1S-21, are visible for another move.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=10", source: "Walkthrough",
				text: "when you drag one work item into another, that creates a nested relationship",
			},
			suggestedSteps: ["Decide how a drag of several rows nests"],
			updates: [
				{ text: "Magda asked what happens when the drag carries a group of items", author: "Magda Bytnerowicz", date: "2026-12-14", source: "Loom comment", href: comment("010cc") },
				{ text: "Every drop target gets the same visual treatment", author: "Ee Venn Soh", date: "2026-12-14", source: "Loom reply", href: ideas+"?t=221" },
			],
			href: repo+"9dfd20b96f63237950e8444a603766c00923a0b8"+list+"list-row-drag.ts", source: "After · jira/butter/esoh",
		},
		{
			id: "undo", time: 9.9, title: "Undo brings the task back",
			description: "The new row shows ⌘Z Undo while the move is still in view.",
			body: "The shortcut worked in the earlier List too. The new hint makes it visible just after the drop. Pressing ⌘Z returns R1S-9 below R1S-2 at its original level and closes the epic again.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=179", source: "Walkthrough",
				text: "hit on command Z to then further undo their nest relationship if they want to.",
			},
			href: loom+"?t=179", source: "Undoing a move",
		}
	]
}
