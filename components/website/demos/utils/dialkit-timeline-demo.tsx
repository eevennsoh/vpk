"use client";

import { DialTimeline, useDialKit, useDialTimeline, type DialConfig, type TimelineConfig } from "dialkit";
import { useEffect, useEffectEvent } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StockDialKit } from "@/components/utils/stock-dialkit";
import { useMediaQuery } from "@/hooks/use-media-query";
import { motionDuration, motionEase } from "@/lib/motion";

const entranceEase: [...typeof motionEase.inOut] = [...motionEase.inOut];
const contentEase: [...typeof motionEase.outPractical] = [...motionEase.outPractical];

const CARD_ENTRANCE_CONFIG = {
	duration: 1.2,
	Card: {
		at: 0,
		duration: motionDuration.slowest,
		from: { opacity: 0, y: 32 },
		to: { opacity: 1, y: 0 },
		transition: { type: "easing", duration: motionDuration.slowest, ease: entranceEase },
	},
	Title: {
		at: motionDuration.normal,
		duration: motionDuration.slower,
		from: { opacity: 0, y: 12 },
		to: { opacity: 1, y: 0 },
		transition: { type: "easing", duration: motionDuration.slower, ease: contentEase },
	},
	Details: {
		at: motionDuration.normal * 2,
		duration: motionDuration.slower,
		from: { opacity: 0, y: 8 },
		to: { opacity: 1, y: 0 },
		transition: { type: "easing", duration: motionDuration.slower, ease: contentEase },
	},
} satisfies TimelineConfig;

const PREVIEW_DIALS = { scale: [1, 0.75, 1.25, 0.01] } satisfies DialConfig;

export default function DialKitTimelineDemo() {
	const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");
	const { scale } = useDialKit("Card preview", PREVIEW_DIALS);
	const timeline = useDialTimeline("Card entrance", CARD_ENTRANCE_CONFIG, { autoplay: false });
	const initializePreview = useEffectEvent(() => timeline.seek(timeline.duration));
	useEffect(() => {
		initializePreview();
	}, []);

	const card = reducedMotion ? timeline.Card.to : timeline.Card.current;
	const title = reducedMotion ? timeline.Title.to : timeline.Title.current;
	const details = reducedMotion ? timeline.Details.to : timeline.Details.current;

	return (
		<div className="mx-auto flex min-h-80 w-full max-w-5xl items-center justify-center p-8" role="group" aria-label="Card entrance preview">
			<Card
				className="w-80 max-w-full"
				data-timeline-preview="card"
				style={{ opacity: card.opacity, transform: `translateY(${card.y}px)`, scale }}
			>
				<CardHeader style={{ opacity: title.opacity, transform: `translateY(${title.y}px)` }} data-timeline-preview="title">
					<CardDescription>Venn Prototype Kit</CardDescription>
					<CardTitle>Make the next move</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4" style={{ opacity: details.opacity, transform: `translateY(${details.y}px)` }} data-timeline-preview="details">
					<p className="text-sm text-text-subtle">Bring your team&apos;s ideas into focus, one detail at a time.</p>
					<div className="flex items-center justify-between border-t border-border pt-4 text-xs text-text-subtle">
						<span>Card · Title · Details</span>
						<span>Ready to explore</span>
					</div>
				</CardContent>
			</Card>
			<StockDialKit />
			<DialTimeline theme="system" productionEnabled />
		</div>
	);
}
