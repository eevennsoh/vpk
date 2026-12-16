import {existsSync,readFileSync} from "node:fs"
import {join} from "node:path"
import {gzipSync} from "node:zlib"
import {buildStory} from "../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs"
import {inlineIcon} from "../../../../.agents/skills/vpk-html/scripts/icons.mjs"
import {story,loom,filmTimes} from "../_figures/content.mjs"
import {opening,markNumbers} from "../_figures/opening.mjs"

const read=f=>readFileSync(join(import.meta.dirname,f),"utf8")
const data=f=>readFileSync(join(import.meta.dirname,f)).toString("base64")
const film=read("project/index.html")
	.replace(/<audio[^>]+><\/audio>/,"")
	.replace('<script src="assets/gsap.min.js"></script>',()=>'<script>'+read("project/assets/gsap.min.js")+'</script>')
	.replace(/assets\/type[01].woff2/g,f=>"data:font/woff2;base64,"+data("project/"+f))
	
	.replace("</head>",'<style>.list-number{font-family:Mono,monospace;white-space:nowrap}</style></head>')
	.replaceAll("<br>"," <br>")
	.replace("</body>",`<script>
		document.querySelectorAll(".issue,.ss-text,.note").forEach(${markNumbers.toString()})
		const scenes=Array.from(document.querySelectorAll(".shot"))
		const board=document.querySelector("#board")
		// Page and Slides loop each chapter's beat on the film clock (chapters.js), where the chapter cards play no part.
		window.showFrame=t=>{
			filmAt(Math.min(t,tl.duration()-.01))
			board.style.opacity=""
			for(const scene of scenes)scene.hidden=true
		}
		// Video view runs on the video clock: the film's beats in story order (__timelines.video), with each card in its slot.
		window.showVideoFrame=t=>{
			const video=window.__timelines.video
			video.seek(Math.min(t,video.duration()-.01))
			for(const scene of scenes){
				const start=Number(scene.dataset.start)
				scene.hidden=t<start||Math.min(t,video.duration()-.01)>=start+Number(scene.dataset.duration)
			}
		}
		showVideoFrame(0)
		// The story drives the film by message, not by reaching into this window: in a sandboxed viewer (the Artifacts
		// app's srcdoc frame without allow-same-origin) this frame gets its own opaque origin and direct calls throw.
		const commands={
			frame:({t})=>showFrame(t),
			video:({t})=>showVideoFrame(t),
			scene:({video,transform})=>{
				const root=document.querySelector("#root")
				root.style.backgroundColor=video?"":"transparent"
				root.style.transform=transform
				root.toggleAttribute("data-cropped",!video)
			}
		}
		addEventListener("message",({source,data})=>{
			if(source===parent&&data&&Object.hasOwn(commands,data.vpkFilm))commands[data.vpkFilm](data)
		})
	</script></body>`)

function mount(compressedFilm,soundtrack,icons,standalone){
	const app=document.querySelector('[data-vpk-story]')
	const player=window.__vpkStoryPlayer
	const stage=document.querySelector("#story-hero")
	const theater=()=>app.dataset.storyMode==="theater"
	const frame=document.createElement("iframe")
	frame.className="hf-walkthrough"
	frame.title="List drag, before and after. A narrated comparison of Butter List"
	frame.tabIndex=-1
	// Commands for the film frame (its message listener above); "*" because a sandboxed story's own origin is opaque.
	const film=(vpkFilm,detail)=>frame.contentWindow?.postMessage({vpkFilm,...detail},"*")
	frame.onload=()=>film(theater()?"video":"frame",{t:player.getState().renderTime})
	let compact,frameSource,frameTheme
	stage.append(frame)
	const fit=()=>{
		const width=stage.clientWidth,height=stage.clientHeight
		if(width<=0||height<=0)return
		const video=theater()
		const narrow=video?width/height<1.1:width<560
		const w=narrow?390:video?1920:1128
		const h=narrow?(video?830:628):video?1080:1349
		const scale=Math.min(width/w,height/h)
		if(frame.width!==String(w))frame.width=w
		if(frame.height!==String(h))frame.height=h
		const theme=document.documentElement.dataset.theme||"light"
		if(frameSource&&(compact!==narrow||frameTheme!==theme)){
			compact=narrow
			frameTheme=theme
			const source=frameSource.replace('<html lang="en">','<html lang="en" data-theme="'+theme+'">')
			frame.srcdoc=narrow?source.replace('id="root"','id="root" class="compact"'):source
		}
		film("scene",{video,transform:video?"":narrow?"translateY(-172px)":"translate(-809px,-20px)"})
		frame.style.transform="translate(-50%,-50%) scale("+scale+")"
	}
	frame.addEventListener("load",fit)
	new ResizeObserver(fit).observe(stage)
	new MutationObserver(fit).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]})
	chapters(app,player,frame,stage,theater,film)
	// Video view plays the film on the story player's clock: every seek (playback, scrubbing, chapter jumps) draws that
	// frame. Page and Slides loop each chapter's own beat instead (chapters.js).
	stage.querySelector("[data-vpk-figure]").addEventListener("vpk:figure-seek",e=>{
		if(theater())film("video",{t:e.detail.time})
	})
	const filmBytes=Uint8Array.from(atob(compressedFilm),character=>character.charCodeAt(0))
	new Response(new Blob([filmBytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text().then(source=>{
		frameSource=source
		fit()
	})
	const audio=soundtrack?new Audio(soundtrack):null
	if(audio){
		audio.hidden=true
		audio.id="narrator"
		app.append(audio)
		const toggle=document.createElement("button")
		toggle.type="button"
		toggle.className="story-player-button hf-volume"
		toggle.dataset.videoAction="volume"
		const update=()=>{
			toggle.innerHTML=icons[Number(audio.muted)]
			toggle.dataset.tip=audio.muted?"Unmute narration":"Mute narration"
			toggle.setAttribute("aria-label",toggle.dataset.tip)
			toggle.setAttribute("aria-pressed",String(audio.muted))
		}
		const transport=document.querySelector(".story-dock-transport")
		transport.append(toggle)
		update()
		let pending=false
		const sync=()=>{
			const s=player.getState()
			if(!theater()||!s.playing||document.hidden){
				if(!audio.paused)audio.pause()
				return
			}
			if(!pending&&Math.abs(audio.currentTime-s.time)>.16)audio.currentTime=s.time
			if(audio.paused&&!pending&&s.time<46.98){
				pending=true
				audio.play().catch(err=>{
					if(err.name==="NotAllowedError"){player.pause();toggle.title="Press Play to enable narration"}
				}).finally(()=>{pending=false})
			}
		}
		toggle.onclick=()=>{audio.muted=!audio.muted;update();sync()}
		audio.onerror=()=>toggle.remove()
		app.addEventListener("vpk:story-player-state",sync)
		document.addEventListener("visibilitychange",sync)
		window.addEventListener("pagehide",()=>audio.pause())
	}
	// Each view starts from its beginning; Page and Slides draw their first chapter through the story player.
	app.addEventListener("vpk:story-mode",()=>{
		player.pause()
		if(theater())player.seek(0)
		fit()
		if(theater())transportOrder()
	})
	function transportOrder(){
		const toggle=document.querySelector(".hf-volume")
		if(toggle)toggle.parentElement.append(toggle)
	}
	if(!standalone){fit();return}
	const launch=document.createElement("button")
	launch.type="button"
	launch.className="watch-list"
	launch.textContent=soundtrack?"Play narrated walkthrough · 0:47":"Play walkthrough · 0:47"
	launch.onclick=()=>{window.__vpkStory.setMode("theater");player.replay()}
	const links=document.createElement("div")
	links.className="story-links"
	const heading=document.createElement("h3")
	heading.textContent="Links"
	links.append(heading,launch)
	document.querySelector("#lift .story-reference").before(links)
	window.__vpkStory.setMode("theater")
	player.seek(0)
	fit()
}

const sound=process.argv.includes("--silent")?null:"data:audio/mpeg;base64,"+data("project/assets/web.mp3")
const steps=story.steps.map(s=>({...s,time:filmTimes[s.id]}))
const states=steps.map(({id,title,description,time})=>({id,title,description,time,phase:id}))
// Slide and context thumbnails: a still of each chapter's illustration, light and dark (stills.mjs renders them).
const thumbs=["","dark-"].flatMap(prefix=>steps.map(({id},i)=>{
	const file="assets/"+prefix+id+".webp"
	return existsSync(join(import.meta.dirname,file))?`
	${prefix?'[data-theme="dark"] ':""}:is([data-story-slide-index="${i}"] .story-slide-image,[data-story-context-index="${i}"] .story-context-thumb){
		background-image:url("data:image/webp;base64,${data(file)}")!important;
		background-origin:content-box!important;background-repeat:no-repeat!important;background-position:center!important;background-size:contain!important
	}
`:""})).join("")
export function narratedPlayer(standalone=false){
const args=JSON.stringify([gzipSync(Buffer.from(film)).toString("base64"),sound,[inlineIcon("volume-high"),inlineIcon("volume-muted")],standalone]).replaceAll("<","\\u003c")
return {
	steps,
	player:{figure:"list-drag",states,duration:47,playbackRate:1},
	css:thumbs+`
		.story-state-thumb .story-thumb-svg{opacity:0!important}
		.hf-volume{display:none!important}
		body #content #story-hero{position:relative;overflow:hidden}
		body #content #story-hero [data-vpk-figure]{visibility:hidden}
		@media (max-width:600px){body #content:not([data-story-mode="theater"]) #story-hero .iso-stage{block-size:clamp(225px,36svh,385px)!important}}
		body #content[data-story-mode="theater"] .story-reading{display:none!important}
		body #content[data-story-mode="theater"] .story-stage{grid-column:1/-1}
		body #content[data-story-mode="theater"] .story-figure{background:transparent;box-shadow:none;padding:0}
		body #content[data-story-mode="theater"] #story-hero{position:relative}
		body #content[data-story-mode="theater"] #story-hero [data-vpk-figure]{visibility:hidden}
		body #content .hf-walkthrough{display:block!important;position:absolute;left:50%;top:50%;max-width:none;max-height:none;transform-origin:center;border:0;border-radius:var(--radius-capsule);pointer-events:none}
		body #content[data-story-mode="theater"] .hf-volume{display:inline-flex!important}
		body #content[data-story-mode="theater"] .hf-volume[aria-pressed="true"]{background:var(--neutral-selected);color:var(--neutral-ink)}
		@media(max-width:420px){body #content[data-story-mode="theater"] .story-dock-transport{gap:0}}
	`,
	script:{attributes:"data-narrated",code:read("chapters.js")+"\nwindow.addEventListener('load',()=>("+mount.toString()+")(..."+args+"),{once:true})"}
}
}

if(import.meta.main){
	const video=narratedPlayer(true)
	await buildStory({
		...story,steps:video.steps,output:join(import.meta.dirname,sound?"butter-stageshow.html":"silent-test.html"),
		sourcesHref:loom,sourcesLabel:"Project Butter · List walkthrough",sourcesDetail:"3:19",
		hero:'<!-- vpk-anatomy-hero:start id="list-drag" src="../_figures/list-drag.hero.mjs" -->\n<!-- vpk-anatomy-hero:end id="list-drag" -->',
		player:video.player,
		css:read("../_figures/list.css")+read("../_figures/opening.css")+video.css,
		scripts:[{attributes:"data-butter-opening",code:opening},video.script]
	})
}
