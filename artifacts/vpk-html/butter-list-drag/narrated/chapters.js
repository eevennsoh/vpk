function chapters(app,player,frame,stage,theater){
	// The story player's model, which the build writes into the page; without its icons the loop controls cannot draw.
	let model
	try{model=JSON.parse(document.querySelector("[data-story-player-model]")?.textContent??"")}catch(error){throw new Error("chapters: the page has no readable story player model",{cause:error})}
	const timelineIcons=model?.timelineIcons
	if(!timelineIcons)throw new Error("chapters: the story player model has no timelineIcons")
	// Each chapter's loop, in story order: the film cuts it plays back to back ([from, to] in film seconds) and the film
	// frame shown under reduced motion. A third number holds a cut's last frame for that many seconds. A cut only joins the next where nothing moves between them, so the loop reads as
	// one take. Hover starts at rest, before the grab, and carries R1S-9 up onto the epic. Drop plays its own beat: the whole drag from the grab, past R1S-2 and R1S-15, to the release on R1S-14, then holds the nested row 2 s: film 66.1 to 67.1 s, before the reset at 67.4 s, is still, and its last frame holds a second more.
	const beats=[
		{cuts:[[46,51.8]],still:48.6},
		{cuts:[[40,45.4]],still:43.3},
		{cuts:[[4.3,8.2],[10.5,12.4],[12.9,17.7]],still:16.8},
		{cuts:[[53,67.1,1]],still:61.2},
		{cuts:[[31,36.5]],still:35.25}
	]
	const controls=document.createElement("div")
	controls.className="list-loop"
	const button=document.createElement("button")
	button.type="button"
	const range=document.createElement("input")
	range.type="range"
	range.min="0"
	range.step="0.01"
	range.setAttribute("aria-label","Chapter progress")
	const time=document.createElement("span")
	time.setAttribute("aria-hidden","true")
	controls.append(button,range,time)
	stage.after(controls)
	const motion=matchMedia("(prefers-reduced-motion: reduce)")
	let visible=false,active=-1,scrubbing=false
	// A clip keeps its own local clock (0 to the sum of its cuts); filmTime maps it onto the film.
	const clips=beats.map(({cuts,still})=>{
		const duration=cuts.reduce((sum,[from,to,hold=0])=>sum+to-from+hold,0)
		let before=0
		const local=cuts.reduce((found,[from,to,hold=0])=>{const at=found??(still>=from&&still<=to?before+still-from:null);before+=to-from+hold;return at},null)??0
		return {cuts,duration,still:local,paused:motion.matches,position:motion.matches?local:0}
	})
	const filmTime=clip=>{
		let left=clip.position
		for(const [from,to,hold=0] of clip.cuts){if(left<=to-from+hold)return Math.min(from+left,to);left-=to-from+hold}
		return clip.cuts.at(-1)[1]
	}
	const clock=n=>"0:"+String(Math.floor(n)).padStart(2,"0")
	function draw(){
		const clip=clips[active]
		if(!clip||theater()||app.hasAttribute("data-cover"))return
		const seconds=clip.position
		const duration=clip.duration
		range.max=String(duration)
		range.value=String(seconds)
		range.style.setProperty("--played",seconds/duration*100+"%")
		const label=clock(seconds)+" / "+clock(duration)
		if(time.textContent!==label)time.textContent=label
		const icon=clip.paused?"play":"pause"
		if(button.dataset.symbol!==icon){
			button.dataset.symbol=icon
			button.innerHTML=timelineIcons[icon]
			button.setAttribute("aria-label",clip.paused?"Play chapter":"Pause chapter")
		}
		frame.contentWindow.showFrame?.(filmTime(clip))
	}
	const clockBoard=window.vpkFrameLoop.register(stage,dt=>{
		const clip=clips[active]
		if(!clip||clip.paused||!visible||document.hidden||scrubbing||theater()||app.hasAttribute("data-cover"))return false
		clip.position+=dt
		if(clip.position>=clip.duration)clip.position=0
		draw()
		return true
	})
	// A chapter change slides the figure in the reading direction (window.__vpkFigureSwap, from the recordings deck); the film shows the new
	// chapter's beat at the blank midpoint. Without the deck (the standalone stageshow) it switches at once.
	let target=-1,swapping=false
	function refresh(){
		const state=player.getState()
		const next=state.previewIndex??state.selectedIndex
		const show=()=>{
			if(next!==target)return
			swapping=false
			active=next
			if(theater())return
			draw()
			clockBoard.wake()
		}
		if(next===target){if(!swapping)show();return}
		const first=target===-1
		target=next
		if(first||theater()||!window.__vpkFigureSwap)show()
		else{swapping=true;window.__vpkFigureSwap(show,next)}
	}
	button.onclick=()=>{const clip=clips[active];clip.paused=!clip.paused;refresh()}
	range.onpointerdown=e=>{range.setPointerCapture(e.pointerId);scrubbing=true}
	range.oninput=()=>{const clip=clips[active];clip.position=Number(range.value);draw()}
	range.onlostpointercapture=()=>{scrubbing=false;refresh()}
	motion.onchange=()=>{
		if(motion.matches)for(const clip of clips)clip.paused=true
		refresh()
	}
	new IntersectionObserver(([e])=>{visible=e.isIntersecting;refresh()}).observe(stage)
	document.addEventListener("visibilitychange",refresh)
	app.addEventListener("vpk:story-mode",refresh)
	app.addEventListener("vpk:story-player-state",()=>{
		if(theater())return
		const s=player.getState()
		if((s.previewIndex??s.selectedIndex)!==active)refresh()
	})
	frame.addEventListener("load",refresh)
	refresh()
}
