const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");

const { createCappedWriter, createLineFilter, maskSecrets } = require("./dev-log-filter.js");

const FILTER = path.join(__dirname, "dev-log-filter.js");
// Synthetic values only; none is a real credential.
const FAKE = "abcd1234efgh5678ijkl9012mnop3456";
const FAKE_JWT = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJmaXh0dXJlIn0.c2lnbmF0dXJlZml4dHVyZQ";

test("secret-shaped values are masked and ordinary output is left alone", () => {
	const cases = [
		[`[backend] Authorization: Bearer ${FAKE}`, "[backend] Authorization: [masked]"],
		[`curl -H "authorization: Basic ${FAKE}"`, 'curl -H "authorization: [masked]"'],
		[`Set-Cookie: session=${FAKE}; Path=/`, "Set-Cookie: [masked]"],
		[`  cookie: a=1; b=${FAKE}`, "  cookie: [masked]"],
		[`ROVO_SESSION_TOKEN=${FAKE}`, "ROVO_SESSION_TOKEN=[masked]"],
		[`{"apiKey":"${FAKE}","model":"x"}`, '{"apiKey":"[masked]","model":"x"}'],
		[`client_secret: ${FAKE}`, "client_secret: [masked]"],
		[`token ${FAKE_JWT} ok`, "token [masked] ok"],
		[`key sk-proj-${FAKE}`, "key [masked]"],
		[`GET https://bucket.s3.amazonaws.com/a.png?X-Amz-Signature=${FAKE}&X-Amz-Date=20261113`, "GET https://bucket.s3.amazonaws.com/a.png?X-Amz-Signature=[masked]&X-Amz-Date=20261113"],
		["-----BEGIN RSA PRIVATE KEY-----MIIEow", "-----BEGIN PRIVATE KEY----- [masked]"],
	];
	for (const [line, expected] of cases) assert.equal(maskSecrets(line), expected, line);

	const untouched = [
		"[backend]   ASAP_PRIVATE_KEY: SET",
		"[backend]   AI_GATEWAY_URL: MISSING",
		"[frontend]  GET /jira-team-eu26 200 in 83ms (next.js: 5ms, application-code: 78ms)",
		"[backend] [worktree: a-2b-doctor] Backend base port: 8100",
		"[backend] =============================================================",
		"[frontend] - Local:         http://127.0.0.1:4198",
	];
	for (const line of untouched) assert.equal(maskSecrets(line), line);
});

test("lines are masked whole even when a chunk splits them", () => {
	const written = [];
	const filter = createLineFilter((text) => written.push(text));
	filter.push("first line\nAuthorization: Bear");
	filter.push(`er ${FAKE}\npartial`);
	filter.end();
	assert.equal(written.join(""), "first line\nAuthorization: [masked]\npartial\n");
});

// A key printed to a pane spans many lines, and only its BEGIN line names what it is.
test("a private key printed over several lines leaves one masked line", () => {
	const body = ["MIIEfixtureFIXTUREfixtureFIXTUREfixtureFIXTUREfixtureFIXTUREfixtu", "QUJDfixture+FIXTURE/fixtureFIXTUREfixtureFIXTUREfixtureFIXTURE=="];
	const run = (chunks) => {
		const written = [];
		const filter = createLineFilter((text) => written.push(text));
		for (const chunk of chunks) filter.push(chunk);
		filter.end();
		return written.join("");
	};

	const key = `-----BEGIN RSA PRIVATE KEY-----\n${body.join("\n")}\n-----END RSA PRIVATE KEY-----\n`;
	assert.equal(run([`before\n${key}after\n`]), "before\n-----BEGIN PRIVATE KEY----- [masked]\nafter\n");
	// A terminal pane ends lines with CR LF and delivers the key in pieces.
	assert.equal(
		run([`before\r\n-----BEGIN PRIVATE KEY-----\r\n${body[0]}`, `\r\n${body[1]}\r\n-----END PRIV`, "ATE KEY-----\r\nafter\r\n"]),
		"before\r\n-----BEGIN PRIVATE KEY----- [masked]\nafter\r\n",
	);
	// An encrypted key carries headers and a blank line before its body.
	assert.equal(
		run([`-----BEGIN RSA PRIVATE KEY-----\nProc-Type: 4,ENCRYPTED\nDEK-Info: AES-256-CBC,0123456789ABCDEF\n\n${body.join("\n")}\n-----END RSA PRIVATE KEY-----\n`]),
		"-----BEGIN PRIVATE KEY----- [masked]\n",
	);
	// A key cut short before its END line does not swallow the log that follows.
	assert.equal(
		run([`-----BEGIN PRIVATE KEY-----\n${body[0]}\n[backend] listening on 8100\nready\n`]),
		"-----BEGIN PRIVATE KEY----- [masked]\n[backend] listening on 8100\nready\n",
	);
	// One line holding the whole key closes its own block.
	assert.equal(run([`-----BEGIN PRIVATE KEY-----${body[0]}-----END PRIVATE KEY-----\nready\n`]), "-----BEGIN PRIVATE KEY----- [masked]\nready\n");
});

// Two panes share one log: a pane that ends mid-line must not have the other pane's next line joined to it.
test("a pane's last partial line is closed with a newline", () => {
	const written = [];
	const filter = createLineFilter((text) => written.push(text));
	filter.push("done\nexiting");
	filter.end();
	filter.end();
	assert.equal(written.join(""), "done\nexiting\n");
});

test("the log stays under its cap and keeps its newest lines behind a marker", (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-log-filter-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, "dev.log");
	const write = createCappedWriter(file, { maxBytes: 2000 });
	for (let index = 0; index < 200; index += 1) write(`line ${String(index).padStart(3, "0")} ${"x".repeat(20)}\n`);

	const text = fs.readFileSync(file, "utf8");
	assert.ok(Buffer.byteLength(text) <= 2000, `${Buffer.byteLength(text)} bytes`);
	const lines = text.trimEnd().split("\n");
	assert.match(lines[0], /^\[dev-log: trimmed to its newest 1 KB at /u);
	assert.equal(lines.at(-1), `line 199 ${"x".repeat(20)}`);
	// Whole lines only after the marker.
	assert.ok(lines.slice(1).every((line) => /^line \d{3} x{20}$/u.test(line)));
});

test("two writers on one log share its cap", (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-log-filter-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, "dev.log");
	// The Rovo launcher pipes its frontend and backend panes into one file.
	const frontend = createCappedWriter(file, { maxBytes: 2000 });
	const backend = createCappedWriter(file, { maxBytes: 2000 });
	for (let index = 0; index < 200; index += 1) {
		const number = String(index).padStart(3, "0");
		frontend(`frontend ${number} ${"x".repeat(20)}\n`);
		backend(`backend ${number} ${"x".repeat(20)}\n`);
		assert.ok(fs.statSync(file).size <= 2000, `${fs.statSync(file).size} bytes after write ${index}`);
	}

	const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n");
	assert.equal(lines.at(-1), `backend 199 ${"x".repeat(20)}`);
	assert.ok(lines.includes(`frontend 199 ${"x".repeat(20)}`));
	assert.ok(lines.slice(1).every((line) => /^(?:frontend|backend) \d{3} x{20}$/u.test(line)));
});

// Two filter processes trimming one file: without a lock, one reads the file, the other appends,
// and the first rewrites the file without that line. A trim keeps the newest part of the file,
// so whatever survives of a writer's lines must be an unbroken run that ends with its last line.
test("two processes writing one log never drop a line the other just appended", async (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-log-filter-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, "dev.log");
	const LINES = 1500;
	// Both writers wait for the same moment, so their writes overlap.
	const startAt = Date.now() + 400;
	const writerSource = `
		const { createCappedWriter } = require(${JSON.stringify(FILTER)});
		const write = createCappedWriter(${JSON.stringify(file)}, { maxBytes: 4000 });
		while (Date.now() < ${startAt}) {}
		for (let index = 0; index < ${LINES}; index += 1) write(process.argv[1] + " " + String(index).padStart(4, "0") + "\\n");
	`;
	const run = (name) =>
		new Promise((resolve, reject) => {
			const child = spawn(process.execPath, ["-e", writerSource, name], { stdio: ["ignore", "ignore", "pipe"] });
			let stderr = "";
			child.stderr.on("data", (chunk) => (stderr += chunk));
			child.on("error", reject);
			child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`writer ${name} exited ${code}: ${stderr}`))));
		});
	await Promise.all([run("frontend"), run("backend")]);

	const lines = fs.readFileSync(file, "utf8").trimEnd().split("\n");
	assert.ok(lines.every((line) => /^(?:frontend|backend) \d{4}$|^\[dev-log: trimmed /u.test(line)), "whole lines only");
	assert.match(lines.at(-1), new RegExp(`^(?:frontend|backend) ${LINES - 1}$`, "u"), "the last write is the last line");
	for (const name of ["frontend", "backend"]) {
		const numbers = lines.filter((line) => line.startsWith(`${name} `)).map((line) => Number(line.slice(name.length + 1)));
		// The writer that finished first may have been trimmed away whole by the other's later lines.
		if (numbers.length === 0) continue;
		assert.equal(numbers.at(-1), LINES - 1, `${name}'s last line survived`);
		assert.deepEqual(numbers, numbers.map((_, offset) => numbers[0] + offset), `${name}'s lines have no gap`);
	}
	assert.equal(fs.existsSync(`${file}.lock`), false, "no lock is left behind");
});

test("a lock left by a filter that died is taken over", (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-log-filter-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, "dev.log");
	fs.writeFileSync(`${file}.lock`, "");
	const longAgo = new Date(Date.now() - 60_000);
	fs.utimesSync(`${file}.lock`, longAgo, longAgo);

	const startedAt = Date.now();
	createCappedWriter(file)("after a crash\n");

	assert.equal(fs.readFileSync(file, "utf8"), "after a crash\n");
	assert.equal(fs.existsSync(`${file}.lock`), false);
	assert.ok(Date.now() - startedAt < 1_000, "the write did not wait out the lock");
});

// A filter killed while it held the lock leaves a fresh lock, which the age rule alone would
// make the other pane's filter wait out on every write.
test("a fresh lock whose owner is gone does not delay the next write", (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-log-filter-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, "dev.log");
	const gone = spawnSync(process.execPath, ["-e", ""]);
	assert.equal(gone.status, 0);
	fs.writeFileSync(`${file}.lock`, String(gone.pid));

	const startedAt = Date.now();
	createCappedWriter(file)("after a kill\n");

	assert.equal(fs.readFileSync(file, "utf8"), "after a kill\n");
	assert.equal(fs.existsSync(`${file}.lock`), false);
	assert.ok(Date.now() - startedAt < 500, `the write took ${Date.now() - startedAt} ms`);

	// Killed between creating the lock and writing its pid.
	fs.writeFileSync(`${file}.lock`, "");
	const emptyStartedAt = Date.now();
	createCappedWriter(file)("and again\n");

	assert.equal(fs.readFileSync(file, "utf8"), "after a kill\nand again\n");
	assert.equal(fs.existsSync(`${file}.lock`), false);
	assert.ok(Date.now() - emptyStartedAt < 500, `the write took ${Date.now() - emptyStartedAt} ms`);
});

test("the CLI reads the pane from stdin, masks it and writes the capped file", (t) => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dev-log-filter-cli-"));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
	const file = path.join(dir, "dev.log");
	const result = spawnSync(process.execPath, [FILTER, "--out", file, "--max-bytes", "4096"], {
		input: `[backend] ready\n[backend] Bearer ${FAKE}\n`,
		encoding: "utf8",
	});
	assert.equal(result.status, 0, result.stderr);
	assert.equal(fs.readFileSync(file, "utf8"), "[backend] ready\n[backend] Bearer [masked]\n");
	assert.equal(spawnSync(process.execPath, [FILTER], { input: "", encoding: "utf8" }).status, 1);
});
