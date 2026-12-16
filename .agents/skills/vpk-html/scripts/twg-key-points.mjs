#!/usr/bin/env node
// Gather candidate Suggested steps and Decisions and updates for a story from the Teamwork Graph.
//
//   node .agents/skills/vpk-html/scripts/twg-key-points.mjs artifacts/vpk-html/<slug>/_figures/content.mjs [--since 2026-12-01]
//
// Reads every link the story cites (sourcesHref, steps[].href, steps[].quote.href), then asks `twg` for:
// Loom comments and linked videos (author, date, video time), and Slack messages and Confluence pages that mention
// the cited Looms. Each candidate is placed on the chapter whose cited Loom moments are nearest, or on the opening.
// The result goes to output/vpk-html/<slug>/twg-key-points.json, which git ignores: it holds internal messages the
// author curates and paraphrases into `suggestedSteps` and `updates`, and never ships as is.
// Without `twg`, or when it is signed out, the script says so and exits 0 so a story still builds.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { resolveRepoRoot } from './repo-root.mjs';

const REPO_ROOT = resolveRepoRoot() ?? process.cwd();

const run = promisify(execFile);
const LOOM = /loom\.com\/share\/([0-9a-f]{32})/;

export async function twg(args, { timeout = 90_000 } = {}) {
	const { stdout } = await run('twg', ['-o', 'json', '--output-summary', 'none', ...args], { timeout, maxBuffer: 32 * 1024 * 1024 });
	return JSON.parse(stdout);
}

// Every cited link, with the chapter it belongs to and, for a Loom, the second it points at.
export function citedLinks(story) {
	const links = [];
	const add = (href, step) => {
		const url = URL.parse(href ?? '');
		if (!url) return;
		const seconds = Number(url.searchParams.get('t'));
		links.push({ href, step, loom: LOOM.exec(href)?.[1] ?? null, seconds: Number.isFinite(seconds) && url.searchParams.has('t') ? seconds : null });
	};
	add(story.sourcesHref, null);
	for (const step of story.steps ?? []) {
		add(step.href, step.id);
		add(step.quote?.href, step.id);
	}
	return links;
}

// The chapter that cites the moment nearest to `seconds` in the same Loom, else the opening. The author confirms it.
export function chapterAt(links, loom, seconds) {
	if (!Number.isFinite(seconds)) return null;
	const moments = links.filter(link => link.loom === loom && link.step && link.seconds !== null);
	return moments.sort((a, b) => Math.abs(a.seconds - seconds) - Math.abs(b.seconds - seconds))[0]?.step ?? null;
}

const day = iso => (iso ? new Date(iso).toLocaleDateString('en-CA') : undefined);
// Slack permalinks carry the post time as p<unix seconds><micros>.
export const slackDay = href => {
	const seconds = /\/p(\d{10})\d*/.exec(href ?? '')?.[1];
	return seconds ? day(new Date(seconds * 1000).toISOString()) : undefined;
};
const plain = text => String(text ?? '').replace(/<@[A-Z0-9]+\|([^>]+)>/g, '@$1').replace(/<(https?:[^|>]+)\|[^>]*>/g, '$1').replace(/\s+/g, ' ').trim();

async function loomCandidates(links, loom) {
	const context = await twg(['context', 'get', `https://www.loom.com/share/${loom}`]);
	const docs = context.data?.groups?.docs ?? [];
	const ids = name => docs.filter(group => group.relationshipName === name).flatMap(group => group.targets.map(target => target.ari));
	const comments = ids('video_has_comment');
	const videos = ids('loom_video_links_entity');
	if (!comments.length && !videos.length) return [];
	const items = (await twg(['loom', 'get', ...comments, ...videos])).data?.items ?? [];
	return items.filter(item => item.ok).map(item => item.data.data).map(entry => entry.content !== undefined
		? { kind: 'comment', source: 'Loom', author: entry.author?.name, date: day(entry.createdAt), seconds: entry.timestamp, text: plain(entry.content), href: entry.url, step: chapterAt(links, loom, entry.timestamp) }
		: { kind: 'video', source: 'Loom', author: entry.owner?.name, date: day(entry.createdAt), text: plain(entry.name), detail: plain(entry.description).slice(0, 400), href: entry.url, step: null });
}

async function mentions(loom, since) {
	const result = await twg(['rovo', 'search', `https://www.loom.com/share/${loom}`, '--app', 'slack', '--app', 'confluence', ...(since ? ['--updated-since', since] : [])], { timeout: 60_000 });
	// Search ranks loosely related work too; keep only what names this recording.
	return (result.items ?? result.data?.items ?? []).filter(item => JSON.stringify(item).includes(loom)).map(item => {
		const href = item.url;
		const source = /slack\.com/.test(href) ? 'Slack' : /\/wiki\//.test(href) ? 'Confluence' : undefined;
		// Slack results carry no author; read the thread through the Slack connector when the author matters.
		return { kind: source === 'Slack' ? 'message' : 'page', source, date: slackDay(href) ?? day(item.updatedAt ?? item.lastModified), text: plain(item.text ?? item.title ?? item.snippet).slice(0, 600), href, step: null };
	}).filter(item => item.href && item.text);
}

export async function gather(story, { since } = {}) {
	const links = citedLinks(story);
	const looms = [...new Set(links.map(link => link.loom).filter(Boolean))];
	const notes = [];
	const settle = async (label, work) => {
		try { return await work; } catch (error) { notes.push(`${label}: ${String(error.stderr || error.message).split('\n')[0]}`); return []; }
	};
	const batches = await Promise.all(looms.flatMap(loom => [settle(`Loom ${loom}`, loomCandidates(links, loom)), settle(`Search ${loom}`, mentions(loom, since))]));
	const seen = new Set();
	const candidates = batches.flat().filter(item => !seen.has(item.href) && seen.add(item.href)).sort((a, b) => String(a.date).localeCompare(String(b.date)));
	return { story: story.title, fetchedAt: new Date().toISOString(), cited: links.map(({ href, step }) => ({ href, step })), candidates, notes };
}

async function main() {
	const [file, ...rest] = process.argv.slice(2);
	if (!file) throw new Error('Usage: twg-key-points.mjs <story content.mjs | story.json> [--since YYYY-MM-DD]');
	const since = rest.includes('--since') ? rest[rest.indexOf('--since') + 1] : undefined;
	const absolute = path.resolve(file);
	const story = absolute.endsWith('.json') ? JSON.parse(fs.readFileSync(absolute, 'utf8')) : (await import(pathToFileURL(absolute))).story;
	const slug = /artifacts\/vpk-html\/([^/]+)\//.exec(absolute)?.[1] ?? path.basename(absolute).replace(/\..*$/, '');
	try {
		await run('twg', ['--help'], { timeout: 20_000 });
	} catch {
		console.log('Teamwork Graph unavailable: `twg` is not installed. Write key points from the supplied material, or skip them.');
		return;
	}
	const result = await gather(story, { since });
	if (!result.candidates.length && result.notes.length) {
		console.log(`Teamwork Graph unavailable (${result.notes[0]}). Run \`twg\` login, or skip key points.`);
		return;
	}
	const out = path.join(REPO_ROOT, 'output/vpk-html', slug, 'twg-key-points.json');
	fs.mkdirSync(path.dirname(out), { recursive: true });
	fs.writeFileSync(out, JSON.stringify(result, null, '\t') + '\n');
	const by = result.candidates.reduce((counts, item) => ({ ...counts, [item.step ?? 'opening']: (counts[item.step ?? 'opening'] ?? 0) + 1 }), {});
	console.log(`${result.candidates.length} candidates → ${path.relative(REPO_ROOT, out)}`);
	console.log(Object.entries(by).map(([step, count]) => `  ${step}: ${count}`).join('\n'));
	for (const note of result.notes) console.log(`  warn ${note}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
