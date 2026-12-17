"use strict";

// Ignored files a removable worktree commonly keeps that are not user work once checked:
// the env files the bootstrap seeds, and the dev stack's record. scripts/clean-candidates.js
// asks these before it calls a worktree cleanable, so vpk-git-clean does not compare them
// by hand. File contents are read here and never printed or returned.

const fs = require("node:fs");
const path = require("node:path");

const { STACK_FILE, readStackStatus } = require("./dev-stack-state");

// A stack in either state has no session and no stack process left (deriveStackStatus).
const STOPPED_STACK_STATES = new Set(["stopped", "absent"]);

// `.env.development.local` entries that only point a Butter preview at this worktree's
// own port or origin; another checkout writes its own.
const DISPOSABLE_ENV = { name: ".env.development.local", key: /^VPK_BUTTER_[A-Z0-9_]+$/u };
const ENV_ASSIGNMENT = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=/u;

function readRegularFile(file) {
	const stat = fs.lstatSync(file, { throwIfNoEntry: false });
	if (!stat) return { missing: true };
	if (!stat.isFile()) return { unreadable: true };
	try {
		return { content: fs.readFileSync(file) };
	} catch {
		return { unreadable: true };
	}
}

function onlyDisposableKeys(relative, content) {
	if (path.basename(relative) !== DISPOSABLE_ENV.name) return false;
	const lines = content.toString("utf8").split(/\r?\n/u).map((line) => line.trim()).filter((line) => line && !line.startsWith("#"));
	return lines.length > 0 && lines.every((line) => DISPOSABLE_ENV.key.test(ENV_ASSIGNMENT.exec(line)?.[1] ?? ""));
}

/**
 * The env files removal would lose: each one that is neither byte-identical to the same
 * path in the main checkout (a regular, non-symlink file there) nor only per-worktree Butter
 * preview settings. An unreadable file counts as lost.
 * @returns {string[]}
 */
function unmatchedEnvFiles({ worktreePath, mainCheckoutPath, envFiles }) {
	return envFiles.filter((relative) => {
		const own = readRegularFile(path.join(worktreePath, relative));
		if (!own.content) return true;
		const main = readRegularFile(path.join(mainCheckoutPath, relative));
		if (main.content && main.content.equals(own.content)) return false;
		return !onlyDisposableKeys(relative, own.content);
	});
}

/**
 * Why the dev stack record keeps the worktree, or null when its stack has stopped.
 * `readStatus(worktreePath)` resolves to deriveStackStatus's { status, reason }.
 */
async function stackRecordBlocker({ worktreePath, stackFiles, readStatus = (worktree) => readStackStatus({ worktreePath: worktree }) }) {
	if (stackFiles.length === 0) return null;
	try {
		const { status, reason } = await readStatus(worktreePath);
		if (status === "absent" && stackFiles.includes(STACK_FILE)) return "dev stack record could not be read";
		return STOPPED_STACK_STATES.has(status) ? null : `dev stack is ${status}: ${reason}`;
	} catch {
		return "dev stack status could not be read";
	}
}

module.exports = { STOPPED_STACK_STATES, stackRecordBlocker, unmatchedEnvFiles };
