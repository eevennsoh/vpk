"use client";

import { ControlledDialKit } from "@/components/utils/controlled-dialkit";
import { dial } from "@/components/utils/dialkit-controls";

// oxlint-disable react-doctor/exhaustive-deps -- Effects in this file intentionally coordinate refs, external animation loops, timers, subscriptions, or measured DOM state; dependencies are constrained to avoid restarting those bridges.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FileUIPart } from "ai";
import { RovoAppComposer } from "@/components/projects/rovo/components/rovo-app-composer";
import {
	createRealtimeTextMessage,
	updateRealtimeTextMessage,
	upsertRealtimeMessage,
} from "@/components/projects/rovo-core/lib/rovo-app-realtime-message-state";
import {
	useRealtimeVoice,
} from "@/components/projects/rovo/hooks/use-realtime-voice";
import { createId } from "@/lib/utils";
import type { RovoUIMessage } from "@/lib/rovo-ui-messages";
import type { GUIRGBAColor as RGBAColor } from "@/lib/color-values";
import {
	buildOrganicWaveformConfig,
	buildSharedWaveformMotionParams,
} from "./lib/waveform-config";
import {
	SmoothGradientWaveform,
	DEFAULT_WAVEFORM_CONFIG,
	type WaveformConfig,
} from "./smooth-gradient-waveform";

type RealtimeSpeechTranscriptPayload =
	| string
	| {
			delta?: string;
			text?: string;
			transcript?: string;
	  };

type RealtimeAssistantTextPayload =
	| string
	| {
			delta?: string;
			text?: string;
	  };

function resolveRealtimeStatusMessage(input: {
	connectionState: string;
	isReconnecting: boolean;
	statusMessage: string | null;
}): string | null {
	const directStatus =
		typeof input.statusMessage === "string" && input.statusMessage.trim()
			? input.statusMessage.trim()
			: null;
	if (directStatus) {
		return directStatus;
	}

	const connectionState = input.connectionState.trim().toLowerCase();
	if (connectionState === "reconnecting" || input.isReconnecting) {
		return "Reconnecting voice...";
	}

	if (connectionState === "disconnected") {
		return "Voice disconnected";
	}

	return null;
}

function getTranscriptText(
	payload: RealtimeSpeechTranscriptPayload,
): string {
	if (typeof payload === "string") {
		return payload;
	}

	return payload.transcript ?? payload.text ?? payload.delta ?? "";
}

function getAssistantText(
	payload: RealtimeAssistantTextPayload,
): string {
	if (typeof payload === "string") {
		return payload;
	}

	return payload.text ?? payload.delta ?? "";
}


const D = DEFAULT_WAVEFORM_CONFIG;
const TRANSITION_PREVIEW_PHASES = ["appear", "idle", "user", "ai", "disappear"] as const;
type TransitionPreviewPhase = (typeof TRANSITION_PREVIEW_PHASES)[number];
const TRANSITION_PREVIEW_PHASE_DURATIONS: Record<TransitionPreviewPhase, number> = {
	appear: 1400,
	idle: 1700,
	user: 1700,
	ai: 1700,
	disappear: 1400,
};

function cloneColor(color: RGBAColor): RGBAColor {
	return [color[0], color[1], color[2], color[3]];
}

export default function VisualWaveformPage() {
	// GUI state for all waveform config values
	const [timeSpeedIdle, setTimeSpeedIdle] = useState(D.timeSpeedIdle);
	const [timeSpeedActive, setTimeSpeedActive] = useState(D.timeSpeedActive);
	const [motionSpeedIdle, setMotionSpeedIdle] = useState(D.motionSpeedIdle);
	const [motionSpeedUser, setMotionSpeedUser] = useState(D.motionSpeedUser);
	const [motionSpeedAi, setMotionSpeedAi] = useState(D.motionSpeedAi);
	const [idleBaseAmplitude, setIdleBaseAmplitude] = useState(D.idleBaseAmplitude);
	const [idleBaseNoiseAmount, setIdleBaseNoiseAmount] = useState(D.idleBaseNoiseAmount);
	const [idleLiftAmount, setIdleLiftAmount] = useState(D.idleLiftAmount);
	const [idleCenterY, setIdleCenterY] = useState(D.idleCenterY);
	const [idleCenterSignalMul, setIdleCenterSignalMul] = useState(D.idleCenterSignalMul);
	const [idleThicknessSignalMul, setIdleThicknessSignalMul] = useState(D.idleThicknessSignalMul);
	const [idleWarpFreq, setIdleWarpFreq] = useState(D.idleWarpFreq);
	const [idleWarpSpeed, setIdleWarpSpeed] = useState(D.idleWarpSpeed);
	const [idleWarpAmount, setIdleWarpAmount] = useState(D.idleWarpAmount);
	const [idleNoiseGlowFreqX, setIdleNoiseGlowFreqX] = useState(D.idleNoiseGlowFreqX);
	const [idleNoiseGlowFreqY, setIdleNoiseGlowFreqY] = useState(D.idleNoiseGlowFreqY);
	const [idleNoiseGlowSpeed, setIdleNoiseGlowSpeed] = useState(D.idleNoiseGlowSpeed);
	const [idleNoiseGlowAmount, setIdleNoiseGlowAmount] = useState(D.idleNoiseGlowAmount);
	const [warpFreq, setWarpFreq] = useState(D.warpFreq);
	const [warpSpeed, setWarpSpeed] = useState(D.warpSpeed);
	const [warpAmount, setWarpAmount] = useState(D.warpAmount);
	const [noiseGlowFreqX, setNoiseGlowFreqX] = useState(D.noiseGlowFreqX);
	const [noiseGlowFreqY, setNoiseGlowFreqY] = useState(D.noiseGlowFreqY);
	const [noiseGlowSpeed, setNoiseGlowSpeed] = useState(D.noiseGlowSpeed);
	const [noiseGlowAmount, setNoiseGlowAmount] = useState(D.noiseGlowAmount);
	const [thicknessIdle, setThicknessIdle] = useState(D.thicknessIdle);
	const [thicknessActive, setThicknessActive] = useState(D.thicknessActive);
	const [thicknessSignalMul, setThicknessSignalMul] = useState(D.thicknessSignalMul);
	const [signalSmoothRate, setSignalSmoothRate] = useState(D.signalSmoothRate);
	const [signalRiseMul, setSignalRiseMul] = useState(D.signalRiseMul);
	const [signalFallMul, setSignalFallMul] = useState(D.signalFallMul);
	const [signalDecay, setSignalDecay] = useState(D.signalDecay);
	// Idle-specific general params
	const [idleWaveformWidthPercent, setIdleWaveformWidthPercent] = useState(D.waveformWidthPercent);
	const [idleWaveformHeightScale, setIdleWaveformHeightScale] = useState(D.waveformHeightScale);
	const [idleEdgeFadeLeft, setIdleEdgeFadeLeft] = useState(D.edgeFadeLeft);
	const [idleEdgeFadeRight, setIdleEdgeFadeRight] = useState(D.edgeFadeRight);
	const [idleColorLerpRate, setIdleColorLerpRate] = useState(D.colorLerpRate);
	const [idleStateModeLerpRate, setIdleStateModeLerpRate] = useState(D.stateModeLerpRate);
	// Speaking-specific general params
	const [speakingWaveformWidthPercent, setSpeakingWaveformWidthPercent] = useState(D.waveformWidthPercent);
	const [speakingWaveformHeightScale, setSpeakingWaveformHeightScale] = useState(D.waveformHeightScale);
	const [speakingEdgeFadeLeft, setSpeakingEdgeFadeLeft] = useState(D.edgeFadeLeft);
	const [speakingEdgeFadeRight, setSpeakingEdgeFadeRight] = useState(D.edgeFadeRight);
	const [speakingColorLerpRate, setSpeakingColorLerpRate] = useState(D.colorLerpRate);
	const [speakingStateModeLerpRate, setSpeakingStateModeLerpRate] = useState(D.stateModeLerpRate);
	const [organicDriftSpeed, setOrganicDriftSpeed] = useState(0.4);
	const [organicDriftRadius, setOrganicDriftRadius] = useState(0.2);
	const [organicNoiseScale, setOrganicNoiseScale] = useState(2.0);
	const [organicNoiseSpeed, setOrganicNoiseSpeed] = useState(0.3);
	const [organicWaveformWidthPercent, setOrganicWaveformWidthPercent] = useState(D.waveformWidthPercent);
	const [organicWaveformHeightScale, setOrganicWaveformHeightScale] = useState(D.waveformHeightScale);
	const [organicEdgeFadeLeft, setOrganicEdgeFadeLeft] = useState(D.edgeFadeLeft);
	const [organicEdgeFadeRight, setOrganicEdgeFadeRight] = useState(D.edgeFadeRight);
	const [organicThicknessActive, setOrganicThicknessActive] = useState(D.thicknessActive);
	const [organicThicknessSignalMul, setOrganicThicknessSignalMul] = useState(D.thicknessSignalMul);
	const [transitionAppearFadeRate, setTransitionAppearFadeRate] = useState(D.activeFadeRate);
	const [transitionDisappearFadeRate, setTransitionDisappearFadeRate] = useState(D.disappearFadeRate);
	const [idleColor1, setIdleColor1] = useState<RGBAColor>(cloneColor(D.idleColor1));
	const [idleColor2, setIdleColor2] = useState<RGBAColor>(cloneColor(D.idleColor2));
	const [idleColor3, setIdleColor3] = useState<RGBAColor>(cloneColor(D.idleColor3));
	const [idleColor4, setIdleColor4] = useState<RGBAColor>(cloneColor(D.idleColor4));
	const [aiColor1, setAiColor1] = useState<RGBAColor>(cloneColor(D.aiColor1));
	const [aiColor2, setAiColor2] = useState<RGBAColor>(cloneColor(D.aiColor2));
	const [aiColor3, setAiColor3] = useState<RGBAColor>(cloneColor(D.aiColor3));
	const [aiColor4, setAiColor4] = useState<RGBAColor>(cloneColor(D.aiColor4));
	const [userColor1, setUserColor1] = useState<RGBAColor>(cloneColor(D.userColor1));
	const [userColor2, setUserColor2] = useState<RGBAColor>(cloneColor(D.userColor2));
	const [userColor3, setUserColor3] = useState<RGBAColor>(cloneColor(D.userColor3));
	const [userColor4, setUserColor4] = useState<RGBAColor>(cloneColor(D.userColor4));

	// Realtime voice composer state
	const [messages, setMessages] = useState<RovoUIMessage[]>([]);
	const [inputError, setInputError] = useState<string | null>(null);
	const [voiceTranscript, setVoiceTranscript] = useState<string | null>(null);
	const assistantMessageIdRef = useRef<string | null>(null);

	const appendRealtimeMessage = useCallback(
		(
			role: "user" | "assistant",
			content: string,
			options?: {
				messageId?: string;
				state?: "done" | "streaming";
			},
		) => {
			const createdAt = new Date().toISOString();
			const messageId =
				options?.messageId ?? createId("rovo-app-realtime");
			const message = createRealtimeTextMessage({
				id: messageId,
				role,
				content,
				createdAt,
				state: options?.state ?? "done",
				metadata: {
					realtimeMessageId: messageId,
				},
			});

			setMessages((currentMessages) =>
				upsertRealtimeMessage(currentMessages, message),
			);

			return messageId;
		},
		[],
	);

	const updateAssistantMessage = useCallback(
		(
			messageId: string,
			content: string,
			options: { append: boolean; state: "done" | "streaming" },
		) => {
			setMessages((currentMessages) =>
				updateRealtimeTextMessage(currentMessages, messageId, content, {
					append: options.append,
					metadata: { updatedAt: new Date().toISOString() },
					state: options.state,
				}),
			);
		},
		[],
	);

	const resetAssistantMessageState = useCallback(() => {
		assistantMessageIdRef.current = null;
	}, []);

	const realtime = useRealtimeVoice({
		onDelegateToRovo: useCallback(() => {
			setInputError(
				"Rovo delegation is disabled in this standalone demo. Use live chat prompts for the GPT Realtime waveform experience.",
			);
		}, []),
		onSpeechStarted: useCallback(() => {
			setInputError(null);
			resetAssistantMessageState();
			setVoiceTranscript("");
		}, [resetAssistantMessageState]),
		onSpeechTranscriptDelta: useCallback((payload: RealtimeSpeechTranscriptPayload) => {
			const text = getTranscriptText(payload);
			if (!text) {
				return;
			}

			setVoiceTranscript(text);
		}, []),
		onSpeechTranscriptCompleted: useCallback(
			(payload: RealtimeSpeechTranscriptPayload) => {
				const transcript = getTranscriptText(payload).trim();
				if (!transcript) {
					setVoiceTranscript(null);
					return;
				}

				appendRealtimeMessage("user", transcript);
				setVoiceTranscript(null);
			},
			[appendRealtimeMessage],
		),
		onTextResponseStart: useCallback(() => {
			setInputError(null);
			const messageId = appendRealtimeMessage("assistant", "", {
				state: "streaming",
			});
			assistantMessageIdRef.current = messageId;
		}, [appendRealtimeMessage]),
		onAssistantTextDelta: useCallback(
			(payload: RealtimeAssistantTextPayload) => {
				const delta = getAssistantText(payload);
				if (!delta) {
					return;
				}

				const messageId =
					assistantMessageIdRef.current ??
					appendRealtimeMessage("assistant", "", { state: "streaming" });
				assistantMessageIdRef.current = messageId;
				updateAssistantMessage(messageId, delta, {
					append: true,
					state: "streaming",
				});
			},
			[appendRealtimeMessage, updateAssistantMessage],
		),
		onAssistantTextCompleted: useCallback(
			(payload: RealtimeAssistantTextPayload) => {
				const text = getAssistantText(payload).trim();
				if (!text) {
					return;
				}

				const messageId =
					assistantMessageIdRef.current ??
					appendRealtimeMessage("assistant", text);
				assistantMessageIdRef.current = messageId;
				updateAssistantMessage(messageId, text, {
					append: false,
					state: "done",
				});
			},
			[appendRealtimeMessage, updateAssistantMessage],
		),
		chatMessages: messages,
	});

	const realtimeStatusMessage = resolveRealtimeStatusMessage({
		connectionState: realtime.connectionState,
		isReconnecting: realtime.isReconnecting,
		statusMessage: realtime.statusMessage,
	});
	const isRealtimeActive = realtime.voiceState !== "idle";

	const handleToggleRealtimeVoice = useCallback(() => {
		setInputError(null);

		if (realtime.voiceState === "idle") {
			resetAssistantMessageState();
			realtime.connect();
			return;
		}

		const transcriptToPreserve = realtime.currentTranscript.trim();
		resetAssistantMessageState();
		realtime.disconnect();
		if (transcriptToPreserve) {
			setVoiceTranscript(transcriptToPreserve);
		}
	}, [realtime, resetAssistantMessageState]);

	const handleSubmit = useCallback(
		async ({
			text,
		}: {
			files: FileUIPart[];
			text: string;
		}) => {
			const trimmedText = text.trim();
			if (!trimmedText) {
				return;
			}

			setInputError(null);

			if (!isRealtimeActive) {
				setInputError(
					"Start live chat to test the GPT Realtime waveform in this demo.",
				);
				return;
			}

			resetAssistantMessageState();
			appendRealtimeMessage("user", trimmedText);
			await realtime.sendTextInput({ text: trimmedText });
		},
		[appendRealtimeMessage, isRealtimeActive, realtime, resetAssistantMessageState],
	);

	// Synthetic signals for Idle, User, and AI waveforms
	const [idleSignal, setIdleSignal] = useState<number[]>([]);
	const [userSignal, setUserSignal] = useState<number[]>([]);
	const [aiSignal, setAiSignal] = useState<number[]>([]);
	const [transitionPreviewPhaseIndex, setTransitionPreviewPhaseIndex] = useState(0);

	useEffect(() => {
		const interval = setInterval(() => {
			const t = performance.now() * 0.001;
			const idleTime = t * motionSpeedIdle;
			const userTime = t * motionSpeedUser;
			const aiTime = t * motionSpeedAi;

			// Idle uses the same signal-backed preview structure as speaking,
			// but with a softer cadence so it still reads as idle.
			setIdleSignal(
				Array.from({ length: 16 }, (_, i) =>
					Math.max(
						0,
						0.12 +
							0.12 * Math.sin(idleTime * 1.6 + i * 0.45) +
							0.06 * Math.sin(idleTime * 3.8 + i * 0.9),
					),
				),
			);

			// User signal: gentler, speech-like cadence
			setUserSignal(
				Array.from({ length: 16 }, (_, i) =>
					Math.max(
						0,
						0.15 +
							0.2 * Math.sin(userTime * 1.8 + i * 0.5) +
							0.1 * Math.sin(userTime * 4.2 + i * 1.1),
					),
				),
			);

			// AI signal: more energetic, varied
			setAiSignal(
				Array.from({ length: 16 }, (_, i) =>
					Math.max(
						0,
						0.3 +
							0.3 * Math.sin(aiTime * 2 + i * 0.4) +
							0.15 * Math.sin(aiTime * 5.7 + i * 1.3),
					),
				),
			);
		}, 50);

		return () => clearInterval(interval);
	}, [motionSpeedAi, motionSpeedIdle, motionSpeedUser]);

	const transitionPreviewPhase: TransitionPreviewPhase = TRANSITION_PREVIEW_PHASES[transitionPreviewPhaseIndex];

	useEffect(() => {
		const timeout = setTimeout(() => {
			setTransitionPreviewPhaseIndex((currentIndex) =>
				(currentIndex + 1) % TRANSITION_PREVIEW_PHASES.length,
			);
		}, TRANSITION_PREVIEW_PHASE_DURATIONS[transitionPreviewPhase]);

		return () => clearTimeout(timeout);
	}, [transitionPreviewPhase]);

	const sharedMotionParams = buildSharedWaveformMotionParams({
		timeSpeedIdle,
		timeSpeedActive,
		motionSpeedIdle,
		motionSpeedUser,
		motionSpeedAi,
		idleBaseAmplitude,
		idleBaseNoiseAmount,
		idleLiftAmount,
		idleCenterY,
		idleCenterSignalMul,
		idleThicknessSignalMul,
		idleWarpFreq,
		idleWarpSpeed,
		idleWarpAmount,
		idleNoiseGlowFreqX,
		idleNoiseGlowFreqY,
		idleNoiseGlowSpeed,
		idleNoiseGlowAmount,
		warpFreq,
		warpSpeed,
		warpAmount,
		noiseGlowFreqX,
		noiseGlowFreqY,
		noiseGlowSpeed,
		noiseGlowAmount,
		thicknessIdle,
		thicknessActive,
		thicknessSignalMul,
		signalSmoothRate,
		signalRiseMul,
		signalFallMul,
		signalDecay,
		idleColor1,
		idleColor2,
		idleColor3,
		idleColor4,
		aiColor1,
		aiColor2,
		aiColor3,
		aiColor4,
		userColor1,
		userColor2,
		userColor3,
		userColor4,
	});

	const idleWaveformConfig = useMemo<WaveformConfig>(
		() => ({
			...sharedMotionParams,
			colorLerpRate: idleColorLerpRate,
			stateModeLerpRate: idleStateModeLerpRate,
			activeFadeRate: transitionAppearFadeRate,
			disappearFadeRate: transitionDisappearFadeRate,
			waveformWidthPercent: idleWaveformWidthPercent,
			waveformHeightScale: idleWaveformHeightScale,
			edgeFadeLeft: idleEdgeFadeLeft,
			edgeFadeRight: idleEdgeFadeRight,
		}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			timeSpeedIdle, timeSpeedActive,
			motionSpeedIdle, motionSpeedUser, motionSpeedAi,
			idleBaseAmplitude, idleBaseNoiseAmount, idleLiftAmount,
			idleCenterY, idleCenterSignalMul, idleThicknessSignalMul,
			idleWarpFreq, idleWarpSpeed, idleWarpAmount,
			idleNoiseGlowFreqX, idleNoiseGlowFreqY, idleNoiseGlowSpeed, idleNoiseGlowAmount,
			warpFreq, warpSpeed, warpAmount,
			noiseGlowFreqX, noiseGlowFreqY, noiseGlowSpeed, noiseGlowAmount,
			thicknessIdle, thicknessActive, thicknessSignalMul,
			signalSmoothRate, signalRiseMul, signalFallMul, signalDecay,
			idleColorLerpRate, idleStateModeLerpRate, transitionAppearFadeRate, transitionDisappearFadeRate,
			idleWaveformWidthPercent, idleWaveformHeightScale, idleEdgeFadeLeft, idleEdgeFadeRight,
			idleColor1, idleColor2, idleColor3, idleColor4,
			aiColor1, aiColor2, aiColor3, aiColor4,
			userColor1, userColor2, userColor3, userColor4,
		],
	);

	const speakingWaveformConfig = useMemo<WaveformConfig>(
		() => ({
			...sharedMotionParams,
			colorLerpRate: speakingColorLerpRate,
			stateModeLerpRate: speakingStateModeLerpRate,
			activeFadeRate: transitionAppearFadeRate,
			disappearFadeRate: transitionDisappearFadeRate,
			waveformWidthPercent: speakingWaveformWidthPercent,
			waveformHeightScale: speakingWaveformHeightScale,
			edgeFadeLeft: speakingEdgeFadeLeft,
			edgeFadeRight: speakingEdgeFadeRight,
		}),
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[
			timeSpeedIdle, timeSpeedActive,
			motionSpeedIdle, motionSpeedUser, motionSpeedAi,
			idleBaseAmplitude, idleBaseNoiseAmount, idleLiftAmount,
			idleCenterY, idleCenterSignalMul, idleThicknessSignalMul,
			idleWarpFreq, idleWarpSpeed, idleWarpAmount,
			idleNoiseGlowFreqX, idleNoiseGlowFreqY, idleNoiseGlowSpeed, idleNoiseGlowAmount,
			warpFreq, warpSpeed, warpAmount,
			noiseGlowFreqX, noiseGlowFreqY, noiseGlowSpeed, noiseGlowAmount,
			thicknessIdle, thicknessActive, thicknessSignalMul,
			signalSmoothRate, signalRiseMul, signalFallMul, signalDecay,
			speakingColorLerpRate, speakingStateModeLerpRate, transitionAppearFadeRate, transitionDisappearFadeRate,
			speakingWaveformWidthPercent, speakingWaveformHeightScale, speakingEdgeFadeLeft, speakingEdgeFadeRight,
			idleColor1, idleColor2, idleColor3, idleColor4,
			aiColor1, aiColor2, aiColor3, aiColor4,
			userColor1, userColor2, userColor3, userColor4,
		],
	);

	const organicWaveformConfig = buildOrganicWaveformConfig({
		sharedMotionParams,
		colorLerpRate: speakingColorLerpRate,
		stateModeLerpRate: speakingStateModeLerpRate,
		activeFadeRate: transitionAppearFadeRate,
		disappearFadeRate: transitionDisappearFadeRate,
		waveformWidthPercent: organicWaveformWidthPercent,
		waveformHeightScale: organicWaveformHeightScale,
		edgeFadeLeft: organicEdgeFadeLeft,
		edgeFadeRight: organicEdgeFadeRight,
		thicknessActive: organicThicknessActive,
		thicknessSignalMul: organicThicknessSignalMul,
	});


	const transitionPreviewWaveformProps = useMemo(() => {
		if (transitionPreviewPhase === "appear") {
			return {
				active: true,
				config: idleWaveformConfig,
				generationState: "idle" as const,
				label: "Transition Preview · Appear",
				signal: idleSignal,
				voiceState: "idle" as const,
			};
		}

		if (transitionPreviewPhase === "user") {
			return {
				active: true,
				config: speakingWaveformConfig,
				generationState: "idle" as const,
				label: "Transition Preview · User",
				signal: userSignal,
				voiceState: "listening" as const,
			};
		}

		if (transitionPreviewPhase === "ai") {
			return {
				active: true,
				config: speakingWaveformConfig,
				generationState: "generating" as const,
				label: "Transition Preview · AI",
				signal: aiSignal,
				voiceState: "speaking" as const,
			};
		}

		if (transitionPreviewPhase === "disappear") {
			return {
				active: false,
				config: speakingWaveformConfig,
				generationState: "generating" as const,
				label: "Transition Preview · Disappear",
				signal: aiSignal,
				voiceState: "speaking" as const,
			};
		}

		return {
			active: true,
			config: idleWaveformConfig,
			generationState: "idle" as const,
			label: "Transition Preview · Idle",
			signal: idleSignal,
			voiceState: "idle" as const,
		};
	}, [
		aiSignal,
		idleSignal,
		idleWaveformConfig,
		speakingWaveformConfig,
		transitionPreviewPhase,
		userSignal,
	]);

	return (
		<div className="flex min-h-0 w-full flex-1 flex-col items-center px-6 py-10">
			<div className="grid w-full max-w-[1280px] flex-1 gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
				<div className="flex w-full flex-1 flex-col gap-16 pt-[200px]">
					{/* Live GPT-Realtime Composer */}
					{realtimeStatusMessage ? (
						<div className="w-full max-w-[800px] px-1 pb-3 text-text-subtle text-xs">
							{realtimeStatusMessage}
						</div>
					) : null}
					<div className="w-full max-w-[800px]">
						<RovoAppComposer
							composerStatus="ready"
							errorMessage={inputError}
							micStream={realtime.micStream}
							onStop={async () => {
								realtime.disconnect();
							}}
							onSubmit={handleSubmit}
							onToggleRealtimeVoice={handleToggleRealtimeVoice}
							placeholder="Ask, @mention, or / for skills"
							prefillText={voiceTranscript}
							realtimeVoiceActive={isRealtimeActive}
							realtimeVoiceState={realtime.voiceState}
						/>
					</div>

					{/* Transition Preview */}
					<div className="relative h-[200px]">
						<span className="absolute left-3 top-3 z-10 rounded-md bg-bg-neutral px-2 py-0.5 text-[11px] font-semibold text-text-subtle">
							{transitionPreviewWaveformProps.label}
						</span>
						<div className="pointer-events-none absolute inset-0 overflow-visible">
							<SmoothGradientWaveform
								active={transitionPreviewWaveformProps.active}
								config={transitionPreviewWaveformProps.config}
								generationState={transitionPreviewWaveformProps.generationState}
								signal={transitionPreviewWaveformProps.signal}
								voiceState={transitionPreviewWaveformProps.voiceState}
							/>
						</div>
					</div>

					{/* Idle */}
					<div className="relative h-[200px]">
						<span className="absolute left-3 top-3 z-10 rounded-md bg-bg-neutral px-2 py-0.5 text-[11px] font-semibold text-text-subtle">
							Idle
						</span>
						<div className="pointer-events-none absolute inset-0 overflow-visible">
							<SmoothGradientWaveform
								active
								voiceState="idle"
								signal={idleSignal}
								config={idleWaveformConfig}
							/>
						</div>
					</div>

					{/* User Speaking */}
					<div className="relative h-[200px]">
						<span className="absolute left-3 top-3 z-10 rounded-md bg-bg-neutral px-2 py-0.5 text-[11px] font-semibold text-text-subtle">
							User Speaking
						</span>
						<div className="pointer-events-none absolute inset-0 overflow-visible">
							<SmoothGradientWaveform
								active
								voiceState="listening"
								signal={userSignal}
								config={speakingWaveformConfig}
							/>
						</div>
					</div>

					{/* AI Speaking */}
					<div className="relative h-[200px]">
						<span className="absolute left-3 top-3 z-10 rounded-md bg-bg-neutral px-2 py-0.5 text-[11px] font-semibold text-text-subtle">
							AI Speaking
						</span>
						<div className="pointer-events-none absolute inset-0 overflow-visible">
							<SmoothGradientWaveform
								active
								voiceState="speaking"
								generationState="generating"
								signal={aiSignal}
								config={speakingWaveformConfig}
							/>
						</div>
					</div>

					{/* AI Speaking · Organic */}
					<div className="relative h-[200px]">
						<span className="absolute left-3 top-3 z-10 rounded-md bg-bg-neutral px-2 py-0.5 text-[11px] font-semibold text-text-subtle">
							AI Speaking · Organic
						</span>
						<div className="pointer-events-none absolute inset-0 overflow-visible">
							<SmoothGradientWaveform
								active
								voiceState="speaking"
								generationState="generating"
								signal={aiSignal}
								config={organicWaveformConfig}
								colorMode="organic"
								organicDriftSpeed={organicDriftSpeed}
								organicDriftRadius={organicDriftRadius}
								organicNoiseScale={organicNoiseScale}
								organicNoiseSpeed={organicNoiseSpeed}
							/>
						</div>
					</div>
				</div>

				<div className="flex flex-col gap-4">
					<div className="rounded-xl border border-border bg-surface p-4">
						<ControlledDialKit title={"Waveform controls"} dials={[
							dial.folder("Transition Motion", [
							dial.slider({ label: "Appear fade rate", value: transitionAppearFadeRate, defaultValue: D.activeFadeRate, min: 0.001, max: 0.2, step: 0.001, onChange: setTransitionAppearFadeRate }),
							dial.slider({ label: "Disappear fade rate", value: transitionDisappearFadeRate, defaultValue: D.disappearFadeRate, min: 0.001, max: 0.2, step: 0.001, onChange: setTransitionDisappearFadeRate }),
							dial.slider({ label: "Color transition rate", value: idleColorLerpRate, defaultValue: D.colorLerpRate, min: 0.001, max: 0.2, step: 0.001, onChange: setIdleColorLerpRate }),
							dial.slider({ label: "State mode transition", value: idleStateModeLerpRate, defaultValue: D.stateModeLerpRate, min: 0.001, max: 0.2, step: 0.001, onChange: setIdleStateModeLerpRate }),
							dial.slider({ label: "Color transition rate", value: speakingColorLerpRate, defaultValue: D.colorLerpRate, min: 0.001, max: 0.2, step: 0.001, onChange: setSpeakingColorLerpRate }),
							dial.slider({ label: "State mode transition", value: speakingStateModeLerpRate, defaultValue: D.stateModeLerpRate, min: 0.001, max: 0.2, step: 0.001, onChange: setSpeakingStateModeLerpRate }),
						]),
							dial.folder("Idle Motion", [
							dial.slider({ label: "Waveform width", value: idleWaveformWidthPercent, defaultValue: D.waveformWidthPercent, min: 40, max: 140, step: 1, onChange: setIdleWaveformWidthPercent }),
							dial.slider({ label: "Waveform height", value: idleWaveformHeightScale, defaultValue: D.waveformHeightScale, min: 0.25, max: 2.5, step: 0.05, onChange: setIdleWaveformHeightScale }),
							dial.slider({ label: "Left edge fade", value: idleEdgeFadeLeft, defaultValue: D.edgeFadeLeft, min: 0, max: 0.5, step: 0.01, onChange: setIdleEdgeFadeLeft }),
							dial.slider({ label: "Right edge fade", value: idleEdgeFadeRight, defaultValue: D.edgeFadeRight, min: 0, max: 0.5, step: 0.01, onChange: setIdleEdgeFadeRight }),
							dial.slider({ label: "Time speed (idle)", value: timeSpeedIdle, defaultValue: D.timeSpeedIdle, min: 0, max: 1, step: 0.01, onChange: setTimeSpeedIdle }),
							dial.slider({ label: "Idle motion speed", value: motionSpeedIdle, defaultValue: D.motionSpeedIdle, min: 0, max: 3, step: 0.05, onChange: setMotionSpeedIdle }),
							dial.slider({ label: "Idle warp frequency", value: idleWarpFreq, defaultValue: D.idleWarpFreq, min: 0, max: 8, step: 0.1, onChange: setIdleWarpFreq }),
							dial.slider({ label: "Idle warp speed", value: idleWarpSpeed, defaultValue: D.idleWarpSpeed, min: 0, max: 3, step: 0.01, onChange: setIdleWarpSpeed }),
							dial.slider({ label: "Idle warp amount", value: idleWarpAmount, defaultValue: D.idleWarpAmount, min: 0, max: 0.3, step: 0.005, onChange: setIdleWarpAmount }),
							dial.slider({ label: "Idle base amplitude", value: idleBaseAmplitude, defaultValue: D.idleBaseAmplitude, min: 0, max: 0.15, step: 0.001, onChange: setIdleBaseAmplitude }),
							dial.slider({ label: "Idle noise range", value: idleBaseNoiseAmount, defaultValue: D.idleBaseNoiseAmount, min: 0, max: 0.1, step: 0.001, onChange: setIdleBaseNoiseAmount }),
							dial.slider({ label: "Idle lift amount", value: idleLiftAmount, defaultValue: D.idleLiftAmount, min: 0, max: 0.12, step: 0.001, onChange: setIdleLiftAmount }),
							dial.slider({ label: "Idle center position", value: idleCenterY, defaultValue: D.idleCenterY, min: 0.2, max: 0.6, step: 0.005, onChange: setIdleCenterY }),
							dial.slider({ label: "Idle center response", value: idleCenterSignalMul, defaultValue: D.idleCenterSignalMul, min: 0, max: 0.4, step: 0.005, onChange: setIdleCenterSignalMul }),
							dial.slider({ label: "Thickness (idle)", value: thicknessIdle, defaultValue: D.thicknessIdle, min: 0, max: 0.5, step: 0.005, onChange: setThicknessIdle }),
							dial.slider({ label: "Idle thickness response", value: idleThicknessSignalMul, defaultValue: D.idleThicknessSignalMul, min: 0, max: 2, step: 0.01, onChange: setIdleThicknessSignalMul }),
							dial.slider({ label: "Idle noise X frequency", value: idleNoiseGlowFreqX, defaultValue: D.idleNoiseGlowFreqX, min: 0, max: 10, step: 0.1, onChange: setIdleNoiseGlowFreqX }),
							dial.slider({ label: "Idle noise Y frequency", value: idleNoiseGlowFreqY, defaultValue: D.idleNoiseGlowFreqY, min: 0, max: 10, step: 0.1, onChange: setIdleNoiseGlowFreqY }),
							dial.slider({ label: "Idle noise speed", value: idleNoiseGlowSpeed, defaultValue: D.idleNoiseGlowSpeed, min: 0, max: 3, step: 0.01, onChange: setIdleNoiseGlowSpeed }),
							dial.slider({ label: "Idle noise amount", value: idleNoiseGlowAmount, defaultValue: D.idleNoiseGlowAmount, min: 0, max: 1, step: 0.01, onChange: setIdleNoiseGlowAmount }),
							dial.rgba({ label: "Color 1", value: idleColor1, defaultValue: D.idleColor1, onChange: setIdleColor1 }),
							dial.rgba({ label: "Color 2", value: idleColor2, defaultValue: D.idleColor2, onChange: setIdleColor2 }),
							dial.rgba({ label: "Color 3", value: idleColor3, defaultValue: D.idleColor3, onChange: setIdleColor3 }),
							dial.rgba({ label: "Color 4", value: idleColor4, defaultValue: D.idleColor4, onChange: setIdleColor4 }),
						]),
							dial.folder("Speaking Motion", [
							dial.slider({ label: "Waveform width", value: speakingWaveformWidthPercent, defaultValue: D.waveformWidthPercent, min: 40, max: 140, step: 1, onChange: setSpeakingWaveformWidthPercent }),
							dial.slider({ label: "Waveform height", value: speakingWaveformHeightScale, defaultValue: D.waveformHeightScale, min: 0.25, max: 2.5, step: 0.05, onChange: setSpeakingWaveformHeightScale }),
							dial.slider({ label: "Left edge fade", value: speakingEdgeFadeLeft, defaultValue: D.edgeFadeLeft, min: 0, max: 0.5, step: 0.01, onChange: setSpeakingEdgeFadeLeft }),
							dial.slider({ label: "Right edge fade", value: speakingEdgeFadeRight, defaultValue: D.edgeFadeRight, min: 0, max: 0.5, step: 0.01, onChange: setSpeakingEdgeFadeRight }),
							dial.slider({ label: "Time speed (active)", value: timeSpeedActive, defaultValue: D.timeSpeedActive, min: 0, max: 2, step: 0.01, onChange: setTimeSpeedActive }),
							dial.slider({ label: "User motion speed", value: motionSpeedUser, defaultValue: D.motionSpeedUser, min: 0, max: 3, step: 0.05, onChange: setMotionSpeedUser }),
							dial.slider({ label: "AI motion speed", value: motionSpeedAi, defaultValue: D.motionSpeedAi, min: 0, max: 3, step: 0.05, onChange: setMotionSpeedAi }),
							dial.slider({ label: "Warp frequency", value: warpFreq, defaultValue: D.warpFreq, min: 0, max: 8, step: 0.1, onChange: setWarpFreq }),
							dial.slider({ label: "Warp speed", value: warpSpeed, defaultValue: D.warpSpeed, min: 0, max: 3, step: 0.01, onChange: setWarpSpeed }),
							dial.slider({ label: "Warp amount", value: warpAmount, defaultValue: D.warpAmount, min: 0, max: 0.3, step: 0.005, onChange: setWarpAmount }),
							dial.slider({ label: "Thickness (active)", value: thicknessActive, defaultValue: D.thicknessActive, min: 0, max: 0.5, step: 0.005, onChange: setThicknessActive }),
							dial.slider({ label: "Thickness signal multiplier", value: thicknessSignalMul, defaultValue: D.thicknessSignalMul, min: 0, max: 3, step: 0.01, onChange: setThicknessSignalMul }),
							dial.slider({ label: "Smooth rate", value: signalSmoothRate, defaultValue: D.signalSmoothRate, min: 0.001, max: 0.2, step: 0.001, onChange: setSignalSmoothRate }),
							dial.slider({ label: "Rise multiplier", value: signalRiseMul, defaultValue: D.signalRiseMul, min: 0.1, max: 5, step: 0.1, onChange: setSignalRiseMul }),
							dial.slider({ label: "Fall multiplier", value: signalFallMul, defaultValue: D.signalFallMul, min: 0.1, max: 5, step: 0.1, onChange: setSignalFallMul }),
							dial.slider({ label: "Decay rate", value: signalDecay, defaultValue: D.signalDecay, min: 0.8, max: 1, step: 0.005, onChange: setSignalDecay }),
							dial.slider({ label: "Noise X frequency", value: noiseGlowFreqX, defaultValue: D.noiseGlowFreqX, min: 0, max: 10, step: 0.1, onChange: setNoiseGlowFreqX }),
							dial.slider({ label: "Noise Y frequency", value: noiseGlowFreqY, defaultValue: D.noiseGlowFreqY, min: 0, max: 10, step: 0.1, onChange: setNoiseGlowFreqY }),
							dial.slider({ label: "Noise speed", value: noiseGlowSpeed, defaultValue: D.noiseGlowSpeed, min: 0, max: 3, step: 0.01, onChange: setNoiseGlowSpeed }),
							dial.slider({ label: "Noise amount", value: noiseGlowAmount, defaultValue: D.noiseGlowAmount, min: 0, max: 1, step: 0.01, onChange: setNoiseGlowAmount }),
							dial.rgba({ label: "Color 1", value: userColor1, defaultValue: D.userColor1, onChange: setUserColor1 }),
							dial.rgba({ label: "Color 2", value: userColor2, defaultValue: D.userColor2, onChange: setUserColor2 }),
							dial.rgba({ label: "Color 3", value: userColor3, defaultValue: D.userColor3, onChange: setUserColor3 }),
							dial.rgba({ label: "Color 4", value: userColor4, defaultValue: D.userColor4, onChange: setUserColor4 }),
							dial.rgba({ label: "Color 1", value: aiColor1, defaultValue: D.aiColor1, onChange: setAiColor1 }),
							dial.rgba({ label: "Color 2", value: aiColor2, defaultValue: D.aiColor2, onChange: setAiColor2 }),
							dial.rgba({ label: "Color 3", value: aiColor3, defaultValue: D.aiColor3, onChange: setAiColor3 }),
							dial.rgba({ label: "Color 4", value: aiColor4, defaultValue: D.aiColor4, onChange: setAiColor4 }),
						]),
						]} />
				</div>

				<div className="rounded-xl border border-border bg-surface p-4">
					<ControlledDialKit title={"Organic color mode"} dials={[
						dial.folder("Layout", [
							dial.slider({ label: "Waveform width", value: organicWaveformWidthPercent, defaultValue: D.waveformWidthPercent, min: 40, max: 140, step: 1, onChange: setOrganicWaveformWidthPercent }),
							dial.slider({ label: "Waveform height", value: organicWaveformHeightScale, defaultValue: D.waveformHeightScale, min: 0.25, max: 2.5, step: 0.05, onChange: setOrganicWaveformHeightScale }),
							dial.slider({ label: "Left edge fade", value: organicEdgeFadeLeft, defaultValue: D.edgeFadeLeft, min: 0, max: 0.5, step: 0.01, onChange: setOrganicEdgeFadeLeft }),
							dial.slider({ label: "Right edge fade", value: organicEdgeFadeRight, defaultValue: D.edgeFadeRight, min: 0, max: 0.5, step: 0.01, onChange: setOrganicEdgeFadeRight }),
						]),
						dial.folder("Shape", [
							dial.slider({ label: "Thickness (active)", value: organicThicknessActive, defaultValue: D.thicknessActive, min: 0, max: 0.5, step: 0.005, onChange: setOrganicThicknessActive }),
							dial.slider({ label: "Thickness signal multiplier", value: organicThicknessSignalMul, defaultValue: D.thicknessSignalMul, min: 0, max: 3, step: 0.01, onChange: setOrganicThicknessSignalMul }),
						]),
						dial.folder("Organic Motion", [
							dial.slider({ label: "Drift speed", value: organicDriftSpeed, defaultValue: 0.4, min: 0.05, max: 2.0, step: 0.05, onChange: setOrganicDriftSpeed }),
							dial.slider({ label: "Drift radius", value: organicDriftRadius, defaultValue: 0.2, min: 0.02, max: 0.6, step: 0.01, onChange: setOrganicDriftRadius }),
							dial.slider({ label: "Noise scale", value: organicNoiseScale, defaultValue: 2.0, min: 0.5, max: 6.0, step: 0.1, onChange: setOrganicNoiseScale }),
							dial.slider({ label: "Noise speed", value: organicNoiseSpeed, defaultValue: 0.3, min: 0.05, max: 1.5, step: 0.05, onChange: setOrganicNoiseSpeed }),
						]),
					]} />
				</div>
				</div>
			</div>
		</div>
	);
}
