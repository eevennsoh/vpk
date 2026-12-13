"use client";

import { motion } from "motion/react";
import { GreetingPromptRow } from "@/components/projects/shared/components/greeting-prompt-row";
import { RichTextMentionVisualMark } from "@/components/ui-custom/rich-text-editor/menus";
import { Kbd } from "@/components/ui/kbd";
import type { DirectoryAutocompleteState } from "@/lib/directory-autocomplete";
import { motionEase } from "@/lib/motion";
import { cn } from "@/lib/utils";

function RovoAppDirectoryAutocompleteShortcut({
	index,
}: Readonly<{
	index: number;
}>) {
	return (
		<Kbd className="h-5 min-w-7 rounded-sm bg-bg-neutral px-1.5 text-[11px] text-text-subtle">
			⌘{index + 1}
		</Kbd>
	);
}

export function RovoAppDirectoryAutocompleteRows({
	className,
	shouldReduceMotion,
	state,
	useWideLayout,
	onSelect,
}: Readonly<{
	className?: string;
	shouldReduceMotion: boolean;
	state: DirectoryAutocompleteState;
	useWideLayout: boolean;
	onSelect?: (index: number) => void;
}>) {
	if (state.matches.length === 0) {
		return null;
	}

	return (
		<motion.div
			animate={{ opacity: 1, y: 0 }}
			className={cn("w-full", className)}
			initial={shouldReduceMotion ? false : { opacity: 0, y: -4 }}
			transition={{ duration: 0.18, ease: motionEase.out }}
			style={{ willChange: "transform, opacity" }}
		>
			<div className={cn("grid gap-1", useWideLayout ? "grid-cols-2 gap-x-6" : "grid-cols-1")}>
				{state.matches.map((match, index) => (
					<GreetingPromptRow
						description={match.mention.description}
						key={match.mention.id}
						label={match.mention.label}
						onClick={() => onSelect?.(index)}
						shortcut={<RovoAppDirectoryAutocompleteShortcut index={index} />}
						visual={
							match.mention.visual ? (
								<RichTextMentionVisualMark
									category={match.mention.category}
									label={match.mention.label}
									size="menu"
									visual={match.mention.visual}
								/>
							) : undefined
						}
					/>
				))}
			</div>
		</motion.div>
	);
}
