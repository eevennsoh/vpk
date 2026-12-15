export const loom = "https://www.loom.com/share/83dbcb357b644eab91e4851116db478d"
const repo = "https://bitbucket.org/atlassian/prototyping/src/"
const list = "/packages/prototypes/butter/experiences/source-list/"
const thread = "https://atlassian.enterprise.slack.com/archives/C0CAYK6SR4L/"
const comment = id => loom+"?replyToComment=00000000-0b94-8000-8000-0000000"+id
const ideas = "https://www.loom.com/share/977d4fda09e04c90b483ddb003bb859b"
// Where each chapter starts in the 47-second Video view (the film's beats in story order, __timelines.video in
// narrated/project/index.html). Page and Slides loop each chapter's own beat (narrated/chapters.js).
export const filmTimes = { lift: 0, escape: 9, hover: 14, drop: 24, undo: 40 }
export const story = {
	eyebrow: "Project Butter / List",
	title: "Dragging rows, before and after",
	description: "When you drag a row in the List, you either move it up or down, or drop it inside another row so it becomes part of that work item. The earlier List made it hard to tell which one would happen. The update shows you before you let go.",
	readingHint: "Each chapter plays the same drag in both versions of the prototype: the earlier List on top, the updated List below.",
	steps: [
		{
			// The lift and the carry up and back down are one chapter: it plays the carry's beat and recording.
			id: "lift", clip: "direction", title: "The title is easy to read",
			description: "The dragged row shows its full title and hides the other columns.",
			body: "Before: the dragged row kept every column, so its title stayed cut off and it was hard to tell which work item you were holding. After: when you pick up a row, its priority and status fade out and its full title appears. The title then stays in place for the whole drag.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=41", source: "Walkthrough",
				text: "keeping the key information like the work item key and the work item label, keeping them visible.",
			},
			href: loom+"?t=24", source: "Lifting a row",
		},
		{
			id: "escape", title: "You can see how to cancel",
			description: "The dragged row shows the Esc key and the word Cancel.",
			body: "Before: pressing Esc already cancelled a drag, but nothing on screen told you. After: the hint stays on the dragged row for as long as you drag. Press Esc and the row goes back to where it was.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=55", source: "Walkthrough",
				text: "people could hit on the escape key to escape from the drag state if they need to.",
			},
			href: repo+"94cc7d9cddce929cb8cc19d09b5c32df55f8849d"+list+"list-row-drag.ts", source: "Before · jira/butter/main",
		},
		{
			id: "hover", title: "Rows stay closed",
			description: "Pausing on a row shows where the dragged row would go, without opening it.",
			body: "Before: pausing over a row that had child rows for 600 ms opened it, and its child rows pushed everything below it down. If you only meant to pass by, the list moved under your pointer. After: the row stays closed. A short pause highlights it and shows the two work item keys with an arrow between them. The arrow means the dragged row would go inside the highlighted one. Move away and the drag goes back to moving the row up or down.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=96", source: "Walkthrough",
				text: "the user might get trapped into the expanded state if that’s not their original intention of doing the nesting.",
			},
			suggestedSteps: [
				"Choose the highlight colour: neutral or blue",
				"Check with Magda how long the earlier List waited before it opened a row: 600 ms in the code, 400 ms in her comment",
			],
			updates: [
				{ text: "Emily suggested a neutral highlight instead of blue", author: "Emily Yeung", date: "2026-12-14", source: "Loom comment", href: comment("0542c") },
				{ text: "Magda remembered a 400 ms wait before a row opened", author: "Magda Bytnerowicz", date: "2026-12-14", source: "Loom comment", href: comment("010d1") },
				{ text: "A drag either moves a row up or down or puts it inside another row, so rows stay closed while you drag", author: "Ee Venn Soh", date: "2026-12-14", source: "Loom reply", href: ideas+"?t=94" },
				{ text: "Keep this behaviour. The visual details are still open", author: "Ee Venn Soh", date: "2026-12-14", href: thread+"p1797210081525819?thread_ts=1797205608.841919&cid=C0CAYK6SR4L" },
			],
			href: loom+"?t=116", source: "Previewing the parent",
		},
		{
			id: "drop", title: "Drop a row into another",
			description: "Any row can hold other rows, so the drag can land inside any row it passes.",
			body: "Admins choose which work item types can hold others, so a task or a story can have child rows, not only an epic. Before: every row with children opened when you paused on it, then closed again as you moved on, so the list kept jumping under the drag. After: rows stay closed and only show the preview. Between two rows, the drag moves your row up or down, and the other rows slide aside to make room. When you let go on a row, only that row opens, with your row first among its children and an ⌘Z Undo hint beside it.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=10", source: "Walkthrough",
				text: "when you drag one work item into another, that creates a nested relationship",
			},
			suggestedSteps: [
				"Decide what happens when you drag several rows at once into another row",
				"Agree with Magda and Andrew whether butter/main keeps these changes",
			],
			updates: [
				{ text: "Magda asked what happens when the drag carries a group of items", author: "Magda Bytnerowicz", date: "2026-12-14", source: "Loom comment", href: comment("010cc") },
				{ text: "Every row you can drop into gets the same highlight", author: "Ee Venn Soh", date: "2026-12-14", source: "Loom reply", href: ideas+"?t=221" },
				{ text: "Magda asked to take the changes off butter/main until the team agrees, and for a before-and-after description of how dragging works", author: "Magda Bytnerowicz", date: "2026-12-14", href: thread+"p1797205608841919" },
				{ text: "The team keeps butter/main as the agreed version and puts work in progress on other branches", author: "Tim Swan", date: "2026-12-14", href: thread+"p1797207667579489" },
			],
			href: repo+"9dfd20b96f63237950e8444a603766c00923a0b8"+list+"list-row-drag.ts", source: "After · jira/butter/esoh",
		},
		{
			id: "undo", title: "You can see how to undo",
			description: "Right after a drop, the moved row shows ⌘Z and the word Undo.",
			body: "Before: ⌘Z already undid a drop, but nothing on screen told you. After: the moved row shows the shortcut right after you let go. Press ⌘Z and the row goes back to exactly where it was before the drag.",
			quote: {
				author: "Ee Venn Soh", href: loom+"?t=179", source: "Walkthrough",
				text: "hit on command Z to then further undo their nest relationship if they want to.",
			},
			suggestedSteps: ["Tell Matt when the final drag and drop is on butter/main"],
			updates: [
				{ text: "The drag, undo, inline create and drop-inside states were merged into butter/main", author: "Ee Venn Soh", date: "2026-12-13", source: "Bitbucket PR #2901", href: "https://bitbucket.org/atlassian/prototyping/pull-requests/2901" },
				{ text: "Matt needs the final version on butter/main for the short videos that introduce the change", author: "Matt Merrison", date: "2026-12-14", href: thread+"p1797222484452569?thread_ts=1797205608.841919&cid=C0CAYK6SR4L" },
			],
			href: loom+"?t=179", source: "Undoing a move",
		}
	]
}
