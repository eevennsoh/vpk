export const loom = "https://www.loom.com/share/83dbcb357b644eab91e4851116db478d"
const repo = "https://bitbucket.org/atlassian/prototyping/src/"
const list = "/packages/prototypes/butter/experiences/source-list/"
const thread = "https://atlassian.enterprise.slack.com/archives/C0CAYK6SR4L/"
const comment = id => loom+"?replyToComment=00000000-0b94-8000-8000-0000000"+id
const ideas = "https://www.loom.com/share/977d4fda09e04c90b483ddb003bb859b"
// Where each chapter starts in the 47-second Video view (the film's beats in story order, __timelines.video in
// narrated/project/index.html). Page and Slides loop each chapter's own beat (narrated/chapters.js).
export const filmTimes = { lift: 0, escape: 9, direction: 10.5, parents: 14, hover: 22, drop: 32, undo: 40 }
export const story = {
	eyebrow: "Project Butter / List",
	title: "List drag, before and after",
	description: "One drag can change a task’s position or give it a new parent. The updated List shows you which move you’re about to make before you let go.",
	readingHint: "Each chapter plays the same drag recorded in both versions of the prototype: the earlier List on top, the update below. Esc cancels a drag. ⌘Z undoes a drop.",
	steps: [
		{
			id: "lift", title: "The title gets room to move",
			description: "The lifted row keeps the key and title and lets the other columns go.",
			body: "Before, the lifted row carried every column, so its title stayed cut short. Now the status, assignee, dates and labels fade out and R1S-9 keeps only what you need to place it.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=41", source: "Walkthrough",
				text: "keeping the key information like the work item key and the work item label, keeping them visible.",
			},
			href: loom+"?t=24", source: "Lifting a row",
		},
		{
			id: "escape", title: "Esc says it can cancel",
			description: "An Esc Cancel cue rides on the right of the lifted row.",
			body: "Esc cancelled a drag in the earlier List too, but nothing on screen said so. Now the cue stays on the row while you move it. Press Esc and R1S-9 settles back where it started.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=55", source: "Walkthrough",
				text: "people could hit on the escape key to escape from the drag state if they need to.",
			},
			href: repo+"94cc7d9cddce929cb8cc19d09b5c32df55f8849d"+list+"list-row-drag.ts", source: "Before · jira/butter/main",
		},
		{
			id: "direction", title: "The title follows the drag",
			description: "The full title unrolls in the direction you move the row.",
			body: "The earlier row slid with the same truncated title either way. Now the full title stays put while you carry R1S-9 up, and when you turn back down it re-rolls downward, in step with the List’s flow.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=79", source: "Walkthrough",
				text: "given that list view has a certain flow from top to bottom or bottom to top",
			},
			href: loom+"?t=67", source: "Revealing the title",
		},
		{
			id: "parents", title: "Any row can be a parent",
			description: "Rows with children stay closed while a drag passes over them.",
			body: "Admins choose what can nest, so a task or a story can hold children as well as an epic. Before, any parent you paused on opened in place and pushed the rows below down, so the row you were heading for kept moving away. Now every parent stays closed and the List holds still, and letting go on one nests the row under it as a child.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=17", source: "Walkthrough",
				text: "we’re aiming to have one single pattern that could scale across all these different permutations.",
			},
			href: loom+"?t=10", source: "Nesting any work item",
		},
		{
			id: "hover", title: "The parent stays closed",
			description: "A dashed blue outline and R1S-9 → R1S-14 preview the relationship.",
			body: "Previously, holding over the epic for 600 ms opened it in place, and its children pushed the rows below down. Now a brief pause highlights the epic, then the two keys appear together. Move away to keep reordering.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=96", source: "Walkthrough",
				text: "the user might get trapped into the expanded state if that’s not their original intention of doing the nesting.",
			},
			suggestedSteps: [
				"Choose the pending parent’s outline: neutral or blue",
				"Confirm the earlier hold with Magda: 600 ms in code, 400 ms in her comment",
			],
			updates: [
				{ text: "Emily proposed a neutral outline for the draft state instead of blue", author: "Emily Yeung", date: "2026-12-14", source: "Loom comment", href: comment("0542c") },
				{ text: "Magda recalled a 400 ms delay before the parent opened", author: "Magda Bytnerowicz", date: "2026-12-14", source: "Loom comment", href: comment("010d1") },
				{ text: "A drag either reorders or moves into a parent, so the group stays closed", author: "Ee Venn Soh", date: "2026-12-14", source: "Loom reply", href: ideas+"?t=94" },
				{ text: "The reorder-or-nest behaviour should hold. Visual details stay open", author: "Ee Venn Soh", date: "2026-12-14", href: thread+"p1797210081525819?thread_ts=1797205608.841919&cid=C0CAYK6SR4L" },
			],
			href: loom+"?t=116", source: "Previewing the parent",
		},
		{
			id: "drop", title: "Drop to make R1S-9 a child",
			description: "R1S-14 opens with the moved task indented beneath it.",
			body: "Both versions put R1S-9 first among the epic’s children. The update keeps R1S-14 open with the moved task highlighted, so R1S-21 and its other new siblings are ready for another move.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=10", source: "Walkthrough",
				text: "when you drag one work item into another, that creates a nested relationship",
			},
			suggestedSteps: [
				"Decide how a drag of several rows nests",
				"Agree with Magda and Andrew whether butter/main keeps the nesting changes",
			],
			updates: [
				{ text: "Magda asked what happens when the drag carries a group of items", author: "Magda Bytnerowicz", date: "2026-12-14", source: "Loom comment", href: comment("010cc") },
				{ text: "Every drop target gets the same visual treatment", author: "Ee Venn Soh", date: "2026-12-14", source: "Loom reply", href: ideas+"?t=221" },
				{ text: "Magda asked to roll back from main until the team aligns, with a before-and-after spec of the logic", author: "Magda Bytnerowicz", date: "2026-12-14", href: thread+"p1797205608841919" },
				{ text: "The team keeps butter/main as the source of truth and work in progress on branches", author: "Tim Swan", date: "2026-12-14", href: thread+"p1797207667579489" },
			],
			href: repo+"9dfd20b96f63237950e8444a603766c00923a0b8"+list+"list-row-drag.ts", source: "After · jira/butter/esoh",
		},
		{
			id: "undo", title: "Undo brings the task back",
			description: "The moved row shows ⌘Z Undo while the move is still in view.",
			body: "The shortcut worked in the earlier List too, with nothing to say so. The new hint makes it visible just after the drop. Pressing ⌘Z returns R1S-9 below R1S-2 at its original level.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=179", source: "Walkthrough",
				text: "hit on command Z to then further undo their nest relationship if they want to.",
			},
			suggestedSteps: ["Tell Matt when the final drag and drop is on butter/main"],
			updates: [
				{ text: "Drag, undo, inline create and nest states landed on butter/main", author: "Ee Venn Soh", date: "2026-12-13", source: "Bitbucket PR #2901", href: "https://bitbucket.org/atlassian/prototyping/pull-requests/2901" },
				{ text: "Matt needs the final treatment on butter/main for the changeboarding vignettes", author: "Matt Merrison", date: "2026-12-14", href: thread+"p1797222484452569?thread_ts=1797205608.841919&cid=C0CAYK6SR4L" },
			],
			href: loom+"?t=179", source: "Undoing a move",
		}
	]
}
