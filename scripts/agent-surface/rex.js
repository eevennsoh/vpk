// The Rex adapter of scripts/agent-surface.js: where a run lands in Rex, how it is
// launched and watched, what its pane reports, and the task session's status. Rex calls
// a tab a window and a pane a block. Conventions: .agents/docs/rex.md.

const fs = require("node:fs");
const path = require("node:path");

const { REPORT_AGENT, SURFACE_TIMEOUT_MS, background, createCli, shellQuote, splitDirection } = require("./common.js");

function createRex(env = process.env, { timeoutMs = SURFACE_TIMEOUT_MS } = {}) {
	// Rex's own request limit, with createCli's kill as the backstop for a hung connection.
	const parse = (stdout) => (stdout.trim() ? JSON.parse(stdout) : {});
	return createCli("rex", env.VPK_REX_BIN || "rex", env, { timeoutMs, prefix: ["--timeout", `${timeoutMs}ms`], parse });
}

// Program Status Protocol (OSC 7501) reports. Each replaces its record whole, so every
// report carries app and title; free text is base64. `working` drops when the pane's
// process exits or a shell prompt returns; `done` and `error` survive both.
const b64 = (text) => Buffer.from(text, "utf8").toString("base64");

function statusReport({ state, label, message = null }) {
	return `state=${state}:app=${REPORT_AGENT}:title=${b64(label)}${message ? `:msg=${b64(message)}` : ""}`;
}

// The OSC printf for a report: printf turns \033 into ESC and \\ into the backslash of ST.
const oscPrintf = (body) => `printf '\\033]7501;${body}\\033\\\\'`;

// herdr's task states, as Rex states that outlive the run: idle (exit 0) becomes done and
// blocked (non-zero) becomes error, because Rex drops a blocked record at the next prompt.
const TASK_STATES = { working: "working", idle: "done", blocked: "error" };

// The task's status, written by every run's task-state call under the registry lock and
// shown by the task session's root pane (see paneSteps): `<seq> <OSC 7501 body>`.
function taskStatusFileFor(script) {
	return path.join(path.dirname(script), "live-runs.status");
}

// The task's Rex session ID, written when a run creates or first finds the session, so
// later runs (and vpk-git-clean) address that session and no other with its label.
function taskSessionFileFor(script) {
	return path.join(path.dirname(script), "rex-session");
}

function windowsIn(rex, session) {
	return rex(["window", "ls", "-s", session, "--json"]);
}

function newWindow(rex, session, label, cwd) {
	const created = rex(["window", "new", "-s", session, label, "-c", cwd, "--focus=false", "--json"]);
	return { block_id: created.block_ids[0], window_id: created.window_id };
}

// Beside the window's last block, right when it is wide and below when it is tall.
function splitIntoWindow(rex, session, window, cwd) {
	const layer = window.layers.find((candidate) => candidate.kind === "tiled") ?? window.layers[0];
	const anchor = layer.blocks.at(-1).block_id;
	const { columns, rows } = rex(["block", "call", "-s", session, "-b", anchor, "size"]);
	const direction = splitDirection({ width: columns, height: rows }) === "right" ? "right" : "below";
	const created = rex(["split", "-s", session, "-b", anchor, `--split=${direction}`, "--focus=false", "-c", cwd, "--json"]);
	return { block_id: created.block_ids[0], window_id: window.window_id };
}

// The window labelled `label` in `session`, split per run, or a new one.
function blockInWindow(rex, session, label, cwd) {
	const { session_id: sessionId, windows } = windowsIn(rex, session);
	const existing = windows.find((window) => window.label === label);
	const placed = existing ? splitIntoWindow(rex, session, existing, cwd) : newWindow(rex, session, label, cwd);
	return { session, session_id: sessionId ?? null, ...placed };
}

// Returns the block to run in, and whether it may close on exit: never the first block of
// a task session it just created. `session` is the -s target of later calls: the task
// session's ID, or the caller's block, which names the caller's session.
function placeBlock(rex, options, env = process.env) {
	if (options.worktree) {
		// The task's session is the one its directory recorded, while that one lives. Labels
		// are not unique in Rex, so a label only finds the session of a task that has no
		// record yet; a recorded session that is gone is replaced, never guessed by label.
		const sessionFile = taskSessionFileFor(options.script);
		const recorded = fs.existsSync(sessionFile) ? fs.readFileSync(sessionFile, "utf8").trim() : "";
		const { sessions = [] } = rex(["ls", "--json"]);
		const existing = recorded
			? sessions.find((session) => session.session_id === recorded)
			: sessions.find((session) => session.label === options.label);
		if (!existing) {
			const created = rex(["new", options.label, "-c", options.worktree, "--window", options.label, "--json"]);
			fs.writeFileSync(sessionFile, `${created.session_id}\n`);
			const [first] = created.initial_windows;
			const pane = { session: created.session_id, session_id: created.session_id, window_id: first.window_id, block_id: first.block_ids[0] };
			return { pane, closeOnExit: false, task: { sessionId: created.session_id } };
		}
		if (!recorded) fs.writeFileSync(sessionFile, `${existing.session_id}\n`);
		const pane = blockInWindow(rex, existing.session_id, options.group ?? options.label, options.worktree);
		return { pane, closeOnExit: true, task: { sessionId: existing.session_id } };
	}

	const caller = env.REX_BLOCK;
	if (!caller) throw new Error("REX_BLOCK is not set; run inside a Rex pane or pass --surface inline");
	if (options.group) return { pane: blockInWindow(rex, caller, options.group, options.cwd), closeOnExit: true };
	return { pane: { session: caller, session_id: null, ...newWindow(rex, caller, options.label, options.cwd) }, closeOnExit: true };
}

// A Rex that timed out says nothing about the block, so the wait goes on. The block names
// its own session (-s limits the search), so a tab moved to another session is still found.
function blockAlive(rex, pane) {
	try {
		rex(["block", "inspect", "-s", pane.block_id, pane.block_id, "--json"]);
		return true;
	} catch (error) {
		return error.code === "ETIMEDOUT";
	}
}

// The pane's Rex steps (see buildPaneCommand). A block's status can only be set by a
// process writing to its terminal (no Rex method sets another block's), so the pane
// reports working itself, and the task session's first block, held after its run,
// relays the task status file: `rs` prints the file's report when it changed, a
// background loop calls it once a second while the runner ($$) lives, the runner calls
// it once more before its hold, and the loop stops when the hold ends. The status the
// file held before this runner started is never shown.
function paneSteps({ script, label, task, closeOnExit }) {
	const relay = task && !closeOnExit ? [
		`sf=${shellQuote(taskStatusFileFor(script))}; l=""; read -r l 2>/dev/null < "$sf"`,
		`rs() { c=""; read -r c 2>/dev/null < "$sf"; if [ -n "$c" ] && [ "$c" != "$l" ]; then l="$c"; printf '\\033]7501;%s\\033\\\\' "${"$"}{c#* }"; fi; }`,
		`( while kill -0 $$ 2>/dev/null; do rs; sleep 1; done ) & rl=$!`,
	] : [];
	return {
		start: [
			`r="${"$"}{VPK_REX_BIN:-rex}"`,
			oscPrintf(statusReport({ state: "working", label })),
			background(`"$r" --timeout ${SURFACE_TIMEOUT_MS}ms block rename "$REX_BLOCK" ${shellQuote(label)}`),
			...relay,
		],
		taskArgs: task ? ` --surface rex --label ${shellQuote(label)}` : "",
		close: `"$r" --timeout ${SURFACE_TIMEOUT_MS}ms block close "$REX_BLOCK" >/dev/null 2>&1`,
		beforeHold: relay.length > 0 ? ["rs"] : [],
		afterHold: relay.length > 0 ? [`kill "$rl" 2>/dev/null`] : [],
	};
}

// The task-state call's report: the status file, replaced atomically, for the root
// block's relay. Rex has no call to make, so nothing here can time out.
function reportTaskState(_rex, { script, label, state, message, seq }) {
	const file = taskStatusFileFor(script);
	const staging = `${file}.${process.pid}`;
	fs.writeFileSync(staging, `${seq} ${statusReport({ state: TASK_STATES[state] ?? state, label, message })}\n`);
	fs.renameSync(staging, file);
	return "reported";
}

const surface = {
	name: "rex",
	createClient: createRex,
	place: placeBlock,
	launch: (rex, pane, line) => rex(["send", "-s", pane.session, "-b", pane.block_id, "--submit", line]),
	describe: (pane) => ({ session_id: pane.session_id, window_id: pane.window_id, block_id: pane.block_id }),
	isAlive: blockAlive,
	paneSteps,
	reportTaskState,
	taskStateRequires: ["label"],
	paneEnv: "REX_BLOCK",
	// Finding or creating the task session is look-then-create, so two first runs of one
	// task take turns (see run in scripts/agent-surface.js).
	serializeTaskPlacement: true,
};

module.exports = {
	createRex,
	placeBlock,
	statusReport,
	surface,
	taskSessionFileFor,
	taskStatusFileFor,
};
