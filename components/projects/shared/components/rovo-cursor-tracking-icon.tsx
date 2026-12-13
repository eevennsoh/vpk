"use client";

import CursorIcon from "@atlaskit/icon-lab/core/cursor";
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useRef } from "react";
import { createLatestAnimationFrame } from "@/lib/latest-animation-frame";

const CURSOR_NATURAL_ANGLE = -135;
const ROTATION_SPRING = { damping: 18, stiffness: 260, mass: 0.35 };

interface RovoCursorTrackingIconProps {
	active: boolean;
	label?: string;
}

export function RovoCursorTrackingIcon({
	active,
	label = "",
}: Readonly<RovoCursorTrackingIconProps>) {
	const iconRef = useRef<HTMLSpanElement | null>(null);
	const prefersReducedMotion = useReducedMotion();
	const rotation = useMotionValue(0);
	const smoothRotation = useSpring(rotation, ROTATION_SPRING);

	useEffect(() => {
		if (!active || prefersReducedMotion) {
			rotation.set(0);
			return;
		}

		const icon = iconRef.current;
		if (!icon) {
			return;
		}

		let centerX = 0;
		let centerY = 0;

		const updateCenter = () => {
			const rect = icon.getBoundingClientRect();
			centerX = rect.left + rect.width / 2;
			centerY = rect.top + rect.height / 2;
		};

		const centerFrame = createLatestAnimationFrame<null>({
			requestFrame: (callback) => window.requestAnimationFrame(callback),
			cancelFrame: (id) => window.cancelAnimationFrame(id),
			onFrame: updateCenter,
		});

		const scheduleUpdateCenter = () => {
			centerFrame.schedule(null);
		};

		const handlePointerMove = (event: PointerEvent) => {
			const angle = Math.atan2(event.clientY - centerY, event.clientX - centerX) * (180 / Math.PI);
			rotation.set(angle - CURSOR_NATURAL_ANGLE);
		};

		updateCenter();
		window.addEventListener("pointermove", handlePointerMove, { passive: true });
		window.addEventListener("resize", scheduleUpdateCenter, { passive: true });
		window.addEventListener("scroll", scheduleUpdateCenter, { capture: true, passive: true });

		return () => {
			centerFrame.dispose();
			window.removeEventListener("pointermove", handlePointerMove);
			window.removeEventListener("resize", scheduleUpdateCenter);
			window.removeEventListener("scroll", scheduleUpdateCenter, { capture: true });
		};
	}, [active, prefersReducedMotion, rotation]);

	return (
		<motion.span
			ref={iconRef}
			data-slot="rovo-cursor-tracking-icon"
			aria-hidden={label ? undefined : true}
			className="inline-flex origin-center"
			style={{
				rotate: smoothRotation,
				willChange: active && !prefersReducedMotion ? "transform" : undefined,
			}}
		>
			<CursorIcon label={label} />
		</motion.span>
	);
}
