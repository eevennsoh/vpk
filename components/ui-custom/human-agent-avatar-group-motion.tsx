"use client";

import { Component, useRef, type CSSProperties, type ReactNode } from "react";
import {
	animate as animateMotion,
	motion,
	useInView,
	useMotionValue,
	useTransform,
	type MotionValue,
} from "motion/react";

import { AvatarGroup, type AvatarGroupProps } from "@/components/ui/avatar";
import type { HumanAgentAvatarMotionProps } from "@/components/ui-custom/human-agent-avatar-motion";
import { resolveHumanAgentAvatarMotion } from "@/components/ui-custom/human-agent-avatar-motion-config";
import { useHumanAgentAvatarGroupCycle } from "@/components/ui-custom/use-human-agent-avatar-group-cycle";

const PX_TO_GROUP_SIZE: Record<number, NonNullable<AvatarGroupProps["size"]>> = {
	12: "xxs",
	16: "xs",
	24: "sm",
};

type Role = "agent" | "human";
type Box = Readonly<{ x: number; y: number; width: number; height: number }>;

/** Where each avatar is on screen right now, in-flight morph and ancestor transforms included. */
function boxesIn(root: HTMLElement): Map<Role, Box> {
	const boxes = new Map<Role, Box>();
	for (const node of root.querySelectorAll<HTMLElement>("[data-avatar-role]")) {
		const rect = node.getBoundingClientRect();
		boxes.set(node.dataset.avatarRole as Role, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
	}
	return boxes;
}

type MorphProps = Readonly<{
	root: React.RefObject<HTMLSpanElement | null>;
	grouped: boolean;
	durationS: number;
	ease: readonly number[];
	cutoutProgress: MotionValue<number>;
	children: ReactNode;
}>;

/**
 * Morphs between the compact pair (agent with the human as a corner dot) and the
 * horizontal group by swapping the layout once, then animating each avatar from
 * where it was on screen the instant before the swap (`getSnapshotBeforeUpdate`
 * has no hook equivalent). That snapshot already includes scrolling, a parent's
 * nudge or zoom, and a morph still in flight, so nothing jumps. The offset is a
 * plain `transform` Motion hands to the compositor, so the morph keeps playing
 * through a busy main thread (an expanding thread) instead of freezing and
 * snapping to the end, and there is never a second, fading copy on screen.
 */
class GroupMorph extends Component<MorphProps> {
	private running: { stop: () => void }[] = [];

	override getSnapshotBeforeUpdate(previous: MorphProps): Map<Role, Box> | null {
		const root = this.props.root.current;
		return previous.grouped !== this.props.grouped && root ? boxesIn(root) : null;
	}

	override componentDidUpdate(_previous: MorphProps, _state: unknown, from: Map<Role, Box> | null) {
		const { root, grouped, durationS, ease, cutoutProgress } = this.props;
		const element = root.current;
		if (!from || !element) return;
		this.stop();
		if (durationS === 0) {
			cutoutProgress.set(1);
			return;
		}
		const to = boxesIn(element);
		const options = { duration: durationS, ease: [...ease] as [number, number, number, number] };
		for (const node of element.querySelectorAll<HTMLElement>("[data-avatar-role]")) {
			const role = node.dataset.avatarRole as Role;
			const start = from.get(role);
			const end = to.get(role);
			if (!start || !end || !end.width || !end.height || !start.width || !start.height) continue;
			const offset = `translate(${start.x - end.x}px, ${start.y - end.y}px) scale(${start.width / end.width}, ${start.height / end.height})`;
			// Pin the start before paint (Motion resolves keyframes a frame later), and keep the same function list at
			// both ends so it interpolates; Motion reads a bare "none" as scale(0). Cleared once settled.
			node.style.transform = offset;
			const control = animateMotion(node, { transform: [offset, "translate(0px, 0px) scale(1, 1)"] }, options);
			void control.then(() => { node.style.transform = ""; });
			this.running.push(control);
		}
		// The corner dot's cutout opens as the dot arrives, rather than notching the agent before it gets there.
		cutoutProgress.set(grouped ? 1 : 0);
		if (!grouped) this.running.push(animateMotion(cutoutProgress, 1, options));
	}

	override componentWillUnmount() {
		this.stop();
	}

	private stop() {
		for (const control of this.running) control.stop();
		this.running = [];
	}

	override render() {
		return this.props.children;
	}
}

function GroupComposition({
	grouped,
	agent,
	human,
	agentFirst,
	agentSize,
	humanSize,
	cutout,
	cutoutAt,
	cutoutProgress,
	positions,
	label,
	groupSizePx,
}: Readonly<
	Pick<
		HumanAgentAvatarMotionProps,
		"agent" | "human" | "agentFirst" | "agentSize" | "humanSize" | "cutout" | "cutoutAt" | "label" | "positions"
	> & { grouped: boolean; groupSizePx?: 12 | 16 | 24; cutoutProgress: MotionValue<number> }
>) {
	const groupSize = groupSizePx ?? Math.min(agentSize, humanSize);
	const animatedCutout = useTransform(cutoutProgress, (progress) => (cutoutAt ? cutoutAt(progress) : cutout).maskImage as string);
	const backCutout: CSSProperties | Record<string, MotionValue<string>> = cutoutAt ? { maskImage: animatedCutout, WebkitMaskImage: animatedCutout } : cutout;
	const slot = (role: Role, content: React.ReactNode, cut: boolean) => (
		<motion.span
			aria-hidden="true"
			className={grouped ? undefined : "absolute"}
			data-avatar-role={role}
			key={role}
			style={{ transformOrigin: "0 0", ...(grouped ? undefined : positions[role]), ...(!grouped && cut ? backCutout : undefined) }}
		>
			{content}
		</motion.span>
	);
	const humanAvatar = slot("human", human(grouped ? groupSize : undefined), !agentFirst);
	const agentAvatar = slot("agent", agent(grouped ? groupSize : undefined), agentFirst);
	const avatars = agentFirst ? [agentAvatar, humanAvatar] : [humanAvatar, agentAvatar];
	return (
		<span className="absolute inset-0 flex items-center justify-center">
			{grouped ? (
				<AvatarGroup label={label} size={PX_TO_GROUP_SIZE[groupSize]}>
					{avatars}
				</AvatarGroup>
			) : (
				avatars
			)}
		</span>
	);
}

export function HumanAgentAvatarGroupMotion({
	options,
	className,
	label,
	animate = true,
	composition,
	onAnimationComplete,
	...props
}: HumanAgentAvatarMotionProps) {
	const ref = useRef<HTMLSpanElement>(null);
	const inView = useInView(ref);
	const config = resolveHumanAgentAvatarMotion(options);
	const active = !config.pauseWhenOffscreen || inView;
	const cycled = useHumanAgentAvatarGroupCycle(
		config,
		active && animate,
		composition === undefined ? undefined : composition === "horizontal-group",
		onAnimationComplete,
	);
	const grouped = animate ? cycled : composition === "horizontal-group";
	const cutoutProgress = useMotionValue(1);

	return (
		<span
			aria-label={grouped ? undefined : label}
			className={className}
			data-slot="human-agent-avatar"
			data-animated={animate ? "true" : "false"}
			data-animation-variant="horizontal-group"
			data-composition={grouped ? "group" : "compact"}
			ref={ref}
			role={grouped ? undefined : "img"}
		>
			<GroupMorph cutoutProgress={cutoutProgress} durationS={active && animate ? config.durationMs / 1000 : 0} ease={config.ease} grouped={grouped} root={ref}>
				<GroupComposition {...props} label={label} grouped={grouped} cutoutProgress={cutoutProgress} />
			</GroupMorph>
		</span>
	);
}
