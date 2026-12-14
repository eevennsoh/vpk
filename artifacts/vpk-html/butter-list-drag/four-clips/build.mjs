import {readFileSync} from "node:fs"
import path from "node:path"
import {buildStory} from "../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs"
import {story} from "../_figures/content.mjs"

const dir=import.meta.dirname
const read=name=>readFileSync(path.join(dir,name),"utf8")
const opening=read("../butter-list-drag.html").match(/<script data-list-opening>[\s\S]*?<\/script>/)[0]
const names=["Drag","Hover","Nest","Undo"]
const clips=story.steps.map(({id,title},index)=>{
	const file=path.join(dir,"prepared",id+".mp4")
	return {id,title,label:names[index],src:"data:video/mp4;base64,"+readFileSync(file).toString("base64")}
})
function mount(clips){
	const root=document.querySelector("[data-vpk-story]")
	const deck=document.querySelector(".clip-deck")
	const motion=matchMedia("(prefers-reduced-motion: reduce)")
	const menu=document.createElement("nav")
	menu.setAttribute("aria-label","Choose a comparison")
	deck.append(menu)
	let current=0
	let visible=false
	const players=clips.map(({id,title,label,src},index)=>{
		const choice=document.createElement("button")
		choice.type="button"
		choice.textContent=label
		choice.onclick=()=>{window.__vpkStory.select(index);alignFirst(index)}
		menu.append(choice)
		const panel=document.createElement("section")
		panel.hidden=true
		panel.dataset.clip=id
		panel.setAttribute("aria-label",title)
		const video=document.createElement("video")
		video.muted=true
		video.loop=true
		video.playsInline=true
		video.preload="auto"
		video.src=src
		video.setAttribute("aria-label","Before and after. "+title)
		video.ondblclick=()=>video.requestFullscreen?.()
		const controls=document.createElement("div")
		controls.className="list-loop"
		const button=document.createElement("button")
		button.type="button"
		const range=document.createElement("input")
		range.type="range"
		range.setAttribute("aria-label",label+" progress")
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
			if(playing&&!scrubbing&&visible&&!panel.hidden&&!document.hidden)video.play().catch(()=>{if(!panel.hidden&&!scrubbing)playing=false})
			else video.pause()
		}
		const paint=()=>{
			cancelAnimationFrame(frame)
			button.textContent=video.paused?"▶":"Ⅱ"
			button.setAttribute("aria-label",(video.paused?"Play ":"Pause ")+label)
			update()
		}
		video.onplay=video.onpause=video.onloadedmetadata=paint
		video.onseeked=()=>{if(video.paused)paint()}
		button.onclick=()=>{playing=video.paused;sync()}
		range.onpointerdown=e=>{scrubbing=true;range.setPointerCapture(e.pointerId);sync()}
		range.oninput=()=>{video.currentTime=range.valueAsNumber}
		range.onlostpointercapture=()=>{scrubbing=false;sync()}
		choice.setAttribute("aria-controls",panel.id="clip-"+id)
		motion.addEventListener("change",()=>{playing=!motion.matches;sync()})
		paint()
		return {panel,choice,sync,video}
	})
	function alignFirst(index){
		if(index===0&&root.dataset.storyMode==="page"&&window.innerWidth>=1024){
			root.querySelector(".story-layout").scrollIntoView({block:"start",behavior:"instant"})
		}
	}
	root.querySelector(".story-start")?.addEventListener("click",()=>requestAnimationFrame(()=>alignFirst(0)))
	function select(index){
		current=index
		players.forEach(({panel,choice,sync},i)=>{
			panel.hidden=i!==index
			choice.setAttribute("aria-pressed",String(i===index))
			sync()
		})
	}
	new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;select(current)},{threshold:.15}).observe(deck)
	document.addEventListener("visibilitychange",()=>select(current))
	root.addEventListener("vpk:story-step",e=>select(e.detail.index))
	root.querySelectorAll("[data-story-step]").forEach((chapter,i)=>{
		const group=document.createElement("div")
		group.className="story-links"
		const heading=document.createElement("h3")
		heading.textContent="Links"
		const button=document.createElement("button")
		button.type="button"
		button.className="story-clip-replay"
		button.textContent="Replay this clip ↻"
		button.addEventListener("click",()=>{const p=players[i];p.video.currentTime=0;if(p.video.paused)p.panel.querySelector("button").click();requestAnimationFrame(()=>alignFirst(i))})
		group.append(heading,button)
		const sources=chapter.querySelector(".story-reference")
		if(sources)sources.before(group)
		else chapter.append(group)
	})
	window.__vpkStory.follow()
	select(window.__vpkStory.getState().index)
}
const css=`
.clip-deck{width:100%;min-width:0;display:grid;gap:var(--space-14);align-self:center}
.clip-deck nav{display:flex;gap:var(--space-4);justify-content:center}
.clip-deck nav button{padding:var(--space-8) var(--space-12);border:none;background:transparent;color:var(--muted-text);border-radius:var(--radius-tooltip);cursor:pointer;font:var(--weight-medium) var(--size-body) var(--font-body)}
@media(hover:hover){.clip-deck nav button:hover{background:var(--neutral-hover);color:var(--neutral-ink)}}
.clip-deck nav button[aria-pressed=true]{background:var(--neutral-selected);color:var(--neutral-ink)}
.clip-deck nav button:enabled:active{background:var(--neutral-pressed)}
.clip-deck video{display:block;width:100%;aspect-ratio:1180/840;max-height:calc(100svh - 260px);object-fit:contain;border-radius:var(--radius-popover)}
.clip-deck section[hidden],body[data-vpk-layout="story"] .story-step-time,body[data-vpk-layout="story"] .story-video{display:none!important}
body[data-vpk-layout="story"] .clip-deck .list-loop{display:flex}
.clip-deck .list-loop span{min-width:98px}
.clip-deck :focus-visible{outline:var(--stroke-focus) solid var(--neutral-focus);outline-offset:var(--space-2)}
body[data-vpk-layout="story"] [data-story-mode="theater"] .story-figure #story-hero{display:grid!important;align-items:center}
@media(max-width:1023px){.clip-deck{gap:var(--space-4)}.clip-deck video{max-height:31svh}.clip-deck nav button{font-size:var(--size-small);padding:var(--space-8)}.clip-deck .list-loop{margin-top:0}}
`
const result=await buildStory({
	...story,output:path.join(dir,"butter-list-drag.html"),
	heroLabel:"Four independent recordings",hero:'<div class="clip-deck"></div>',
	css:read("../_figures/list.css")+read("../_figures/opening.css")+css,
	scripts:[opening,{attributes:"data-list-clips",code:"document.addEventListener('DOMContentLoaded',()=>("+mount.toString()+")("+JSON.stringify(clips)+"))"}]
})
console.log(result.file,result.bytes)
