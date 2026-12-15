// Records each Loom point as a real Before / After pair from two running Butter gallery servers.
//
//   node artifacts/vpk-html/butter-list-drag/recordings/record.mjs --before http://127.0.0.1:61858 --after http://127.0.0.1:61856
//
// Before: jira/butter/main at 94cc7d9 (the List before the drag refinements). After: jira/butter/esoh at 9dfd20b.
// Both sides run the same scripted pointer path, so a pair differs only in what the List does. Frames come from the
// CDP screencast (sharper than Playwright's video), are cropped to the List and timed at 30 fps by compose.mjs.
// Raw frames go to output/vpk-html/butter-list-drag/rec/<side>/<clip>/ (ignored).
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const arg = name => (process.argv.includes('--' + name) ? process.argv[process.argv.indexOf('--' + name) + 1] : undefined);
const sides = { before: arg('before'), after: arg('after') };
const only = process.argv.includes('--only') ? arg('only').split(',') : null;
const ROOT = path.resolve(import.meta.dirname, '../../../..');
const OUT = path.join(ROOT, 'output/vpk-html/butter-list-drag/rec');
const ROUTE = '/prototypes/butter/#/prototypes/butter/teamwork/jira/full-butter';
const VIEW = { width: 1440, height: 950 };

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function openList(browser, origin) {
	const page = await browser.newPage({ viewport: VIEW, deviceScaleFactor: 1 });
	// Another writer saving a file in a checkout must not reload the page mid-take.
	await page.routeWebSocket(/\/updates/, () => {});
	await page.goto(origin + ROUTE, { waitUntil: 'commit', timeout: 300_000 });
	await page.getByText('List', { exact: true }).first().click({ timeout: 300_000 });
	await page.locator('[data-full-butter-row-drag]').waitFor({ timeout: 180_000 });
	await page.locator('[data-butter-native="work-item"]').first().waitFor({ state: 'attached', timeout: 60_000 }).catch(() => {});
	await sleep(5000);
	// The screencast has no cursor: draw the pointer as the orange dot the earlier clips used.
	await page.addStyleTag({ content: '#rec-cursor{position:fixed;z-index:2147483647;left:0;top:0;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;background:#e8590c;box-shadow:0 0 0 2px #fff;pointer-events:none;transition:transform 90ms ease-out}#rec-cursor[data-down]{transform:scale(.8)}' });
	await page.evaluate(() => {
		const dot = Object.assign(document.createElement('div'), { id: 'rec-cursor' });
		dot.style.display = 'none';
		document.body.append(dot);
		const at = event => { dot.style.display = ''; dot.style.translate = event.clientX + 'px ' + event.clientY + 'px'; };
		addEventListener('pointermove', at, true);
		addEventListener('pointerdown', event => { at(event); dot.dataset.down = ''; }, true);
		addEventListener('pointerup', () => delete dot.dataset.down, true);
	});
	return page;
}

// A row by its work key, with the point a person grabs (three quarters across the Work cell, where the drag tests grab).
async function row(page, key) {
	const box = await page.evaluate(key => {
		for (const row of document.querySelectorAll('.list-row-dnd[data-row-item-id]')) {
			const work = row.querySelector('[data-column-key=work]');
			if (!work || !new RegExp('(?:^|[^\\w-])' + key + '(?!\\d)').test(work.textContent)) continue;
			const r = row.getBoundingClientRect(), w = work.getBoundingClientRect();
			return { top: r.top, height: r.height, x: w.left + w.width * 0.75 };
		}
		return null;
	}, key);
	if (!box) throw new Error('No row ' + key);
	return { ...box, y: box.top + box.height / 2 };
}

async function table(page) {
	return page.locator('[data-full-butter-row-drag]').evaluate(node => {
		const r = node.closest('[data-list-table-scroller]').getBoundingClientRect();
		return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height) };
	});
}

// A human-paced glide: one pointer event per frame.
async function glide(page, from, to, ms) {
	const steps = Math.max(1, Math.round(ms / 16));
	for (let i = 1; i <= steps; i++) {
		const t = i / steps, e = t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
		await page.mouse.move(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
		await sleep(16);
	}
	return to;
}

async function lift(page, key) {
	const r = await row(page, key);
	return liftAt(page, { x: r.x, y: r.y });
}

async function liftAt(page, at) {
	await page.mouse.move(at.x, at.y);
	await sleep(500);
	await page.mouse.down();
	await glide(page, at, { x: at.x, y: at.y + 5 }, 120);
	// A fixed settle, not a wait on a selector: the Before List has no drag-preview element, and both sides must keep one clock.
	await sleep(200);
	return { x: at.x, y: at.y + 5 };
}

async function capture(page, dir, run) {
	fs.rmSync(dir, { recursive: true, force: true });
	fs.mkdirSync(dir, { recursive: true });
	const cdp = await page.context().newCDPSession(page);
	const frames = [];
	cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
		frames.push({ data, t: metadata.timestamp });
		cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
	});
	await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: VIEW.width, maxHeight: VIEW.height, everyNthFrame: 1 });
	await sleep(600);
	const started = Date.now() / 1000;
	await run();
	await sleep(700);
	await cdp.send('Page.stopScreencast');
	await cdp.detach();
	const list = frames.map(({ data, t }, i) => {
		const file = String(i).padStart(5, '0') + '.jpg';
		fs.writeFileSync(path.join(dir, file), Buffer.from(data, 'base64'));
		return { file, t };
	});
	fs.writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ started, crop: await table(page), frames: list }, null, '\t'));
	return list.length;
}

// Each take runs the same path on both sides. Times are what a person would do, not tuned per side.
const takes = {
	// Pick up R1S-9 and carry it up two rows: the Before row drags every column; the After row keeps key and title.
	async lift(page) {
		const start = await lift(page, 'R1S-9');
		await glide(page, start, { x: start.x, y: start.y - 82 }, 1300);
		await sleep(1400);
		await page.keyboard.press('Escape');
		await page.mouse.up();
	},
	// Mid-carry, Escape sends the row home. Before shows nothing about it; After pins an Esc cue on the row.
	async escape(page) {
		const start = await lift(page, 'R1S-9');
		const held = await glide(page, start, { x: start.x, y: start.y + 82 }, 1100);
		await sleep(1600);
		await page.keyboard.press('Escape');
		await sleep(900);
		await page.mouse.up();
		await glide(page, held, { x: held.x + 60, y: held.y + 10 }, 300);
	},
	// Down three rows, then back up past the start: After reveals the title in the direction of travel.
	async direction(page) {
		const start = await lift(page, 'R1S-9');
		const down = await glide(page, start, { x: start.x, y: start.y + 120 }, 1500);
		await sleep(700);
		await glide(page, down, { x: start.x, y: start.y - 120 }, 2200);
		await sleep(900);
		await page.keyboard.press('Escape');
		await page.mouse.up();
	},
	// Any work item can take children, not only the epic. Carry a subtask of R1S-2 down the List, resting on each row
	// for a reading pause, then back up. Before opens every parent it rests on and pushes the
	// rows below down; After keeps them closed and the List still. The take ends back up among R1S-2's subtasks.
	async parents(page) {
		const next = await row(page, 'R1S-9');
		const start = await liftAt(page, { x: next.x, y: next.y - next.height });
		let at = start;
		for (let i = 0; i < 4; i++) {
			at = await glide(page, at, { x: at.x, y: at.y + 40 }, 350);
			await sleep(900);
		}
		at = await glide(page, at, { x: at.x, y: start.y - 160 }, 1400);
		await sleep(1300);
		await page.keyboard.press('Escape');
		await page.mouse.up();
	},
	// Rest on the closed parent R1S-14 for 1.6 s, then move away. Before opens it in place (600 ms) and its children push
	// the rows below down; After rings the parent and shows R1S-9 → R1S-14 without opening it.
	async hover(page) {
		const parent = await row(page, 'R1S-14');
		const start = await lift(page, 'R1S-9');
		const over = await glide(page, start, { x: start.x, y: parent.y }, 1200);
		await sleep(1800);
		await glide(page, over, { x: over.x, y: over.y + 120 }, 900);
		await sleep(900);
		await page.keyboard.press('Escape');
		await page.mouse.up();
	},
	// Rest on R1S-14 and let go: R1S-9 becomes its first child. Then ⌘Z puts it back.
	async drop(page) {
		const parent = await row(page, 'R1S-14');
		const start = await lift(page, 'R1S-9');
		await glide(page, start, { x: start.x, y: parent.y }, 1200);
		await sleep(1300);
		await page.mouse.up();
		await sleep(2400);
	},
	async undo(page) {
		await sleep(600);
		await page.keyboard.press('Meta+z');
		await sleep(2600);
	},
};

// The List a take starts from, set up off camera, and put back after it.
const setups = {
	// R1S-16's subtasks, opened above the view, give the List room to scroll R1S-2 and the parents below it into the
	// 400px the clip shows, with the pointer far from the edge where a drag scrolls the List.
	async parents(page) {
		for (const key of ['R1S-16', 'R1S-2']) {
			await page.getByRole('button', { name: 'Expand ' + key, exact: true }).click();
			await sleep(1000);
		}
		const top = (await row(page, 'R1S-2')).top;
		await page.locator('[data-list-table-scroller]').first().evaluate((node, top) => { node.scrollTop += top - node.getBoundingClientRect().top - 40; }, top);
		await sleep(1200);
	},
};
const teardowns = {
	async parents(page) {
		for (const key of ['R1S-2', 'R1S-16']) await page.getByRole('button', { name: 'Collapse ' + key, exact: true }).click();
		await page.locator('[data-list-table-scroller]').first().evaluate(node => { node.scrollTop = 0; });
		await sleep(800);
	},
};

const browser = await chromium.launch();
try {
	for (const [side, origin] of Object.entries(sides)) {
		if (!origin) continue;
		const page = await openList(browser, origin);
		for (const [name, take] of Object.entries(takes)) {
			if (only && !only.includes(name)) continue;
			await setups[name]?.(page);
			const count = await capture(page, path.join(OUT, side, name), () => take(page));
			await teardowns[name]?.(page);
			console.log(side, name, count, 'frames');
			if (name !== 'drop') await sleep(1200);
		}
		await page.close();
	}
} finally {
	await browser.close();
}
