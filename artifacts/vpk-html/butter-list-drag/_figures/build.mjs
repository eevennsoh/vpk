import {mkdirSync,readFileSync} from "node:fs"
import {execFileSync} from "node:child_process"
import path from "node:path"
import {buildStory} from "../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs"
import {story,loom} from "./content.mjs"
import {narratedPlayer} from "../narrated/player.mjs"
import {opening} from "./opening.mjs"
import {slides} from "./slides.mjs"

const root=path.resolve(import.meta.dirname,"../butter-list-drag")
const video=path.resolve(import.meta.dirname,"../../../../output/vpk-html/butter-list-drag/inline.mp4")
mkdirSync(path.dirname(video),{recursive:true})
execFileSync("ffmpeg",["-v","error","-y","-i",root+".mp4","-vf","fps=20","-c:v","libx264","-preset","slow","-crf","28","-movflags","+faststart",video])
function recording(src){
	const button=document.createElement("button")
	button.className="watch-list"
	button.innerHTML='<span class="story-action-label">Watch the screen recording</span><span aria-hidden="true">↗</span>'
	button.type="button"
	const dialog=document.createElement("dialog")
	dialog.className="list-recording"
	dialog.setAttribute("aria-label","Butter List screen recording")
	const close=document.createElement("button")
	close.textContent="Close recording ×"
	const clip=document.createElement("video")
	clip.controls=true
	clip.playsInline=true
	clip.preload="none"
	clip.setAttribute("aria-label","Silent comparison of dragging R1S-9 onto R1S-14, dropping and undoing")
	dialog.append(close,clip)
	document.body.append(dialog)
	const moment=document.querySelector("#lift .story-step-play")
	moment.after(button)
	button.onclick=event=>{
		dialog.dataset.recordingMotion=event.detail>0?"pointer":"instant"
		dialog.showModal()
		if(!clip.hasAttribute("src"))clip.src=src
		clip.currentTime=0
		clip.play().catch(()=>{})
	}
	close.onclick=event=>{
		dialog.dataset.recordingMotion=event.detail>0?"pointer":"instant"
		clip.pause()
		dialog.close()
	}
	dialog.oncancel=()=>{
		dialog.dataset.recordingMotion="instant"
		clip.pause()
	}
	dialog.onclose=()=>{
		if(!dialog.open)clip.pause()
	}
}
const narrated=narratedPlayer()
const {file,bytes}=await buildStory({
	...story,steps:narrated.steps,output:root+".html",
	sourcesHref:loom,sourcesLabel:"Project Butter · List walkthrough",sourcesDetail:"3:19",
	heroLabel:"List drag comparison",
	hero:'<!-- vpk-anatomy-hero:start id="list-drag" src="_figures/list-drag.hero.mjs" -->\n<!-- vpk-anatomy-hero:end id="list-drag" -->',
	player:narrated.player,
	videoFile:path.resolve(import.meta.dirname,"../narrated/butter-stageshow.mp4"),
	css:["list.css","opening.css","slides.css"].map(name=>readFileSync(path.join(import.meta.dirname,name),"utf8")).join("\n")+narrated.css,
	scripts:[
		{attributes:"data-list-opening",code:opening},
		{attributes:"data-list-film",code:"("+recording.toString()+")('data:video/mp4;base64,"+readFileSync(video).toString("base64")+"')"},
		narrated.script,
		{attributes:"data-list-slides",code:slides}
	]
})
console.log("Built",file,bytes)
