#!/usr/bin/env node

// Runs a prepared shell script in a visible terminal surface when the caller is
// inside herdr or Rex, and inline otherwise, then waits for it and exits with its status.
// Each run leaves <script>.start, <script>.exit, and a start and end line in the
// script directory's runs.jsonl.
//
//   node scripts/agent-surface.js run --script <file> --label <name> [--cwd <dir>]
//        [--worktree <path>] [--group <name>] [--no-wait] [--timeout-ms <n>]
//        [--surface auto|herdr|rex|inline]
//
// --label and --group are vpk-<type>-<slug>[-<pane>] names (SURFACE_NAME_PATTERN).
// auto picks herdr when HERDR_ENV=1 (herdr is the inner multiplexer when both are
// present), else Rex when REX_BLOCK is set, else inline. Each terminal is an adapter in
// scripts/agent-surface/: placement, launch, liveness, pane steps, and task reports.
//
// Placement inside herdr (Rex: a session, a window, and a block in their place, see
// scripts/agent-surface/rex.js):
//   --worktree <path>  the herdr workspace for that git worktree, opened from the main
//                      checkout so it lands in the sidebar even when the caller sits in
//                      a linked worktree; a new tab or split when it is already open
//   --group <name>     a tab with that label in the caller's workspace, split per run
//   neither            a new tab labelled --label in the caller's workspace
//
// A --worktree run also reports on the task workspace's root pane: working while any of its
// runs goes, then idle or blocked (taskState; Rex: done or error, shown by the task
// session's first block). `task-state` is the pane's call as its script starts and again
// once it has exited:
//
//   node scripts/agent-surface.js task-state start|end --root <pane> --workspace <id>
//        --script <file> --pid <runner pid> [--exit <status>] [--caller <pane>]
//   node scripts/agent-surface.js task-state start|end --surface rex --label <name>
//        --script <file> --pid <runner pid> [--exit <status>]

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const { liveRunsDirFor, runnerFileFor, runsFileFor, shellQuote, splitDirection } = require("./agent-surface/common.js");
const herdrAdapter = require("./agent-surface/herdr.js");
const rexAdapter = require("./agent-surface/rex.js");

// Each adapter: createClient(env) → its CLI with SURFACE_TIMEOUT_MS; place(client, options,
// env) → { pane, closeOnExit, task }; launch(client, pane, line); describe(pane) → the
// first JSON line's IDs; isAlive(client, pane); paneSteps(…) → the pane command's
// terminal steps; reportTaskState(client, report); taskStateRequires; paneEnv.
const SURFACES = { herdr: herdrAdapter.surface, rex: rexAdapter.surface };

const POLL_INTERVAL_MS = 1000;
// Longer than a lock holder can take: three terminal calls at SURFACE_TIMEOUT_MS.
const LOCK_STALE_MS = 20000;
const LOCK_POLL_MS = 25;
const PANE_CHECK_EVERY = 10;

// One name for every vpk-remote surface: herdr workspace, tab, and pane labels, and Rex
// session, window, and block labels.
const SURFACE_NAME_PATTERN = /^vpk-(feat|fix|refactor|perf|docs|chore|audit|research)-[a-z0-9]+(-[a-z0-9]+)*$/u;

function assertSurfaceName(flag, value) {
	if (!SURFACE_NAME_PATTERN.test(value)) {
		throw new Error(`${flag} ${JSON.stringify(value)} must be vpk-<type>-<slug>[-<pane>], lowercase kebab-case, with type one of feat, fix, refactor, perf, docs, chore, audit, research`);
	}
}

// The pane's task-state call. It never fails the run: it always exits 0.
function parseTaskStateArgs([phase, ...rest]) {
	const options = { phase };
	for (let index = 0; index < rest.length; index += 2) {
		const [flag, value] = [rest[index], rest[index + 1]];
		if (value === undefined) throw new Error(`${flag} needs a value`);
		const key = { "--root": "rootPaneId", "--workspace": "workspaceId", "--caller": "callerPaneId", "--script": "script", "--pid": "pid", "--exit": "status", "--surface": "surface", "--label": "label" }[flag];
		if (!key) throw new Error(`unknown option ${flag}`);
		options[key] = value;
	}
	const pid = Number(options.pid);
	options.surface ??= "herdr";
	const terminal = SURFACES[options.surface];
	if (!["start", "end"].includes(phase) || !terminal || terminal.taskStateRequires.some((key) => !options[key]) || !options.script || !Number.isInteger(pid) || pid <= 0 || (phase === "end" && options.status === undefined)) {
		throw new Error("usage: agent-surface.js task-state start|end (--root <pane> --workspace <id> [--caller <pane>] | --surface rex --label <name>) --script <file> --pid <runner pid> [--exit <status>]");
	}
	return { ...options, pid };
}

function parseArgs(argv) {
	const [command, ...rest] = argv;
	const options = { command, surface: "auto", wait: true, timeoutMs: 0 };
	for (let index = 0; index < rest.length; index += 1) {
		const flag = rest[index];
		const next = () => {
			const value = rest[index + 1];
			if (value === undefined) throw new Error(`${flag} needs a value`);
			index += 1;
			return value;
		};
		switch (flag) {
			case "--script": options.script = path.resolve(next()); break;
			case "--label": options.label = next(); break;
			case "--cwd": options.cwd = path.resolve(next()); break;
			case "--worktree": options.worktree = path.resolve(next()); break;
			case "--group": options.group = next(); break;
			case "--surface": options.surface = next(); break;
			case "--timeout-ms": options.timeoutMs = Number(next()); break;
			case "--no-wait": options.wait = false; break;
			default: throw new Error(`unknown option ${flag}`);
		}
	}
	if (options.command !== "run") throw new Error("usage: agent-surface.js run --script <file> --label <name> [options]");
	if (!options.script) throw new Error("--script is required");
	if (!options.label) throw new Error("--label is required");
	assertSurfaceName("--label", options.label);
	if (options.group !== undefined) assertSurfaceName("--group", options.group);
	if (!["auto", "herdr", "rex", "inline"].includes(options.surface)) throw new Error("--surface must be auto, herdr, rex, or inline");
	options.cwd ??= options.worktree ?? process.cwd();
	return options;
}

// herdr first: inside herdr inside Rex, herdr is the multiplexer the caller's pane is in.
function resolveSurface(requested, env = process.env) {
	if (requested !== "auto") return requested;
	if (env.HERDR_ENV === "1") return "herdr";
	return env.REX_BLOCK ? "rex" : "inline";
}

function exitFileFor(script) {
	return `${script}.exit`;
}

// Every run's start lands in <script>.start and runs.jsonl before launch, and its end in
// runs.jsonl as soon as the exit is seen. A run script can be reused, so status orders runs
// by these records, never by file times.
function startFileFor(script) {
	return `${script}.start`;
}

function recordStart(script, startedAt) {
	fs.writeFileSync(startFileFor(script), `${startedAt}\n`);
	fs.appendFileSync(runsFileFor(script), `${JSON.stringify({ script: path.basename(script), startedAt, endedAt: null, exit: null })}\n`);
}

// `head` is the task worktree's HEAD as the run ended, so status can tell a renamed branch
// from a landed one once the worktree is gone.
function recordEnd(script, startedAt, status, head = null) {
	fs.appendFileSync(runsFileFor(script), `${JSON.stringify({ script: path.basename(script), startedAt, endedAt: new Date().toISOString(), exit: status, ...(head ? { head } : {}) })}\n`);
}

function worktreeHead(worktree) {
	const result = spawnSync("git", ["-C", worktree, "rev-parse", "HEAD"], { encoding: "utf8" });
	return result.status === 0 ? result.stdout.trim() : null;
}

// The pane closes itself once the exit file is written, success or failure: the planner
// reports the outcome, and the terminal drops a tab when its last pane closes. The root
// pane of a workspace (Rex: session) opened for the run stays (`closeOnExit: false`),
// because closing it would close the task's workspace. A --worktree run (`task`) reports
// its task state as its script starts and again after the exit file. herdr clears a
// report once its pane is back at a shell prompt, so the root pane then holds at a read
// until the user presses Enter. `worktree` adds the worktree's HEAD to the run's end line.
// `surface` picks the terminal steps: its reports, the task-state call's arguments, and
// the close (paneSteps in scripts/agent-surface/<surface>.js).
function buildPaneCommand({ script, exitFile, label, seq = Date.now(), startedAt = new Date().toISOString(), closeOnExit = true, task = null, worktree = null, surface = "herdr" }) {
	const terminal = SURFACES[surface].paneSteps({ script, label, seq, task, closeOnExit });
	// The pane records the run's end itself, so it lands even with --no-wait or a dead
	// wrapper, and before the exit file, so status never sees an exit without it.
	const record = shellQuote(`${JSON.stringify({ script: path.basename(script), startedAt }).slice(0, -1)},`);
	// Milliseconds, like startedAt: BSD date has no %N, so the node running this wrapper
	// prints it. Should that fail, round up, so the end is never recorded before it happened.
	const endedAt = `"$(${shellQuote(process.execPath)} -e 'process.stdout.write(new Date().toISOString())' 2>/dev/null || date -u +%Y-%m-%dT%H:%M:%S.999Z)"`;
	// $$ is the pane runner, alive until the pane closes or its hold ends: the task's
	// registry of live runs checks that pid. `ts start|end` is the task-state call.
	const taskSteps = task ? [
		`ts() { ${shellQuote(process.execPath)} ${shellQuote(__filename)} task-state "$@"${terminal.taskArgs} --script ${shellQuote(script)} --pid $$; }`,
		// In the background, so a slow terminal or a held lock never delays the script; the
		// end waits for it, so a run never unregisters before it has registered.
		"{ ts start; } & t=$!",
		// A runner killed mid-run (its pane closed) still unregisters, so the workspace does
		// not stay working; only SIGKILL skips this, and the registry prunes that run.
		`trap 'wait "$t" 2>/dev/null; ts end --exit "${"$"}{s:-1}" >/dev/null 2>&1' EXIT`,
	] : [];
	const head = worktree ? `,"head":"%s"` : "";
	const steps = [
		...terminal.start,
		...taskSteps,
		`bash ${shellQuote(script)}; s=$?`,
		...(worktree ? [`hd="$(git -C ${shellQuote(worktree)} rev-parse HEAD 2>/dev/null)"`] : []),
		`printf '%s"endedAt":"%s","exit":%s${head}}\\n' ${record} ${endedAt} "$s"${worktree ? ' "$hd"' : ""} 2>/dev/null >> ${shellQuote(runsFileFor(script))}`,
		// The exit file lands before the task report and the close, so neither delays the
		// waiting wrapper. The registry's lock, not this order, keeps a later run's working.
		`printf '%s\\n' "$s" > ${shellQuote(exitFile)}`,
	];
	if (task) steps.push(`wait "$t"`, `ts end --exit "$s"`, "trap - EXIT");
	if (closeOnExit) steps.push(terminal.close);
	else if (task) steps.push(...terminal.beforeHold, `printf '\\nPress Enter for a shell.\\n'`, "read -r _", ...terminal.afterHold);
	return steps.join("; ");
}

function endOfRunState(script, status) {
	return status === 0
		? { state: "idle", message: `done · ${path.basename(script)}` }
		: { state: "blocked", message: `failed · exit ${status}` };
}

// The task's live runs: one file per run in its directory's live-runs/, naming the run's
// pane and its pane runner's pid. A run registers before its script starts and
// unregisters once it has exited; each change and the report that follows it happen
// under live-runs.lock, so the root pane's reports land in the order the registry
// changed. A run ending cannot overwrite the working of a run that registered after it,
// and of two runs ending together the second sees the first gone. The directory is
// liveRunsDirFor (scripts/agent-surface/common.js).

function sleepSync(ms) {
	Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function pidAlive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
}

// A registered run is live while its pid is still its pane runner, so a crashed run, or
// its pid reused by another process, never holds the workspace at working.
function runnerAlive({ pid, script }) {
	if (!pidAlive(pid)) return false;
	const ps = spawnSync("ps", ["-ww", "-o", "command=", "-p", String(pid)], { encoding: "utf8" });
	if (ps.error) return true;
	return ps.status === 0 && ps.stdout.includes(runnerFileFor(script));
}

// Live runs, oldest first; entries of dead runs are removed.
function liveRuns(dir, isAlive) {
	const entries = fs.existsSync(dir) ? fs.readdirSync(dir).filter((file) => file.endsWith(".json")) : [];
	const live = [];
	for (const file of entries) {
		let entry = null;
		try {
			entry = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
		} catch {}
		if (entry && Number.isInteger(entry.pid) && typeof entry.script === "string" && isAlive(entry)) live.push(entry);
		else fs.rmSync(path.join(dir, file), { force: true });
	}
	return live.sort((a, b) => a.registeredAt - b.registeredAt);
}

// One holder at a time: the lock directory appears with its owner file inside, and goes,
// by atomic renames, so it is never empty (a rename may replace an empty directory). A
// holder makes at most three terminal calls of SURFACE_TIMEOUT_MS each, so a lock whose holder
// died, or older than LOCK_STALE_MS, is broken.
function withLock(lockDir, fn) {
	const token = `${process.pid} ${crypto.randomUUID()}`;
	const staging = `${lockDir}.${process.pid}`;
	const discard = () => {
		const trash = `${lockDir}.gone.${crypto.randomUUID()}`;
		try {
			fs.renameSync(lockDir, trash);
		} catch {
			return;
		}
		fs.rmSync(trash, { recursive: true, force: true });
	};
	const readOwner = () => {
		try {
			return fs.readFileSync(path.join(lockDir, "owner"), "utf8");
		} catch {
			return "";
		}
	};
	fs.mkdirSync(staging, { recursive: true });
	fs.writeFileSync(path.join(staging, "owner"), token);
	try {
		for (;;) {
			try {
				fs.renameSync(staging, lockDir);
				break;
			} catch (error) {
				if (error.code !== "ENOTEMPTY" && error.code !== "EEXIST") throw error;
			}
			const owner = readOwner();
			const ageMs = Date.now() - (fs.statSync(lockDir, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
			const ownerPid = Number.parseInt(owner, 10);
			if ((Number.isInteger(ownerPid) && !pidAlive(ownerPid)) || ageMs > LOCK_STALE_MS) {
				if (readOwner() === owner) discard();
				continue;
			}
			sleepSync(LOCK_POLL_MS);
		}
	} finally {
		fs.rmSync(staging, { recursive: true, force: true });
	}
	try {
		return fn();
	} finally {
		// A holder slow enough to have its lock broken must not release the next holder's.
		if (readOwner() === token) discard();
	}
}

// Seqs must increase per pane. Above a root pane's own start seq (its launch time × 1000),
// so a root pane that ran the first run takes these reports.
function nextSeq(dir) {
	const file = path.join(dir, "seq");
	const last = Number(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : 0) || 0;
	const seq = Math.max(Date.now() * 1000 + 500, last + 1);
	fs.writeFileSync(file, String(seq));
	return seq;
}

// An empty file is one the shell has created but not yet written.
function readExitFile(exitFile) {
	const text = fs.existsSync(exitFile) ? fs.readFileSync(exitFile, "utf8").trim() : "";
	if (!text) return null;
	const status = Number.parseInt(text, 10);
	return Number.isNaN(status) ? 1 : status;
}

async function waitForExitFile(exitFile, { timeoutMs, isAlive, pollIntervalMs = POLL_INTERVAL_MS }) {
	const startedAt = Date.now();
	for (let poll = 1; ; poll += 1) {
		const status = readExitFile(exitFile);
		if (status !== null) return status;
		if (timeoutMs > 0 && Date.now() - startedAt > timeoutMs) {
			throw new Error(`timed out after ${timeoutMs}ms waiting for ${exitFile}`);
		}
		// The pane closes itself right after writing the exit file, so look again before
		// calling a closed pane an error.
		if (poll % PANE_CHECK_EVERY === 0 && !isAlive()) {
			const late = readExitFile(exitFile);
			if (late !== null) return late;
			throw new Error(`surface closed before ${exitFile} was written`);
		}
		await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
	}
}

// `herdr` and `rex` are the terminal CLIs, injectable for tests; only the resolved surface's is used.
async function run(options, { env = process.env, herdr, rex, log = console.log, pollIntervalMs = POLL_INTERVAL_MS } = {}) {
	if (!fs.existsSync(options.script)) throw new Error(`script not found: ${options.script}`);
	const exitFile = exitFileFor(options.script);
	fs.rmSync(exitFile, { force: true });
	const surface = resolveSurface(options.surface, env);
	const startedAt = new Date().toISOString();

	if (surface === "inline") {
		log(JSON.stringify({ surface, script: options.script, exit_file: exitFile }));
		recordStart(options.script, startedAt);
		const result = spawnSync("bash", [options.script], { cwd: options.cwd, stdio: "inherit", env });
		const status = result.status ?? 1;
		recordEnd(options.script, startedAt, status, options.worktree ? worktreeHead(options.worktree) : null);
		fs.writeFileSync(exitFile, `${status}\n`);
		log(JSON.stringify({ exit: status }));
		return status;
	}

	// Every terminal call here times out (SURFACE_TIMEOUT_MS). The pane names itself and
	// reports the task state, so only the calls that place and start the run stand before
	// it, and a hung terminal there fails the launch instead of hanging it.
	const terminal = SURFACES[surface];
	const client = (surface === "rex" ? rex : herdr) ?? terminal.createClient(env);
	const place = () => terminal.place(client, options, env);
	const { pane, closeOnExit, task = null } = options.worktree && terminal.serializeTaskPlacement
		? withLock(`${liveRunsDirFor(options.script)}.place.lock`, place)
		: place();
	const runner = runnerFileFor(options.script);
	fs.writeFileSync(runner, `${buildPaneCommand({ script: options.script, exitFile, label: options.label, startedAt, closeOnExit, task, worktree: options.worktree ?? null, surface })}\n`);
	recordStart(options.script, startedAt);
	terminal.launch(client, pane, `bash ${shellQuote(runner)}`);
	log(JSON.stringify({ surface, ...terminal.describe(pane), exit_file: exitFile }));
	if (!options.wait) return 0;

	const status = await waitForExitFile(exitFile, {
		timeoutMs: options.timeoutMs,
		isAlive: () => terminal.isAlive(client, pane),
		pollIntervalMs,
	});
	log(JSON.stringify({ exit: status }));
	return status;
}

// The pane's task-state call, as its script starts (`start`) and once it has exited
// (`end`): register or unregister the run, then report working while any registered run
// is live, otherwise idle or blocked from this run's exit (Rex: done or error). The
// report goes through the surface's reportTaskState. A failure prints one line and
// still exits 0: the run's status is in its exit file.
function taskState(argv, { env = process.env, herdr, rex, log = console.error, isAlive = runnerAlive } = {}) {
	let options;
	try {
		options = parseTaskStateArgs(argv);
		const terminal = SURFACES[options.surface];
		const client = (options.surface === "rex" ? rex : herdr) ?? terminal.createClient(env);
		const dir = liveRunsDirFor(options.script);
		const outcome = withLock(`${dir}.lock`, () => {
			const entry = path.join(dir, `${options.pid}.json`);
			fs.mkdirSync(dir, { recursive: true });
			if (options.phase === "start") {
				fs.writeFileSync(entry, `${JSON.stringify({ pid: options.pid, pane: env[terminal.paneEnv] ?? null, script: options.script, registeredAt: Date.now() })}\n`);
			} else {
				fs.rmSync(entry, { force: true });
			}
			// A run registering is live, whatever its process looks like.
			const live = liveRuns(dir, (run) => (options.phase === "start" && run.pid === options.pid) || isAlive(run));
			const status = Number.parseInt(options.status, 10);
			const next = live.length > 0
				? { state: "working", message: `working · ${path.basename(live.at(-1).script)}` }
				: endOfRunState(options.script, Number.isNaN(status) ? 1 : status);
			return terminal.reportTaskState(client, { ...options, ...next, seq: nextSeq(dir) });
		});
		if (outcome !== "reported") log(`agent-surface: task workspace state ${outcome}`);
	} catch (error) {
		// An ended run never stays registered, whatever failed.
		if (options?.phase === "end") fs.rmSync(path.join(liveRunsDirFor(options.script), `${options.pid}.json`), { force: true });
		log(`agent-surface: task workspace state not reported: ${error.message}`);
	}
	return 0;
}

if (require.main === module) {
	(async () => {
		if (process.argv[2] === "task-state") {
			process.exitCode = taskState(process.argv.slice(3));
			return;
		}
		try {
			process.exitCode = await run(parseArgs(process.argv.slice(2)));
		} catch (error) {
			console.error(`agent-surface: ${error.message}`);
			process.exitCode = 2;
		}
	})();
}

const { agentNameFor, createHerdr, mainCheckoutFor, reportTaskState } = herdrAdapter;
const { createRex } = rexAdapter;

module.exports = {
	SURFACE_NAME_PATTERN,
	agentNameFor,
	assertSurfaceName,
	buildPaneCommand,
	createHerdr,
	createRex,
	mainCheckoutFor,
	parseArgs,
	reportTaskState,
	resolveSurface,
	run,
	runsFileFor,
	shellQuote,
	splitDirection,
	taskState,
	waitForExitFile,
	withLock,
};
