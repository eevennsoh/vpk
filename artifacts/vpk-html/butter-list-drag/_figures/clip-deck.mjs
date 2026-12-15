// The story's figure: one real Before / After recording per chapter (recordings/<id>.mp4, from record.mjs and
// compose.mjs), embedded as data URIs. It is a story-player figure: each chapter starts where the previous clip ends,
// so the chapter timeline, Slides and Video run through the six recordings, and a still from each clip is its
// thumbnail. Selecting a chapter restarts its clip, which then loops on its own while on screen; reduced motion
// starts it paused.
import {execFileSync} from "node:child_process"
import {readFileSync} from "node:fs"
import path from "node:path"
import {frameLoopSource} from "../../../../.agents/skills/vpk-html/scripts/anatomy/runtime.mjs"

const labels={lift:"Lift",escape:"Esc",direction:"Direction",hover:"Hover",drop:"Drop",undo:"Undo"}

const probe=file=>Number(execFileSync("ffprobe",["-v","error","-show_entries","format=duration","-of","csv=p=0",file]).toString())
const still=(file,at)=>execFileSync("ffmpeg",["-v","error","-ss",String(at),"-i",file,"-frames:v","1","-vf","scale=480:-2","-q:v","5","-f","image2","-c:v","mjpeg","pipe:1"]).toString("base64")

export function clipDeck(steps,dir=path.resolve(import.meta.dirname,"../recordings")){
	let start=0
	const clips=steps.map(({id,title})=>{
		const file=path.join(dir,id+".mp4")
		const duration=Math.round(probe(file)*100)/100
		const clip={id,title,label:labels[id]??title,start,duration,
			src:"data:video/mp4;base64,"+readFileSync(file).toString("base64"),
			poster:"data:image/jpeg;base64,"+still(file,duration*.62)}
		start+=duration
		return clip
	})
	const timed=steps.map((step,index)=>({...step,time:clips[index].start}))
	return {
		steps:timed,
		player:{figure:"clips",duration:start,playbackRate:1,states:timed.map(({id,title,description,time})=>({id,title,description,time,phase:id}))},
		// The frame loop the story player runs on; an anatomy hero would otherwise bring it.
		prelude:[`<script data-story-frame-loop>(() => {\n${frameLoopSource()}\ngetFrameLoop(self);\n})();</script>`],
		hero:'<div class="clip-deck" data-vpk-figure="clips" data-hero-time="0"><svg class="clip-poster" viewBox="0 0 1142 912" aria-hidden="true"><image width="1142" height="912"/></svg></div>',
		css,
		script:{attributes:"data-list-clips",code:"document.addEventListener('DOMContentLoaded',()=>("+mount.toString()+")("+JSON.stringify(clips)+"))"},
	}
}

function mount(clips){
	const root=document.querySelector("[data-vpk-story]")
	const deck=document.querySelector(".clip-deck")
	const poster=deck.querySelector(".clip-poster image")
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
		choice.onclick=()=>window.__vpkStory.select(index)
		menu.append(choice)
		const panel=document.createElement("section")
		panel.hidden=true
		panel.dataset.clip=id
		panel.setAttribute("aria-label",title)
		const video=document.createElement("video")
		video.muted=true
		video.loop=true
		video.playsInline=true
		video.preload=index===0?"auto":"metadata"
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
	function select(index){
		if(index!==current)players[index].video.currentTime=0
		current=index
		poster.setAttribute("href",clips[index].poster)
		players.forEach(({panel,choice,sync,video},i)=>{
			panel.hidden=i!==index
			if(i===index)video.preload="auto"
			choice.setAttribute("aria-pressed",String(i===index))
			sync()
		})
	}
	// The story player's clock: the chapter is the clip it falls in; inside a clip (scrubbing the timeline or playing
	// the Video view) the clip follows the clock, correcting only drift so the video keeps decoding smoothly.
	deck.addEventListener("vpk:figure-seek",e=>{
		const time=e.detail.time
		const index=Math.max(0,clips.findLastIndex(clip=>clip.start<=time+1e-5))
		select(index)
		const local=time-clips[index].start
		const {video}=players[index]
		if(local>.05&&Math.abs(video.currentTime-local)>.25)video.currentTime=Math.min(local,clips[index].duration-.05)
		deck.dataset.heroTime=String(time)
	})
	deck.addEventListener("vpk:figure-capture",e=>{e.detail.state={time:Number(deck.dataset.heroTime)}})
	new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;select(current)},{threshold:.15}).observe(deck)
	document.addEventListener("visibilitychange",()=>select(current))
	select(0)
}

const css=`
.clip-deck .clip-poster{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%)}
.story-thumb-svg.clip-poster image{inline-size:100%;block-size:100%}
.clip-deck{position:relative;width:100%;min-width:0;display:grid;gap:var(--space-14);align-self:center}
.clip-deck nav{display:flex;flex-wrap:wrap;gap:var(--space-4);justify-content:center}
.clip-deck nav button{padding:var(--space-8) var(--space-12);border:none;background:transparent;color:var(--muted-text);border-radius:var(--radius-tooltip);cursor:pointer;font:var(--weight-medium) var(--size-body) var(--font-body)}
@media(hover:hover){.clip-deck nav button:hover{background:var(--neutral-hover);color:var(--neutral-ink)}}
.clip-deck nav button[aria-pressed=true]{background:var(--neutral-selected);color:var(--neutral-ink)}
.clip-deck nav button:enabled:active{background:var(--neutral-pressed)}
.clip-deck video{display:block;width:100%;aspect-ratio:1142/912;max-height:calc(100svh - 260px);object-fit:contain;border-radius:var(--radius-popover)}
.clip-deck section[hidden],body[data-vpk-layout="story"] .story-step-time,body[data-vpk-layout="story"] .story-video{display:none!important}
body[data-vpk-layout="story"] .clip-deck .list-loop{display:flex}
.clip-deck .list-loop span{min-width:98px}
.clip-deck :focus-visible{outline:var(--stroke-focus) solid var(--neutral-focus);outline-offset:var(--space-2)}
body[data-vpk-layout="story"] [data-story-mode="theater"] .story-figure #story-hero{display:grid!important;align-items:center}
@media(max-width:1023px){.clip-deck{gap:var(--space-4)}.clip-deck video{max-height:31svh}.clip-deck nav button{font-size:var(--size-small);padding:var(--space-8)}.clip-deck .list-loop{margin-top:0}}
`
