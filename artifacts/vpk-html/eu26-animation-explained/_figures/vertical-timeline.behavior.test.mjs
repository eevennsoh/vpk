import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { data } from './eu26-hero.hero.mjs';

const session = process.env.EU26_TIMELINE_SESSION || `eu26-vertical-timeline-test-${process.pid}`;
const artifact = fileURLToPath(new URL('../eu26-animation-explained.html', import.meta.url));
function runner(name) {
	const execute = (...args) => execFileSync('agent-browser', ['--session', name, ...args], { encoding: 'utf8', timeout: 45000 });
	return (...args) => {
		const result = execute(...args);
		// This headless driver backgrounds even a minimal native-popover page on Escape; restore its same tab without changing reader state.
		if (args[0] === 'press' && args[1] === 'Escape' && JSON.parse(execute('eval', 'document.hidden'))) {
			const tab = execute('tab').match(/→ \[(t\d+)\]/)?.[1];
			assert.ok(tab, 'the owned headless session has a current tab');
			execute('tab', tab);
		}
		return result;
	};
}
const run = runner(session);
const evaluate = (source, execute = run) => JSON.parse(execute('eval', '-b', Buffer.from(source).toString('base64')));
const choice = index => `#story-player-controls [data-story-slide-index="${index}"]`;
const scenario = (source, execute = run) => evaluate(`(async () => {
	const ui = window.__vpkStoryTimeline, explorer = window.__vpkStoryPlayer, story = window.__vpkStory;
	const dock = document.querySelector('#story-player-controls');
	const list = dock.querySelector('.story-slide-carousel');
	const chapters = document.querySelector('#story-chapters'), chapterTrigger = document.querySelector('.story-chapter-trigger');
	const chapterList = chapters.querySelector('.story-chapter-list'), chapterLinks = [...chapters.querySelectorAll('[data-story-jump]')];
	const picking = () => chapters.matches(':popover-open');
	const cards = [...list.querySelectorAll('[data-story-slide-index]')];
	const slider = document.querySelector('#story-player-timeline');
	const context = dock.querySelector('.story-chapter-context');
	const chapterNames = ${JSON.stringify(data.states.map(state => state.title))};
	const hero = document.querySelector('[data-vpk-figure="eu26-hero"]');
	const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
	const rect = element => { const r = element.getBoundingClientRect(); return { left:r.left, top:r.top, right:r.right, bottom:r.bottom, width:r.width, height:r.height }; };
	const middleTick = () => [...dock.querySelectorAll('.story-timeline-tick')].reduce((closest,tick) => Math.abs(Number(tick.parentElement.dataset.timelinePosition)-.5)<Math.abs(Number(closest.parentElement.dataset.timelinePosition)-.5)?tick:closest);
	const until = async (condition, message) => {
		const deadline = performance.now() + 3000;
		while (performance.now() < deadline) { if (condition()) return; await wait(16); }
		throw new Error(message + ': ' + JSON.stringify({ ui:ui.getState(), explorer:explorer.getState() }));
	};
	const show = async index => {
		story.setMode('carousel');
		const item = rect(cards[index]), viewport = rect(list);
		list.scrollLeft += item.left - viewport.left - (list.clientWidth - item.width) / 2;
		await until(() => { const card=rect(cards[index]), view=rect(list); return card.left>=view.left-1&&card.right<=view.right+1; }, 'slide preview is reachable');
	};
	const stackFailures = () => {
		const failures = [];
		for (const [index, card] of cards.entries()) {
			const box=rect(card), image=rect(card.querySelector('.story-state-thumb')), caption=rect(card.querySelector('.story-slide-caption'));
			const gap=Number.parseFloat(getComputedStyle(card).rowGap)||0;
			if(box.height+1<image.height+caption.height+gap) failures.push('card '+index+' does not contain its preview and caption');
			if(index && rect(cards[index-1]).right>box.left+1) failures.push('cards '+(index-1)+' and '+index+' overlap');
		}
		return failures;
	};
	const timeMarkup = () => dock.querySelectorAll('output,.story-timeline-tick-label,.story-timeline-callout,.story-dock-clock-current,.story-dock-clock-total,.story-player-time,.story-state-number').length;
	${source}
})()`, execute);

test('continuous scrubbing preserves every in-between frame with twelve Page ticks', { timeout:60000 }, () => {
	const command = runner(`${session}-continuous`);
	const probe = source => scenario(source, command);
	command('set','viewport','1440','900'); command('set','media','light'); command('open',`file://${artifact}`);
	command('wait','--fn','Boolean(window.__vpkStoryTimeline && window.__vpkStoryPlayer && window.__vpkStory)');
	try {
		for (const mode of ['page']) { // Slides steps with its thumbnail carousel (slides-timeline.behavior.test.mjs)
			const samples = probe(`
				story.setMode('${mode}'); explorer.pause(); ui.dismiss();
				const states=JSON.parse(document.querySelector('[data-story-player-model]').textContent).states;
				const samples=[];
				for(let index=0;index<states.length-1;index++) for(const fraction of [.125,.5,.875]) {
					const value=index+fraction, expected=states[index].time+(states[index+1].time-states[index].time)*fraction;
					slider.value=String(value);slider.dispatchEvent(new Event('input',{bubbles:true}));
					const state=explorer.getState(),text=document.querySelector('[data-story-step][aria-current="step"]');
					samples.push({value:Number(slider.value),expectedValue:value,expected,time:state.time,render:state.renderTime,hero:Number(hero.dataset.heroTime),text:Number(text.dataset.storyIndex),index});
				}
				return {count:dock.querySelectorAll('.story-timeline-tick').length,samples};
			`);
			assert.equal(samples.count,12,`${mode} retains only its chapter marks`);
			for (const sample of samples.samples) {
				assert.ok(Math.abs(sample.value-sample.expectedValue)<1e-9,`${mode} keeps fractional scrub position ${sample.expectedValue}`);
				assert.ok(Math.abs(sample.time-sample.expected)<1e-9,`${mode} interpolates authored time at ${sample.expectedValue}`);
				assert.equal(sample.render,sample.time);
				assert.ok(Math.abs(sample.hero-sample.time)<.001);
				assert.equal(sample.text,sample.index,'the active text follows the animation segment');
			}
			// The field burst (13-16 s): cards fly apart and the camera snaps wide, so every sample differs. The next segment
			// holds a camera pose over the settled field by design (figure-motion.md, held poses), so it is not a scrub probe.
			const geometry = probe(`
				const poses=[];
				for(const position of [6.125,6.25,6.5,6.25]) {
					slider.value=String(position);slider.dispatchEvent(new Event('input',{bubbles:true}));
					poses.push(hero.querySelector('svg').innerHTML);
				}
				return {moving:poses[0]!==poses[1]&&poses[1]!==poses[2],reversible:poses[1]===poses[3]};
			`);
			assert.deepEqual(geometry,{moving:true,reversible:true},`${mode} renders distinct, reversible intermediate illustrations`);
			const bounds=probe(`await wait(80);return rect(slider);`), horizontal=mode==='carousel';
			const pointer=fraction=>[String(Math.round(bounds.left+bounds.width*(horizontal?fraction:.5))),String(Math.round(bounds.top+bounds.height*(horizontal?.5:fraction)))];
			command('mouse','move',...pointer(.325));command('mouse','down');
			const drag=[];
			try {
				for(const fraction of [.325,.3375,.35,.3625,.35]) {
					command('mouse','move',...pointer(fraction));
					drag.push(probe(`await wait(40);const state=explorer.getState();return {value:Number(slider.value),time:state.time,render:state.renderTime,text:story.getState().displayIndex,index:state.selectedIndex};`));
				}
			} finally { command('mouse','up'); }
			assert.ok(drag.filter(sample=>Math.abs(sample.value-Math.round(sample.value))>1e-6).length>=3,`${mode} pointer dragging retains fractional frames`);
			assert.ok(drag[0].time<drag[1].time&&drag[1].time<drag[2].time&&drag[2].time<drag[3].time&&drag[4].time<drag[3].time,`${mode} advances and reverses between adjacent tick positions`);
			assert.ok(drag.every(sample=>sample.render===sample.time&&sample.text===sample.index),`${mode} pointer scrubbing keeps rendering and text synchronized`);
		}
	} finally { command('close'); }
});

async function connectTouch() {
	const socket = new WebSocket(run('get', 'cdp-url').trim());
	await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once:true }); socket.addEventListener('error', reject, { once:true }); });
	let id = 0;
	const pending = new Map();
	socket.addEventListener('message', event => {
		const message = JSON.parse(String(event.data));
		if (!pending.has(message.id)) return;
		const { resolve, reject } = pending.get(message.id); pending.delete(message.id);
		if (message.error) reject(new Error(message.error.message)); else resolve(message.result);
	});
	const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
		const request = ++id; pending.set(request, { resolve, reject });
		socket.send(JSON.stringify({ id:request, method, params, ...(sessionId ? { sessionId } : {}) }));
	});
	const { targetInfos } = await send('Target.getTargets');
	const target = targetInfos.find(target => target.type === 'page' && target.url === `file://${artifact}`);
	assert.ok(target, 'the touch driver attaches to this test session');
	const { sessionId } = await send('Target.attachToTarget', { targetId:target.targetId, flatten:true });
	await send('Emulation.setTouchEmulationEnabled', { enabled:true, maxTouchPoints:1 }, sessionId);
	return {
		async point(type, x, y) {
			await send('Input.dispatchTouchEvent', { type, touchPoints:type === 'touchEnd' ? [] : [{ x, y, id:1 }] }, sessionId);
		},
		async close() { await send('Emulation.setTouchEmulationEnabled', { enabled:false }, sessionId); await send('Target.detachFromTarget', { sessionId }); socket.close(); },
	};
}

test('the vertical timeline, chapter index and previews stay reachable without taking over the page', { timeout:120000 }, async t => {
	run('set','viewport','1440','900'); run('set','media','light'); run('open',`file://${artifact}`);
	run('wait','--fn','Boolean(window.__vpkStoryTimeline && window.__vpkStoryPlayer && window.__vpkStory)');
	try {
		await t.test('the narrow fixed rail reserves reading space and starts with inaccessible inactive surfaces', () => {
			const result = scenario(`
				explorer.pause(); story.suspendFollowing(); ui.dismiss();
				const contextClosed=!ui.getState().contextVisible && context.inert && context.tabIndex===-1;
				const before = rect(dock); window.scrollBy(0,600); await wait(80); const after = rect(dock);
				const closed = list.hidden && list.inert && cards.every(card=>!card.checkVisibility()) && !picking();
				const secondary=[...dock.querySelectorAll('[data-timeline-action]')].filter(button=>['previous','next','replay'].includes(button.dataset.timelineAction));
				return { before,after,closed,contextClosed,secondary:secondary.length,position:getComputedStyle(dock).position,hero:rect(hero),viewport:innerWidth,orientation:slider.getAttribute('aria-orientation'),count:chapterLinks.length };
			`);
			assert.equal(result.position,'fixed'); assert.ok(Math.abs(result.before.width-64)<1);
			assert.deepEqual(result.after,result.before); assert.equal(result.closed,true);
			assert.equal(result.count,12); assert.equal(result.orientation,'vertical');
			assert.equal(result.contextClosed,true); assert.equal(result.secondary,0);
			assert.ok(result.viewport-result.before.right>=8 && result.viewport-result.before.right<=24,'the rail stays at the right viewport edge');
			assert.ok(result.hero.right <= result.before.left-8,'the right rail does not cover the hero');
		});

		await t.test('the Page rail stays centered through resizing and all three modes', () => {
			run('mouse','move','8','40');
			const failures=[];
			for(const [width,height] of [[1440,1000],[1440,1500],[1440,700],[1110,900],[390,844],[390,1200],[320,500]]) {
				run('set','viewport',String(width),String(height));
				failures.push(...scenario(`
					const failures=[];
					for(const mode of ['page','carousel','theater']) {
						story.setMode(mode);await wait(60);
						if(mode==='carousel') {
							const strip=dock.querySelector('.story-slide-carousel');
							if(!strip||strip.hidden||strip.querySelectorAll('[data-story-slide-index]').length!==chapterNames.length)failures.push('Slides does not show one carousel thumbnail per slide');
							continue;
						}
						if(mode==='theater') {
							const r=rect(dock);
							if(getComputedStyle(dock).position!=='relative'||!document.querySelector('[data-video-timeline]').contains(dock)||slider.getAttribute('aria-orientation')!=='horizontal'||r.width<Math.min(innerWidth*.6,rect(document.querySelector('[data-story-stage]')).width-1))failures.push('Video does not use its inline horizontal ruler');
							continue;
						}
						if(innerWidth<=760) { if(getComputedStyle(dock).display!=='none'||chapterTrigger.checkVisibility())failures.push('compact Page exposes its hidden rail'); continue; }
						const trigger=rect(chapterTrigger),lastTick=rect(dock.querySelector('.story-timeline-mark:last-child'));
						if(trigger.top<lastTick.bottom+8||trigger.bottom>innerHeight-8||Math.abs(trigger.width-44)>1||Math.abs(trigger.height-44)>1)failures.push('grid trigger is not reachable below the Page ticks');
						const r=rect(dock),style=getComputedStyle(dock),top=parseFloat(style.top),bottom=parseFloat(style.bottom);
						const expected=(top+innerHeight-bottom)/2,center=(r.top+r.bottom)/2;
						const rows=[...dock.querySelectorAll('.story-timeline-mark')].map(row=>rect(row).top),gaps=rows.slice(1).map((row,index)=>row-rows[index]);
						if(Math.abs(center-expected)>1)failures.push(mode+' is not centered at '+innerWidth+'x'+innerHeight);
						if(r.top<top-1 || r.bottom>innerHeight-bottom+1)failures.push(mode+' exceeds its available height');
						if(Math.max(...gaps)>20.1 || Math.max(...gaps)-Math.min(...gaps)>.02)failures.push(mode+' tick gaps are not compact and equal at '+innerWidth+'x'+innerHeight+': '+gaps.join(','));
					}
					return failures;
				`));
			}
			run('set','viewport','1440','900');
			scenario(`story.setMode('page');await wait(80);return null;`);
			assert.deepEqual(failures,[]);
		});

		await t.test('Page has exactly one evenly spaced tick per page and each tick selects its matching content', () => {
			const result=scenario(`
				story.setMode('page');slider.focus({preventScroll:true});
				const config={count:dock.querySelectorAll('.story-timeline-tick').length,max:Number(slider.max),step:slider.step,navigation:ui.getState().navigation};
				const pages=[];
				for(let index=0;index<chapterNames.length;index++) {
					slider.value=String(index);slider.dispatchEvent(new Event('input',{bubbles:true}));await wait(40);
					const state=explorer.getState(),article=document.querySelector('[data-story-step][aria-current="step"]');
					pages.push({index:state.selectedIndex,time:state.time,tick:ui.getState().activeTick,text:Number(article.dataset.storyIndex),focused:document.activeElement===slider});
				}
				explorer.seek(12.345);const modes=[];
				for(const mode of ['carousel','theater','page']) {story.setMode(mode);await wait(40);modes.push({mode,count:dock.querySelectorAll('.story-timeline-tick').length,time:explorer.getState().time,step:slider.step});}
				document.querySelector('[data-vpk-story]').focus({preventScroll:true});
				return {config,pages,modes};
			`);
			assert.deepEqual(result.config,{count:data.states.length,max:data.states.length-1,step:'any',navigation:'pages'});
			for(const [index,page]of result.pages.entries())assert.deepEqual(page,{index,time:data.states[index].time,tick:index,text:index,focused:true});
			for(const mode of result.modes){const pages=['page','carousel'].includes(mode.mode);assert.equal(mode.time,12.345);if(mode.mode==='theater')assert.ok(mode.count>12);else assert.equal(mode.count,12);assert.equal(mode.step,pages?'any':'0.01');}
		});

		await t.test('ordinary hover and focus reveal one numbered context while Chapters opens the index', () => {
			scenario(`story.setMode('page');explorer.seek(17.1234);ui.dismiss();slider.blur();return null;`);
			run('mouse','move','8','40'); run('hover','#story-player-controls .story-timeline-ruler');
			assert.equal(scenario(`await until(()=>ui.getState().contextVisible,'hover context');return !picking() && context.querySelectorAll('svg').length===1;`),true);
			run('click','.story-chapter-trigger');
			assert.equal(scenario(`await until(()=>picking(),'chapter index');return !ui.getState().contextVisible&&chapterLinks.length===12&&!chapterList.inert;`),true);
			run('hover','#story-chapters [data-story-jump="8"]');
			assert.deepEqual(scenario(`return {time:explorer.getState().time,render:explorer.getState().renderTime,preview:explorer.getState().previewIndex};`),{time:17.1234,render:17.1234,preview:null},'browsing chapter names does not preview or commit');
			run('press','Escape');run('focus','#story-player-timeline');
			const focused=scenario(`await until(()=>ui.getState().contextVisible,'focus context');const index=ui.getState().contextIndex;return {index,number:context.querySelector('.story-slide-number').textContent,title:context.querySelector('.story-context-title > span:last-child').textContent,label:context.getAttribute('aria-label')};`);
			assert.equal(focused.number,String(focused.index+1).padStart(2,'0'));assert.equal(focused.title,data.states[focused.index].title);assert.equal(focused.label,`${focused.index+1}. ${focused.title}`);
		});

		await t.test('the chapter index opens explicitly, stays open while browsing and light-dismisses outside', () => {
			scenario(`if(picking())chapters.hidePopover();ui.dismiss();slider.blur();return null;`);
			run('mouse','move','8','40'); run('hover','.story-chapter-trigger');
			assert.equal(scenario(`return picking();`),false,'hover only reveals the trigger tooltip');
			run('click','.story-chapter-trigger'); run('hover','#story-chapters [data-story-jump="8"]');
			assert.equal(scenario(`return picking();`),true);
			run('mouse','move','8','40');
			assert.equal(scenario(`return picking();`),true,'an explicitly opened index remains open on pointer exit');
			run('mouse','down');run('mouse','up');
			assert.equal(scenario(`return picking();`),false,'an outside press closes the native popover');
		});

		await t.test('every slide preview contains its image and numbered caption without overlapping the next card', () => {
			assert.deepEqual(scenario(`story.setMode('carousel');await wait(80);return stackFailures();`),[]);
		});

		await t.test('chapter index keys reveal matching names without committing until native activation', () => {
			scenario(`story.setMode('page');story.select(7,{animate:false});chapterTrigger.focus({preventScroll:true});return null;`);
			run('press','ArrowDown');run('press','ArrowDown');
			const focus=scenario(`const a=rect(chapterLinks[8]),b=rect(chapterList);return {index:document.activeElement.dataset.storyJump,text:story.getState().index,selected:explorer.getState().selectedIndex,preview:explorer.getState().previewIndex,visible:a.top>=b.top&&a.bottom<=b.bottom,label:chapterLinks[8].lastElementChild.textContent,current:chapterLinks.filter(link=>link.hasAttribute('aria-current')).length};`);
			assert.deepEqual(focus,{index:'8',text:7,selected:7,preview:null,visible:true,label:data.states[8].title,current:1});
			run('press','End');
			const end=scenario(`const a=rect(chapterLinks[11]),b=rect(chapterList);return {index:document.activeElement.dataset.storyJump,committed:explorer.getState().selectedIndex,scroll:chapterList.scrollTop,visible:a.top>=b.top&&a.bottom<=b.bottom};`);
			assert.equal(end.index,'11');assert.equal(end.committed,7);assert.ok(end.scroll>0);assert.equal(end.visible,true);
			run('press','Enter');
			assert.deepEqual(scenario(`return {time:explorer.getState().time,index:explorer.getState().selectedIndex,text:story.getState().index,moving:explorer.getState().transitioning,open:picking(),focus:document.activeElement===chapterTrigger};`),{time:34,index:11,text:11,moving:false,open:false,focus:true});
		});

		await t.test('Escape restores chapter-trigger focus and removes the index from keyboard reach', () => {
			run('focus','.story-chapter-trigger');run('press','ArrowDown');run('press','Escape');
			const result=scenario(`await until(()=>!picking()&&!chapterList.checkVisibility({visibilityProperty:true}),'chapter index closes');const returned=document.activeElement===chapterTrigger;chapterLinks[0].focus();return {open:picking(),returned,expanded:chapterTrigger.getAttribute('aria-expanded'),hiddenFocus:chapterList.contains(document.activeElement)};`);
			assert.deepEqual(result,{open:false,returned:true,expanded:'false',hiddenFocus:false});
			run('press','Shift+Tab');
			assert.equal(scenario(`await until(()=>ui.getState().contextVisible,'keyboard returns to range');return document.activeElement===slider;`),true,'native backward traversal reaches the Page range');
			run('mouse','move','8','40');
			run('hover','#story-player-controls .story-timeline-ruler');
			assert.equal(scenario(`await until(()=>ui.getState().contextVisible,'rail re-entry context');return !picking();`),true);
		});

		await t.test('Page range keys and direct selection navigate one page at a time', () => {
			scenario(`explorer.seek(17); slider.focus({preventScroll:true}); return null;`); run('press','ArrowUp');
			let state = scenario(`return {value:Number(slider.value),time:explorer.getState().time};`);
			assert.equal(state.value,6); assert.equal(state.time,13);
			run('press','ArrowDown'); assert.equal(scenario(`return explorer.getState().time;`),16);
			state = scenario(`slider.value='8'; slider.dispatchEvent(new Event('input',{bubbles:true})); return {value:Number(slider.value),time:explorer.getState().time,playing:explorer.getState().playing};`);
			assert.equal(state.value,8); assert.equal(state.time,19); assert.equal(state.playing,false);
			run('press','Home'); assert.equal(scenario(`return explorer.getState().time;`),0);
			run('press','End'); assert.equal(scenario(`return explorer.getState().time;`),34);
		});

		await t.test('seeking to the end reveals the final image and numbered caption', () => {
			scenario(`explorer.seek(0);slider.focus({preventScroll:true});return null;`);run('press','End');
			const result=scenario(`await until(()=>explorer.getState().selectedIndex===11&&ui.getState().contextVisible&&ui.getState().contextIndex===11&&context.querySelector('.story-slide-number').textContent==='12','end preview');await wait(80);return {time:explorer.getState().time,render:explorer.getState().renderTime,hero:Number(hero.dataset.heroTime),value:Number(slider.value),index:ui.getState().selectedIndex,number:context.querySelector('.story-slide-number').textContent,title:context.querySelector('.story-context-title > span:last-child').textContent,caption:rect(context.querySelector('.story-context-title')),viewport:{top:0,bottom:innerHeight},images:context.querySelectorAll('svg').length};`);
			assert.equal(result.time,34);assert.ok(result.render>=34);assert.ok(result.hero>=34);assert.equal(result.value,11);assert.equal(result.index,11);
			assert.equal(result.number,'12');assert.equal(result.title,data.states[11].title);assert.equal(result.images,1);
			assert.ok(result.caption.top>=result.viewport.top&&result.caption.bottom<=result.viewport.bottom,'the final selected caption stays in the viewport');
		});

		await t.test('chapter navigation contains names without time counters and uses the accent scrollbar', () => {
			const result=scenario(`
				const names=cards.map(card=>({label:card.getAttribute('aria-label'),text:card.querySelector('.story-slide-title').textContent.trim(),number:card.querySelector('.story-slide-number').textContent}));
				const probe=document.createElement('span');probe.style.color='var(--ill-accent)';document.body.append(probe);const accent=getComputedStyle(probe).color;probe.remove();
				return {timeMarkup:timeMarkup(),names,valueText:slider.getAttribute('aria-valuetext'),selected:ui.getState().selectedIndex,scrollbar:getComputedStyle(document.documentElement).scrollbarColor,accent};
			`);
			assert.equal(result.timeMarkup,0,'clock and timestamp nodes are removed from navigation');
			for(const [index,name]of result.names.entries())assert.deepEqual(name,{label:(index+1)+'. '+data.states[index].title,text:data.states[index].title,number:String(index+1).padStart(2,'0')});
			assert.equal(result.valueText,data.states[result.selected].title);
			assert.ok(result.scrollbar.startsWith(result.accent),`root scrollbar is ${result.scrollbar}`);
		});

		await t.test('one-pixel ticks share a magnetic right anchor and the orange indicator occupies a real tick', () => {
			scenario(`ui.dismiss();explorer.seek(0);return null;`);run('mouse','move','8','40');
			const before=scenario(`await wait(700);const tick=middleTick(),all=[...dock.querySelectorAll('.story-timeline-tick')],centers=all.map(tick=>{const r=rect(tick);return (r.top+r.bottom)/2;});return {tick:rect(tick),marker:rect(dock.querySelector('.story-timeline-playhead')),input:rect(slider),normal:all.filter(tick=>!tick.classList.contains('story-timeline-playhead')).every(tick=>Math.abs(rect(tick).width-14)<.1),count:all.length,gaps:centers.slice(1).map((center,index)=>center-centers[index])};`);
			assert.equal(before.normal,true,'every resting tick has the normal full length');assert.equal(before.count,12,'Page renders one normal tick per page');
			assert.ok(Math.max(...before.gaps)-Math.min(...before.gaps)<.01,'all rendered ticks have exactly equal spacing');
			run('mouse','move',String(Math.round((before.tick.left+before.tick.right)/2)),String(Math.round((before.tick.top+before.tick.bottom)/2)));
			const after=scenario(`await wait(180);const head=dock.querySelector('.story-timeline-playhead'),all=[...dock.querySelectorAll('.story-timeline-tick')],centers=all.map(tick=>{const r=rect(tick);return (r.top+r.bottom)/2;});return {tick:rect(middleTick()),marker:rect(head),neighborGrowth:all.filter(tick=>tick!==head).some(tick=>rect(tick).width>14.5),integrated:head.matches('.story-timeline-tick')&&head.parentElement.matches('.story-timeline-mark'),heads:dock.querySelectorAll('.story-timeline-playhead').length,input:rect(slider),state:ui.getState(),gaps:centers.slice(1).map((center,index)=>center-centers[index])};`);
			assert.ok(Math.abs(before.tick.height-1)<.1 && Math.abs(after.tick.height-1)<.1 && Math.abs(after.marker.height-1)<.1);
			assert.equal(after.neighborGrowth,true,'neighboring ticks scale with pointer proximity');assert.ok(after.marker.width>before.marker.width+4,'the selected tick grows from its default size');
			assert.ok(Math.abs(after.tick.right-before.tick.right)<.1,'the common right edge stays fixed');
			assert.ok(Math.max(...after.gaps)-Math.min(...after.gaps)<.02 && after.gaps[0]>before.gaps[0],'hover expansion keeps every tick gap equal');
			assert.ok(Math.abs(after.marker.right-after.tick.right)<.1,'playhead and tick share the same right anchor');
			assert.equal(after.integrated,true);assert.equal(after.heads,1);assert.deepEqual(after.input,before.input,'the native hit target stays stationary');
			assert.equal(after.state.contextVisible,true);
		});

		await t.test('the wave engages before the input and settles completely after leaving', () => {
			const geometry=scenario(`ui.dismiss();const r=rect(slider);return {x:r.right-8,y:(r.top+r.bottom)/2,input:r};`);
			run('mouse','move',String(Math.round(geometry.x-40)),String(Math.round(geometry.y)));
			const near=scenario(`await wait(220);const all=[...dock.querySelectorAll('.story-timeline-tick')];return {state:ui.getState(),span:rect(all.at(-1)).top-rect(all[0]).top};`);
			run('mouse','move',String(Math.round(geometry.x-10)),String(Math.round(geometry.y)));
			const close=scenario(`await wait(220);const all=[...dock.querySelectorAll('.story-timeline-tick')];return {state:ui.getState(),span:rect(all.at(-1)).top-rect(all[0]).top,input:rect(slider)};`);
			assert.ok(near.state.magnet.amount>0 && near.state.magnet.amount<close.state.magnet.amount,'approaching the visual baseline progressively engages the wave');
			assert.ok(close.span>near.span);assert.deepEqual(close.input,geometry.input);
			run('mouse','move','8','40');
			const settled=scenario(`await wait(750);const before=window.vpkFrameLoop.stats().frames;await wait(120);return {state:ui.getState(),frames:window.vpkFrameLoop.stats().frames-before};`);
			assert.deepEqual(settled.state.magnet,{x:0,y:0,amount:0});assert.equal(settled.frames,0,'settled proximity motion schedules no idle frames');
		});

		await t.test('page scrolling keeps thumbnails hidden until the reader interacts with the rail', () => {
			run('mouse','move','8','40');
			scenario(`ui.hideContext();explorer.pause();story.setMode('page');document.querySelector('main[data-vpk-story]').focus({preventScroll:true});story.select(3);await until(()=>!explorer.getState().transitioning,'scroll chapter');dock.dispatchEvent(new PointerEvent('pointerleave',{pointerType:'mouse'}));await wait(1100);return null;`);
			assert.equal(scenario(`return ui.getState().contextVisible;`),false);
			run('press','PageDown');
			const scrolled=scenario(`await until(()=>explorer.getState().time>6,'scroll frame advances');return {visible:ui.getState().contextVisible,inert:context.inert,indexOpen:picking()};`);
			assert.deepEqual(scrolled,{visible:false,inert:true,indexOpen:false},'reading scroll advances the chapter without revealing a thumbnail');
			run('hover','#story-player-controls .story-timeline-ruler');
			const after=scenario(`
				await until(()=>ui.getState().contextVisible,'rail hover context');
				return {state:ui.getState(),box:rect(context),title:context.querySelector('.story-context-title').textContent,images:context.querySelectorAll('svg').length};
			`);
			assert.equal(after.images,1);assert.equal(after.title,String(after.state.contextIndex+1).padStart(2,'0')+data.states[after.state.contextIndex].title);
			run('mouse','move','8','40');
			assert.equal(scenario(`await until(()=>!ui.getState().contextVisible,'rail leave hides context');return context.inert;`),true);
			const result=scenario(`
				const failures=[];
				for(const time of [0,34]){
					explorer.seek(time);ui.showContext();await wait(100);const r=rect(context),svg=context.querySelector('svg');
					if(r.top<11 || r.bottom>innerHeight-11 || r.left<0 || r.right>innerWidth)failures.push('context is not viewport-clamped');
					if(context.querySelectorAll('svg').length!==1)failures.push('more than one context image');
					const ids=[...document.querySelectorAll('[id]')].map(element=>element.id);
					if(new Set(ids).size!==ids.length)failures.push('context duplicates an existing SVG id');
					const own=new Set([...svg.querySelectorAll('[id]')].map(element=>element.id));if(svg.id)own.add(svg.id);
					for(const element of [svg,...svg.querySelectorAll('*')])for(const attr of element.attributes)for(const reference of attr.value.split('url(#').slice(1))if(!own.has(reference.split(')')[0]))failures.push('context references another SVG');
				}
				ui.hideContext();await wait(220);context.focus({preventScroll:true});
				return {failures,closed:context.inert && context.tabIndex===-1 && document.activeElement!==context};
			`);
			assert.deepEqual(result.failures,[]);assert.equal(result.closed,true);
		});

		await t.test('Escape restores range focus before the single context becomes inert', () => {
			scenario(`ui.showContext();await wait(100);context.focus({preventScroll:true});window.__contextFocusOrder=[];slider.addEventListener('focus',()=>window.__contextFocusOrder.push(context.inert),{once:true});return null;`);
			run('press','Escape');
			const result=scenario(`return {focused:document.activeElement===slider,inert:context.inert,hidden:!ui.getState().contextVisible,indexOpen:picking(),order:window.__contextFocusOrder};`);
			assert.deepEqual(result,{focused:true,inert:true,hidden:true,indexOpen:false,order:[false]});
		});

		for (const theme of ['light','dark']) for (const width of [390,320]) {
			run('set','viewport',String(width),'844');run('set','media',theme);run('reload');
			run('wait','--fn','Boolean(window.__vpkStoryTimeline && window.__vpkStory)');
			await t.test(`${theme} ${width}px hides the Page rail and keeps every slide preview reachable`, () => {
				const result=scenario(`
					explorer.pause();story.suspendFollowing();const failures=[];
					const closed=getComputedStyle(dock).display==='none'&&!chapterTrigger.checkVisibility()&&!picking();
					if(document.documentElement.scrollWidth>innerWidth+1)failures.push('Page overflow');
					for(const index of [7,9]){story.select(index,{animate:false});const heading=rect(document.querySelector('article[data-story-index="'+index+'"] h2')),stage=rect(document.querySelector('[data-story-stage]'));if(heading.top<stage.bottom+20||heading.right>innerWidth)failures.push('Page heading '+index);}
					story.setMode('carousel');await wait(80);failures.push(...stackFailures());
					for(let index=0;index<cards.length;index++){await show(index);const card=rect(cards[index]),view=rect(list);if(card.left<view.left-1||card.right>view.right+1||card.height<44||card.bottom>innerHeight)failures.push('unreachable slide '+index);}
					if(document.documentElement.scrollWidth>innerWidth+1)failures.push('Slides overflow');
					explorer.seek(34);if(timeMarkup())failures.push('navigation time counters');
					return {closed,failures,theme:document.documentElement.dataset.theme||'light'};
				`);
				assert.equal(result.closed,true);assert.equal(result.theme,theme);assert.deepEqual(result.failures,[]);
			});
		}

		run('set','media','dark','reduced-motion'); run('reload'); run('wait','--fn','Boolean(window.__vpkStoryTimeline)');
		await t.test('a paused reduced-motion timeline holds still without idle frame scheduling', () => {
			const result = scenario(`
				explorer.pause(); story.suspendFollowing(); ui.dismiss(); await wait(220);
				const before=explorer.getState().time, original=window.requestAnimationFrame; let calls=0;
				window.requestAnimationFrame=function(...args){calls++;return original.apply(this,args);};
				try{await wait(200);}finally{window.requestAnimationFrame=original;}
				return {reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,calls,same:explorer.getState().time===before,closed:!picking()};
			`);
			assert.deepEqual(result,{reduced:true,calls:0,same:true,closed:true});
		});

		run('set','media','light'); run('reload'); run('wait','--fn','Boolean(window.__vpkStoryTimeline)');
		await t.test('native touch swipes the slide strip without hovering or selecting a card', async () => {
			scenario(`story.setMode('carousel');explorer.pause();explorer.seek(10);ui.dismiss();await wait(80);return null;`);
			const touch=await connectTouch();
			try {
				const start=scenario(`await show(5);const r=rect(list);return {x:(r.left+r.right)/2,y:r.bottom-14,scroll:list.scrollLeft,time:explorer.getState().time,index:explorer.getState().selectedIndex,preview:explorer.getState().previewIndex};`);
				assert.equal(start.preview,null);await touch.point('touchStart',start.x,start.y);
				for(const offset of [24,48,72,96,120]){await touch.point('touchMove',start.x-offset,start.y);await new Promise(resolve=>setTimeout(resolve,20));}
				await touch.point('touchEnd');
				const after=scenario(`await wait(120);return {scroll:list.scrollLeft,time:explorer.getState().time,index:explorer.getState().selectedIndex,preview:explorer.getState().previewIndex};`);
				assert.ok(Math.abs(after.scroll-start.scroll)>30,'the native gesture scrolls the horizontal strip');
				assert.equal(after.time,start.time);assert.equal(after.index,start.index);assert.equal(after.preview,null);
			} finally {await touch.close();}
		});
	} finally { run('close'); }
});

test('current chapter surfaces follow their view orientation and keep navigation in sync', { timeout:90000 }, async t => {
	const command=runner(`${session}-views`);
	const probe=source=>scenario(source,command);
	command('set','viewport','1440','900');command('set','media','light');command('open',`file://${artifact}`);
	command('wait','--fn','Boolean(window.__vpkStoryTimeline && window.__vpkStoryPlayer && window.__vpkStory)');
	try {
		await t.test('chapter surfaces omit duplicate transport while Video retains replay',()=>{
			const samples=probe(`const samples=[];for(const mode of ['page','carousel','theater','page','theater']){story.setMode(mode);explorer.pause();explorer.seek(16);await wait(60);const replay=dock.querySelector('[data-video-action="replay"]');samples.push({mode,chapterButtons:dock.querySelectorAll('[data-timeline-action="previous"],[data-timeline-action="next"]').length,replay:!!replay&&replay.checkVisibility()&&!replay.closest('[inert]'),picker:chapterTrigger.checkVisibility(),slides:!list.hidden&&!list.inert,label:cards[7].querySelector('.story-slide-title').textContent});}return samples;`);
			for(const sample of samples)assert.deepEqual(sample,{mode:sample.mode,chapterButtons:0,replay:sample.mode==='theater',picker:sample.mode==='page',slides:sample.mode==='carousel',label:data.states[7].title});
		});
		await t.test('Slides lays image-caption buttons left to right and centers immediate keyboard selection',()=>{
			const layout=probe(`story.setMode('carousel');explorer.pause();explorer.seek(16);await wait(80);const first=rect(cards[0]),second=rect(cards[1]),selected=rect(cards[7]),strip=rect(list);return {direction:getComputedStyle(list).flexDirection,overflow:list.scrollWidth>list.clientWidth,vertical:list.scrollHeight>list.clientHeight+1,ordered:second.left>first.right&&Math.abs(first.top-second.top)<1,visible:rect(dock).left>=8&&rect(dock).right<=innerWidth-8,thumb:rect(cards[7].querySelector('.story-state-thumb')).width,center:Math.abs((selected.left+selected.right-strip.left-strip.right)/2),stops:cards.filter(card=>card.tabIndex===0).length};`);
			assert.equal(layout.direction,'row');assert.equal(layout.overflow,true);assert.equal(layout.vertical,false);assert.equal(layout.ordered,true);assert.equal(layout.visible,true);assert.ok(layout.thumb>=100);assert.ok(layout.center<2);assert.equal(layout.stops,1);
			command('focus',choice(7));command('press','ArrowRight');
			const focused=probe(`const item=rect(cards[8]),viewport=rect(list);return {index:document.activeElement.dataset.storySlideIndex,selected:explorer.getState().selectedIndex,text:story.getState().displayIndex,preview:explorer.getState().previewIndex,time:explorer.getState().time,moving:explorer.getState().transitioning,center:Math.abs((item.left+item.right-viewport.left-viewport.right)/2),scroll:list.scrollLeft,top:list.scrollTop};`);
			assert.equal(focused.index,'8');assert.equal(focused.selected,8);assert.equal(focused.text,8);assert.equal(focused.preview,null);assert.equal(focused.time,19);assert.equal(focused.moving,false);assert.ok(focused.center<2);assert.ok(focused.scroll>0);assert.equal(focused.top,0);
			command('press','Enter');assert.equal(probe(`return Number(hero.dataset.heroTime);`),19);
			command('press','Home');assert.equal(probe(`return document.activeElement.dataset.storySlideIndex;`),'0');
			command('press','End');assert.equal(probe(`return document.activeElement.dataset.storySlideIndex;`),'11');
			command('press','Escape');assert.equal(probe(`return !ui.getState().contextVisible&&explorer.getState().selectedIndex===11;`),true);
		});
		await t.test('hovering a slide image or caption previews its chapter without changing the committed pose',()=>{
			const target=probe(`story.setMode('carousel');explorer.seek(16);await show(8);const r=rect(cards[8]);return {x:(r.left+r.right)/2,y:r.bottom-12};`);
			command('mouse','move',String(Math.round(target.x)),String(Math.round(target.y)));
			command('mouse','move',String(Math.round(target.x)+2),String(Math.round(target.y)+1));
			const hovered=probe(`await until(()=>explorer.getState().previewIndex===8,'slide image preview');return {time:explorer.getState().time,render:explorer.getState().renderTime,text:story.getState().displayIndex,selected:explorer.getState().selectedIndex,current:cards.findIndex(card=>card.hasAttribute('aria-current')),number:cards[8].querySelector('.story-slide-number').textContent,title:cards[8].querySelector('.story-slide-title').textContent,label:cards[8].getAttribute('aria-label'),images:cards[8].querySelectorAll('.story-state-thumb svg').length};`);
			assert.deepEqual(hovered,{time:16,render:19,text:8,selected:7,current:7,number:'09',title:data.states[8].title,label:'9. '+data.states[8].title,images:1});
			command('mouse','move','8','40');
			assert.deepEqual(probe(`await until(()=>explorer.getState().previewIndex===null,'slide preview restore');return {time:explorer.getState().time,render:explorer.getState().renderTime,text:story.getState().displayIndex};`),{time:16,render:16,text:7});
		});
		await t.test('Slides and the single Video preview fit narrow and short viewports in both themes',()=>{
			for(const [width,height] of [[390,844],[320,500]]){command('set','viewport',String(width),String(height));for(const theme of ['light','dark']){
				command('set','media',theme);const failures=probe(`const failures=[];story.setMode('carousel');explorer.pause();await wait(80);const strip=rect(dock);if(strip.left<0||strip.right>innerWidth||strip.bottom>innerHeight-8)failures.push('Slides escapes viewport');if(getComputedStyle(list).flexDirection!=='row'||list.scrollHeight>list.clientHeight+1)failures.push('Slides is not one horizontal row');for(const index of [0,11]){await show(index);const r=rect(cards[index]),view=rect(list);if(r.left<view.left-1||r.right>view.right+1)failures.push('Slides endpoint '+index);}story.setMode('theater');for(const time of [0,34]){explorer.seek(time);ui.showContext();await wait(80);const r=rect(context);if(r.left<8||r.right>innerWidth-8||r.top<0||r.bottom>innerHeight)failures.push('Video preview escapes viewport');if(context.querySelectorAll('svg').length!==1)failures.push('Video preview image count');}if(document.documentElement.scrollWidth>innerWidth+1)failures.push('page overflows');ui.dismiss();return failures;`);assert.deepEqual(failures,[],`${width}x${height} ${theme}`);
			}}
		});
		await t.test('Video exposes exact endpoint seconds and its native input maps seconds to authored time',()=>{
			const result=probe(`story.setMode('theater');explorer.pause();const labels=[...dock.querySelectorAll('.story-timeline-timestamp')];slider.focus({preventScroll:true});slider.value='5.5';slider.dispatchEvent(new Event('input',{bubbles:true}));const state=explorer.getState();return {first:labels[0].textContent,last:labels.at(-1).textContent,max:Number(slider.max),step:slider.step,time:state.time,render:state.renderTime,moving:state.transitioning,valueText:slider.getAttribute('aria-valuetext'),labelsPassPointer:labels.every(label=>getComputedStyle(label).pointerEvents==='none')};`);
			assert.equal(result.first,'0:00');assert.equal(result.last,'0:20');assert.equal(result.max,20);assert.equal(result.step,'0.01');assert.ok(Math.abs(result.time-9.35)<1e-9);assert.equal(result.render,result.time);assert.equal(result.moving,false);assert.match(result.valueText,/^0:05 of 0:20\./);assert.equal(result.labelsPassPointer,true);
		});
		await t.test('switching back restores the vertical Page chapter index and all matching names',()=>{
			command('set','viewport','1440','900');
			const result=probe(`story.setMode('page');explorer.seek(16);chapterTrigger.click();await until(()=>picking(),'Page chapter index');const a=rect(chapterLinks[0]),b=rect(chapterLinks[1]);const result={direction:getComputedStyle(chapterList).display,ordered:b.top>=a.bottom-.1&&Math.abs(a.left-b.left)<1,horizontal:chapterList.scrollLeft,names:chapterLinks.map(link=>link.lastElementChild.textContent),current:chapterLinks.findIndex(link=>link.hasAttribute('aria-current')),slidesHidden:list.hidden&&list.inert,contextHidden:context.inert};chapters.hidePopover();return result;`);
			assert.equal(result.ordered,true);assert.equal(result.horizontal,0);assert.deepEqual(result.names,data.states.map(state=>state.title));assert.equal(result.current,7);assert.equal(result.slidesHidden,true);assert.equal(result.contextHidden,true);
		});
	} finally {command('close');}
});

test('the yellow scrubhead follows the visible frame during preview, scrubbing and page scrolling', { timeout:60000 }, async t => {
	const command = runner(`${session}-head`);
	const probe = source => scenario(source, command);
	command('set','viewport','1440','900'); command('set','media','light'); command('open',`file://${artifact}`);
	command('wait','--fn','Boolean(window.__vpkStoryTimeline && window.__vpkStoryPlayer && window.__vpkStory)');
	const position = (prepare = '') => probe(`
		${prepare}
		await wait(40);
		const state=explorer.getState(),rail=rect(dock.querySelector('.story-timeline-ruler')),head=rect(dock.querySelector('.story-timeline-playhead'));
		const marker=dock.querySelector('.story-timeline-playhead');
		const marks=[...dock.querySelectorAll('.story-timeline-mark')].map(mark=>Number(mark.dataset.timelinePosition));
		const chapterTimes=${JSON.stringify(data.states.map(state => state.time))};
		const lower=Math.max(0,chapterTimes.findLastIndex(time=>time<=state.renderTime));
		const page=lower===chapterTimes.length-1?lower:lower+(state.renderTime-chapterTimes[lower])/(chapterTimes[lower+1]-chapterTimes[lower]);
		const visibleFraction=ui.getState().navigation==='pages'?page/(chapterNames.length-1):Math.min(1,state.renderTime/state.duration);
		const expected=marks.reduce((closest,mark)=>Math.abs(mark-visibleFraction)<Math.abs(closest-visibleFraction)?mark:closest);
		const offset=parseFloat(marker.parentElement.style.translate.split(' ')[1])||0;
		return {time:state.time,render:state.renderTime,preview:state.previewIndex,fraction:((head.top+head.bottom)/2-rail.top)/rail.height,mark:Number(marker.parentElement.dataset.timelinePosition),row:(parseFloat(marker.parentElement.style.top)+offset)/rail.height,rowOffset:Math.abs(offset/rail.height),expected,maxGap:Math.max(...marks.slice(1).map((mark,index)=>mark-marks[index])),edgeInset:Math.abs(parseFloat(dock.querySelector('.story-timeline-mark').style.top)/rail.height),magnetY:ui.getState().magnet.y,height:rail.height,duration:state.duration,value:Number(slider.value)};
	`);
	const aligned = sample => {
		assert.equal(sample.mark,sample.expected,'the highlighted normal tick is nearest to the visible frame');
		assert.ok(Math.abs(sample.fraction-sample.magnetY/sample.height-sample.row)<.001,'the highlight occupies its existing ruler row');
	};
	try {
		await t.test('hover previews move the head without committing and restore it on pointer leave', () => {
			const target=probe(`story.setMode('page');explorer.pause();story.suspendFollowing();explorer.seek(17);const rail=rect(dock.querySelector('.story-timeline-ruler'));return {x:rail.right-10,y:rail.top+rail.height*10/11};`);
			command('mouse','move',String(Math.round(target.x)),String(Math.round(target.y)));
			probe(`await until(()=>explorer.getState().previewIndex!==null,'rail preview');return null;`);
			const preview=position(); aligned(preview); assert.equal(preview.time,17); assert.ok(Math.abs(preview.render-25)<.2); assert.ok(Math.abs(preview.value-(7+1/3))<1e-12);
			command('mouse','move','8','40');
			probe(`await until(()=>explorer.getState().previewIndex===null,'preview restore');return null;`);
			const restored=position(); aligned(restored); assert.equal(restored.time,17); assert.equal(restored.render,17);
		});

		await t.test('a pointer drag updates the head at each position in both directions', () => {
			const rail=probe(`ui.dismiss();explorer.seek(0);return rect(dock.querySelector('.story-timeline-ruler'));`);
			const x=String(Math.round(rail.right-10));
			command('mouse','move',x,String(Math.round(rail.top+rail.height*.2))); command('mouse','down');
			try {
				for(const fraction of [.2,.8,.4]) {
					command('mouse','move',x,String(Math.round(rail.top+rail.height*fraction)));
					const sample=position(); aligned(sample);
					assert.ok(Math.abs(sample.fraction-fraction)<=sample.maxGap/2+sample.edgeInset+sample.rowOffset+Math.abs(sample.magnetY/sample.height)+.003,'the nearest normal tick tracks the pointer');
				}
			} finally { command('mouse','up'); }
		});

		await t.test('scrolling forward and backward updates the head with the page-driven frame', () => {
			command('mouse','move','8','40');
			probe(`slider.blur();story.setMode('page');story.select(2);await until(()=>!explorer.getState().transitioning,'chapter select');story.follow();return null;`);
			const before=position();
			command('press','PageDown');
			probe(`await until(()=>explorer.getState().time>4,'forward page scroll');await wait(150);return null;`);
			const forward=position(); aligned(forward); assert.ok(forward.fraction>before.fraction);
			command('press','PageUp');
			probe(`await until(()=>explorer.getState().time<${forward.time},'backward page scroll');await wait(150);return null;`);
			const backward=position(); aligned(backward); assert.ok(backward.fraction<forward.fraction);
		});

		await t.test('chapter jumps keep the head aligned through the animated transition', () => {
			const moving=position("story.setMode('page');explorer.seek(4);explorer.select(10);"); aligned(moving); assert.equal(moving.time,25); assert.ok(moving.render<25);
			probe(`await until(()=>!explorer.getState().transitioning,'chapter transition');return null;`);
			const settled=position(); aligned(settled); assert.equal(settled.render,25);
		});

		await t.test('keyboard scrubbing and reduced motion keep the head aligned', () => {
			command('set','media','light','reduced-motion'); command('reload'); command('wait','--fn','Boolean(window.__vpkStoryTimeline && window.__vpkStoryPlayer)');
			probe(`explorer.pause();story.suspendFollowing();explorer.seek(17);slider.focus({preventScroll:true});return null;`);
			for(const key of ['ArrowDown','End','Home']) { command('press',key); aligned(position()); }
		});
	} finally { command('close'); }
});
