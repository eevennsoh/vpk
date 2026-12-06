// What every terminal adapter of scripts/agent-surface.js shares: quoting, the run's
// files, the CLI runner with its timeout, and the split direction.

const path = require("node:path");
const { spawnSync } = require("node:child_process");

// Every terminal CLI call: the wrapper's as it places and launches a run, and the pane's
// reports as a run starts and ends. A hung terminal then fails a launch it cannot place
// within seconds, and never delays a run's script or its exit file.
const SURFACE_TIMEOUT_MS = 3000;

// The program name a run pane reports itself as, to herdr and to Rex alike.
const REPORT_AGENT = "vpk-worker";

function shellQuote(value) {
	return `'${String(value).replace(/'/gu, `'\\''`)}'`;
}

// Detached with output discarded, so a slow or failing terminal never blocks or fails the run.
function background(command) {
	return `( { ${command}; } >/dev/null 2>&1 & )`;
}

function runsFileFor(script) {
	return path.join(path.dirname(script), "runs.jsonl");
}

// The pane command is written here and run as `bash <runner>`: typed into a shell in
// canonical mode, a line over 1024 bytes is rejected by `herdr pane run`.
function runnerFileFor(script) {
	return `${script}.pane.sh`;
}

// The task's live runs: one file per run (see taskState in scripts/agent-surface.js).
function liveRunsDirFor(script) {
	return path.join(path.dirname(script), "live-runs");
}

// Terminal cells are roughly twice as tall as they are wide.
function splitDirection(rect) {
	return rect.width / 2 >= rect.height ? "right" : "down";
}

// A terminal CLI whose every call times out (SIGKILL) and throws with the CLI's own error
// text. `prefix` goes before every call's arguments and stays out of error messages.
function createCli(name, bin, env, { timeoutMs = SURFACE_TIMEOUT_MS, prefix = [], parse }) {
	return function cli(args) {
		const what = `${name} ${args.slice(0, 2).join(" ")}`;
		const result = spawnSync(bin, [...prefix, ...args], { encoding: "utf8", env, timeout: timeoutMs, killSignal: "SIGKILL" });
		if (result.error?.code === "ETIMEDOUT") {
			throw Object.assign(new Error(`${what} timed out after ${timeoutMs}ms`), { code: "ETIMEDOUT" });
		}
		if (result.status !== 0) {
			throw new Error(`${what} failed: ${(result.stderr || result.stdout || result.error?.message || "").trim()}`);
		}
		return parse(result.stdout);
	};
}

module.exports = {
	REPORT_AGENT,
	SURFACE_TIMEOUT_MS,
	background,
	createCli,
	liveRunsDirFor,
	runnerFileFor,
	runsFileFor,
	shellQuote,
	splitDirection,
};
