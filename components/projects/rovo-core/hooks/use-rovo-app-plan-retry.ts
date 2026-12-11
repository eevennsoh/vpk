"use client";

import { useEffect, useRef } from "react";
import {
	runRovoAppPlanRetryLifecycle,
	type RunRovoAppPlanRetryLifecycleInput,
} from "@/components/projects/rovo-core/lib/rovo-app-plan-retry-lifecycle";

export type UseRovoAppPlanRetryOptions = Omit<
	RunRovoAppPlanRetryLifecycleInput,
	"retriedRequestIdRef"
>;

export function useRovoAppPlanRetry({
	activeThreadIdRef,
	appendLocalUserMessage,
	isStreaming,
	lastUseChatBusyAtRef,
	messages,
	planningSession,
	releaseCompletedUseChatTurnIfNeeded,
	rovoMessagesRef,
	sendMessage,
	setPlanningSession,
	syncAgentModeForDispatch,
	threads,
	useChatStatusRef,
}: UseRovoAppPlanRetryOptions): void {
	const retriedRequestIdRef = useRef<number | null>(null);

	useEffect(() => {
		void runRovoAppPlanRetryLifecycle({
			activeThreadIdRef,
			appendLocalUserMessage,
			isStreaming,
			lastUseChatBusyAtRef,
			messages,
			planningSession,
			releaseCompletedUseChatTurnIfNeeded,
			retriedRequestIdRef,
			rovoMessagesRef,
			sendMessage,
			setPlanningSession,
			syncAgentModeForDispatch,
			threads,
			useChatStatusRef,
		});
	// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		isStreaming,
		messages,
		planningSession,
		syncAgentModeForDispatch,
		threads,
	]);
}
