#!/usr/bin/env node

"use strict";

// The dev stack's pane output, as dev-tmux-plain.sh and dev-tmux.sh pipe it into
// output/logs/<worktree>/dev.log (scripts/lib/dev-log.sh).
// Agents read that file into their transcripts, so two rules apply on the way in:
//
// 1. Secret-shaped values are masked: bearer and basic credentials, Authorization, Cookie and
//    Set-Cookie header values, key=value or key: value pairs whose key names a token, secret,
//    password, API key, private key or session, JWTs, PEM private-key blocks, `sk-` style keys,
//    and signature/token query parameters of signed URLs. A plain run of the stack printed none
//    of these (checked when this was written); the mask is for what a debug flag or an upstream
//    error might print.
// 2. The file stays under a size cap (default 20 MB). When a write would pass it, the file is
//    rewritten to its newest half behind one marker line, so a server that runs for days keeps
//    its recent output and the pane is never interrupted.
//
//   node scripts/lib/dev-log-filter.js --out <file> [--max-bytes <n>]   (reads the pane on stdin)

const fs = require("node:fs");

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;
const MASK = "[masked]";
const SECRET_KEY = String.raw`[A-Za-z0-9_.-]*(?:token|secret|passw(?:or)?d|api[_-]?key|apikey|private[_-]?key|session[_-]?id|session[_-]?token|client[_-]?secret|access[_-]?key|credential)[A-Za-z0-9_.-]*`;

const RULES = [
	// -----BEGIN … PRIVATE KEY----- … -----END … PRIVATE KEY----- on one line, or its opening line
	// (createLineMasker drops the lines that follow an opening line).
	[/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/gu, `-----BEGIN PRIVATE KEY----- ${MASK}`],
	// Header values: Authorization, Proxy-Authorization, Cookie, Set-Cookie, X-…-Token / X-Api-Key.
	[/\b((?:proxy-)?authorization|set-cookie|cookie|x-[a-z-]*(?:token|key|secret))(["']?\s*[:=]\s*["']?)[^"'\r\n]+/giu, `$1$2${MASK}`],
	// Scheme credentials anywhere: "Bearer abc", "Basic abc".
	[/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gu, `$1 ${MASK}`],
	// JSON Web Tokens.
	[/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/gu, MASK],
	// Provider-style secret keys: sk-…, sk_live_…, xoxb-…, ghp_…, github_pat_….
	[/\b(?:sk|rk|pk)[-_](?:live[-_]|test[-_]|proj[-_])?[A-Za-z0-9]{16,}\b|\bxox[abprs]-[A-Za-z0-9-]{10,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_[A-Za-z0-9_]{20,}/gu, MASK],
	// Signed-URL query parameters.
	[/([?&](?:X-Amz-Signature|X-Amz-Credential|X-Amz-Security-Token|sig|signature|token|access_token|code|key)=)[^&\s"']+/giu, `$1${MASK}`],
	// KEY=value, "key": "value", key: value where the key names a secret. SET/MISSING stay readable.
	[new RegExp(String.raw`\b(${SECRET_KEY})(["']?\s*[:=]\s*["']?)(?!(?:SET|MISSING|true|false|null|undefined)\b)([^\s"',;]{4,})`, "giu"), `$1$2${MASK}`],
];

function maskSecrets(line) {
	return RULES.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), line);
}

function fileSize(file) {
	try {
		return fs.statSync(file).size;
	} catch {
		return 0;
	}
}

const LOCK_WAIT_MS = 2_000;
const LOCK_STALE_MS = 5_000;
const LOCK_CLAIM_MS = 100;
const LOCK_RETRY_MS = 2;
const sleepCell = new Int32Array(new SharedArrayBuffer(4));

// dev-tmux.sh pipes two panes (frontend and backend) into one log, each through its own filter
// process. A trim reads the file and rewrites it, so without a lock one process's trim could
// drop a line the other appended in between. Every write therefore holds `<file>.lock` for its
// whole append-or-trim step. The lock names its owner's pid: a lock whose owner is no longer
// running is taken over at once, an empty one (its owner died before writing its pid) after
// LOCK_CLAIM_MS, any lock after LOCK_STALE_MS, and a writer that cannot get the lock within
// LOCK_WAIT_MS writes anyway: the pane must never block on its log.
function lockOwnerIsGone(lock, ageMs) {
	let text;
	try {
		text = fs.readFileSync(lock, "utf8");
	} catch {
		return false;
	}
	if (text === "") return ageMs > LOCK_CLAIM_MS;
	const pid = Number.parseInt(text, 10);
	if (!(pid > 0)) return false;
	try {
		process.kill(pid, 0);
		return false;
	} catch (error) {
		return error.code === "ESRCH";
	}
}

function withLogLock(file, operation) {
	const lock = `${file}.lock`;
	const deadline = Date.now() + LOCK_WAIT_MS;
	let held = false;
	while (!held && Date.now() < deadline) {
		try {
			const descriptor = fs.openSync(lock, "wx");
			held = true;
			try {
				fs.writeSync(descriptor, String(process.pid));
			} finally {
				fs.closeSync(descriptor);
			}
		} catch (error) {
			if (held || error.code !== "EEXIST") break;
			let ageMs = 0;
			try {
				ageMs = Date.now() - fs.statSync(lock).mtimeMs;
			} catch {
				continue;
			}
			if (ageMs > LOCK_STALE_MS || lockOwnerIsGone(lock, ageMs)) fs.rmSync(lock, { force: true });
			else Atomics.wait(sleepCell, 0, 0, LOCK_RETRY_MS);
		}
	}
	try {
		return operation();
	} finally {
		if (held) fs.rmSync(lock, { force: true });
	}
}

// The size is read from the file on every write, not counted here, because another process
// may have written since.
function createCappedWriter(file, { maxBytes = DEFAULT_MAX_BYTES } = {}) {
	const writeChunk = (chunk) => {
		if (fileSize(file) + chunk.length > maxBytes) {
			const current = fs.existsSync(file) ? fs.readFileSync(file) : Buffer.alloc(0);
			const combined = Buffer.concat([current, chunk]);
			// Keep the newest half, starting at a line boundary.
			let start = combined.length - Math.floor(maxBytes / 2);
			const newline = combined.indexOf(0x0a, Math.max(start, 0));
			start = newline === -1 ? Math.max(start, 0) : newline + 1;
			const marker = Buffer.from(`[dev-log: trimmed to its newest ${Math.round(maxBytes / 2 / 1024)} KB at ${new Date().toISOString()}]\n`, "utf8");
			const kept = Buffer.concat([marker, combined.subarray(start)]);
			fs.writeFileSync(file, kept);
			return;
		}
		fs.appendFileSync(file, chunk);
	};
	return function write(text) {
		const chunk = Buffer.from(text, "utf8");
		withLogLock(file, () => writeChunk(chunk));
	};
}

const KEY_BEGIN = /-----BEGIN [A-Z ]*PRIVATE KEY-----/u;
const KEY_END = /-----END [A-Z ]*PRIVATE KEY-----/u;
// What sits between a key's BEGIN and END lines: base64, an RFC 1421 header, or a blank line.
const KEY_BODY = /^\s*(?:[A-Za-z0-9+/=]+|[A-Za-z-]+: .*)?\s*$/u;

// maskSecrets sees one line, and a private key is printed over many. Its BEGIN line is masked
// there; the lines after it are dropped here, up to and including the END line. The first line
// that is not key material ends the block, so a key cut short cannot swallow the log.
// Returns the masked line, or null for a line to drop.
function createLineMasker() {
	let inKeyBlock = false;
	return function maskLine(line) {
		if (inKeyBlock) {
			if (KEY_END.test(line)) {
				inKeyBlock = false;
				return null;
			}
			if (KEY_BODY.test(line)) return null;
			inKeyBlock = false;
		}
		inKeyBlock = KEY_BEGIN.test(line) && !KEY_END.test(line);
		return maskSecrets(line);
	};
}

// Masks complete lines as they arrive; a trailing partial line waits for its newline (or the end).
function createLineFilter(write) {
	let pending = "";
	const maskLine = createLineMasker();
	const writeLines = (lines) => {
		const kept = lines.map(maskLine).filter((line) => line !== null);
		if (kept.length > 0) write(`${kept.join("\n")}\n`);
	};
	return {
		push(chunk) {
			pending += chunk;
			const lastNewline = pending.lastIndexOf("\n");
			if (lastNewline === -1) return;
			const complete = pending.slice(0, lastNewline);
			pending = pending.slice(lastNewline + 1);
			writeLines(complete.split("\n"));
		},
		// The other pane keeps appending to the same file, so the last line is closed here.
		end() {
			if (pending) writeLines([pending]);
			pending = "";
		},
	};
}

function parseArgs(argv) {
	const options = { maxBytes: DEFAULT_MAX_BYTES, out: null };
	for (let index = 0; index < argv.length; index += 1) {
		if (argv[index] === "--out") options.out = argv[++index];
		else if (argv[index] === "--max-bytes") options.maxBytes = Number.parseInt(argv[++index], 10);
	}
	if (!options.out || !(options.maxBytes > 0)) throw new Error("Usage: dev-log-filter.js --out <file> [--max-bytes <n>]");
	return options;
}

if (require.main === module) {
	const options = parseArgs(process.argv.slice(2));
	const filter = createLineFilter(createCappedWriter(options.out, options));
	process.stdin.setEncoding("utf8");
	process.stdin.on("data", (chunk) => filter.push(chunk));
	process.stdin.on("end", () => filter.end());
}

module.exports = { DEFAULT_MAX_BYTES, createCappedWriter, createLineFilter, maskSecrets };
