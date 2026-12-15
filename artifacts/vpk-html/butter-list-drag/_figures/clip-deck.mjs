// The production recordings behind each chapter's illustration: one real Before / After take per chapter
// (recordings/<clip or id>.mp4, from record.mjs and compose.mjs), embedded as data URIs. The figure heading carries an
// Illustration / Recording toggle; the choice holds across chapters. The deck is also the story player's figure
// element (the drawn film in ../narrated draws over it), so it sizes the stage in both views. A recording plays only
// in the Recording view, for the selected chapter, while on screen; reduced motion starts it paused.
import {readFileSync} from "node:fs"
import path from "node:path"

export const FIGURE_VIEWS='<div class="figure-view" role="group" aria-label="Figure view"><button type="button" data-figure-choice="illustration" aria-pressed="true">Illustration</button><button type="button" data-figure-choice="recording" aria-pressed="false">Recording</button></div>'

export function clipDeck(steps,figure,dir=path.resolve(import.meta.dirname,"../recordings")){
	const clips=steps.map(({id,clip=id,title})=>({id,title,src:"data:video/mp4;base64,"+readFileSync(path.join(dir,clip+".mp4")).toString("base64")}))
	return {
		hero:'<div class="clip-deck" data-vpk-figure="'+figure+'" data-hero-time="0"><svg aria-hidden="true" viewBox="0 0 1 1"></svg></div>',
		appearance:FIGURE_VIEWS,
		css,
		script:{attributes:"data-list-clips",code:"document.addEventListener('DOMContentLoaded',()=>("+mount.toString()+")("+JSON.stringify(clips)+"))"},
	}
}

function mount(clips){
	const root=document.querySelector("[data-vpk-story]")
	const deck=root.querySelector(".clip-deck")
	const views=[...root.querySelectorAll("[data-figure-choice]")]
	const motion=matchMedia("(prefers-reduced-motion: reduce)")
	let current=0
	let visible=false
	let view="illustration"
	root.dataset.figureView=view
	// Neighbouring chapters can look nearly identical, so a chapter change moves the figure with the reading direction:
	// the old chapter slides out and fades, the new one slides in from the far side and fades up. Page reads top to
	// bottom, so scrolling down sends the old chapter up and brings the new one from below; Slides runs left to right.
	// Going back reverses both. Changes that arrive mid-move join the same swap; Video view and reduced motion swap at
	// once. The drawn film (../narrated/chapters.js) routes its chapter changes through this too.
	const stage=root.querySelector("#story-hero")
	const tokens=getComputedStyle(document.documentElement)
	const token=(name,fallback)=>tokens.getPropertyValue(name).trim()||fallback
	const seconds=value=>parseFloat(value)*(value.endsWith("ms")?1:1000)
	let move=null,moving=null,queued=[],shownIndex=window.__vpkStory.getState().index,heading=shownIndex
	const offset=(direction,distance)=>{
		const carousel=root.dataset.storyMode==="carousel"
		const amount=direction*(carousel?distance*1.5:distance)+"px"
		return carousel?amount+" 0":"0 "+amount
	}
	window.__vpkFigureSwap=(apply,index=heading)=>{
		heading=index
		if(motion.matches||root.dataset.storyMode==="theater"||!stage){move?.cancel();move=moving=null;const run=queued.concat(apply);queued=[];run.forEach(f=>f());shownIndex=index;return}
		queued.push(apply)
		if(moving==="out")return
		const direction=Math.sign(index-shownIndex)||1
		const from=move?getComputedStyle(stage):null
		move?.cancel()
		moving="out"
		const start=from?{opacity:Number(from.opacity),translate:from.translate==="none"?"0 0":from.translate}:{opacity:1,translate:"0 0"}
		move=stage.animate([start,{opacity:0,translate:offset(-direction,16)}],{duration:seconds(token("--vpk-dur-slide-out","120ms"))*Math.max(.3,start.opacity),easing:token("--ease-in","ease-in"),fill:"forwards"})
		move.onfinish=()=>{
			const run=queued
			queued=[]
			run.forEach(f=>f())
			const arrive=Math.sign(heading-shownIndex)||direction
			shownIndex=heading
			moving="in"
			move=stage.animate([{opacity:0,translate:offset(arrive,24)},{opacity:1,translate:"0 0"}],{duration:seconds(token("--vpk-dur-switch","200ms"))*1.25,easing:token("--ease-out","ease-out"),fill:"forwards"})
			move.onfinish=()=>{move.cancel();move=moving=null}
		}
	}
	const shown=()=>view==="recording"&&root.dataset.storyMode!=="theater"&&!root.hasAttribute("data-cover")
	const players=clips.map(({id,title,src})=>{
		const panel=document.createElement("section")
		panel.hidden=true
		panel.dataset.clip=id
		panel.setAttribute("aria-label","Recording. "+title)
		const video=document.createElement("video")
		video.muted=true
		video.loop=true
		video.playsInline=true
		video.preload="metadata"
		video.src=src
		video.setAttribute("aria-label","Before and after recording. "+title)
		video.ondblclick=()=>video.requestFullscreen?.()
		const controls=document.createElement("div")
		controls.className="list-loop"
		const button=document.createElement("button")
		button.type="button"
		const range=document.createElement("input")
		range.type="range"
		range.setAttribute("aria-label","Recording progress")
		range.min="0"
		range.step="0.01"
		range.value="0"
		const clock=document.createElement("span")
		clock.setAttribute("aria-hidden","true")
		controls.append(button,range,clock)
		panel.append(video,controls)
		deck.append(panel)
		let playing=!motion.matches
		let scrubbing=false
		let frame
		const update=()=>{
			const seconds=video.currentTime
			const duration=video.duration||1
			range.max=String(duration)
			if(!scrubbing)range.value=String(seconds)
			range.style.setProperty("--played",100*seconds/duration+"%")
			clock.textContent=seconds.toFixed(1)+" / "+duration.toFixed(1)+" s"
			range.setAttribute("aria-valuetext",clock.textContent)
			if(!video.paused)frame=requestAnimationFrame(update)
		}
		const sync=()=>{
			if(playing&&!scrubbing&&visible&&shown()&&!panel.hidden&&!document.hidden)video.play().catch(()=>{if(!panel.hidden&&!scrubbing)playing=false})
			else video.pause()
		}
		const paint=()=>{
			cancelAnimationFrame(frame)
			button.textContent=video.paused?"▶":"Ⅱ"
			button.setAttribute("aria-label",(video.paused?"Play ":"Pause ")+"recording")
			update()
		}
		video.onplay=video.onpause=video.onloadedmetadata=paint
		video.onseeked=()=>{if(video.paused)paint()}
		button.onclick=()=>{playing=video.paused;sync()}
		range.onpointerdown=e=>{scrubbing=true;range.setPointerCapture(e.pointerId);sync()}
		range.oninput=()=>{video.currentTime=range.valueAsNumber}
		range.onlostpointercapture=()=>{scrubbing=false;sync()}
		motion.addEventListener("change",()=>{playing=!motion.matches;sync()})
		paint()
		return {panel,sync,video}
	})
	let target=0,swapping=false
	function select(index){
		if(index===target){if(!swapping)show(index);return}
		target=index
		swapping=true
		window.__vpkFigureSwap(()=>show(index),index)
	}
	function show(index){
		if(index!==target)return
		swapping=false
		if(index!==current)players[index].video.currentTime=0
		current=index
		players.forEach(({panel,sync,video},i)=>{
			panel.hidden=i!==index
			if(i===index&&view==="recording")video.preload="auto"
			sync()
		})
	}
	function choose(next){
		view=next
		root.dataset.figureView=view
		for(const button of views)button.setAttribute("aria-pressed",String(button.dataset.figureChoice===view))
		if(view==="recording")players[current].video.currentTime=0
		show(current)
	}
	for(const button of views)button.onclick=()=>choose(button.dataset.figureChoice)
	// The story player drives this element as its figure; the drawn film reads the clock, the deck only follows chapters.
	deck.addEventListener("vpk:figure-seek",e=>{deck.dataset.heroTime=String(e.detail.time)})
	deck.addEventListener("vpk:figure-capture",e=>{e.detail.state={time:Number(deck.dataset.heroTime)}})
	root.addEventListener("vpk:story-step",e=>select(e.detail.index))
	const resync=()=>players.forEach(({sync})=>sync())
	root.addEventListener("vpk:story-mode",resync)
	new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resync()},{threshold:.15}).observe(deck)
	document.addEventListener("visibilitychange",resync)
	target=current=window.__vpkStory.getState().index
	show(current)
}

const css=`
.clip-deck{width:100%;min-width:0;display:grid}
.clip-deck>svg{display:none}
.clip-deck video{display:block;width:100%;aspect-ratio:1142/912;max-height:calc(100svh - 260px);object-fit:contain;border-radius:var(--radius-popover)}
.clip-deck section{display:grid;gap:var(--space-14)}
.clip-deck section[hidden]{display:none}
.clip-deck .list-loop span{min-width:98px}
.clip-deck :focus-visible{outline:var(--stroke-focus) solid var(--neutral-focus);outline-offset:var(--space-2)}
body #content[data-figure-view="illustration"] .clip-deck .list-loop{display:none!important}
body #content[data-figure-view="recording"]:not([data-story-mode="theater"]) #story-hero .clip-deck{visibility:visible}
body #content[data-figure-view="recording"]:not([data-story-mode="theater"]) .hf-walkthrough{visibility:hidden}
body #content[data-figure-view="recording"] #story-hero+.list-loop{display:none!important}
/* VPK's outline toggle group (components/ui/toggle-group.tsx, variant="outline", spacing 0): joined 32px items with a
1px border, 6px outer corners, 14px medium text; the pressed item takes the selected fill and border. */
.figure-view{display:inline-flex;align-items:center}
.figure-view button{position:relative;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;block-size:var(--space-32);min-inline-size:var(--space-32);margin:0;padding:0 var(--space-12);border:var(--stroke-rule) solid var(--neutral-border);border-radius:0;background:transparent;background-clip:padding-box;color:var(--ink);cursor:pointer;white-space:nowrap;font:var(--weight-medium) var(--size-body)/var(--line-20) var(--font-body);transition:background-color var(--vpk-dur-hover) ease,border-color var(--vpk-dur-hover) ease,color var(--vpk-dur-hover) ease}
.figure-view button+button{margin-inline-start:calc(-1 * var(--stroke-rule))}
.figure-view button:first-child{border-start-start-radius:var(--radius-tooltip);border-end-start-radius:var(--radius-tooltip)}
.figure-view button:last-child{border-start-end-radius:var(--radius-tooltip);border-end-end-radius:var(--radius-tooltip)}
@media(hover:hover){.figure-view button:hover{background-color:var(--neutral-hover)}}
.figure-view button:enabled:active{background-color:var(--neutral-pressed)}
.figure-view button[aria-pressed=true]{z-index:1;border-color:var(--chip-selected);background-color:var(--selected);color:var(--ink)}
@media(hover:hover){.figure-view button[aria-pressed=true]:hover{background-color:var(--ui-pressed)}}
/* The focus ring is drawn on a layer above both buttons, so the focused button's box is never raised over its
neighbour and the selected button's shared border is never covered. */
body[data-vpk-layout="story"] .figure-view button:focus-visible{outline:none;box-shadow:none}
.figure-view button:focus-visible::after{content:"";position:absolute;z-index:2;inset:calc(-1 * (var(--stroke-rule) + var(--space-2) + var(--stroke-focus)));border:var(--stroke-focus) solid var(--neutral-focus);border-radius:inherit;pointer-events:none}
/* Centred over the figure in every reading mode (Slides pins the heading over the stage's top edge). */
body[data-vpk-layout="story"] .story-stage-heading:has(> .figure-view){justify-content:center}
body[data-vpk-layout="story"] .story-figure .story-stage-heading:has(> .figure-view){inset-inline:0;margin-inline:auto;inline-size:fit-content}
/* Room between the figure's edge and the toggle: on wide screens the kit pins the heading 8px in, so it moves to the
figure's own 18px padding; narrower screens stack it in flow, 12px below the bar. */
@media(min-width:1024px){body[data-vpk-layout="story"] .story-figure .story-stage-heading:has(> .figure-view){inset-block-start:var(--space-18)}}
@media(max-width:1023px){body[data-vpk-layout="story"] .story-stage-heading:has(> .figure-view){margin-block-start:var(--space-6)}}
body #content[data-story-mode="theater"] .figure-view{display:none}
/* Slides pins the figure heading over the stage's top edge; keep it off the recording's label bar. */
body #content[data-story-mode="carousel"] .clip-deck{padding-block-start:var(--space-42)}
@media(max-width:1023px){.clip-deck video{max-height:31svh}.clip-deck section{gap:var(--space-4)}}
`
