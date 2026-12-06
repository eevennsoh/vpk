// The herdr adapter of scripts/agent-surface.js: where a run lands in herdr, how it is
// launched and watched, what its pane reports, and the task workspace's root-pane report.
// The shared contract is in .agents/docs/herdr.md.

const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const { REPORT_AGENT, SURFACE_TIMEOUT_MS, background, createCli, shellQuote, splitDirection } = require("./common.js");

// Herdr lifecycle reporting for the pane (see .agents/docs/herdr.md). The pane is
// not a recognised agent, so without these reports it shows as "unknown".
const REPORT_SOURCE = "vpk-agent-surface";

// `herdr agent wait <name>` needs [a-z][a-z0-9_-]{0,31}. A surface name that fits is
// used as is; a longer one becomes its first 25 characters plus a 6-character hash of
// the whole label, so labels that differ only past the cut stay distinct.
const AGENT_NAME_MAX = 32;
const AGENT_NAME_HASH_LENGTH = 6;

function agentNameFor(label) {
	if (label.length <= AGENT_NAME_MAX) return label;
	const hash = crypto.createHash("sha256").update(label).digest("hex").slice(0, AGENT_NAME_HASH_LENGTH);
	const prefix = label.slice(0, AGENT_NAME_MAX - AGENT_NAME_HASH_LENGTH - 1).replace(/-+$/u, "");
	return `${prefix}-${hash}`;
}

function createHerdr(env = process.env, { timeoutMs = SURFACE_TIMEOUT_MS } = {}) {
	// `pane run` acknowledges admission with no output.
	const parse = (stdout) => (stdout.trim() ? JSON.parse(stdout).result : {});
	return createCli("herdr", env.HERDR_BIN_PATH || "herdr", env, { timeoutMs, parse });
}

function findTab(herdr, workspaceId, label) {
	return herdr(["tab", "list", "--workspace", workspaceId]).tabs.find((tab) => tab.label === label);
}

function splitIntoTab(herdr, tab, cwd) {
	const panes = herdr(["pane", "list", "--workspace", tab.workspace_id]).panes.filter((pane) => pane.tab_id === tab.tab_id);
	const { layout } = herdr(["pane", "layout", "--pane", panes[0].pane_id]);
	const target = layout.panes.at(-1);
	return herdr([
		"pane", "split", target.pane_id,
		"--direction", splitDirection(target.rect),
		"--cwd", cwd,
		"--no-focus",
	]).pane;
}

function createTab(herdr, workspaceId, label, cwd) {
	return herdr(["tab", "create", "--workspace", workspaceId, "--cwd", cwd, "--label", label, "--no-focus"]).root_pane;
}

// herdr opens worktree workspaces only from the repo parent (`linked_worktree_source`
// otherwise), so `worktree open` gets the main checkout as --cwd, never the worktree.
// Git lists the main working tree first. With --separate-git-dir git keeps no record
// of the main checkout and lists the git dir there instead, so that is refused too.
function mainCheckoutFor(worktree) {
	const git = (...args) => {
		const result = spawnSync("git", ["-C", worktree, ...args], { encoding: "utf8" });
		if (result.status !== 0) throw new Error(`--worktree ${worktree} is not a git worktree: ${result.stderr.trim()}`);
		return result.stdout;
	};
	const lines = git("worktree", "list", "--porcelain").split("\n\n")[0].split("\n");
	if (lines.includes("bare")) throw new Error(`--worktree ${worktree} belongs to a bare repository; herdr needs a main checkout to open it from`);
	const main = lines.find((line) => line.startsWith("worktree "))?.slice("worktree ".length);
	if (!main) throw new Error(`--worktree ${worktree}: git worktree list printed no main working tree`);
	if (main === git("rev-parse", "--path-format=absolute", "--git-common-dir").trim()) {
		throw new Error(`--worktree ${worktree}: git does not record the main checkout (separate git dir at ${main}); herdr needs one to open it from`);
	}
	return main;
}

// Returns the pane to run in, and whether it may close on exit: never the root pane of
// a worktree workspace it just opened. A worktree run also gets its workspace's root pane.
function placePane(herdr, options, env = process.env) {
	if (options.worktree) {
		const opened = herdr([
			"worktree", "open",
			"--cwd", mainCheckoutFor(options.worktree),
			"--path", options.worktree,
			"--label", options.label,
			"--no-focus",
		]);
		const task = { rootPaneId: opened.root_pane.pane_id, workspaceId: opened.workspace.workspace_id, callerPaneId: env.HERDR_PANE_ID ?? null };
		if (!opened.already_open) return { pane: opened.root_pane, closeOnExit: false, task };
		const tabLabel = options.group ?? options.label;
		const existing = findTab(herdr, opened.workspace.workspace_id, tabLabel);
		const pane = existing
			? splitIntoTab(herdr, existing, options.worktree)
			: createTab(herdr, opened.workspace.workspace_id, tabLabel, options.worktree);
		return { pane, closeOnExit: true, task };
	}

	const workspaceId = env.HERDR_WORKSPACE_ID;
	if (!workspaceId) throw new Error("HERDR_WORKSPACE_ID is not set; run inside a herdr pane or pass --surface inline");
	if (options.group) {
		const existing = findTab(herdr, workspaceId, options.group);
		const pane = existing ? splitIntoTab(herdr, existing, options.cwd) : createTab(herdr, workspaceId, options.group, options.cwd);
		return { pane, closeOnExit: true };
	}
	return { pane: createTab(herdr, workspaceId, options.label, options.cwd), closeOnExit: true };
}

// A herdr that timed out says nothing about the pane, so the wait goes on.
function paneAlive(herdr, paneId) {
	try {
		herdr(["pane", "get", paneId]);
		return true;
	} catch (error) {
		return error.code === "ETIMEDOUT";
	}
}

// The pane's herdr steps (see buildPaneCommand). It names itself after the label and
// reports working, detached; the task-state call names the task workspace's root pane.
function paneSteps({ label, seq, task }) {
	// Seqs must increase per pane across runs and fit in a u64.
	const base = seq * 1000;
	const herdr = (args) => `"$h" ${args} "$HERDR_PANE_ID" --source ${REPORT_SOURCE} --agent ${REPORT_AGENT}`;
	const start = [
		herdr("pane report-agent") + ` --state working --seq ${base}`,
		herdr("pane report-metadata") + ` --title ${shellQuote(label)}`,
		`"$h" agent rename "$HERDR_PANE_ID" ${agentNameFor(label)}`,
		`"$h" pane rename "$HERDR_PANE_ID" ${shellQuote(label)}`,
	].join("; ");
	const caller = task?.callerPaneId ? ` --caller ${shellQuote(task.callerPaneId)}` : "";
	return {
		start: [`h="${"$"}{HERDR_BIN_PATH:-herdr}"`, background(start)],
		taskArgs: task ? ` --root ${shellQuote(task.rootPaneId)} --workspace ${shellQuote(task.workspaceId)}${caller}` : "",
		close: `"$h" pane close "$HERDR_PANE_ID" >/dev/null 2>&1`,
		beforeHold: [],
		afterHold: [],
	};
}

// A writing task's sidebar workspace keeps its root pane between runs. Each run reports
// there too, so the workspace shows working while any of its runs goes, then idle or
// blocked. Only the root pane of the task's workspace is reported on, never the caller's
// (the planner's) pane, and only while a pane runner holds it: herdr clears a report on a
// pane back at its shell prompt, and a bare prompt may be the user's. Returns what it
// did; herdr errors throw.
function reportTaskState(herdr, { rootPaneId, workspaceId, callerPaneId = null, state, message, seq }) {
	if (rootPaneId === callerPaneId) return "skipped: the caller's pane";
	const { pane } = herdr(["pane", "get", rootPaneId]);
	if (pane.workspace_id !== workspaceId) return "skipped: outside the task workspace";
	if (pane.agent && pane.agent !== REPORT_AGENT) return `skipped: the pane hosts ${pane.agent}`;
	const { foreground_processes: processes = [] } = herdr(["pane", "process-info", "--pane", rootPaneId]).process_info ?? {};
	const held = processes.some(({ argv = [] }) => /^(?:\S*\/)?bash$/u.test(argv[0] ?? "") && (argv[1] ?? "").endsWith(".pane.sh"));
	if (!held) return "skipped: the root pane is at a shell prompt, where herdr clears reports";
	herdr(["pane", "report-agent", rootPaneId, "--source", REPORT_SOURCE, "--agent", REPORT_AGENT, "--state", state, "--message", message, "--seq", String(seq)]);
	return "reported";
}

const surface = {
	name: "herdr",
	createClient: createHerdr,
	place: placePane,
	// The pane only receives a short `bash <runner>` line.
	launch: (herdr, pane, line) => herdr(["pane", "run", pane.pane_id, line]),
	describe: (pane) => ({ workspace_id: pane.workspace_id, tab_id: pane.tab_id, pane_id: pane.pane_id }),
	isAlive: (herdr, pane) => paneAlive(herdr, pane.pane_id),
	paneSteps,
	reportTaskState: (herdr, options) => reportTaskState(herdr, options),
	taskStateRequires: ["rootPaneId", "workspaceId"],
	paneEnv: "HERDR_PANE_ID",
};

module.exports = {
	REPORT_SOURCE,
	agentNameFor,
	createHerdr,
	mainCheckoutFor,
	placePane,
	reportTaskState,
	surface,
};
