import assert from "node:assert/strict";
import test from "node:test";

import {
	createButterCloneRuntimeRewrites,
	createButterV2RuntimeRewrites,
	getButterCloneFrameSrc,
	getButterCloneLiveBase,
	getButterCloneLiveSrc,
	getButterV2LiveBoardListSrc,
	getButterV2LiveRuntime,
	getButterV2LiveWorkItemSrc,
	getButterV2PageQueryString,
	getButterV2QueryString,
	isLocalButterV2Request,
	resolveButterCloneLivePorts,
	resolveButterV2FrameSrc,
	resolveButterV2LivePort,
	resolveButterV2RuntimeOrigin,
} from "./butter-v2-runtime";

test("the live Work Item keeps its document, assets, and updates on the VPK origin", () => {
	const port = resolveButterV2LivePort("52060");
	assert.equal(port, 52060);
	assert.equal(resolveButterV2LivePort("52060/path"), undefined);
	assert.equal(resolveButterV2LivePort("65536"), undefined);
	assert.equal(resolveButterV2LivePort("0"), undefined);
	assert.equal(getButterV2LiveWorkItemSrc({ item: "R1S-15", role: "member" }), "/prototypes/butter/teamwork/jira/full-butter?item=R1S-15&role=member&preview=work-item");
	assert.equal(getButterV2LiveRuntime(port!), "http://127.0.0.1:52060/prototypes/butter/teamwork/jira/full-butter");
});

test("live Board and List use the named tab and preserve the role", () => {
	assert.equal(getButterV2LiveBoardListSrc("board", {}), "/prototypes/butter/teamwork/jira/full-butter?vpk-view=board");
	assert.equal(getButterV2LiveBoardListSrc("list", { item: "R1S-14", role: "member" }), "/prototypes/butter/teamwork/jira/full-butter?role=member&vpk-view=list");
});

test("the Butter relay uses a loopback runtime", () => {
	assert.equal(resolveButterV2RuntimeOrigin("http://127.0.0.1:4310/"), "http://127.0.0.1:4310");
	assert.equal(resolveButterV2RuntimeOrigin("https://preview.example.com"), undefined);
	assert.equal(resolveButterV2RuntimeOrigin("file:///tmp/full-butter/index.html"), undefined);
});

test("the Butter preview rejects requests from a tunnel or a foreign browser origin", () => {
	assert.equal(isLocalButterV2Request(new Headers({ host: "project.localhost" })), true);
	assert.equal(isLocalButterV2Request(new Headers({ host: "127.0.0.1:4310", origin: "http://127.0.0.1:4310" })), true);
	assert.equal(isLocalButterV2Request(new Headers({ host: "butter.public.atlastunnel.com" })), false);
	assert.equal(isLocalButterV2Request(new Headers({ host: "localhost", "x-forwarded-host": "butter.public.atlastunnel.com" })), false);
	assert.equal(isLocalButterV2Request(new Headers({ host: "localhost", origin: "https://example.com" })), false);
});

test("the Butter runtime rewrites preview and picker paths only for local browser authorities", () => {
	const origin = "http://127.0.0.1:4310";
	const pickerPath = "/__butter-deliver-agent-picker/:path*";
	const rewrites = createButterV2RuntimeRewrites(origin);
	assert.deepEqual(rewrites.map(({ source, destination }) => ({ source, destination })), [
		{ source: "/prototypes/butter", destination: `${origin}/prototypes/butter/index.html` },
		{ source: "/prototypes/butter/:path*", destination: `${origin}/prototypes/butter/:path*` },
		{ source: pickerPath, destination: `${origin}${pickerPath}` },
	]);

	for (const rewrite of rewrites) {
		const host = rewrite.has.find(({ type }) => type === "host");
		assert.ok(host);
		const hostMatches = new RegExp(`^(?:${host.value})$`, "u");
		assert.equal(hostMatches.test("localhost"), true);
		assert.equal(hostMatches.test("preview.project.localhost"), true);
		assert.equal(hostMatches.test("butter.public.atlastunnel.com"), false);

		for (const [key, localValue, externalValue] of [
			["x-forwarded-host", "preview.project.localhost", "butter.public.atlastunnel.com"],
			["origin", "https://preview.project.localhost", "https://example.com"],
		] as const) {
			const matcher = rewrite.missing.find((condition) => condition.key === key);
			assert.ok(matcher);
			const rejectedValue = new RegExp(`^(?:${matcher.value})$`, "u");
			assert.equal(rejectedValue.test(localValue), false);
			assert.equal(rejectedValue.test(externalValue), true);
		}
	}
});

test("a link to another Butter page keeps the clone being shown, and the frame's own query never carries it", () => {
	assert.equal(getButterV2PageQueryString({ item: "DEMO-101", role: "member", clone: "dense" }), "?item=DEMO-101&role=member&clone=dense");
	assert.equal(getButterV2PageQueryString({ clone: "dense", previewRuntime: "saved" }), "?clone=dense");
	assert.equal(getButterV2PageQueryString({ clone: ["dense", "wide"] }), "");
	assert.equal(getButterV2QueryString({ role: "member", clone: "dense" }), "?role=member");
});

test("the Butter frame keeps direct work-item and role queries in its same-origin URL", async (t) => {
	const probe = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 200 }));
	assert.equal(
		await resolveButterV2FrameSrc("http://127.0.0.1:4310", { item: "DEMO-101", role: "member" }),
		"/prototypes/butter/index.html#/teamwork/jira/full-butter?item=DEMO-101&role=member",
	);
	assert.equal(await resolveButterV2FrameSrc("https://example.com", {}), undefined);
	assert.equal(probe.mock.callCount(), 1);
});

test("an unavailable Butter runtime leaves the native preview available", async (t) => {
	t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
	assert.equal(await resolveButterV2FrameSrc("http://127.0.0.1:4310", {}), undefined);
});

test("the gallery runtime hides the feedback toolbar and keeps its Full Butter route and work-item query inside VPK", async (t) => {
	const runtime = "http://127.0.0.1:4310/prototypes/butter/teamwork/jira/full-butter";
	const probe = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 200 }));
	assert.equal(
		await resolveButterV2FrameSrc(`${runtime}/`, {}),
		"/prototypes/butter/teamwork/jira/full-butter?feedback=off",
	);
	assert.equal(
		await resolveButterV2FrameSrc(`${runtime}/`, { item: "R1S-14", role: "member" }),
		"/prototypes/butter/teamwork/jira/full-butter?item=R1S-14&role=member&feedback=off",
	);
	assert.equal(String(probe.mock.calls[0]?.arguments[0]), runtime);
});

test("the Butter relay forwards agent picker assets under the same local checks as the board", () => {
	const origin = "http://127.0.0.1:4310";
	const pickerPath = "/__butter-deliver-agent-picker/:path*";
	const rewrites = createButterV2RuntimeRewrites(origin);
	const board = rewrites.find(({ source }) => source === "/prototypes/butter/:path*");
	const picker = rewrites.find(({ source }) => source === pickerPath);

	assert.ok(board);
	assert.deepEqual(picker, { ...board, source: pickerPath, destination: `${origin}${pickerPath}` });
});

test("live clone ports parse valid slug=port pairs and emit loopback-guarded clone rewrites", () => {
	const ports = resolveButterCloneLivePorts("v1-agent-activity=61860, dense-rows = 61861, BadSlug=61862, bad=99999, missing, a=b=1, ../evil=61863");
	assert.deepEqual([...ports.entries()], [
		["v1-agent-activity", 61860],
		["dense-rows", 61861],
	]);
	assert.equal(resolveButterCloneLivePorts(undefined).size, 0);
	assert.equal(getButterCloneLiveBase("v1-agent-activity"), "/prototypes/butter-clone/v1-agent-activity/");
	assert.equal(
		getButterCloneLiveSrc("v1-agent-activity", "work-item", { item: "R1S-15", role: "member" }),
		"/prototypes/butter-clone/v1-agent-activity/teamwork/jira/full-butter?item=R1S-15&role=member&preview=work-item",
	);
	assert.equal(
		getButterCloneLiveSrc("v1-agent-activity", "board", { role: "member" }),
		"/prototypes/butter-clone/v1-agent-activity/teamwork/jira/full-butter?role=member&vpk-view=board",
	);
	assert.equal(
		getButterCloneLiveSrc("v1-agent-activity", "project", { role: "member" }),
		"/prototypes/butter-clone/v1-agent-activity/teamwork/jira/full-butter?role=member&feedback=off",
	);
	assert.equal(
		getButterCloneFrameSrc("v1-agent-activity", "work-item", { previewRuntime: "saved" }),
		"/api/butter-v2/clone/latest/index.html?clone=v1-agent-activity&surface=work-item&previewRuntime=saved",
	);

	const rewrites = createButterCloneRuntimeRewrites(new Map([["v1-agent-activity", 61860], ["../bad", 61861], ["zero", 0]]));
	assert.deepEqual(rewrites.map(({ source, destination }) => ({ source, destination })), [
		{
			source: "/prototypes/butter-clone/v1-agent-activity",
			destination: "http://127.0.0.1:61860/prototypes/butter-clone/v1-agent-activity/index.html",
		},
		{
			source: "/prototypes/butter-clone/v1-agent-activity/:path*",
			destination: "http://127.0.0.1:61860/prototypes/butter-clone/v1-agent-activity/:path*",
		},
	]);
	for (const rewrite of rewrites) {
		assert.ok(rewrite.has.some(({ type }) => type === "host"));
		assert.ok(rewrite.missing.some(({ key }) => key === "x-forwarded-host"));
		assert.ok(rewrite.missing.some(({ key }) => key === "origin"));
	}
});
