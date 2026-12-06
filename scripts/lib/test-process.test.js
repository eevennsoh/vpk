const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { SPAWN_LEDGER_ENV, UNIT_BATCH_MARKER_ENV, findMarkedProcesses, groupAlive, groupMemberStates, isGroupTracked, killGroup, selectBatchRows, spawnInGroup, spawnLedgerPath, watchSpawnLedger } = require("./test-process.js");

const SPAWN_RECORDER = path.join(__dirname, "record-detached-spawns.js");

const processTableReadable = findMarkedProcesses("probe") !== null;

function pidsWithTag(tag) {
	return spawnSync("pgrep", ["-f", tag], { encoding: "utf8" }).stdout.split("\n").filter(Boolean);
}

test("spawnInGroup kills the child and its grandchildren on cleanup", { skip: processTableReadable ? false : "needs pgrep" }, async (t) => {
	const tag = `group-test-${randomUUID()}`;
	// The child starts a grandchild in the same group, prints its pid, and stays alive.
	const script = `const { spawn } = require("node:child_process");
const g = spawn(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)", ${JSON.stringify(tag)}], { stdio: "ignore" });
process.stdout.write(String(g.pid) + "\\n");
setInterval(() => {}, 1 << 30);`;
	const child = spawnInGroup(process.execPath, ["-e", script, tag], { stdio: ["ignore", "pipe", "ignore"] }, { t });
	const grandchild = await new Promise((resolve) => child.stdout.once("data", (chunk) => resolve(Number(String(chunk).trim()))));
	assert.equal(pidsWithTag(tag).length, 2);
	assert.ok(groupAlive(child.pid));

	await killGroup(child);
	assert.equal(groupAlive(child.pid), false);
	assert.equal(pidsWithTag(tag).length, 0);
	assert.throws(() => process.kill(grandchild, 0), { code: "ESRCH" });
});

test("findMarkedProcesses finds a process by the batch marker in its environment, even detached", { skip: processTableReadable ? false : "needs a readable process table" }, async (t) => {
	const marker = randomUUID();
	const child = spawnInGroup(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)", `marked-${marker}`], {
		env: { ...process.env, [UNIT_BATCH_MARKER_ENV]: marker },
		stdio: "ignore",
	}, { t });
	const found = findMarkedProcesses(marker);
	assert.deepEqual(found.map((row) => row.pid), [child.pid]);
	assert.match(found[0].command, new RegExp(`marked-${marker}`, "u"));
	assert.deepEqual(findMarkedProcesses(randomUUID()), []);
	await killGroup(child);
	assert.deepEqual(findMarkedProcesses(marker), []);
});

// macOS shows no environment for /bin/bash, so the marker alone never finds these shells.
const SHELL_LOOP = "while :; do sleep 1; done";

test("findMarkedProcesses finds a shell that a finished batch orphaned in its process group", { skip: processTableReadable ? false : "needs a readable process table" }, async (t) => {
	const marker = randomUUID();
	const tag = `orphan-shell-${marker}`;
	// Stands in for a batch: leads its own group, starts a shell there and exits at once.
	const batch = spawnInGroup(process.execPath, ["-e", `require("node:child_process").spawn("/bin/bash", ["-c", ${JSON.stringify(SHELL_LOOP)}, ${JSON.stringify(tag)}], { stdio: "ignore" }).unref()`], {
		env: { ...process.env, [UNIT_BATCH_MARKER_ENV]: marker },
		stdio: "ignore",
	}, { t });
	await new Promise((resolve) => batch.once("exit", resolve));

	const found = findMarkedProcesses(marker, { groups: [batch.pid] });
	const shell = found.find((row) => row.command.includes(tag));
	assert.ok(shell, `the orphaned shell is found: ${JSON.stringify(found)}`);
	assert.match(shell.command, /^\/bin\/bash -c /u);
	assert.deepEqual(findMarkedProcesses(randomUUID(), { groups: [] }), []);
	await killGroup(batch);
	assert.deepEqual(findMarkedProcesses(marker, { groups: [batch.pid] }), []);
});

test("findMarkedProcesses finds the shell a marked process started", { skip: processTableReadable ? false : "needs a readable process table" }, async (t) => {
	const marker = randomUUID();
	const tag = `child-shell-${marker}`;
	// A leaked, detached node process (found by its marker) that holds a shell child.
	const script = `const shell = require("node:child_process").spawn("/bin/bash", ["-c", ${JSON.stringify(SHELL_LOOP)}, ${JSON.stringify(tag)}], { stdio: "ignore" });
process.stdout.write(String(shell.pid) + "\\n");
setInterval(() => {}, 1 << 30);`;
	const child = spawnInGroup(process.execPath, ["-e", script], {
		env: { ...process.env, [UNIT_BATCH_MARKER_ENV]: marker },
		stdio: ["ignore", "pipe", "ignore"],
	}, { t });
	const shellPid = await new Promise((resolve) => child.stdout.once("data", (chunk) => resolve(Number(String(chunk).trim()))));

	const found = findMarkedProcesses(marker);
	assert.ok(found.some((row) => row.pid === child.pid), "the marked process itself");
	assert.match(found.find((row) => row.pid === shellPid)?.command ?? "", new RegExp(tag, "u"));
	await killGroup(child);
	assert.deepEqual(findMarkedProcesses(marker), []);
});

test("a batch process records its detached children, and the ledger finds a detached shell", { skip: processTableReadable ? false : "needs a readable process table" }, (t) => {
	const marker = randomUUID();
	const tag = `detached-shell-${marker}`;
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "spawn-ledger-test-"));
	const ledger = spawnLedgerPath(marker, { directory, platform: "darwin" });
	assert.equal(spawnLedgerPath(marker, { directory, platform: "linux" }), null, "Linux needs no ledger");
	// Stands in for a test process: loads the recorder, starts a detached shell and a plain child,
	// and exits. The shell is then in a group of its own with no parent left.
	const script = `const { spawn } = require("node:child_process");
spawn(process.execPath, ["-e", "0"], { stdio: "ignore" });
const shell = spawn("/bin/bash", ["-c", ${JSON.stringify(SHELL_LOOP)}, ${JSON.stringify(tag)}], { detached: true, stdio: "ignore" });
shell.unref();
process.stdout.write(String(shell.pid));`;
	const run = spawnSync(process.execPath, ["--require", SPAWN_RECORDER, "-e", script], {
		encoding: "utf8",
		env: { ...process.env, [SPAWN_LEDGER_ENV]: ledger, [UNIT_BATCH_MARKER_ENV]: marker },
	});
	const shellPid = Number(run.stdout);
	t.after(() => {
		// The shell this test started, by its own group id.
		try { process.kill(-shellPid, "SIGKILL"); } catch { /* already gone */ }
		fs.rmSync(directory, { recursive: true, force: true });
	});
	assert.ok(shellPid > 1, run.stderr);

	assert.equal(fs.readFileSync(ledger, "utf8"), `${shellPid}\n`, "only the detached child is recorded");
	const groups = watchSpawnLedger(ledger).finish();
	assert.deepEqual(groups, [shellPid]);
	assert.equal(fs.existsSync(ledger), false, "finish removes the ledger");

	const found = findMarkedProcesses(marker, { groups });
	assert.match(found.find((row) => row.pid === shellPid)?.command ?? "", new RegExp(tag, "u"));
});

test("watchSpawnLedger retires a recorded group once it is seen empty, even when its id comes back", (t) => {
	const directory = fs.mkdtempSync(path.join(os.tmpdir(), "spawn-ledger-test-"));
	t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
	const ledger = path.join(directory, "batch.spawns");
	// Two recorded groups and a line that is still being written.
	fs.writeFileSync(ledger, "4001\n4002\n40");
	const inUse = new Set([4001]);
	const probed = [];
	const watch = watchSpawnLedger(ledger, {
		intervalMs: 1 << 30,
		signalable: (pgid) => {
			probed.push(pgid);
			return inUse.has(pgid);
		},
	});
	assert.deepEqual(watch.groups(), [4001], "4002 has no member");

	// The id 4002 is in use again: by a later group that is not the batch's.
	inUse.add(4002);
	assert.deepEqual(watch.groups(), [4001]);

	// The batch itself records 4002 again: a new entry, judged on its own.
	fs.appendFileSync(ledger, "03\n4002\n");
	assert.deepEqual(watch.groups(), [4001, 4002]);
	inUse.delete(4001);
	assert.deepEqual(watch.finish(), [4002]);
	assert.equal(fs.existsSync(ledger), false);
	assert.equal(probed.includes(40), false, "an unfinished line is never read as a group id");
	assert.deepEqual(watchSpawnLedger(null).finish(), [], "no ledger on Linux");
	assert.deepEqual(watchSpawnLedger(path.join(directory, "missing.spawns")).finish(), [], "no detached child was started");
});

test("selectBatchRows follows the batch's groups and children, and nothing else", () => {
	const entry = `${UNIT_BATCH_MARKER_ENV}=m`;
	// Ids above any real pid, so none collides with this process.
	const id = (n) => (n > 1 ? 10_000_000 + n : n);
	const row = (pid, ppid, pgid, environment = []) => ({ pid: id(pid), ppid: id(ppid), pgid: id(pgid), environment });
	const rows = [
		row(1, 0, 1),
		{ pid: process.pid, ppid: 1, pgid: id(500), environment: [entry] },
		row(600, 1, 500),
		// Orphans in the batch's group 700, and the child of one.
		row(701, 1, 700),
		row(702, 701, 700),
		// A marked process leading group 800, a member of that group, and a grandchild that left it.
		row(800, 1, 800, ["node", entry]),
		row(801, 1, 800),
		row(900, 801, 900),
		// Unrelated: another marker, and a group of its own.
		row(950, 1, 950, [`${UNIT_BATCH_MARKER_ENV}=other`]),
		row(951, 950, 950),
	];
	const select = (marked, groups) => selectBatchRows(rows, marked, groups).map(({ pid }) => pid - 10_000_000);
	assert.deepEqual(select(entry, [id(700)]), [701, 702, 800, 801, 900]);
	assert.deepEqual(select(entry, []), [800, 801, 900]);
	// Never launchd's group or children, whatever the caller passes.
	assert.deepEqual(select(`${UNIT_BATCH_MARKER_ENV}=none`, [0, 1, Number.NaN]), []);
});

test("a group whose only members are zombies counts as gone", () => {
	// Under a PID 1 that does not reap orphans, a killed grandchild stays a zombie in the group
	// forever and kill(-pgid, 0) keeps succeeding.
	const signalable = () => true;
	assert.equal(groupAlive(42, { signalable, states: () => ["Z"] }), false);
	assert.equal(groupAlive(42, { signalable, states: () => ["Z+", "Z"] }), false);
	assert.equal(groupAlive(42, { signalable, states: () => ["S", "Z"] }), true);
	assert.equal(groupAlive(42, { signalable, states: () => [] }), false);
	assert.equal(groupAlive(42, { signalable, states: () => null }), true, "an unreadable table falls back to the signal");
	assert.equal(groupAlive(42, { signalable: () => false, states: () => ["S"] }), false);
});

test("groupMemberStates reads this process's own group", { skip: processTableReadable ? false : "needs a readable process table" }, () => {
	const pgid = Number(spawnSync("ps", ["-o", "pgid=", "-p", String(process.pid)], { encoding: "utf8" }).stdout.trim());
	const states = groupMemberStates(pgid);
	assert.ok(states.length >= 1);
	assert.ok(states.some((state) => !state.startsWith("Z")));
});

test("a group that ended on its own is forgotten and never signalled again", async () => {
	const child = spawnInGroup(process.execPath, ["-e", "0"], { stdio: "ignore" });
	assert.equal(isGroupTracked(child.pid), true);
	await new Promise((resolve) => child.once("exit", resolve));
	// The exit listener spawnInGroup registered ran first: the group is no longer live.
	assert.equal(isGroupTracked(child.pid), false);
	const signals = [];
	await killGroup(child, { kill: (pgid, signal) => signals.push(`${signal} ${pgid}`) });
	assert.deepEqual(signals, [], "no signal to a group id that may now belong to someone else");
});

test("a group whose leader exited but whose member lives is still killed on cleanup", { skip: processTableReadable ? false : "needs a readable process table" }, async () => {
	const tag = `orphan-member-${randomUUID()}`;
	// The leader starts a member in its group and exits at once.
	const leader = spawnInGroup(process.execPath, ["-e", `require("node:child_process").spawn(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)", ${JSON.stringify(tag)}], { stdio: "ignore" }).unref()`], { stdio: "ignore" });
	await new Promise((resolve) => leader.once("exit", resolve));
	assert.equal(isGroupTracked(leader.pid), true, "the id is still held by the member");
	assert.equal(pidsWithTag(tag).length, 1);
	await killGroup(leader);
	assert.equal(pidsWithTag(tag).length, 0);
	assert.equal(isGroupTracked(leader.pid), false);
});
