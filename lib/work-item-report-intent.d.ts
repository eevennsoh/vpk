export const ACTIVE_WORK_ITEM_CONTEXT_END: string;
export const ACTIVE_WORK_ITEM_CONTEXT_START: string;
export const WORK_ITEM_REPORT_REQUEST_END: string;
export const WORK_ITEM_REPORT_REQUEST_START: string;

export function buildWorkItemReportRequestContext(input?: {
	contextDescription?: string | null;
	promptText?: string | null;
}): string | null;

export function extractWorkItemReportTitle(contextDescription?: string | null): string;
export function isWorkItemReportIntent(promptText?: string | null): boolean;
export function resolveWorkItemReportRequest(input?: {
	contextDescription?: string | null;
	promptText?: string | null;
}): {
	artifactBackendPreference: "ai-gateway" | null;
	contextBlock: string | null;
	hasContext: boolean;
	isIntent: boolean;
	shouldCreateArtifact: boolean;
	title: string;
};
