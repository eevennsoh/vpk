#!/usr/bin/env node

// A stateful stand-in for the rex CLI, for agent-surface tests that run real pane runners.
// State lives in $FAKE_REX_DIR: config.json (read), and calls.jsonl and events.jsonl
// (append-only, so concurrent calls never lose a write). `send --submit` really starts the
// text, detached, with REX_BLOCK set, so the runner's own rex calls come back here.
// Created blocks are block:b100, b101, … in creation order; windows and sessions likewise.
//
// config.json: { sessions: [{ session_id, label, windows: [{ window_id, label, blocks: [id, …] }] }],
//                columns, rows, noRun, delayMs: { "<group> <verb>": ms }, hang: ["<group> <verb>", …] }
//
// Rex's global --timeout flag is accepted and ignored. A hung call never answers (for
// HANG_MS); a delayed one answers late.

const fs = require("node:fs");
const path = require("node:path");
const { spawn } = require("node:child_process");

const dir = process.env.FAKE_REX_DIR;
const config = JSON.parse(fs.readFileSync(path.join(dir, "config.json"), "utf8"));
let argv = process.argv.slice(2);
if (argv[0] === "--timeout") argv = argv.slice(2);
// Single-word commands (ls, new, split, send) have no verb.
const [group, ...afterGroup] = argv;
const verbless = ["ls", "new", "split", "send"].includes(group);
const verb = verbless ? "" : afterGroup[0];
const rest = verbless ? afterGroup : afterGroup.slice(1);
const key = verbless ? group : `${group} ${verb}`;
const caller = process.env.REX_BLOCK ?? null;
const flag = (name) => (rest.includes(name) ? rest[rest.indexOf(name) + 1] : undefined);
const positional = () => {
	const values = [];
	for (let index = 0; index < rest.length; index += 1) {
		if (["-s", "-b", "-c", "-w", "--window"].includes(rest[index])) index += 1;
		else if (!rest[index].startsWith("-")) values.push(rest[index]);
	}
	return values;
};

const readLines = (file) => (fs.existsSync(path.join(dir, file)) ? fs.readFileSync(path.join(dir, file), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
const append = (file, record) => fs.appendFileSync(path.join(dir, file), `${JSON.stringify(record)}\n`);
const HANG_MS = 10_000;
const ok = (result) => ({ code: 0, stdout: result === undefined ? "" : JSON.stringify(result) });
const fail = (message, code = 1) => ({ code, stderr: `Error: ${message}\n` });

// The world: config's sessions plus every created session, window, and block, minus closed blocks.
function world() {
	const sessions = (config.sessions ?? []).map((session) => ({ ...session, windows: session.windows.map((window) => ({ ...window, blocks: [...window.blocks] })) }));
	const events = readLines("events.jsonl");
	for (const event of events) {
		if (event.event === "session") sessions.push({ session_id: event.session_id, label: event.label, windows: [] });
		if (event.event === "window") sessions.find((session) => session.session_id === event.session_id)?.windows.push({ window_id: event.window_id, label: event.label, blocks: [] });
		if (event.event === "block") sessions.flatMap((session) => session.windows).find((window) => window.window_id === event.window_id)?.blocks.push(event.block_id);
	}
	const closed = new Set(events.filter((event) => event.event === "close").map((event) => event.block_id));
	for (const session of sessions) for (const window of session.windows) window.blocks = window.blocks.filter((block) => !closed.has(block));
	return { sessions, events };
}

const nextId = (kind, events) => `${kind}:${kind[0]}${100 + events.filter((event) => event.event === kind).length}`;

// -s takes a session ID or a block, which names the session that holds it.
function sessionFor(target, sessions) {
	return sessions.find((session) => session.session_id === target || session.windows.some((window) => window.blocks.includes(target)));
}

function handle() {
	const { sessions, events } = world();
	switch (key) {
		case "ls":
			return ok({ sessions: sessions.map(({ session_id: id, label }) => ({ session_id: id, label })) });
		case "new": {
			const [label] = positional();
			const session = nextId("session", events);
			const window = nextId("window", events);
			const block = nextId("block", events);
			append("events.jsonl", { event: "session", session_id: session, label });
			append("events.jsonl", { event: "window", session_id: session, window_id: window, label: flag("--window") ?? "Window" });
			append("events.jsonl", { event: "block", window_id: window, block_id: block, cwd: flag("-c") });
			return ok({ session_id: session, initial_windows: [{ window_id: window, block_ids: [block], revision: 1 }] });
		}
		case "window ls": {
			const session = sessionFor(flag("-s"), sessions);
			if (!session) return fail(`session target "${flag("-s")}" not found`, 3);
			return ok({ session_id: session.session_id, windows: session.windows.map((window) => ({ window_id: window.window_id, label: window.label, layers: [{ kind: "tiled", blocks: window.blocks.map((block) => ({ block_id: block })) }] })) });
		}
		case "window new": {
			const session = sessionFor(flag("-s"), sessions);
			if (!session) return fail(`session target "${flag("-s")}" not found`, 3);
			const [label] = positional();
			const window = nextId("window", events);
			const block = nextId("block", events);
			append("events.jsonl", { event: "window", session_id: session.session_id, window_id: window, label });
			append("events.jsonl", { event: "block", window_id: window, block_id: block, cwd: flag("-c") });
			return ok({ window_id: window, block_ids: [block], revision: 2 });
		}
		case "split": {
			const anchor = flag("-b");
			const window = sessions.flatMap((session) => session.windows).find((candidate) => candidate.blocks.includes(anchor));
			if (!window) return fail(`block target "${anchor}" not found`, 3);
			const block = nextId("block", events);
			append("events.jsonl", { event: "block", window_id: window.window_id, block_id: block, cwd: flag("-c") });
			return ok({ anchor_id: anchor, block_ids: [block], split_ids: ["split:x"], revision: 3 });
		}
		case "block call":
			return ok({ columns: config.columns ?? 200, rows: config.rows ?? 40 });
		case "block inspect": {
			const [block] = positional();
			// -s limits the search to that session, as the real CLI does.
			const live = (sessionFor(flag("-s"), sessions)?.windows ?? []).some((window) => window.blocks.includes(block));
			return live ? ok({ block: { block_id: block } }) : fail(`block target "${block}" not found`, 3);
		}
		case "send": {
			const block = flag("-b");
			const [text] = positional();
			if (!config.noRun) spawn("bash", ["-c", text], { detached: true, stdio: "ignore", env: { ...process.env, REX_BLOCK: block } }).unref();
			return ok();
		}
		case "block close":
			for (const block of positional()) append("events.jsonl", { event: "close", block_id: block });
			return ok();
		default:
			return ok();
	}
}

append("calls.jsonl", { caller, key, args: rest, at: Date.now() });
if ((config.hang ?? []).includes(key)) {
	setTimeout(() => {}, HANG_MS);
} else {
	const { code, stdout = "", stderr = "" } = handle();
	setTimeout(() => {
		process.stdout.write(stdout);
		process.stderr.write(stderr);
		process.exitCode = code;
	}, config.delayMs?.[key] ?? 0);
}
