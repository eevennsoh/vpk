"use client";

import { useEffect, useState } from "react";
import { getDefaultThinkingLabel } from "@/lib/reasoning-labels";

export const THINKING_FALLBACK_LABEL = getDefaultThinkingLabel();
export const THINKING_FALLBACK_TIMEOUT_MS = 5_000;

interface UseDynamicThinkingLabelOptions {
	baseLabel: string;
	isStreaming: boolean;
	updateSignal: string;
	fallbackLabel?: string;
	staleAfterMs?: number;
}

export function useDynamicThinkingLabel({
	baseLabel,
	isStreaming,
	updateSignal,
	fallbackLabel = THINKING_FALLBACK_LABEL,
	staleAfterMs = THINKING_FALLBACK_TIMEOUT_MS,
}: Readonly<UseDynamicThinkingLabelOptions>): {
	label: string;
	isFallbackActive: boolean;
} {
	const [state, setState] = useState<{
		signal: string | null;
		fallback: boolean;
	}>({
		signal: null,
		fallback: false,
	});

	useEffect(() => {
		if (!isStreaming) {
			return;
		}

		const activateFallbackTimer = setTimeout(() => {
			setState({ signal: updateSignal, fallback: true });
		}, staleAfterMs);
		return () => {
			clearTimeout(activateFallbackTimer);
		};
	}, [isStreaming, staleAfterMs, updateSignal]);

	const isFallbackActive =
		isStreaming && state.signal === updateSignal && state.fallback;

	return {
		label: isFallbackActive ? fallbackLabel : baseLabel,
		isFallbackActive,
	};
}
