const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { spawnInGroup } = require("./lib/test-process.js");
const { buildPaneCommand, createRex, parseArgs, resolveSurface, run, shellQuote, taskState } = require("./agent-surface.js");
const rexAdapter = require("./agent-surface/rex.js");

const SURFACE = path.join(__dirname, "agent-surface.js");
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check, { timeoutMs = 8000, what = "condition" } = {}) {
	const deadline = Date.now() + timeoutMs;
	while (!check()) {
		if (Date.now() > deadline) assert.fail(`timed out waiting for ${what}`);
		await sleep(20);
	}
}

function tempScript(body = "exit 0", dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-rex-")), name = "run.sh") {
	const script = path.join(dir, name);
	fs.writeFileSync(script, `${body}\n`);
	return script;
}

// The OSC 7501 reports in terminal output, with title and msg decoded.
function statusReports(output) {
	const decode = (value) => (value === undefined ? undefined : Buffer.from(value, "base64").toString("utf8"));
	return [...output.matchAll(/\x1b\]7501;([^\x1b]*)\x1b\\/gu)].map(([, body]) => {
		const fields = Object.fromEntries(body.split(":").map((pair) => pair.split("=").length > 2 ? [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)] : pair.split("=")));
		return { state: fields.state, app: fields.app, title: decode(fields.title), msg: decode(fields.msg) };
	});
}

// The task status file's report: what the task session's root block shows next.
function taskStatus(script) {
	const file = rexAdapter.taskStatusFileFor(script);
	if (!fs.existsSync(file)) return null;
	const line = fs.readFileSync(file, "utf8").trim();
	return statusReports(`\x1b]7501;${line.slice(line.indexOf(" ") + 1)}\x1b\\`)[0];
}

const PLANNER = { session_id: "session:planner", label: "planner", windows: [{ window_id: "window:planner", label: "Main", blocks: ["block:planner"] }] };

// A Rex server served by scripts/fixtures/fake-rex.js, which keeps its state across
// processes: real pane runners call it, and its `send` starts them. The caller is
// block:planner in session:planner.
function rexServer({ plannerWindows = [], ...config } = {}) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-fake-rex-"));
	const bin = path.join(dir, "rex");
	fs.writeFileSync(bin, `#!/bin/sh\nexec ${shellQuote(process.execPath)} ${shellQuote(path.join(__dirname, "fixtures", "fake-rex.js"))} "$@"\n`, { mode: 0o755 });
	const planner = { ...PLANNER, windows: [...PLANNER.windows, ...plannerWindows] };
	fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({ ...config, sessions: [planner, ...(config.sessions ?? [])] }));
	const lines = (file) => (fs.existsSync(path.join(dir, file)) ? fs.readFileSync(path.join(dir, file), "utf8").split("\n").filter(Boolean).map((line) => JSON.parse(line)) : []);
	return {
		env: { PATH: process.env.PATH, VPK_REX_BIN: bin, FAKE_REX_DIR: dir, REX_BLOCK: "block:planner" },
		calls: () => lines("calls.jsonl"),
		call: (key) => lines("calls.jsonl").find((entry) => entry.key === key && entry.caller === "block:planner"),
		closed: (block) => lines("events.jsonl").some((event) => event.event === "close" && event.block_id === block),
		close: (block) => fs.appendFileSync(path.join(dir, "events.jsonl"), `${JSON.stringify({ event: "close", block_id: block })}\n`),
	};
}

async function runRex(server, argv) {
	const lines = [];
	const status = await run(parseArgs(["run", ...argv, "--surface", "rex"]), { env: server.env, log: (line) => lines.push(JSON.parse(line)), pollIntervalMs: 20 });
	return { status, lines };
}

// ── Surface resolution ────────────────────────────────────────────────────────

test("auto surface: herdr inside herdr, even inside Rex; Rex when only REX_BLOCK is set; else inline", () => {
	assert.equal(resolveSurface("auto", { HERDR_ENV: "1", REX_BLOCK: "block:x" }), "herdr");
	assert.equal(resolveSurface("auto", { HERDR_ENV: "1" }), "herdr");
	assert.equal(resolveSurface("auto", { REX_BLOCK: "block:x" }), "rex");
	assert.equal(resolveSurface("auto", {}), "inline");
	assert.equal(resolveSurface("rex", {}), "rex");
	assert.equal(parseArgs(["run", "--script", "a.sh", "--label", "vpk-fix-x", "--surface", "rex"]).surface, "rex");
	assert.throws(() => parseArgs(["run", "--script", "a.sh", "--label", "vpk-fix-x", "--surface", "tmux"]), /--surface must be auto, herdr, rex, or inline/u);
});

// ── Placement ─────────────────────────────────────────────────────────────────

test("rex: a one-off run gets a new window labelled --label in the caller's session, then closes itself", async () => {
	const server = rexServer();
	const script = tempScript("exit 3");
	const { status, lines } = await runRex(server, ["--script", script, "--label", "vpk-audit-x"]);
	assert.equal(status, 3);
	assert.deepEqual(server.call("window new").args, ["-s", "block:planner", "vpk-audit-x", "-c", process.cwd(), "--focus=false", "--json"]);
	assert.deepEqual(server.call("send").args, ["-s", "block:planner", "-b", "block:b100", "--submit", `bash '${script}.pane.sh'`]);
	assert.deepEqual(lines, [{ surface: "rex", session_id: null, window_id: "window:w100", block_id: "block:b100", exit_file: `${script}.exit` }, { exit: 3 }]);
	await waitFor(() => server.closed("block:b100"), { what: "the block to close itself" });
	assert.equal(server.calls().some(({ key }) => key === "ls" || key === "new"), false, "no session for a one-off run");
});

test("rex: a group gets one window labelled with the group, then a split beside its last block per run", async () => {
	const server = rexServer();
	const first = tempScript("exit 0");
	await runRex(server, ["--script", first, "--label", "vpk-audit-x-1", "--group", "vpk-audit-x"]);
	assert.deepEqual(server.call("window new").args.slice(0, 3), ["-s", "block:planner", "vpk-audit-x"]);

	// The group's window is still open with two blocks: the next run splits beside the last.
	const wide = rexServer({ columns: 200, rows: 40, plannerWindows: [{ window_id: "window:g", label: "vpk-audit-x", blocks: ["block:g1", "block:g2"] }] });
	const second = tempScript("exit 0");
	await runRex(wide, ["--script", second, "--label", "vpk-audit-x-2", "--group", "vpk-audit-x"]);
	assert.equal(wide.call("window new"), undefined);
	assert.deepEqual(wide.call("block call").args, ["-s", "block:planner", "-b", "block:g2", "size"]);
	assert.deepEqual(wide.call("split").args, ["-s", "block:planner", "-b", "block:g2", "--split=right", "--focus=false", "-c", process.cwd(), "--json"]);
	assert.deepEqual(wide.call("send").args.slice(0, 4), ["-s", "block:planner", "-b", "block:b100"]);

	const tall = rexServer({ columns: 80, rows: 60, plannerWindows: [{ window_id: "window:g", label: "vpk-audit-x", blocks: ["block:g1"] }] });
	await runRex(tall, ["--script", tempScript("exit 0"), "--label", "vpk-audit-x-3", "--group", "vpk-audit-x"]);
	assert.equal(tall.call("split").args[4], "--split=below");
});

test("rex: a writing task gets a session labelled --label in the worktree; its first block runs it and holds", async () => {
	const server = rexServer();
	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	const script = tempScript("exit 3");
	const { status, lines } = await runRex(server, ["--script", script, "--label", "vpk-fix-x", "--worktree", tree]);
	assert.equal(status, 3);
	assert.deepEqual(server.call("new").args, ["vpk-fix-x", "-c", tree, "--window", "vpk-fix-x", "--json"]);
	assert.deepEqual(server.call("send").args.slice(0, 4), ["-s", "session:s100", "-b", "block:b100"]);
	assert.deepEqual(lines[0], { surface: "rex", session_id: "session:s100", window_id: "window:w100", block_id: "block:b100", exit_file: `${script}.exit` });
	const runner = fs.readFileSync(`${script}.pane.sh`, "utf8").trimEnd();
	assert.equal(runner.includes("block close"), false, "closing the first block would close the task session");
	assert.match(runner, /printf '\\nPress Enter for a shell\.\\n'; read -r _; kill "\$rl" 2>\/dev\/null$/u);
	assert.match(runner, /task-state "\$@" --surface rex --label 'vpk-fix-x' --script '[^']+' --pid \$\$/u);
	// The fake's block has no terminal, so the read ends at once; the task's last state stays.
	await waitFor(() => taskStatus(script)?.state === "error", { what: "the task's final state" });
	assert.deepEqual(taskStatus(script), { state: "error", app: "vpk-worker", title: "vpk-fix-x", msg: "failed · exit 3" });
	assert.equal(server.closed("block:b100"), false);
});

test("rex: a writing task reuses its session: a split in the same-label window, else a new window", async () => {
	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	const task = { session_id: "session:task", label: "vpk-fix-x", windows: [{ window_id: "window:t1", label: "vpk-fix-x", blocks: ["block:root"] }] };
	const server = rexServer({ sessions: [task] });
	await runRex(server, ["--script", tempScript("exit 0"), "--label", "vpk-fix-x", "--worktree", tree]);
	assert.equal(server.call("new"), undefined);
	assert.deepEqual(server.call("window ls").args, ["-s", "session:task", "--json"]);
	assert.deepEqual(server.call("split").args, ["-s", "session:task", "-b", "block:root", "--split=right", "--focus=false", "-c", tree, "--json"]);
	assert.deepEqual(server.call("send").args.slice(0, 4), ["-s", "session:task", "-b", "block:b100"]);
	await waitFor(() => server.closed("block:b100"), { what: "the run's block to close itself" });
	assert.equal(server.closed("block:root"), false);

	const other = rexServer({ sessions: [task] });
	await runRex(other, ["--script", tempScript("exit 0"), "--label", "vpk-fix-x", "--group", "vpk-fix-y", "--worktree", tree]);
	assert.deepEqual(other.call("window new").args, ["-s", "session:task", "vpk-fix-y", "-c", tree, "--focus=false", "--json"]);
});

test("rex: a task records its session ID and later runs use it, never another session with the same label", async () => {
	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	// Listed first, so a lookup by label alone would pick it.
	const stranger = { session_id: "session:stranger", label: "vpk-fix-x", windows: [{ window_id: "window:s1", label: "vpk-fix-x", blocks: ["block:theirs"] }] };
	const task = { session_id: "session:task", label: "vpk-fix-x", windows: [{ window_id: "window:t1", label: "vpk-fix-x", blocks: ["block:root"] }] };
	const server = rexServer({ sessions: [stranger, task] });
	const script = tempScript("exit 0");
	fs.writeFileSync(rexAdapter.taskSessionFileFor(script), "session:task\n");
	await runRex(server, ["--script", script, "--label", "vpk-fix-x", "--worktree", tree]);
	assert.deepEqual(server.call("split").args.slice(0, 4), ["-s", "session:task", "-b", "block:root"]);

	// A recorded session that is gone is replaced by a new one, not by the stranger's.
	const gone = rexServer({ sessions: [stranger] });
	const next = tempScript("exit 0");
	fs.writeFileSync(rexAdapter.taskSessionFileFor(next), "session:task\n");
	const { lines } = await runRex(gone, ["--script", next, "--label", "vpk-fix-x", "--worktree", tree]);
	assert.equal(lines[0].session_id, "session:s100");
	assert.equal(gone.call("split"), undefined);
	assert.equal(fs.readFileSync(rexAdapter.taskSessionFileFor(next), "utf8"), "session:s100\n");
});

test("rex: two first runs of one task started together share one session", async () => {
	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	const server = rexServer({ delayMs: { ls: 150, new: 150 } });
	const first = tempScript("exit 0");
	const second = tempScript("exit 0", path.dirname(first), "run-2.sh");
	const launch = (script) => new Promise((resolve) => {
		spawn(process.execPath, [SURFACE, "run", "--script", script, "--label", "vpk-fix-x", "--worktree", tree, "--surface", "rex", "--no-wait"], { env: server.env, stdio: "ignore" }).on("exit", resolve);
	});
	assert.deepEqual(await Promise.all([launch(first), launch(second)]), [0, 0]);
	assert.equal(server.calls().filter(({ key, caller }) => key === "new" && caller === "block:planner").length, 1);
});

test("rex: a run whose tab moved to another session is still alive", () => {
	const calls = [];
	const rex = (args) => { calls.push(args); return {}; };
	assert.equal(rexAdapter.surface.isAlive(rex, { session: "block:planner", block_id: "block:b1" }), true);
	assert.deepEqual(calls, [["block", "inspect", "-s", "block:b1", "block:b1", "--json"]]);
});

test("rex surface outside a Rex pane fails loudly", async () => {
	await assert.rejects(run(parseArgs(["run", "--script", tempScript(), "--label", "vpk-fix-x", "--surface", "rex"]), { env: {}, rex: () => ({}), log: () => {} }), /REX_BLOCK is not set/u);
});

// ── The pane command ──────────────────────────────────────────────────────────

// Runs the Rex pane command in bash against a fake rex that logs each call, and whether
// the exit file already held the status when `block close` ran.
function runRexPane({ body, label = "vpk-feat-live-probe", closeOnExit, task = null, rexBody = 'printf "%s\\n" "$*" >> "$LOG"' }) {
	const script = tempScript(body);
	const dir = path.dirname(script);
	const bin = path.join(dir, "fake-rex");
	const log = path.join(dir, "rex.log");
	const exitFile = `${script}.exit`;
	const closeProbe = `if [ "$3 $4" = "block close" ]; then printf 'exit-file-at-close:%s\\n' "$(cat "$EXIT_FILE" 2>/dev/null)" >> "$LOG"; fi`;
	fs.writeFileSync(bin, `#!/bin/sh\n${closeProbe}\n${rexBody}\n`, { mode: 0o755 });
	const command = buildPaneCommand({ script, exitFile, label, closeOnExit, task, surface: "rex" });
	const result = spawnSync("bash", ["-c", command], { encoding: "utf8", env: { PATH: process.env.PATH, VPK_REX_BIN: bin, REX_BLOCK: "block:b7", LOG: log, EXIT_FILE: exitFile } });
	const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n") : []);
	return { command, result, exit: fs.readFileSync(exitFile, "utf8").trim(), calls, script };
}

test("rex pane: reports working with the label as its status title, names its block, and closes after the exit file", async () => {
	const { result, exit, calls, command } = runRexPane({ body: "exit 7" });
	assert.equal(exit, "7");
	assert.deepEqual(statusReports(result.stdout), [{ state: "working", app: "vpk-worker", title: "vpk-feat-live-probe", msg: undefined }]);
	await waitFor(() => calls().includes("--timeout 3000ms block rename block:b7 vpk-feat-live-probe"), { what: "the detached rename" });
	assert.ok(calls().includes("--timeout 3000ms block close block:b7"));
	assert.ok(calls().includes("exit-file-at-close:7"));
	assert.match(command, /> '[^']+\.exit'; "\$r" --timeout 3000ms block close "\$REX_BLOCK" >\/dev\/null 2>&1$/u);
	assert.doesNotMatch(command, /HERDR|herdr/u);
});

test("rex pane: a broken or missing rex never changes the recorded exit status", () => {
	assert.equal(runRexPane({ body: "exit 5", rexBody: "echo boom >&2; exit 9" }).exit, "5");
	const script = tempScript("exit 0");
	spawnSync("bash", ["-c", buildPaneCommand({ script, exitFile: `${script}.exit`, label: "vpk-fix-x", surface: "rex" })], { env: { PATH: process.env.PATH, VPK_REX_BIN: "/nonexistent/rex", REX_BLOCK: "block:b7" } });
	assert.equal(fs.readFileSync(`${script}.exit`, "utf8").trim(), "0");
});

test("rex pane: the first block of a new task session never closes and holds at Press Enter", () => {
	const { exit, calls, command } = runRexPane({ body: "exit 3", closeOnExit: false, task: { sessionId: "session:t" } });
	assert.equal(exit, "3");
	assert.equal(calls().some((line) => line.includes("block close")), false);
	assert.ok(command.indexOf("rs; printf '\\nPress Enter") > command.indexOf(`ts end --exit "$s"`), "the final state is shown before the hold");
});

// ── Timeouts and closed blocks ────────────────────────────────────────────────

test("rex: every wrapper call times out after 3 s, and a hung placement fails the launch", async () => {
	const server = rexServer({ hang: ["window new"] });
	const before = Date.now();
	await assert.rejects(runRex(server, ["--script", tempScript(), "--label", "vpk-fix-x"]), /rex window new timed out after 3000ms/u);
	assert.ok(Date.now() - before < 6000);
	// Rex's own request limit is passed too, so a hung connection ends on Rex's side first.
	const seen = [];
	const probe = path.join(server.env.FAKE_REX_DIR, "argv-rex");
	fs.writeFileSync(probe, `#!/bin/sh\nprintf '%s ' "$@" > ${shellQuote(path.join(server.env.FAKE_REX_DIR, "argv"))}\necho '{}'\n`, { mode: 0o755 });
	createRex({ ...server.env, VPK_REX_BIN: probe })(["ls", "--json"]);
	seen.push(fs.readFileSync(path.join(server.env.FAKE_REX_DIR, "argv"), "utf8").trim());
	assert.deepEqual(seen, ["--timeout 3000ms ls --json"]);
});

test("rex: a hung rex inside the pane never delays the exit file", async (t) => {
	const server = rexServer({ hang: ["block rename", "block close"] });
	const script = tempScript('touch "$0.started"');
	const begin = Date.now();
	const child = spawnInGroup("bash", ["-c", buildPaneCommand({ script, exitFile: `${script}.exit`, label: "vpk-fix-x", surface: "rex" })], { env: { ...server.env, REX_BLOCK: "block:b7" }, stdio: "ignore" }, { t });
	await waitFor(() => fs.existsSync(`${script}.exit`) && fs.readFileSync(`${script}.exit`, "utf8").trim() === "0", { timeoutMs: 2500, what: "the exit file despite the hung rex" });
	assert.ok(Date.now() - begin < 2500);
	child.kill("SIGKILL");
});

test("rex: a block closed before its exit file is an error, not a hang; a timed-out check is not a close", async () => {
	const server = rexServer({ noRun: true });
	const script = tempScript("exit 0");
	const running = runRex(server, ["--script", script, "--label", "vpk-fix-x"]);
	await waitFor(() => server.call("send") !== undefined, { what: "the launch" });
	server.close("block:b100");
	await assert.rejects(running, /surface closed before .*\.exit was written/u);

	const timedOut = () => { throw Object.assign(new Error("rex block inspect timed out after 3000ms"), { code: "ETIMEDOUT" }); };
	assert.equal(rexAdapter.surface.isAlive(timedOut, { session: "block:planner", block_id: "block:b1" }), true);
	assert.equal(rexAdapter.surface.isAlive(() => { throw new Error("rex block inspect failed: not found"); }, { session: "block:planner", block_id: "block:b1" }), false);
});

// ── Task state across overlapping runs ────────────────────────────────────────

// One task directory; each script marks that it started, then waits for its .go file.
function taskScripts(...exits) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-rex-task-"));
	return exits.map((exit, index) => tempScript(`touch "$0.started"\nwhile [ ! -f "$0.go" ]; do sleep 0.02; done\nexit ${exit}`, dir, index === 0 ? "run.sh" : `run-${index}.sh`));
}
const started = (script) => fs.existsSync(`${script}.started`);
const release = (script) => fs.writeFileSync(`${script}.go`, "");

const TASK_SESSION = { session_id: "session:task", label: "vpk-fix-x", windows: [{ window_id: "window:t1", label: "vpk-fix-x", blocks: ["block:root"] }] };

function launch(server, tree, script) {
	return new Promise((resolve) => {
		const child = spawnInGroup(process.execPath, [SURFACE, "run", "--script", script, "--label", "vpk-fix-x", "--worktree", tree, "--no-wait", "--surface", "rex"], { env: server.env });
		child.on("close", resolve);
	});
}

test("rex task: two runs ending together leave the task done, not working", async () => {
	const server = rexServer({ sessions: [TASK_SESSION] });
	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	const [first, second] = taskScripts(0, 0);
	await launch(server, tree, first);
	await launch(server, tree, second);
	await waitFor(() => started(first) && started(second) && taskStatus(first)?.state === "working", { what: "both runs to start" });
	release(first);
	release(second);
	await waitFor(() => server.closed("block:b100") && server.closed("block:b101"), { what: "both blocks to close" });
	assert.equal(taskStatus(first).state, "done");
	assert.equal(fs.readdirSync(path.join(path.dirname(first), "live-runs")).filter((file) => file.endsWith(".json")).length, 0);
});

test("rex task: a run ending while another runs leaves working until the last ends, then error", async () => {
	const server = rexServer({ sessions: [TASK_SESSION] });
	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	const [first, second] = taskScripts(0, 7);
	await launch(server, tree, first);
	await launch(server, tree, second);
	await waitFor(() => started(first) && started(second), { what: "both runs to start" });
	release(first);
	await waitFor(() => server.closed("block:b100"), { what: "the first run to end" });
	assert.deepEqual([taskStatus(first).state, taskStatus(first).msg], ["working", "working · run-1.sh"]);
	release(second);
	await waitFor(() => server.closed("block:b101"), { what: "the second run to end" });
	assert.deepEqual(taskStatus(first), { state: "error", app: "vpk-worker", title: "vpk-fix-x", msg: "failed · exit 7" });
});

test("rex task: the held first block shows each task state as it changes, ending with the last run's", async (t) => {
	const server = rexServer({ sessions: [TASK_SESSION] });
	const [root, later] = taskScripts(0, 0);
	release(root);
	// The first block of a new task session: stdin stays open, as a terminal's does, so it holds.
	const command = buildPaneCommand({ script: root, exitFile: `${root}.exit`, label: "vpk-fix-x", closeOnExit: false, task: { sessionId: "session:task" }, surface: "rex" });
	fs.writeFileSync(`${root}.pane.sh`, `${command}\n`);
	const child = spawnInGroup("bash", [`${root}.pane.sh`], { env: { ...server.env, REX_BLOCK: "block:root" } }, { t });
	let output = "";
	let exit = null;
	child.stdout.on("data", (chunk) => { output += chunk; });
	child.on("exit", (code) => { exit = code; });
	await waitFor(() => output.includes("Press Enter for a shell.") && statusReports(output).at(-1)?.state === "done", { what: "the hold with done" });

	const tree = fs.mkdtempSync(path.join(os.tmpdir(), "agent-surface-tree-"));
	await launch(server, tree, later);
	await waitFor(() => statusReports(output).at(-1)?.state === "working", { what: "the relayed working" });
	release(later);
	await waitFor(() => statusReports(output).at(-1)?.msg === "done · run-1.sh", { what: "the relayed final state" });
	// The block's own working first; a state that lasted under the relay's one-second tick may be skipped.
	const states = statusReports(output).map(({ state, title, msg }) => [state, title, msg ?? null].join(" | "));
	assert.equal(states[0], "working | vpk-fix-x | ");
	const expected = ["done | vpk-fix-x | done · run.sh", "working | vpk-fix-x | working · run-1.sh", "done | vpk-fix-x | done · run-1.sh"];
	assert.deepEqual(states.filter((line) => expected.includes(line)).filter((line, index, all) => line !== all[index - 1]), expected);
	assert.equal(exit, null, "still holding");
	child.stdin.write("\n");
	await waitFor(() => exit !== null, { what: "the hold to end on Enter" });
	assert.equal(exit, 0);
});

test("rex task-state: a report needs only --label, and bad arguments still exit 0", () => {
	const script = tempScript();
	const logs = [];
	assert.equal(taskState(["start", "--surface", "rex", "--script", script, "--pid", String(process.pid)], { log: (line) => logs.push(line) }), 0);
	assert.match(logs[0], /task workspace state not reported: usage/u);
	assert.equal(taskState(["start", "--surface", "rex", "--label", "vpk-fix-x", "--script", script, "--pid", String(process.pid)], { log: (line) => logs.push(line) }), 0);
	assert.equal(logs.length, 1, "a written status logs nothing");
	assert.deepEqual(taskStatus(script), { state: "working", app: "vpk-worker", title: "vpk-fix-x", msg: "working · run.sh" });
});
