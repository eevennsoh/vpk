import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const session = `eu26-hyperframes-composition-test-${process.pid}`;
const run = (...args) => execFileSync('agent-browser', ['--session', session, ...args], { encoding: 'utf8', timeout: 30000 });

test('the coded export fills its frame and seeks deterministically without rendering an MP4', { timeout: 45000 }, () => {
	try {
		execFileSync(process.execPath,[fileURLToPath(new URL('prepare-project.mjs',import.meta.url))],{encoding:'utf8',timeout:30000});
		run('set', 'viewport', '1200', '760');
		run('open', new URL('project/index.html', import.meta.url).href);
		run('wait', '--fn', 'Boolean(window.__eu26Export && window.__timelines?.["eu26-animation"])');
		const script = `(() => {
			const frame = document.getElementById('eu26-scene');
			const scene = frame.contentDocument;
			const svg = scene.querySelector('[data-vpk-figure="eu26-hero"] .iso-svg');
			return {
				media: scene.querySelectorAll('video').length,
				frames: [0, 4, 9, 15, 20, 4].map(time => {
					window.__timelines['eu26-animation'].seek(time, false);
					const state = window.__eu26Export.getState();
					const box = svg.getBoundingClientRect();
					let signature=2166136261;
					const paths=[...svg.querySelectorAll('path[d]')].filter(path=>{
						for(let element=path;element&&element!==svg.parentElement;element=element.parentElement){
							const style=getComputedStyle(element);
							if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
						}
						return true;
					}).map(path=>path.getAttribute('d')).sort();
					for(const data of paths)for(const character of data)signature=Math.imul(signature^character.charCodeAt(0),16777619)>>>0;
					return { time, authored: state.time, playing: state.playing, signature, box: { x: box.x, y: box.y, width: box.width, height: box.height } };
				}),
			};
		})()`;
		const result = JSON.parse(run('eval', '-b', Buffer.from(script).toString('base64')));
		assert.equal(result.media, 0);
		assert.equal(result.frames[1].signature,result.frames.at(-1).signature,'revisiting a time reproduces its rendered geometry');
		assert.ok(new Set(result.frames.map(frame=>frame.signature)).size>=4,'seeking renders different authored frames');
		for (const frame of result.frames) {
			assert.ok(Math.abs(frame.authored - frame.time * 1.7) < 0.00001);
			assert.equal(frame.playing, false);
			assert.deepEqual(frame.box, { x: 0, y: 0, width: 1200, height: 760 });
		}
	} finally {
		run('close');
	}
});
