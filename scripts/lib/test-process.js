"use strict";

// Process hygiene for tests and the unit runner.
//
// spawnInGroup: start a long-lived child in its own process group and kill the whole group on
// cleanup (the test's `t.after` when given, and always when the test process exits), so no
// grandchild outlives the test.
//
// findMarkedProcesses: the unit runner puts a unique UNIT_BATCH_MARKER_ENV value in each batch's
// environment, which every descendant inherits even after it is orphaned or detaches into its own
// group. A process still carrying the marker after its batch exited is a leak. macOS hides the
// environment of its own binaries, so there the batch's process group is searched as well.
//
// recordDetachedSpawns, watchSpawnLedger: a detached child leaves the batch's group, so on macOS
// every batch process writes each one it starts to the batch's spawn ledger, and the runner
// passes the groups that stayed in use to findMarkedProcesses too.

const { ChildProcess, spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const UNIT_BATCH_MARKER_ENV = "VPK_UNIT_BATCH";
const SPAWN_LEDGER_ENV = "VPK_UNIT_BATCH_SPAWNS";
const LEDGER_POLL_MS = 250;
const RECORDING = Symbol.for("vpk.recordDetachedSpawns");
const GROUP_EXIT_TIMEOUT_MS = 5_000;

const liveGroups = new Set();
const endedGroups = new Set();
let exitHookInstalled = false;

function groupSignalable(pgid) {
	try {
		process.kill(-pgid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
}

// Process states of every member of `pgid` (single letters: R, S, Z, …), or null when the
// process table cannot be read.
function groupMemberStates(pgid, { platform = process.platform } = {}) {
	if (platform === "linux") {
		const states = [];
		for (const name of fs.readdirSync("/proc")) {
			if (!/^\d+$/u.test(name)) continue;
			let stat;
			try {
				stat = fs.readFileSync(`/proc/${name}/stat`, "utf8");
			} catch {
				continue;
			}
			// `pid (comm) state ppid pgrp …`; comm may hold spaces and parentheses.
			const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
			if (Number(fields[2]) === pgid) states.push(fields[0]);
		}
		return states;
	}
	const result = spawnSync("ps", ["-A", "-o", "pgid=,stat="], { encoding: "utf8" });
	if (result.status !== 0) return null;
	return result.stdout.split("\n").map((line) => line.trim().split(/\s+/u)).filter(([group]) => Number(group) === pgid).map(([, state]) => state);
}

// True while any member of the group can still run. A zombie (killed but not yet reaped, which
// lasts forever under a PID 1 that does not reap orphans) does not count.
function groupAlive(pgid, { signalable = groupSignalable, states = groupMemberStates } = {}) {
	if (!signalable(pgid)) return false;
	let members = null;
	try {
		members = states(pgid);
	} catch {
		members = null;
	}
	if (members === null) return true;
	return members.some((state) => !state.startsWith("Z"));
}

function signalGroup(pgid, signal) {
	try {
		process.kill(-pgid, signal);
	} catch {
		// The group already exited.
	}
}

function installExitHook() {
	if (exitHookInstalled) return;
	exitHookInstalled = true;
	process.on("exit", () => {
		for (const pgid of liveGroups) signalGroup(pgid, "SIGKILL");
	});
}

// Kills the child's process group and resolves once no member is left (bounded). A group that
// already ended is never signalled: its id may by now belong to an unrelated process group.
async function killGroup(child, { kill = signalGroup, signal = "SIGKILL", timeoutMs = GROUP_EXIT_TIMEOUT_MS } = {}) {
	const pgid = child.pid;
	if (!pgid || endedGroups.has(pgid) || !liveGroups.has(pgid)) return;
	kill(pgid, signal);
	const deadline = Date.now() + timeoutMs;
	while (groupAlive(pgid)) {
		if (Date.now() > deadline) throw new Error(`process group ${pgid} still alive ${timeoutMs}ms after ${signal}`);
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
	markEnded(pgid);
}

function markEnded(pgid) {
	liveGroups.delete(pgid);
	endedGroups.add(pgid);
}

// `detached: true` makes the child the leader of a new process group and, on POSIX, of a new
// session (setsid), so it has no controlling terminal.
function spawnInGroup(command, args = [], options = {}, { t } = {}) {
	const child = spawn(command, args, { ...options, detached: true });
	const pgid = child.pid;
	if (pgid) {
		liveGroups.add(pgid);
		installExitHook();
		// A group id cannot be reused while any member lives. When the leader exits and no
		// member is left, the group has ended: forget it so nothing signals that id again. If
		// members remain, the id is still held and cleanup still kills them.
		child.once("exit", () => {
			if (!groupAlive(pgid)) markEnded(pgid);
		});
	}
	if (t) t.after(() => killGroup(child));
	return child;
}

function listProcessEnvironmentsLinux() {
	const rows = [];
	for (const name of fs.readdirSync("/proc")) {
		if (!/^\d+$/u.test(name)) continue;
		try {
			rows.push({ pid: Number(name), environment: fs.readFileSync(`/proc/${name}/environ`, "utf8").split("\0") });
		} catch {
			// Exited, or another user's process.
		}
	}
	return rows;
}

// Where the processes of batch `marker` record their detached children, or null on Linux, where
// the marker finds every process.
function spawnLedgerPath(marker, { directory = os.tmpdir(), platform = process.platform } = {}) {
	return platform === "linux" ? null : path.join(directory, `vpk-unit-batch-${marker}.spawns`);
}

// Loaded into every batch process (scripts/lib/record-detached-spawns.js): appends a line with
// the pid of each detached child, the leader of a new process group, to the batch's ledger.
// Every asynchronous spawn, fork and exec goes through ChildProcess.prototype.spawn.
function recordDetachedSpawns({ ledger = process.env[SPAWN_LEDGER_ENV] } = {}) {
	const original = ChildProcess.prototype.spawn;
	if (!ledger || original[RECORDING]) return;
	function spawnAndRecord(options) {
		const result = original.call(this, options);
		if (options?.detached && this.pid) {
			try {
				fs.appendFileSync(ledger, `${this.pid}\n`);
			} catch {
				// The ledger only feeds the leak check; a spawn never fails over it.
			}
		}
		return result;
	}
	spawnAndRecord[RECORDING] = true;
	ChildProcess.prototype.spawn = spawnAndRecord;
}

// The recorded group ids, one per complete line, in the order they were written.
function readSpawnLedger(ledger) {
	let text = "";
	try {
		text = fs.readFileSync(ledger, "utf8");
	} catch {
		// No detached child was started.
	}
	return text.slice(0, text.lastIndexOf("\n") + 1).split("\n").filter((line) => /^\d+$/u.test(line)).map(Number);
}

// Follows the groups recorded in a batch's spawn ledger while the batch runs. An empty group's
// id can be handed out again, to a group that has nothing to do with the batch, so an entry
// seen without a member is retired for good, and only a group that has had a member at every
// poll counts as the batch's. Polls come far closer together than a pid can come round again
// (the system has to start tens of thousands of other processes first). `groups()` polls now;
// `finish()` polls a last time, stops, and removes the ledger.
function watchSpawnLedger(ledger, { intervalMs = LEDGER_POLL_MS, signalable = groupSignalable } = {}) {
	if (!ledger) return { finish: () => [], groups: () => [] };
	// Ledger line numbers, so that a pid recorded again later is a new entry.
	const retired = new Set();
	const groups = () => {
		const held = new Set();
		for (const [line, pgid] of readSpawnLedger(ledger).entries()) {
			if (retired.has(line)) continue;
			if (signalable(pgid)) held.add(pgid);
			else retired.add(line);
		}
		return [...held];
	};
	const timer = setInterval(groups, intervalMs);
	timer.unref();
	return {
		finish: () => {
			clearInterval(timer);
			const held = groups();
			fs.rmSync(ledger, { force: true });
			return held;
		},
		groups,
	};
}

function listProcessesDarwin() {
	const result = spawnSync("ps", ["-axE", "-ww", "-o", "pid=,ppid=,pgid=,command="], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
	if (result.status !== 0) return null;
	return result.stdout.split("\n").filter(Boolean).map((line) => {
		const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s(.*)$/u.exec(line);
		// ps prints the command and then the environment, space separated.
		return match ? { pid: Number(match[1]), ppid: Number(match[2]), pgid: Number(match[3]), environment: match[4].split(" ") } : null;
	}).filter(Boolean);
}

// macOS shows no environment for Apple's own binaries (/bin/bash, /bin/zsh, /bin/sleep, …), so
// the marker alone misses a leaked shell. Membership there also follows what the table does
// show: the process groups in `groups`, the groups led by a process already found, and the
// children of a process already found. A group id is not reused while a member lives, and a
// group only takes members from its own session, which the batch or one of its descendants
// started, so each of these is the batch's own process.
function selectBatchRows(rows, entry, groups) {
	const groupIds = new Set(groups.filter((id) => Number.isInteger(id) && id > 1));
	const found = new Map();
	let grew = true;
	while (grew) {
		grew = false;
		for (const row of rows) {
			if (found.has(row.pid) || row.pid <= 1 || row.pid === process.pid) continue;
			if (!row.environment.includes(entry) && !groupIds.has(row.pgid) && !found.has(row.ppid)) continue;
			found.set(row.pid, row);
			if (row.pgid === row.pid) groupIds.add(row.pid);
			grew = true;
		}
	}
	return rows.filter((row) => found.has(row.pid));
}

// Every live process of the batch `marker`, with its command line: on Linux, each one whose
// environment has `${UNIT_BATCH_MARKER_ENV}=${marker}`. On macOS, those plus the members of
// `groups` (ids of process groups known to be the batch's: the one it leads, and those
// watchSpawnLedger held) and their descendants, see selectBatchRows. Returns null when the
// process table cannot be read (for example in an agent sandbox).
function findMarkedProcesses(marker, { groups = [], platform = process.platform } = {}) {
	const entry = `${UNIT_BATCH_MARKER_ENV}=${marker}`;
	let rows;
	try {
		if (platform === "linux") {
			rows = listProcessEnvironmentsLinux().filter((row) => row.pid !== process.pid && row.environment.includes(entry));
		} else {
			const table = listProcessesDarwin();
			rows = table === null ? null : selectBatchRows(table, entry, groups);
		}
	} catch {
		rows = null;
	}
	if (rows === null) return null;
	return rows
		.map((row) => ({ pid: row.pid, command: commandOf(row.pid) }))
		.filter((row) => row.command !== null);
}

function commandOf(pid) {
	if (process.platform === "linux") {
		try {
			return fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").split("\0").filter(Boolean).join(" ");
		} catch {
			return null;
		}
	}
	const result = spawnSync("ps", ["-ww", "-o", "command=", "-p", String(pid)], { encoding: "utf8" });
	return result.status === 0 ? result.stdout.trim() : null;
}

module.exports = {
	SPAWN_LEDGER_ENV,
	UNIT_BATCH_MARKER_ENV,
	findMarkedProcesses,
	groupAlive,
	groupMemberStates,
	isGroupTracked: (pgid) => liveGroups.has(pgid),
	killGroup,
	recordDetachedSpawns,
	selectBatchRows,
	spawnInGroup,
	spawnLedgerPath,
	watchSpawnLedger,
};
