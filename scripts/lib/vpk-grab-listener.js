const { spawn } = require("node:child_process");
const { existsSync } = require("node:fs");
const { dirname, join } = require("node:path");

const DESKTOP_CODEX_BIN = "/Applications/ChatGPT.app/Contents/Resources/codex-cli/CodexCLI.app/Contents/MacOS/codex";

const startVpkGrabListener = (port) => {
	if (!process.env.CODEX_THREAD_ID) return;

	const warn = (error) => console.warn(`[vpk-grab] Could not start the Codex listener: ${error.message}`);
	try {
		const preview = new URL(process.env.PORTLESS_URL || `http://localhost:${port}`);
		const local = ["localhost", "127.0.0.1", "[::1]"].includes(preview.hostname) || preview.hostname.endsWith(".localhost");
		if (!local || !["http:", "https:"].includes(preview.protocol) || preview.username || preview.password) return;

		const grabPackage = require.resolve("react-grab/package.json");
		const codexBin = existsSync(DESKTOP_CODEX_BIN) ? DESKTOP_CODEX_BIN : "codex";
		const listener = spawn(process.execPath, [
			join(dirname(grabPackage), "bin", "listen.js"),
			"--origin", preview.origin,
			"--name", "Codex",
			"--codex-bin", codexBin,
		], { stdio: ["ignore", "ignore", "inherit"] });
		listener.once("error", warn);
		return listener;
	} catch (error) {
		warn(error);
	}
};

module.exports = { startVpkGrabListener };
