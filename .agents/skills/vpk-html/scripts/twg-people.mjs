#!/usr/bin/env node
// Resolve the people a story mentions to Atlassian avatars, for VPK at-mention tags in an offline story.
//
//   node .agents/skills/vpk-html/scripts/twg-people.mjs artifacts/vpk-html/<slug>/_figures/people.json "Emily Yeung" "Magda Bytnerowicz" …
//
// For each full name: `twg user search` finds the account, `twg people describe` gives its avatar URL, and the image
// is fetched once, shrunk to 32px and stored as a data URI so the story stays a single offline file. The file maps
// each name to { accountId, avatar }. People already in it are kept; pass --refresh to fetch them again. A name TWG
// cannot match keeps no avatar, and the story shows that person's initial instead.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { twg } from './twg-key-points.mjs';

const run = promisify(execFile);

export async function avatarFor(name) {
	const found = (await twg(['user', 'search', name])).data ?? [];
	const person = found.find(entry => entry.name?.toLowerCase() === name.toLowerCase()) ?? (found.length === 1 ? found[0] : null);
	if (!person) return null;
	const described = await twg(['people', 'describe', person.accountId]);
	const picture = described.data?.facets?.identity?.data?.picture;
	if (!picture || !/^https:\/\//.test(picture)) return { accountId: person.accountId };
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vpk-avatar-'));
	try {
		const original = path.join(dir, 'avatar');
		const response = await fetch(picture);
		if (!response.ok) return { accountId: person.accountId };
		fs.writeFileSync(original, Buffer.from(await response.arrayBuffer()));
		const small = path.join(dir, 'avatar.jpg');
		await run('ffmpeg', ['-v', 'error', '-y', '-i', original, '-vf', 'scale=32:32:flags=lanczos', '-q:v', '3', small]);
		return { accountId: person.accountId, avatar: 'data:image/jpeg;base64,' + fs.readFileSync(small).toString('base64') };
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

async function main() {
	const args = process.argv.slice(2);
	const refresh = args.includes('--refresh');
	const [file, ...names] = args.filter(arg => arg !== '--refresh');
	if (!file || !names.length) throw new Error('Usage: twg-people.mjs <people.json> "Full Name" … [--refresh]');
	const people = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
	for (const name of names) {
		if (people[name]?.avatar && !refresh) continue;
		try {
			const found = await avatarFor(name);
			if (found) people[name] = found;
			console.log(`${found?.avatar ? 'ok  ' : 'miss'} ${name}`);
		} catch (error) {
			console.log(`warn ${name}: ${String(error.stderr || error.message).split('\n')[0]}`);
		}
	}
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, JSON.stringify(people, null, '\t') + '\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
