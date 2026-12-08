#!/usr/bin/env node
/**
 * Show active port assignments + Portless URLs for git worktrees.
 *
 * Usage:
 *   node scripts/show-worktree-ports.js              one-shot snapshot
 *   node scripts/show-worktree-ports.js once         explicit one-shot snapshot alias
 *   node scripts/show-worktree-ports.js watch        interactive/live dashboard (1s refresh)
 *   node scripts/show-worktree-ports.js kill [id] [--force]
 *                                                    stop a worktree's dev session
 *                                                    (no id -> the worktree you're currently in; id -> that specific worktree;
 *                                                    another worktree's stack in use is refused unless --force)
 *
 * Main and the current worktree are always shown. Other linked worktrees appear
 * once they have dev-port state, including on the live dashboard's next refresh.
 */

const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");
const { spawnSync } = require("node:child_process");
const { Worker } = require("node:worker_threads");
const { getAllWorktreePortInfo, getCurrentWorktreePath } = require("./lib/worktree-ports");
const { listListenerCwds, listenerOwnership, probePortAlive } = require("./lib/port-liveness");
const { loadPortlessRoutes, findPortlessUrl } = require("./lib/portless-routes");
const { matchWorktree, sessionNameForWorktree, findCurrentWorktree } = require("./lib/worktree-kill");
const { collectInventory } = require("./lib/dev-stack-budget");
const { collectStackFacts, deriveStackStatus, isSessionAlive, readStackRecord } = require("./lib/dev-stack-state");
const { measureNextDir } = require("./lib/next-dev-output");
const { EXIT_STOP_REFUSED } = require("./lib/dev-stack-activity");
const { canonicalWorktreePath, describeWorktree, listDevSessions, sameWorktreePath, stopWorktree } = require("./lib/worktree-stop");

const SEPARATOR = "━".repeat(70);
const WATCH_INTERVAL_MS = 1000;

// Per-worktree "stop this session" affordance for the listing: the plain,
// copy-paste-ready command that stops this worktree's dev session. We key it on
// the tmux session name because that is guaranteed unambiguous (never collides
// across worktrees) and is a handle `pnpm ports kill` matches exactly.
function killCommand(worktree) {
	return `pnpm ports kill ${sessionNameForWorktree(worktree)}`;
}

const SNAPSHOT_WORKER_SCRIPT = `
const { parentPort } = require("node:worker_threads");
const { getAllWorktreePortInfo } = require(${JSON.stringify(path.join(__dirname, "lib", "worktree-ports.js"))});
parentPort.on("message", () => {
	try {
		parentPort.postMessage({ ok: true, data: getAllWorktreePortInfo() });
	} catch (error) {
		parentPort.postMessage({ ok: false, message: error.message });
	}
});
`;

function readPortFile(worktreePath, filename) {
	try {
		const portFile = path.join(worktreePath, filename);
		if (fs.existsSync(portFile)) {
			return fs.readFileSync(portFile, "utf8").trim();
		}
	} catch {
		// Ignore read errors
	}
	return null;
}

function readRovoPorts(worktreePath) {
	const poolText = readPortFile(worktreePath, ".dev-rovo-ports");
	if (poolText) {
		try {
			const parsed = JSON.parse(poolText);
			if (
				Array.isArray(parsed) &&
				parsed.length > 0 &&
				parsed.every((port) => Number.isInteger(port) && port > 0)
			) {
				return parsed.map(String);
			}
		} catch {
			// Fall back to the legacy single-port file.
		}
	}

	const single = readPortFile(worktreePath, ".dev-rovo-port");
	return single ? [single] : [];
}

// Next binds "localhost", which can be IPv6 only, so a port counts when either loopback answers.
async function probeLoopback(port) {
	return (await probePortAlive(port)) || probePortAlive(port, { host: "::1" });
}

async function probeOrNull(port) {
	if (!port) return null;
	const alive = await probeLoopback(port);
	return alive ? port : null;
}

// A frontend or backend port file can name a port whose listener runs in another worktree (a
// stale file, or a port the other stack took since). Such a port is not this worktree's running
// port: it is reported as held elsewhere, never as this stack's.
function splitByOwner(port, wt, listenerCwds) {
	if (!port) return { running: null, foreign: null };
	if (listenerOwnership(listenerCwds, port, wt.path) === false) {
		return { running: null, foreign: { port, owners: [...listenerCwds.get(Number(port))] } };
	}
	return { running: port, foreign: null };
}

async function collectWorktreeRows(worktrees, routes, { listenerCwds = listListenerCwds() } = {}) {
	return Promise.all(
		worktrees.map(async (wt) => {
			const recordedFrontend = readPortFile(wt.path, ".dev-frontend-port");
			const recordedBackend = readPortFile(wt.path, ".dev-backend-port");
			const recordedRovo = readRovoPorts(wt.path);

			const [aliveFrontend, aliveBackend, runningRovoPorts] = await Promise.all([
				probeOrNull(recordedFrontend),
				probeOrNull(recordedBackend),
				Promise.all(recordedRovo.map(probeOrNull)).then((results) =>
					results.filter((value) => value !== null),
				),
			]);
			const frontend = splitByOwner(aliveFrontend, wt, listenerCwds);
			const backend = splitByOwner(aliveBackend, wt, listenerCwds);
			const runningFrontend = frontend.running;
			const runningBackend = backend.running;
			const foreignPorts = [
				...(frontend.foreign ? [{ service: "frontend", ...frontend.foreign }] : []),
				...(backend.foreign ? [{ service: "backend", ...backend.foreign }] : []),
			];

			const runningRovo = runningRovoPorts.length > 0 ? runningRovoPorts.join(", ") : null;
			const hasRecordedPorts = Boolean(
				recordedFrontend || recordedBackend || recordedRovo.length > 0,
			);
			const isRunning = Boolean(runningFrontend || runningBackend || runningRovo);
			return {
				wt,
				name: path.basename(wt.path),
				isMain: Boolean(wt.isMain),
				hasRecordedPorts,
				isRunning,
				runningFrontend,
				runningBackend,
				runningRovo,
				foreignPorts,
				portlessUrl: findPortlessUrl(routes, runningFrontend),
			};
		}),
	);
}

function filterRowsForDisplay(rows, currentWorktreePath) {
	return rows.filter((row) => row.isMain || row.hasRecordedPorts
		|| (currentWorktreePath && sameWorktreePath(row.wt.path, currentWorktreePath)));
}

function renderRows(rows, { currentWorktreePath, headerSuffix, footer, selectedIndex = null } = {}) {
	const header = headerSuffix
		? `📍 VPK Worktree Port Assignments  ${headerSuffix}`
		: "📍 VPK Worktree Port Assignments";
	console.log(`\n${header}\n`);
	console.log(SEPARATOR);

	if (rows.length === 0) {
		console.log("\nNo git worktrees found.");
	}

	for (const [index, row] of rows.entries()) {
		const {
			wt,
			name,
			isMain,
			isRunning,
			runningFrontend,
			runningBackend,
			runningRovo,
			portlessUrl,
		} = row;
		const branchLabel = isMain ? "(main)" : `(${wt.branch || wt.identifier})`;
		const emoji = isMain ? "🌳" : "🪾";

		const selection = selectedIndex === index ? "❯" : " ";
		const current = currentWorktreePath && sameWorktreePath(wt.path, currentWorktreePath) ? "  ← current worktree" : "";
		console.log(`\n${selection} ${emoji} ${name} ${branchLabel}${current}`);
		console.log(`   📂 ${wt.path}`);
		if (isRunning) {
			console.log(
				`   🔌 frontend=${runningFrontend || "—"}  backend=${runningBackend || "—"}  rovo=${runningRovo || "—"}`
			);
		} else {
			console.log("   🔌 (no active ports)");
		}
		for (const foreign of row.foreignPorts ?? []) {
			console.log(`   ⚠️  ${foreign.service} port file says ${foreign.port}, but another directory's process holds it (${foreign.owners.join(", ")})`);
		}
		if (portlessUrl) {
			console.log(`   🌐 ${portlessUrl}`);
		}
		console.log(`   🔪 ${killCommand(wt)}`);
	}

	if (footer) {
		console.log(`\n${SEPARATOR}`);
		console.log(footer);
	} else {
		console.log(`\n${SEPARATOR}\n`);
	}
}

async function snapshot(currentWorktreePath) {
	const worktrees = getAllWorktreePortInfo();
	const routes = loadPortlessRoutes();
	const rows = await collectWorktreeRows(worktrees, routes);
	return filterRowsForDisplay(rows, currentWorktreePath);
}

async function main() {
	const currentWorktreePath = getCurrentWorktreePath();
	let rows;
	try {
		rows = await snapshot(currentWorktreePath);
	} catch (error) {
		console.error(`Failed to enumerate worktrees: ${error.message}`);
		process.exit(1);
	}
	renderRows(rows, { currentWorktreePath });
}

function reconcileSelectionIndex(rows, selectedPath, previousIndex = 0) {
	if (rows.length === 0) return -1;
	const matchingIndex = rows.findIndex((row) => row.wt.path === selectedPath);
	if (matchingIndex >= 0) return matchingIndex;
	if (selectedPath) {
		const canonicalIndex = rows.findIndex((row) => sameWorktreePath(row.wt.path, selectedPath));
		if (canonicalIndex >= 0) return canonicalIndex;
	}
	return Math.min(Math.max(previousIndex, 0), rows.length - 1);
}

function moveSelectionIndex(currentIndex, direction, rowCount) {
	if (rowCount <= 0) return -1;
	const normalizedIndex = currentIndex < 0 ? 0 : currentIndex;
	return (normalizedIndex + direction + rowCount) % rowCount;
}

function dashboardRowsSignature(rows) {
	return JSON.stringify(
		rows.map((row) => ({
			path: row.wt.path,
			branch: row.wt.branch,
			identifier: row.wt.identifier,
			name: row.name,
			isMain: row.isMain,
			hasRecordedPorts: row.hasRecordedPorts,
			isRunning: row.isRunning,
			runningFrontend: row.runningFrontend,
			runningBackend: row.runningBackend,
			runningRovo: row.runningRovo,
			foreignPorts: row.foreignPorts,
			portlessUrl: row.portlessUrl,
		})),
	);
}

function browserUrlForRow(row) {
	if (row?.portlessUrl) return row.portlessUrl;
	if (row?.runningFrontend) return `http://localhost:${row.runningFrontend}`;
	return null;
}

function defaultBrowserCommand(url, platform = process.platform) {
	if (platform === "darwin") return { command: "open", args: [url] };
	if (platform === "win32") return { command: "cmd", args: ["/c", "start", "", url] };
	return { command: "xdg-open", args: [url] };
}

function openInDefaultBrowser(url) {
	const { command, args } = defaultBrowserCommand(url);
	const { status, error } = spawnSync(command, args, { stdio: "ignore" });
	if (error) return { ok: false, message: error.message };
	if (status !== 0) return { ok: false, message: `${command} exited with status ${status}` };
	return { ok: true };
}

async function runWatch({ interactive = false } = {}) {
	const currentWorktreePath = getCurrentWorktreePath();
	let lastRows = [];
	let lastError = null;
	let refreshInFlight = false;
	let selectedIndex = -1;
	let selectedPath = currentWorktreePath;
	let confirmingKill = false;
	let statusMessage = null;
	// A kill refused because the stack is in use arms a forced kill of that worktree: the next
	// confirmed kill of the same worktree overrides the guard. Declining a confirm disarms it.
	let forceArmedPath = null;
	let stopped = false;

	try {
		lastRows = await snapshot(currentWorktreePath);
		selectedIndex = reconcileSelectionIndex(lastRows, selectedPath, selectedIndex);
		selectedPath = lastRows[selectedIndex]?.wt.path ?? null;
	} catch (error) {
		lastError = error;
	}

	const worker = new Worker(SNAPSHOT_WORKER_SCRIPT, { eval: true });
	worker.on("message", async (result) => {
		let shouldRender = false;
		if (result.ok) {
			try {
				const routes = loadPortlessRoutes();
				const rows = await collectWorktreeRows(result.data, routes);
				const nextRows = filterRowsForDisplay(rows, currentWorktreePath);
				shouldRender = dashboardRowsSignature(nextRows) !== dashboardRowsSignature(lastRows);
				lastRows = nextRows;
				selectedIndex = reconcileSelectionIndex(lastRows, selectedPath, selectedIndex);
				selectedPath = lastRows[selectedIndex]?.wt.path ?? null;
				shouldRender ||= lastError !== null;
				lastError = null;
			} catch (error) {
				shouldRender = lastError?.message !== error.message;
				lastError = error;
			}
		} else {
			shouldRender = lastError?.message !== result.message;
			lastError = new Error(result.message);
		}
		refreshInFlight = false;
		if (shouldRender) render();
	});
	worker.on("error", (error) => {
		refreshInFlight = false;
		const shouldRender = lastError?.message !== error.message;
		lastError = error;
		if (shouldRender) render();
	});

	function requestRefresh() {
		if (refreshInFlight) return;
		refreshInFlight = true;
		worker.postMessage("refresh");
	}

	function render() {
		process.stdout.write("\x1b[2J\x1b[H");
		if (lastError) {
			console.error(`Failed to enumerate worktrees: ${lastError.message}`);
		} else {
			const visibleRowCount = interactive
				? Math.max(1, Math.floor(((process.stdout.rows || 30) - 8) / 5))
				: lastRows.length;
			const maxStartIndex = Math.max(0, lastRows.length - visibleRowCount);
			const startIndex = interactive
				? Math.min(
						Math.max(0, selectedIndex - Math.floor(visibleRowCount / 2)),
						maxStartIndex,
					)
				: 0;
			const visibleRows = lastRows.slice(startIndex, startIndex + visibleRowCount);
			renderRows(visibleRows, {
				currentWorktreePath,
				headerSuffix: "· watching",
				selectedIndex: interactive ? selectedIndex - startIndex : null,
				footer: interactive
					? confirmingKill
						? `${forceArmedPath === lastRows[selectedIndex].wt.path ? "In use — kill anyway" : "Kill"} ${describeWorktree(lastRows[selectedIndex].wt)}?  y/N`
						: `${statusMessage ? `${statusMessage}\n` : ""}↑/↓ select · Enter Open · k Kill · q Quit`
					: "Ctrl+C to exit",
			});
		}
	}

	function cleanup(exitCode = 0) {
		if (stopped) return;
		stopped = true;
		clearInterval(pollInterval);
		worker.terminate();
		if (interactive) {
			process.stdin.removeListener("keypress", handleKeypress);
			if (process.stdin.isTTY) process.stdin.setRawMode(false);
			process.stdin.pause();
			process.stdout.write("\x1b[?25h\n");
		}
		process.exit(exitCode);
	}

	function handleKeypress(_input, key = {}) {
		if (key.ctrl && key.name === "c") {
			cleanup();
			return;
		}

		if (confirmingKill) {
			if (key.name === "y") {
				const selected = lastRows[selectedIndex];
				confirmingKill = false;
				if (!selected) return;
				if (process.stdin.isTTY) process.stdin.setRawMode(false);
				process.stdout.write("\x1b[2J\x1b[H\x1b[?25h");
				// The first confirmed kill respects the in-use guard; a second one, after it refused, forces.
				const force = forceArmedPath === selected.wt.path;
				const status = stopWorktree(selected.wt, { force });
				forceArmedPath = status === EXIT_STOP_REFUSED && !force ? selected.wt.path : null;
				if (process.stdin.isTTY) process.stdin.setRawMode(true);
				process.stdout.write("\x1b[?25l");
				statusMessage =
					status === 0
						? `✓ Killed ${selected.name}`
						: forceArmedPath
							? `${selected.name} is in use; press k then y again to kill it anyway`
							: `Could not kill ${selected.name} (exit ${status})`;
				requestRefresh();
				render();
				return;
			}
			confirmingKill = false;
			forceArmedPath = null;
			render();
			return;
		}

		if (key.name === "q") {
			cleanup();
		} else if (key.name === "up") {
			selectedIndex = moveSelectionIndex(selectedIndex, -1, lastRows.length);
			selectedPath = lastRows[selectedIndex]?.wt.path ?? null;
			statusMessage = null;
			render();
		} else if (key.name === "down") {
			selectedIndex = moveSelectionIndex(selectedIndex, 1, lastRows.length);
			selectedPath = lastRows[selectedIndex]?.wt.path ?? null;
			statusMessage = null;
			render();
		} else if (key.name === "return" && selectedIndex >= 0) {
			const selected = lastRows[selectedIndex];
			const url = browserUrlForRow(selected);
			if (!url) {
				statusMessage = `No active browser URL for ${selected.name}`;
				render();
				return;
			}
			const result = openInDefaultBrowser(url);
			statusMessage = result.ok ? `✓ Opened ${url}` : `Could not open ${url}: ${result.message}`;
			render();
		} else if (key.name === "k" && selectedIndex >= 0) {
			confirmingKill = true;
			statusMessage = null;
			render();
		}
	}

	render();
	const pollInterval = setInterval(requestRefresh, WATCH_INTERVAL_MS);

	if (interactive) {
		readline.emitKeypressEvents(process.stdin);
		process.stdin.setRawMode(true);
		process.stdin.resume();
		process.stdin.on("keypress", handleKeypress);
		process.stdout.write("\x1b[?25l");
	}

	process.on("SIGINT", () => {
		cleanup();
	});
}

function printKillCandidates(worktrees) {
	for (const worktree of worktrees) {
		console.error(`   • ${describeWorktree(worktree)}`);
		console.error(`     📂 ${worktree.path}`);
	}
}

// `pnpm ports kill` only stops this repo's worktree stacks. The dev-stack budget can list another
// project's next-server by its path, so when that path is passed here, say how to stop it instead
// of listing unrelated worktrees. Paths are compared as realpaths (lsof reports /private/tmp, not
// /tmp), and a server inside any of this repo's worktrees is never offered for a raw kill: that
// would skip the in-use refusal `pnpm ports kill` gives.
function externalStopHint(query, servers, worktrees = []) {
	if (!query || !path.isAbsolute(query)) return null;
	const root = canonicalWorktreePath(query);
	const ours = worktrees.map((worktree) => ({ path: canonicalWorktreePath(worktree.path) }));
	const inside = servers.filter((server) => {
		if (!server.cwd) return false;
		const cwd = canonicalWorktreePath(server.cwd);
		if (cwd !== root && !cwd.startsWith(`${root}${path.sep}`)) return false;
		return !findCurrentWorktree(cwd, ours);
	});
	if (inside.length === 0) return null;
	return [
		`${query} is not a worktree of this repo, so \`pnpm ports kill\` can't stop it.`,
		`Its next-server: ${inside.map((server) => `pid ${server.pid}`).join(", ")}. Stop it with: kill ${inside.map((server) => server.pid).join(" ")}`,
	];
}

// `pnpm ports --json`: one entry per worktree with a dev stack (and the main checkout), with the
// state derived from its .dev-stack.json, its tmux sessions and its listening ports.
async function collectStackRows({
	worktrees = getAllWorktreePortInfo(),
	routes = loadPortlessRoutes(),
	sessions = listDevSessions(),
	isPortListening = probeLoopback,
	isRecordedSessionAlive = isSessionAlive,
	listenerInWorktree,
	measureNext = measureNextDir,
	// Sizes walk each worktree's .next (one du pass each), so they are opt-in: `--json --sizes`.
	sizes = false,
} = {}) {
	const rows = await Promise.all(
		worktrees.map(async (wt) => {
			const ownSessions = sessions.filter((session) => sameWorktreePath(session.path, wt.path));
			// A session on a socket other than the two listed (VPK_TMUX_SOCKET) is found through the record.
			const recorded = readStackRecord(wt.path)?.session;
			if (ownSessions.length === 0 && recorded?.socket && !["vpk-dev", "default"].includes(recorded.socket)) {
				if (isRecordedSessionAlive({ worktreePath: wt.path, socket: recorded.socket, sessionName: recorded.name })) {
					ownSessions.push({ name: recorded.name, socket: recorded.socket, path: wt.path });
				}
			}
			const facts = await collectStackFacts({
				worktreePath: wt.path,
				sessionAlive: ownSessions.length > 0,
				isPortListening,
				...(listenerInWorktree ? { listenerInWorktree } : {}),
			});
			const { status, nextAction, reason } = deriveStackStatus(facts);
			const service = (name) => {
				const { port, listening, listenerInWorktree: listenerHere, pid, childPid } = facts.services[name];
				return { port, listening, listenerInWorktree: listenerHere, pid, childPid };
			};
			const frontend = service("frontend");
			return {
				name: path.basename(wt.path),
				path: wt.path,
				branch: wt.branch || null,
				isMain: Boolean(wt.isMain),
				sessionName: sessionNameForWorktree(wt),
				sessions: ownSessions,
				status,
				nextAction,
				reason,
				phase: facts.record?.phase ?? null,
				phaseAt: facts.record?.phaseAt ?? null,
				frontend,
				backend: service("backend"),
				rovoPorts: readRovoPorts(wt.path).map(Number),
				portlessUrl: frontend.listening ? findPortlessUrl(routes, String(frontend.port)) : null,
				// Sizes of .next from du (null without one): dev output vs dev cache vs build.
				...(sizes ? { nextDir: measureNext(wt.path) } : {}),
			};
		}),
	);
	return rows.filter((row) => row.isMain || row.status !== "absent" || row.rovoPorts.length > 0);
}

function runKill(query, { force = false } = {}) {
	let worktrees;
	try {
		worktrees = getAllWorktreePortInfo();
	} catch (error) {
		console.error(`Failed to enumerate worktrees: ${error.message}`);
		process.exit(1);
	}

	// No identifier: kill the worktree you're currently in.
	if (!query) {
		const current = findCurrentWorktree(process.cwd(), worktrees);
		if (!current) {
			console.error(
				`Not inside a known worktree (cwd: ${process.cwd()}).\n` +
					"Run this from within a worktree, or pass an identifier:\n",
			);
			printKillCandidates(worktrees);
			process.exit(1);
		}
		process.exit(stopWorktree(current, { force }));
		return;
	}

	const result = matchWorktree(query, worktrees);
	if (!result.ok) {
		if (result.reason === "ambiguous") {
			console.error(`"${query}" matches multiple worktrees — be more specific:\n`);
			printKillCandidates(result.candidates);
		} else {
			const hint = externalStopHint(query, collectInventory().servers, worktrees);
			if (hint) {
				for (const line of hint) console.error(line);
				process.exit(1);
			}
			console.error(`No worktree matches "${query}". Available worktrees:\n`);
			printKillCandidates(worktrees);
		}
		process.exit(result.reason === "ambiguous" ? 2 : 1);
	}

	process.exit(stopWorktree(result.worktree, { force }));
}

if (require.main === module) {
	const subcommand = process.argv[2];
	if (subcommand === "watch") {
		runWatch({ interactive: process.stdin.isTTY && process.stdout.isTTY }).catch((error) => {
			console.error(error.message);
			process.exit(1);
		});
	} else if (subcommand === "kill") {
		const killArgs = process.argv.slice(3);
		runKill(killArgs.find((arg) => arg !== "--force"), { force: killArgs.includes("--force") });
	} else if (subcommand === "--json" || subcommand === "json") {
		collectStackRows({ sizes: process.argv.includes("--sizes") }).then(
			(rows) => process.stdout.write(`${JSON.stringify(rows, null, "\t")}\n`),
			(error) => {
				console.error(error.message);
				process.exit(1);
			},
		);
	} else if (subcommand && subcommand !== "once") {
		console.error(
			`Unknown subcommand: ${subcommand}. Use \`pnpm ports\`, \`pnpm ports once\`, \`pnpm ports --json [--sizes]\`, \`pnpm ports watch\`, or \`pnpm ports kill [identifier] [--force]\`.`
		);
		process.exit(2);
	} else {
		main().catch((error) => {
			console.error(error.message);
			process.exit(1);
		});
	}
}

module.exports = {
	collectStackRows,
	listDevSessions,
	externalStopHint,
	killCommand,
	browserUrlForRow,
	dashboardRowsSignature,
	defaultBrowserCommand,
	reconcileSelectionIndex,
	moveSelectionIndex,
};
