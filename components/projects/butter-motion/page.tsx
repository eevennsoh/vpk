"use client";

import { useInstantLayoutTransition } from "motion/react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { Gallery } from "@/components/blocks/gallery";
import type { ProjectButterSessionItem } from "@/components/blocks/jira-work-item/project-butter/data";
import { nextProjectButterDevelopmentPhase } from "@/components/blocks/jira-work-item/project-butter/development-journey-model";
import { RetainedView } from "@/components/projects/shared/components/mount-on-first-use";
import { ButterGalleryPlaceholder } from "@/components/projects/shared/components/butter-gallery-placeholder";

import { ButterScriptedCreationProvider } from "./components/butter-scripted-creation";

import { MERCHANT_PROGRESS_DELAY_MS } from "@/components/blocks/jira-work-item/project-butter/merchant-journey-activity";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { token } from "@/lib/tokens";
import { cn } from "@/lib/utils";
import { ButterAiSuggestionsControls, ButterAiSuggestionsGallery, type ButterAiSuggestionsView } from "./components/butter-ai-suggestions-gallery";
import { ButterBoardCardControls, type ButterBoardCardState } from "./components/butter-board-card-controls";
import type { ButterPullRequestStatus } from "./components/butter-gallery-pull-request";
import { MerchantJourneyCompactControls, MerchantJourneyControls } from "./components/merchant-journey-controls";
import { BUTTER_DEFAULT_REPORTER } from "./data/current-user";
import { BUTTER_GALLERY_ITEMS } from "./data/gallery-items";
import { BUTTER_WORK_ITEM_SESSIONS } from "./data/gallery-work-item-sessions";
import { type MerchantJourneyPhase } from "./data/merchant-journey";

const ButterApp = dynamic(() => import("./components/butter-app"));
const ButterAgentSelectorGallery = dynamic(() => import("./components/butter-agent-selector-gallery").then((module) => module.ButterAgentSelectorGallery));
const ButterGalleryWorkItem = dynamic(() => import("./components/butter-gallery-work-item").then((module) => module.ButterGalleryWorkItem));
const ButterGalleryPullRequest = dynamic(() => import("./components/butter-gallery-pull-request"));
const ProjectButterDevelopmentGallery = dynamic(() => import("@/components/blocks/jira-work-item/project-butter/project-butter-development-journey").then((module) => module.ProjectButterDevelopmentGallery));
const ButterGalleryAgentSessions = dynamic(() => import("./components/butter-gallery-showcases").then((module) => module.ButterGalleryAgentSessions));
const ButterGalleryBoardCard = dynamic(() => import("./components/butter-gallery-showcases").then((module) => module.ButterGalleryBoardCard));
const ButterSessionPermissionControls = dynamic(() => import("./components/butter-gallery-showcases").then((module) => module.ButterSessionPermissionControls));

export default function ButterPage(): React.ReactElement {
	return <ButterScriptedCreationProvider><ButterPageContent /></ButterScriptedCreationProvider>;
}

function ButterPageContent(): React.ReactElement {
	const [selectedId, setSelectedId] = useState("drag-n-drop");
	const startGalleryLayoutTransition = useInstantLayoutTransition();
	const selectGalleryItem = (id: string) => startGalleryLayoutTransition(() => flushSync(() => setSelectedId(id)));
	const [journeyResetKey, setJourneyResetKey] = useState(0);
	const [collapsedBoardColumns, setCollapsedBoardColumns] = useState<ReadonlySet<string>>(() => new Set());
	const [agentSelectorResetKey, setAgentSelectorResetKey] = useState(0);
	const [agentSessionsResetKey, setAgentSessionsResetKey] = useState(0);
	const [boardCardResetKey, setBoardCardResetKey] = useState(0);
	const [boardCardState, setBoardCardState] = useState<ButterBoardCardState>("default");
	const [galleryOpen, setGalleryOpen] = useState(true);
	const galleryOpenRef = useRef(galleryOpen);
	const galleryBeforeCreateRef = useRef<boolean | null>(null);
	useEffect(() => { galleryOpenRef.current = galleryOpen; }, [galleryOpen]);
	const handleBoardCreateActiveChange = useCallback((active: boolean) => {
		if (active) {
			galleryBeforeCreateRef.current = galleryOpenRef.current;
			setGalleryOpen(false);
		} else if (galleryBeforeCreateRef.current !== null) {
			setGalleryOpen(galleryBeforeCreateRef.current);
			galleryBeforeCreateRef.current = null;
		}
	}, []);
	const [pullRequestResetKey, setPullRequestResetKey] = useState(0);
	const [developmentResetKey, setDevelopmentResetKey] = useState(0);
	const [workItemResetKey, setWorkItemResetKey] = useState(0);
	const [suggestionsResetKey, setSuggestionsResetKey] = useState(0);
	const [suggestionsView, setSuggestionsView] = useState<ButterAiSuggestionsView>("global");
	const [pullRequestStatus, setPullRequestStatus] = useState<ButterPullRequestStatus>("open");
	const dragDropActive = selectedId === "drag-n-drop";
	const suggestionsActive = selectedId === "ai-suggestions";
	const standaloneView = dragDropActive ? "drag-drop" : selectedId === "list" ? "list" : undefined;
	const [phase, setPhase] = useState<MerchantJourneyPhase>("invoke");
	const [activeStep, setActiveStep] = useState(0);
	const [journeySession, setJourneySession] = useState<ProjectButterSessionItem>();
	const [jumpRevision, setJumpRevision] = useState(0);
	const [pullRequestVisible, setPullRequestVisible] = useState(false);
	const [checksStarted, setChecksStarted] = useState(false);
	const journeyRef = useRef<{ selectStep: (step: number) => void; cancelReplay: () => void }>(null); const resetStep = useRef(0);
	const pendingJourneyStep = useRef<number | null>(null);
	const setJourneyHandle = useCallback((handle: typeof journeyRef.current) => {
		journeyRef.current = handle;
		if (!handle || pendingJourneyStep.current === null) return;
		window.requestAnimationFrame(() => {
			if (journeyRef.current !== handle || pendingJourneyStep.current === null) return;
			const step = pendingJourneyStep.current;
			pendingJourneyStep.current = null;
			handle.selectStep(step);
		});
	}, []);
	const [autoFixEnabled, setAutoFixEnabled] = useState(true);
	const [autoMergeEnabled, setAutoMergeEnabled] = useState(true);
	useEffect(() => {
		if (phase !== "starting" || journeySession?.invokedAtMs == null) return;
		const remaining = Math.max(0, journeySession.invokedAtMs + MERCHANT_PROGRESS_DELAY_MS - Date.now());
		const timer = window.setTimeout(() => setPhase("working"), remaining);
		return () => window.clearTimeout(timer);
	}, [journeySession?.invokedAtMs, phase]);
	useEffect(() => {
		if (!dragDropActive || !checksStarted) return;
		const next = phase === "pr" ? "failed" : phase === "invoke" || phase === "starting" || phase === "working" ? null : nextProjectButterDevelopmentPhase(phase, autoFixEnabled, autoMergeEnabled);
		if (!next) return;
		const timeout = window.setTimeout(() => setPhase(next), 5000);
		return () => window.clearTimeout(timeout);
	}, [autoFixEnabled, autoMergeEnabled, checksStarted, dragDropActive, jumpRevision, phase]);
	useEffect(() => {
		if (!dragDropActive || phase !== "pr") return;
		const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500;
		const timer = window.setTimeout(() => setPullRequestVisible(true), delay);
		return () => window.clearTimeout(timer);
	}, [dragDropActive, jumpRevision, phase]);
	const selectStep = useCallback((step: number) => {
		const phases = ["invoke", "working", "pr", "failed", "merged"] as const;
		const next = phases[step];
		if (!next) return;
		if (journeyRef.current) {
			pendingJourneyStep.current = null;
			journeyRef.current.selectStep(step);
		} else pendingJourneyStep.current = step;
		setChecksStarted(false);
		if (step === 2) setPullRequestVisible(false);
		setActiveStep(step);
		setPhase(next);
		if (step >= 1) setJourneySession((session) => session ?? {
			id: "PAY-999:merchant-journey", title: "Improve merchant onboarding", state: "running", host: "cloud", timeLabel: "Just now", message: "Working on the merchant onboarding quickstart.",
			agent: { id: "claude-code", kind: "agent", name: "Claude", brandName: "claude" },
			invokedBy: { name: BUTTER_DEFAULT_REPORTER.name, avatarSrc: BUTTER_DEFAULT_REPORTER.avatarUrl },
		});
		setJumpRevision((current) => current + 1);
	}, []);
	const reset = useCallback(() => { resetStep.current = activeStep; pendingJourneyStep.current = null; journeyRef.current?.cancelReplay(); setPhase("invoke"); setActiveStep(0); setJourneySession(undefined); setJumpRevision(0); setAutoFixEnabled(true); setAutoMergeEnabled(true); setPullRequestVisible(false); setChecksStarted(false); setJourneyResetKey((current) => current + 1); }, [activeStep]); /* Reset remounts the journey, then replays the step that was showing. */ useEffect(() => { const step = resetStep.current; resetStep.current = 0; if (!journeyResetKey || step === 0) return; const frame = window.requestAnimationFrame(() => selectStep(step)); /* Outside the commit, so the step jump may flushSync. */ return () => window.cancelAnimationFrame(frame); }, [journeyResetKey, selectStep]);
	const controls = { onSelectStep: selectStep, activeStep };
	const galleryControls = selectedId === "pull-request"
		? <ToggleGroup aria-label="Pull request status" onValueChange={(values) => { if (values[0] === "open" || values[0] === "merged" || values[0] === "multiple") setPullRequestStatus(values[0]); }} size="sm" value={[pullRequestStatus]} variant="outline">
			<ToggleGroupItem value="open">Open PR</ToggleGroupItem>
			<ToggleGroupItem value="merged">Merged PR</ToggleGroupItem>
			<ToggleGroupItem value="multiple">Multiple PRs</ToggleGroupItem>
		</ToggleGroup>
		: selectedId === "agent-sessions" ? <ButterSessionPermissionControls availablePermissions={["mine"]} permission="mine" />
		: selectedId === "board-card" ? <ButterBoardCardControls value={boardCardState} onChange={setBoardCardState} />
		: suggestionsActive ? <ButterAiSuggestionsControls onViewChange={setSuggestionsView} view={suggestionsView} /> : null;
	return (
		<div className="relative h-dvh w-full overflow-hidden bg-surface">
			<Gallery
				className={cn("pointer-events-none relative z-50 [&>div:first-child]:pointer-events-auto", suggestionsActive || selectedId === "pull-request" || selectedId === "work-item" || selectedId === "agent-sessions" || selectedId === "board-card" ? "[&_[aria-label='Gallery_items']]:pointer-events-none [&_[aria-label='Gallery_items']>div]:pointer-events-auto" : "[&_[aria-label='Gallery_items']]:pointer-events-auto", galleryControls && "[&>div:first-child_h2]:min-w-0 [&>div:first-child_h2]:max-w-full")}
				items={BUTTER_GALLERY_ITEMS}
				selectedColor={token("color.text")}
				selectedId={selectedId}
				open={galleryOpen}
				onOpenChange={setGalleryOpen}
				onSelectedChange={selectGalleryItem}
				title="Project Butter Motion"
				showTopBarBorder
				stagePosition="center"
				onReset={(item) => { if (item.id === "drag-n-drop" || item.id === "list") { setCollapsedBoardColumns(new Set()); reset(); } else if (item.id === "agent-selector") { setAgentSelectorResetKey((current) => current + 1); } else if (item.id === "agent-sessions") { setAgentSessionsResetKey((current) => current + 1); } else if (item.id === "board-card") { setBoardCardResetKey((current) => current + 1); } else if (item.id === "work-item") { setWorkItemResetKey((current) => current + 1); } else if (item.id === "ai-suggestions") { setSuggestionsResetKey((current) => current + 1); } else if (item.id === "pull-request") { setPullRequestResetKey((current) => current + 1); } else if (item.id === "development-panel") { setDevelopmentResetKey((current) => current + 1); } }}
				topBarCenter={galleryControls}
				topBarCenterCompact={galleryControls}
				renderSelectedItem={(item) => item.id === "development-panel" ? (
					<div className="pointer-events-auto h-64 w-full max-w-sm shrink-0">
						<ProjectButterDevelopmentGallery author={{ ...BUTTER_DEFAULT_REPORTER, assistedBy: { name: "Claude", brandName: "claude" } }} key={developmentResetKey} />
					</div>
				) : item.id === "drag-n-drop" || item.id === "list" || item.id === "agent-selector" || item.id === "agent-sessions" || item.id === "board-card" || item.id === "work-item" || item.id === "ai-suggestions" || item.id === "pull-request" ? null : (
					<ButterGalleryPlaceholder title={item.title} />
				)}
			/>
			<RetainedView active={selectedId === "agent-selector"} retain>
				<div className="pointer-events-none absolute inset-x-0 top-12 bottom-0 flex justify-center overflow-y-auto px-4 pt-4 pb-56">
					<div key={agentSelectorResetKey} className="my-auto flex w-full justify-center">
						<h1 className="sr-only">Agent selector</h1>
						<h2 className="sr-only">Agents</h2>
						<ButterAgentSelectorGallery cloudOnly />
					</div>
				</div>
			</RetainedView>
			<RetainedView active={selectedId === "agent-sessions"} retain>
				<ButterGalleryAgentSessions key={agentSessionsResetKey} active={selectedId === "agent-sessions"} />
			</RetainedView>
			<RetainedView active={selectedId === "board-card"} retain>
				<ButterGalleryBoardCard key={boardCardResetKey} galleryOpen={galleryOpen} state={boardCardState} />
			</RetainedView>
			<RetainedView active={selectedId === "work-item"} retain>
				<ButterGalleryWorkItem key={workItemResetKey} initialSessions={BUTTER_WORK_ITEM_SESSIONS} open={selectedId === "work-item"} onClose={() => selectGalleryItem("drag-n-drop")} />
			</RetainedView>
			<RetainedView active={suggestionsActive} retain>
				<ButterAiSuggestionsGallery key={suggestionsResetKey} onClose={() => selectGalleryItem("drag-n-drop")} open={suggestionsActive} view={suggestionsView} />
			</RetainedView>
			<RetainedView active={selectedId === "pull-request"} retain>
				<div key={pullRequestResetKey} className="absolute inset-x-0 top-12 bottom-0 transform-gpu overflow-hidden">
					<ButterGalleryPullRequest status={pullRequestStatus} />
				</div>
			</RetainedView>
			<RetainedView active={Boolean(standaloneView)} retain>
				<div key={journeyResetKey} className={cn("absolute inset-x-0 top-12 bottom-0 transform-gpu overflow-hidden", dragDropActive ? "pt-4" : null)}>
					<ButterApp ref={setJourneyHandle} onBoardCreateActiveChange={handleBoardCreateActiveChange} standaloneView={standaloneView} collapsedColumns={collapsedBoardColumns} onCollapsedColumnsChange={setCollapsedBoardColumns} phase={phase} pullRequestVisible={pullRequestVisible} setPhase={setPhase} onStartChecks={() => setChecksStarted(true)} journeySession={journeySession} setJourneySession={setJourneySession} journeyControls={<div data-merchant-journey-controls><div className="hidden lg:block"><MerchantJourneyControls {...controls} /></div><div className="lg:hidden"><MerchantJourneyCompactControls {...controls} /></div></div>} autoFixEnabled={autoFixEnabled} setAutoFixEnabled={setAutoFixEnabled} autoMergeEnabled={autoMergeEnabled} setAutoMergeEnabled={setAutoMergeEnabled} />
				</div>
			</RetainedView>
		</div>
	);
}
