// Stacks each recorded Before / After take into one comparison clip, in the layout of the earlier four-clips:
// a label bar ("Before" / "After", "Project Butter / List") over the cropped List, Before on top.
//
//   node artifacts/vpk-html/butter-list-drag/recordings/compose.mjs [clip …]
//
// Reads output/vpk-html/butter-list-drag/rec/<side>/<clip>/frames.json from record.mjs, retimes the screencast frames
// to a constant 30 fps from their own timestamps, and writes recordings/<clip>.mp4 (H.264, faststart, no audio).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const ROOT = path.resolve(import.meta.dirname, '../../../..');
const REC = path.join(ROOT, 'output/vpk-html/butter-list-drag/rec');
const OUT = import.meta.dirname;
const CLIPS = process.argv.slice(2).length ? process.argv.slice(2) : ['lift', 'escape', 'direction', 'hover', 'drop', 'undo'];
const HEIGHT = 400;
const BAR = 56;
const LEAD = 0.25;

async function labels(width) {
	const browser = await chromium.launch();
	const page = await browser.newPage({ viewport: { width, height: BAR }, deviceScaleFactor: 1 });
	const files = {};
	for (const [side, label, color] of [['before', 'Before', '#292a2e'], ['after', 'After', '#c25100']]) {
		await page.setContent(`<body style="margin:0;height:${BAR}px;display:flex;align-items:center;justify-content:space-between;padding:0 24px;background:#f5f4f0;font:500 20px/1 -apple-system,'SF Pro Text',system-ui,sans-serif;box-sizing:border-box">
			<b style="font-weight:600;color:${color}">${label}</b><span style="color:#292a2e;font-weight:400">Project Butter &nbsp;/&nbsp; List</span></body>`);
		files[side] = path.join(REC, `label-${side}.png`);
		await page.screenshot({ path: files[side] });
	}
	await browser.close();
	return files;
}

// A concat list that shows each frame until the next one arrived, starting LEAD seconds before the take began.
// Each take's frames.json, written by record.mjs: its start, crop and frame times. A missing or partial file stops the
// compose with the take it belongs to.
function readFrames(dir) {
	const file = path.join(dir, 'frames.json');
	let take;
	try {
		take = JSON.parse(fs.readFileSync(file, 'utf8'));
	} catch (error) {
		throw new Error(`compose: cannot read ${file}; record the take again with record.mjs`, { cause: error });
	}
	if (!Number.isFinite(take?.started) || !take.crop || !Array.isArray(take.frames)) throw new Error(`compose: ${file} lacks started, crop or frames`);
	return take;
}

function timeline(side, clip) {
	const dir = path.join(REC, side, clip);
	const { started, crop, frames } = readFrames(dir);
	const from = started - LEAD;
	const first = Math.max(0, frames.findLastIndex(frame => frame.t <= from));
	const kept = frames.slice(first);
	const lines = kept.map((frame, i) => {
		const start = Math.max(frame.t, from);
		const end = kept[i + 1]?.t ?? frame.t + 1 / 30;
		return `file '${path.join(dir, frame.file)}'\nduration ${Math.max(end - start, 0.001).toFixed(4)}`;
	});
	lines.push(`file '${path.join(dir, kept.at(-1).file)}'`);
	const list = path.join(dir, 'concat.txt');
	fs.writeFileSync(list, lines.join('\n') + '\n');
	return { list, crop, seconds: kept.at(-1).t - Math.max(kept[0].t, from) };
}

const sample = readFrames(path.join(REC, 'after', CLIPS[0])).crop;
const width = sample.width - (sample.width % 2);
const bars = await labels(width);
for (const clip of CLIPS) {
	const before = timeline('before', clip);
	const after = timeline('after', clip);
	const seconds = Math.max(before.seconds, after.seconds);
	const side = (input, { crop }) => `[${input}:v]fps=30,crop=${width}:${HEIGHT}:${crop.x}:${crop.y},tpad=stop_mode=clone:stop_duration=${seconds.toFixed(2)},trim=duration=${seconds.toFixed(2)},setpts=PTS-STARTPTS`;
	const output = path.join(OUT, `${clip}.mp4`);
	execFileSync('ffmpeg', [
		'-v', 'error', '-y',
		'-f', 'concat', '-safe', '0', '-i', before.list,
		'-f', 'concat', '-safe', '0', '-i', after.list,
		'-loop', '1', '-i', bars.before, '-loop', '1', '-i', bars.after,
		'-filter_complex', [
			`${side(0, before)}[b]`, `${side(1, after)}[a]`,
			`[2:v]trim=duration=${seconds.toFixed(2)},setpts=PTS-STARTPTS[lb]`, `[3:v]trim=duration=${seconds.toFixed(2)},setpts=PTS-STARTPTS[la]`,
			'[lb][b][la][a]vstack=inputs=4,format=yuv420p[v]',
		].join(';'),
		'-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-movflags', '+faststart', '-an', output,
	]);
	console.log(`${clip}.mp4  ${seconds.toFixed(1)}s  ${Math.round(fs.statSync(output).size / 1024)} KB`);
}
