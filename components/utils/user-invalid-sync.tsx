"use client";

import { useEffect } from "react";
import {
	consumeBridgeOwnedMutation,
	isUserInvalidSyncControl,
	releaseUserInvalidBridgeOwnership,
	syncUserInvalidAriaState,
	USER_INVALID_SYNC_ATTRIBUTE,
} from "@/components/utils/user-invalid-sync-state";

type UserInvalidSyncControl =
	| HTMLInputElement
	| HTMLTextAreaElement
	| HTMLSelectElement;

/**
 * UserInvalidSync mirrors the live `:user-invalid` CSS state onto the
 * `aria-invalid` attribute so screen readers stay in sync with the visual
 * error styling driven by the CSS pseudo-class.
 *
 * `:user-invalid` only matches *after* the user has interacted with a
 * required/constrained field (blur or submit), avoiding the "Invalid entry"
 * announcement when first tabbing into an untouched control.
 *
 * Mount this once at the root (in `app/providers.tsx`).
 */
export function UserInvalidSync() {
	useEffect(() => {
		const trackedTargets = new Set<UserInvalidSyncControl>();
		let observer: MutationObserver | null = null;

		const observeTrackedTarget = (target: UserInvalidSyncControl) => {
			if (typeof MutationObserver === "undefined") {
				return;
			}
			if (!observer) {
				observer = new MutationObserver((records) => {
					let shouldRefreshTargets = false;
					for (const record of records) {
						if (
							record.type === "attributes" &&
							record.attributeName === "aria-invalid" &&
							!consumeBridgeOwnedMutation(record.target)
						) {
							releaseUserInvalidBridgeOwnership(record.target);
							if (
								isUserInvalidSyncControl(record.target) &&
								record.target.getAttribute(USER_INVALID_SYNC_ATTRIBUTE) !== "true"
							) {
								trackedTargets.delete(record.target);
								shouldRefreshTargets = true;
							}
						}
					}
					if (shouldRefreshTargets) {
						syncObserverTargets();
					}
				});
			}
			observer.observe(target, {
				attributes: true,
				attributeFilter: ["aria-invalid"],
			});
		};

		const syncObserverTargets = () => {
			for (const tracked of trackedTargets) {
				if (
					!tracked.isConnected ||
					tracked.getAttribute(USER_INVALID_SYNC_ATTRIBUTE) !== "true"
				) {
					trackedTargets.delete(tracked);
				}
			}
			observer?.disconnect();
			if (trackedTargets.size === 0) {
				return;
			}
			for (const tracked of trackedTargets) {
				observeTrackedTarget(tracked);
			}
		};

		const syncTargetAndTracking = (target: EventTarget | null) => {
			const wasTracked = isUserInvalidSyncControl(target) && trackedTargets.has(target);
			syncUserInvalidAriaState(target);
			if (!isUserInvalidSyncControl(target)) {
				return;
			}
			const isBridgeOwned = target.getAttribute(USER_INVALID_SYNC_ATTRIBUTE) === "true";
			if (isBridgeOwned) {
				if (!wasTracked) {
					// The initial bridge mutation ran before this control was observed,
					// so clear its pending marker before attaching the observer.
					consumeBridgeOwnedMutation(target);
					trackedTargets.add(target);
					observeTrackedTarget(target);
				}
				return;
			}
			if (trackedTargets.delete(target)) {
				consumeBridgeOwnedMutation(target);
				syncObserverTargets();
			}
		};

		const onBlur = (e: FocusEvent) => syncTargetAndTracking(e.target);
		const onInput = (e: Event) => {
			const target = e.target;
			if (isUserInvalidSyncControl(target) && target.getAttribute(USER_INVALID_SYNC_ATTRIBUTE) === "true") {
				syncTargetAndTracking(target);
			}
		};

		document.addEventListener("blur", onBlur, true);
		document.addEventListener("input", onInput);
		return () => {
			document.removeEventListener("blur", onBlur, true);
			document.removeEventListener("input", onInput);
			trackedTargets.clear();
			observer?.disconnect();
		};
	}, []);
	return null;
}
