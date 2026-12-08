"use client";

import { useEffect, useRef } from "react";
import { AGENT_BRAND_TINT_FALLBACK, resolveAgentBrandTintColor, resolveAgentTintSeed } from "@/components/blocks/agent-session/agent-brand-tint";
import { createJiraLinkingCardGlow, type JiraCardGlowEffect } from "@/components/blocks/jira-linking/card-glow";
import type { JiraIssueAgentActivity } from "./agent-activity";

const WORKING_PRESETS = new Set([
	"single-agent-working",
	"multiple-agents-working",
	"multiple-agents-working-viewer",
	"mixed-agents-working",
]);

export function useProjectButterPresetGlow(state: string | undefined, agent: JiraIssueAgentActivity | undefined) {
	const cardRef = useRef<HTMLDivElement>(null);
	const previousState = useRef<string | undefined>(undefined);
	const color = resolveAgentBrandTintColor(resolveAgentTintSeed({
		avatarSrc: agent?.avatarSrc,
		brandName: agent?.agentBrandName,
		id: agent?.id,
		name: agent?.name,
		vpkLogo: agent?.agentVpkLogo,
	})) ?? AGENT_BRAND_TINT_FALLBACK;

	useEffect(() => {
		if (previousState.current === state) return;
		previousState.current = state;
		if (!state || !WORKING_PRESETS.has(state) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

		let effects: JiraCardGlowEffect[] = [];
		let started = false;
		const frame = requestAnimationFrame(() => {
			started = true;
			const haloRoot = cardRef.current?.querySelector('[data-slot="jira-issue-surface"]');
			if (!haloRoot) return;
			effects = createJiraLinkingCardGlow({
				haloRoot,
				backdropRoot: cardRef.current?.querySelector('[data-slot="jira-issue-agent-backdrop"]') ?? null,
				color,
			});
			for (const effect of effects) effect.animation.onfinish = effect.restore;
		});
		return () => {
			cancelAnimationFrame(frame);
			if (!started) previousState.current = undefined;
			for (const effect of effects) {
				effect.animation.onfinish = null;
				effect.animation.cancel();
				effect.restore();
			}
		};
	}, [color, state]);

	return cardRef;
}
