import { useEffect, useEffectEvent } from "react";

/**
 * Calls the latest `abort` when the component unmounts, or when `enabled` turns off.
 * It never runs because `abort` changed identity: an effect keyed on the callback
 * stopped the live turn on every such change, which cancelled a tool approval while
 * its decision was being submitted.
 */
export function useAbortOnUnmount(abort: () => void, enabled = true) {
	const abortLatest = useEffectEvent(abort);
	useEffect(() => {
		if (!enabled) return;
		return () => abortLatest();
	}, [enabled]);
}
