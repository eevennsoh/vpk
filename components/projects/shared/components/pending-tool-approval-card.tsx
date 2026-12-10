"use client";

import { useRef, useState } from "react";
import { ToolApproval } from "@/components/blocks/tool-approval";
import type { PendingToolApproval } from "@/components/projects/shared/hooks/use-tool-approval";
import { Button } from "@/components/ui/button";

export function PendingToolApprovalCard({ approval }: Readonly<{ approval: PendingToolApproval }>) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState("");

	// State alone lets a second click through before the next render.
	const inFlight = useRef(false);

	async function perform(action: () => Promise<void>) {
		if (inFlight.current) return;
		inFlight.current = true;
		setBusy(true);
		setError("");
		try {
			await action();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : "Could not complete the tool approval.");
		} finally {
			inFlight.current = false;
			setBusy(false);
		}
	}

	return (
		<>
			<ToolApproval toolApproval={approval.payload} isSubmitting={busy}
				onSubmit={(payload, decisions) => perform(() => approval.submit(payload, decisions))} />
			<Button variant="ghost" disabled={busy} onClick={() => void perform(approval.stop)}>Stop</Button>
			{error ? <p role="alert">{error}</p> : null}
		</>
	);
}
