import {buildThemeCssFromTokens} from "../../../../.agents/skills/vpk-html/scripts/shared.mjs"
import {readFileSync,writeFileSync} from "node:fs"
import {execFileSync} from "node:child_process"
process.chdir(import.meta.dirname)
const read=f=>readFileSync(f,"utf8")
const write=(f,s)=>writeFileSync("project/"+f,s)
const svg=read('stage-markup.txt')
const fonts=[...read('../butter-list-drag.html').matchAll(/data:font\/woff2;base64,([^"]+)/g)].slice(0,2)
for(const [i,m] of fonts.entries())write("assets/type"+i+".woff2",Buffer.from(m[1],"base64"))
const style=read('stage-kit.css')+'\n'+read('stage.css')+'\n'+read('compact.css')
const shots=[
	[0,7,"List view","Reorder<br>or nest?","Follow R1S-9"],
	[7,7,"01  /  04","Pick up<br>the task","Esc cancels the drag"],
	[14,10,"02  /  04","Preview<br>the parent","R1S-9 → R1S-14"],
	[24,8,"03  /  04","Drop<br>to nest","R1S-9 joins the epic"],
	[32,7,"04  /  04","Undo<br>the move","⌘ Z restores the row"]
]
// The soundtrack runs on the 47 s Video clock (__timelines.video in project/index.html): the film's beats in story order,
// with the drop beat (film 53 to 69 s, Video 24 to 40 s) after hover; its two voices are the parents line, then the drop
// line. `--audio-only` remixes it and leaves index.html alone: index.html now carries beats this script does not write
// (Esc, the carry up and back down (the lift chapter) and drop, and the video timeline).
// The narration (Kokoro af_heart; v0 and v5 at 1.1 and 1.08 speed, the rest at 1.0), in Video order:
// v0 "In Project Butter, one drag can move a row up or down, or drop it inside another row. Watch the dragged row."
// v1 "Pick it up. The other columns fade, so the full title is easy to read, and a hint shows Escape cancels."
// v2 "Hold it over another row. Before, that row opened and pushed the rows below it down. Now, it stays closed, and a
//    preview shows where your row will go."
// v5 "Before, every row you passed opened and closed, so the list kept moving under you. Now, every row stays closed
//    until you let go."
// v3 "Let go, and only that row opens, with your row first inside it. A hint shows how to undo."
// v4 "Made a mistake? Press Command Z to put the row back where it was."
if(!process.argv.includes('--styles-only')){
const voices=[["v0",.35],["v1",7],["v2",14],["v5",24.2],["v3",32.3],["v4",40]]
const tracks=[...voices.map(([file,t])=>["voice-"+file,file+".wav",t,1,1]),["pick","click-soft.mp3",7.28,2,.21],["drop","click-soft.mp3",32.9,2,.24],["key","key-press.mp3",41.95,2,.13]]
const ff=["-v","error","-y"]
const mix=[]
for(const [i,[id,file,t,lane,volume]] of tracks.entries()){
	ff.push("-i","project/assets/"+file)
	mix.push("["+i+":a]aresample=48000,volume="+volume+",adelay="+Math.round(t*1000)+":all=1[a"+i+"]")
}
mix.push(tracks.map((_,i)=>"[a"+i+"]").join("")+"amix=inputs="+tracks.length+":normalize=0,apad,atrim=duration=47,loudnorm=I=-16:TP=-2:LRA=8,aresample=48000[out]")
execFileSync("ffmpeg",[...ff,"-filter_complex",mix.join(";"),"-map","[out]","-ac","1","project/assets/walkthrough.wav"])
execFileSync("ffmpeg",["-v","error","-y","-i","project/assets/walkthrough.wav","-b:a","96k","project/assets/walkthrough.mp3"])
// The story embeds this lighter copy (player.mjs).
execFileSync("ffmpeg",["-v","error","-y","-i","project/assets/walkthrough.wav","-ar","32000","-b:a","64k","project/assets/web.mp3"])
if(process.argv.includes('--audio-only'))process.exit(0)
}
const css=`
${buildThemeCssFromTokens()}
@font-face{font-family:Geist;src:url('assets/type0.woff2');font-weight:100 900}
@font-face{font-family:Mono;src:url('assets/type1.woff2');font-weight:100 900}
*{box-sizing:border-box;margin:0}
body{width:1920px;height:1080px;overflow:hidden}
#root{position:relative;width:100%;height:100%;background:var(--paper-background);color:var(--neutral-ink);font-family:var(--font-body)}
#scene{position:absolute;inset:0}
#brand{position:absolute;left:114px;top:151px;font:550 30px Mono;letter-spacing:2px}
#brand b{color:var(--neutral-ink);font-weight:600}
#board{position:absolute;left:676px;top:122px;width:1134px;height:836px;padding:34px;background:var(--surface-raised);border:1px solid var(--neutral-border);border-radius:34px;display:grid;align-items:center}
#board svg{width:100%;height:auto;overflow:visible}
#board:after{content:"";position:absolute;left:54px;right:54px;top:50%;border-top:1px solid var(--neutral-border)}
.shot{position:absolute;left:114px;top:354px;width:545px}
.tag{font:500 29px Mono;color:var(--neutral-muted)}
h1{font:560 84px/1.02 Geist;letter-spacing:-4px;margin:23px 0 34px}
.note{font:420 34px/1.3 Geist;color:var(--neutral-muted)}
#guide{position:absolute;bottom:146px;left:114px;width:455px;height:5px;background:var(--neutral-border)}
#progress{height:5px;background:var(--ill-accent);transform-origin:0 50%}
${style}
`
const animation=`
window.__timelines=window.__timelines||{}
const tl=gsap.timeline({paused:true,defaults:{ease:"power2.out"}})
tl.fromTo("#progress",{scaleX:0},{scaleX:1,duration:39,ease:"none"},0)
if(document.querySelector("#root.compact")){
	const labels={14:"Exterior lighting spec",15:"Infotainment sprint",2:"Interior lighting zones",9:"Instrument…",21:"Tow mode layout",22:"Night-mode palette"}
	for(const [id,text] of Object.entries(labels))for(const node of document.querySelectorAll(".t"+id+" .short .ss-text"))node.textContent=text
	for(const node of document.querySelectorAll(".long .ss-text"))node.textContent="Instrument cluster…"
}
const times=[0,7,14,24,32]
times.forEach((at,i)=>{
	const part="#text-"+i
	if(i) tl.fromTo(part,{opacity:.85,y:12},{opacity:1,y:0,duration:.4},at)
	if(i<4) tl.to(part,{opacity:0,y:-14,duration:.3},times[i+1]-.31)
})
${read('motion.js')}
window.__timelines.main=tl
`
const markup=`<div id="scene" class="clip" data-start="0" data-duration="39" data-track-index="0" data-track-kind="graphics">
	<div id="brand">PROJECT BUTTER <b>/</b> LIST</div>
	<div id="board">${svg}</div>
	${shots.map(([t,d,key,title,detail],i)=>`<div class="shot clip" id="shot-${i}" data-start="${t}" data-duration="${d}" data-track-index="3" data-beat="chapter-${i}"><div id="text-${i}"><div class="tag">${key}</div><h1>${title}</h1><div class="note">${detail}</div></div></div>`).join("\n")}
	<div id="guide"><div id="progress"></div></div>
</div>`
const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Reorder or nest? · Project Butter</title><script src="assets/gsap.min.js"></script><style>${css}</style></head>
<body><div id="root" data-composition-id="main" data-start="0" data-duration="39" data-width="1920" data-height="1080">
${markup}
<audio id="walkthrough" class="clip" src="assets/walkthrough.wav" data-start="0" data-duration="39" data-track-index="1" data-volume="1"></audio>
</div><script>${animation}</script></body></html>`
write("index.html",html)
