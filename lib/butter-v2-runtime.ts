import { isLoopbackOrigin } from "./local-request";

const runtimeBase = "/prototypes/butter";
const localHostname = String.raw`(?:localhost|127\.0\.0\.1|(?:[a-z0-9-]+\.)+localhost)`;
const localAuthority = String.raw`${localHostname}(?::\d+)?`;
const localOrigin = `https?://${localAuthority}`;
const authorityPattern = new RegExp(`^${localAuthority}$`, "u");
const originPattern = new RegExp(`^${localOrigin}$`, "u");

export const BUTTER_V2_RUNTIME_ENTRY = `${runtimeBase}/index.html`;

export function resolveButterV2RuntimeOrigin(value: string | undefined): string | undefined {
	if (!value || !URL.canParse(value)) return undefined;
	const { origin, protocol } = new URL(value);
	return (protocol === "http:" || protocol === "https:") && isLoopbackOrigin(origin) ? origin : undefined;
}

export function isLocalButterV2Request(headers: Pick<Headers, "get">): boolean {
	const host = headers.get("host")?.toLowerCase() ?? "";
	const forwardedHost = headers.get("x-forwarded-host");
	const origin = headers.get("origin");
	return authorityPattern.test(host)
		&& (!forwardedHost || authorityPattern.test(forwardedHost))
		&& (!origin || originPattern.test(origin));
}

export function createButterV2RuntimeRewrites(origin: string) {
	const boundary = {
		has: [{ type: "host" as const, value: localHostname }],
		missing: [
			{ type: "header" as const, key: "x-forwarded-host", value: `(?!${localAuthority}$).+` },
			{ type: "header" as const, key: "origin", value: `(?!${localOrigin}$).+` },
		],
	};
	return [
		{ ...boundary, source: runtimeBase, destination: `${origin}${runtimeBase}/index.html` },
		{ ...boundary, source: `${runtimeBase}/:path*`, destination: `${origin}${runtimeBase}/:path*` },
	];
}
