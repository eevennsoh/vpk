export const loom = "https://www.loom.com/share/83dbcb357b644eab91e4851116db478d"
const repo = "https://bitbucket.org/atlassian/prototyping/src/"
const list = "/packages/prototypes/butter/experiences/source-list/"
export const story = {
	eyebrow: "Project Butter v2 / List",
	title: "Reorder or nest?",
	description: "One drag can change a task’s position or give it a new parent. The updated List shows you which move you’re about to make before you let go.",
	readingHint: "Follow the title as it lifts, pause to preview the parent, then drop to see the task beside its new siblings. Esc cancels a drag. ⌘Z undoes a drop.",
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
