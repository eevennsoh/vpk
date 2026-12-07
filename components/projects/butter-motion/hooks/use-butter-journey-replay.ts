"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";

import type { JiraKanbanColumnData } from "@/components/blocks/jira-kanban";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { applyMerchantJourneyToBoard, type MerchantJourneyPhase } from "@/components/projects/butter-motion/data/merchant-journey";
import { BUTTER_SUGGESTION_DEMO_KEY, toButterAgentActivityFromSession } from "@/components/projects/butter-motion/data/presentation-board";

// Done replays from In progress, Working: a merged PR moves the card straight to Done, Complete.
type Replay = Readonly<{ id: number; source: "invoke" | "passed"; target: "working" | "merged" }>;
type BoardUpdate = (columns: readonly JiraKanbanColumnData[]) => JiraKanbanColumnData[];

export function useButterJourneyReplay({ boardColumns, journeySession, phase, queueUpdate, setBoardColumns, wacContent }: Readonly<{
	boardColumns: readonly JiraKanbanColumnData[];
	journeySession?: ProjectButterSessionItem;
	phase: MerchantJourneyPhase;
	queueUpdate: (issueKey: string, update: BoardUpdate, onApplied?: () => void, animation?: "fade", feedback?: "trace") => void;
	setBoardColumns: Dispatch<SetStateAction<JiraKanbanColumnData[]>>;
	wacContent: boolean;
}>) {
	const [replay, setReplay] = useState<Replay | null>(null);
	// A merge reached without the Done step (Fix PR auto-merging) lands in Done in place, so no board flight plays behind the open work item.
	const boardPhase = phase;
	const sequence = useRef(0);
	const started = useRef(0);
	const start = useCallback((step: number) => {
		if (wacContent || (step !== 1 && step !== 4) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
			sequence.current += 1;
			setReplay(null);
			return;
		}
		const next: Replay = { id: ++sequence.current, source: step === 1 ? "invoke" : "passed", target: step === 1 ? "working" : "merged" };
		const session = journeySession ? toButterAgentActivityFromSession(journeySession) : "PAY-999:merchant-journey";
		setReplay(next);
		setBoardColumns((columns) => applyMerchantJourneyToBoard(columns, next.source, session));
	}, [journeySession, setBoardColumns, wacContent]);
	const cancel = useCallback(() => { sequence.current += 1; setReplay(null); }, []);
	useEffect(() => {
		if (!replay || boardPhase !== replay.target || started.current === replay.id) return;
		const sourceColumn = replay.source === "invoke" ? "To do" : "In progress";
		if (!boardColumns.some((column) => column.title === sourceColumn && column.cards.some((card) => card.code === BUTTER_SUGGESTION_DEMO_KEY))) return;
		started.current = replay.id;
		document.querySelector<HTMLElement>(`[data-butter-board-surface] [data-issue-key="${BUTTER_SUGGESTION_DEMO_KEY}"][data-board-column-title="${sourceColumn}"]`)?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" });
		const session = journeySession ? toButterAgentActivityFromSession(journeySession) : "PAY-999:merchant-journey";
		queueUpdate(BUTTER_SUGGESTION_DEMO_KEY, (columns) => applyMerchantJourneyToBoard(columns, replay.target, session, replay.target === "merged"), () => {
			if (sequence.current !== replay.id) return;
			if (replay.target === "merged") setBoardColumns((columns) => applyMerchantJourneyToBoard(columns, "merged", session));
			setReplay((current) => current?.id === replay.id ? null : current);
		}, "fade", "trace");
	}, [boardColumns, boardPhase, journeySession, queueUpdate, replay, setBoardColumns]);
	return { active: replay !== null, boardPhase, start, cancel };
}
