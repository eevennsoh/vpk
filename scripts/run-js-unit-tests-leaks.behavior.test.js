// Seeds a suite that leaks a child process and checks that the unit runner fails its batch, names
// the child's command line, and kills it. Every process here is started by this file and is gone
// when it ends.

const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { mkdtempSync, rmSync, writeFileSync } = require("node:fs");
const { tmpdir } = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { findMarkedProcesses } = require("./lib/test-process.js");

const runnerModule = import("./run-js-unit-tests.mjs");

// The leak check reads the process table, which agent sandboxes deny.
const processTableReadable = findMarkedProcesses("probe") !== null;
const SKIP = processTableReadable ? false : "needs a readable process table (blocked in agent sandboxes)";

// What the seeded suite leaves behind. "node": a detached child, found by the batch marker in its
// environment. macOS hides a shell's environment, so the other two are found another way.
// "orphaned shell": a /bin/bash loop that outlives the script that backgrounded it and stays in
// the batch's process group. "detached shell": a /bin/bash loop in a group of its own, which the
// test process recorded in the batch's spawn ledger.
const LEAKS = {
	node: (tag) => `spawn(process.execPath, ["-e", "setInterval(() => {}, 1 << 30)", ${JSON.stringify(tag)}], { detached: true, stdio: "ignore" }).unref();`,
	"orphaned shell": (tag) => `spawnSync("/bin/bash", ["-c", "(while :; do sleep 1; done) &", ${JSON.stringify(tag)}], { stdio: "ignore" });`,
	"detached shell": (tag) => `spawn("/bin/bash", ["-c", "while :; do sleep 1; done", ${JSON.stringify(tag)}], { detached: true, stdio: "ignore" }).unref();`,
};

function seedSuites(t, leak = "node") {
	const dir = mkdtempSync(path.join(tmpdir(), "unit-leak-test-"));
	const tag = `seeded-leak-${randomUUID()}`;
	const leaky = path.join(dir, "leaky.test.js");
	writeFileSync(leaky, `const { spawn, spawnSync } = require("node:child_process");
const test = require("node:test");
test("leaves a child running", () => {
	${LEAKS[leak](tag)}
});
`);
	const clean = path.join(dir, "clean", "clean.test.js");
	require("node:fs").mkdirSync(path.dirname(clean));
	writeFileSync(clean, `const { spawnSync } = require("node:child_process");
const test = require("node:test");
test("runs a child to completion", () => {
	spawnSync(process.execPath, ["-e", "0"]);
});
`);
	// Inside a node:test file NODE_TEST_CONTEXT is set, and a nested `node --test` that inherits it
	// runs nothing. The runner's batches must behave as they do from the command line.
	const testContext = process.env.NODE_TEST_CONTEXT;
	delete process.env.NODE_TEST_CONTEXT;
	t.after(() => {
		if (testContext !== undefined) process.env.NODE_TEST_CONTEXT = testContext;
		rmSync(dir, { recursive: true, force: true });
		// If the runner missed the leak, the test failed; do not leave the seeded process behind.
		for (const pid of pidsWithTag(tag)) {
			try { process.kill(pid, "SIGKILL"); } catch { /* exited meanwhile */ }
		}
	});
	return { clean, leaky, tag };
}

// The tag is a fresh UUID in the argv of the processes this file seeded, and of nothing else.
function pidsWithTag(tag) {
	const { spawnSync } = require("node:child_process");
	return spawnSync("pgrep", ["-f", tag], { encoding: "utf8" }).stdout.split("\n").filter(Boolean).map(Number);
}

function tagStillRunning(tag) {
	return pidsWithTag(tag).length > 0;
}

test("a batch that leaves a child running fails, names the command, and the child is killed", { skip: SKIP }, async (t) => {
	const { runTestFiles } = await runnerModule;
	const { clean, leaky, tag } = seedSuites(t);
	const lines = [];
	const { status, timings } = await runTestFiles([clean, leaky], { keepGoing: true, log: (line) => lines.push(line) });

	assert.equal(status, 1);
	const byId = Object.fromEntries(timings.map((timing) => [timing.id, timing.status]));
	assert.equal(byId[path.dirname(clean)], 0, "the clean batch passes with the check on");
	assert.equal(byId[path.dirname(leaky)], 1, "the leaking batch fails");
	const report = lines.find((line) => line.includes("left 1 process(es) running"));
	assert.ok(report, lines.join("\n"));
	assert.ok(report.includes(tag), report);
	assert.equal(tagStillRunning(tag), false);
});

test("parallel batches report the leak in the batch's own output", { skip: SKIP }, async (t) => {
	const { runTestFilesParallel } = await runnerModule;
	const { clean, leaky, tag } = seedSuites(t);
	let output = "";
	const { status } = await runTestFilesParallel([clean, leaky], {
		cpus: 2,
		keepGoing: true,
		log: () => {},
		parallel: 2,
		write: (text) => { output += text; },
	});

	assert.equal(status, 1);
	assert.match(output, new RegExp(`left 1 process\\(es\\) running[\\s\\S]*${tag}`, "u"));
	assert.equal(tagStillRunning(tag), false);
});

for (const leak of ["orphaned shell", "detached shell"]) {
	test(`a batch that leaves ${leak === "orphaned shell" ? "an" : "a"} ${leak} running fails and the shell is killed`, { skip: SKIP }, async (t) => {
		const { runTestFiles } = await runnerModule;
		const { clean, leaky, tag } = seedSuites(t, leak);
		const lines = [];
		const { status, timings } = await runTestFiles([clean, leaky], { keepGoing: true, log: (line) => lines.push(line) });

		assert.equal(status, 1);
		const byId = Object.fromEntries(timings.map((timing) => [timing.id, timing.status]));
		assert.equal(byId[path.dirname(clean)], 0);
		assert.equal(byId[path.dirname(leaky)], 1, "the leaking batch fails");
		// The loop's current `sleep` may be reported next to the shell.
		const report = lines.find((line) => /left \d+ process\(es\) running/u.test(line));
		assert.ok(report, lines.join("\n"));
		assert.ok(report.includes("/bin/bash -c") && report.includes(tag), report);
		assert.equal(tagStillRunning(tag), false);
	});

	test(`parallel batches report ${leak === "orphaned shell" ? "an" : "a"} ${leak} too`, { skip: SKIP }, async (t) => {
		const { runTestFilesParallel } = await runnerModule;
		const { clean, leaky, tag } = seedSuites(t, leak);
		let output = "";
		const { status } = await runTestFilesParallel([clean, leaky], {
			cpus: 2,
			keepGoing: true,
			log: () => {},
			parallel: 2,
			write: (text) => { output += text; },
		});

		assert.equal(status, 1);
		assert.match(output, new RegExp(`left \\d+ process\\(es\\) running[\\s\\S]*/bin/bash -c[^\\n]*${tag}`, "u"));
		assert.equal(tagStillRunning(tag), false);
	});
}
