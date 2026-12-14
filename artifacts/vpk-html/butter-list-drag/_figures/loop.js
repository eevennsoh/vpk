window.addEventListener("load",()=>{
	const player=window.__vpkStoryPlayer
	const story=window.__vpkStory
	const root=document.querySelector("[data-vpk-story]")
	const {duration,timelineIcons}=JSON.parse(document.querySelector("[data-story-player-model]").textContent)
	const bar=document.createElement("div")
	bar.className="list-loop"
	bar.setAttribute("role","group")
	bar.setAttribute("aria-label","Before and after playback")
	const button=document.createElement("button")
	button.type="button"
	const range=document.createElement("input")
	range.type="range"
	range.min="0"
	range.max=String(duration)
	range.step="0.01"
	range.setAttribute("aria-label","Comparison progress")
	const clock=document.createElement("span")
	clock.setAttribute("aria-hidden","true")
	bar.append(button,range,clock)
	document.querySelector("#story-hero").after(bar)

	// Automatic chapter changes must not pull the reading column away from the reader.
	const reflect=story.reflect
	story.reflect=(index,time,options)=>reflect(index,time,{...options,playing:false})
	const movie=document.querySelector(".list-recording")
	const motion=matchMedia("(prefers-reduced-motion: reduce)")
	let autoplay=!motion.matches
	let resumeTimer
	let dragging=false
	let icon
	const format=t=>"0:"+String(Math.round(t)).padStart(2,"0")
	function resume(){
		clearTimeout(resumeTimer)
		if(!autoplay||dragging||movie.open||document.hidden||root.hasAttribute("data-cover"))return
		const state=player.getState()
		if(state.time>=duration)player.replay()
		else if(!state.wantsPlay)player.play()
	}
	function sync(){
		const state=player.getState()
		const t=Math.min(duration,state.time)
		const next=state.wantsPlay?"pause":"play"
		if(icon!==next){
			icon=next
			button.innerHTML=timelineIcons[icon]
			button.setAttribute("aria-label",state.wantsPlay?"Pause comparison":"Play comparison")
		}
		range.value=String(t)
		range.style.setProperty("--played",t/duration*100+"%")
		const label=format(t)+" / "+format(duration)
		if(clock.textContent!==label){
			clock.textContent=label
			range.setAttribute("aria-valuetext",format(t)+" of "+format(duration))
		}
		if(t>=duration&&autoplay&&!state.transitioning&&!dragging&&!movie.open)queueMicrotask(resume)
	}
	root.addEventListener("vpk:story-player-state",sync)
	root.addEventListener("vpk:story-frame",event=>{
		if(event.detail.reason==="mode")return
		clearTimeout(resumeTimer)
		resumeTimer=setTimeout(resume,650)
	})
	button.onclick=()=>{
		autoplay=!player.getState().wantsPlay
		if(autoplay)resume()
		else player.pause()
	}
	range.onpointerdown=e=>{
		dragging=true
		range.setPointerCapture(e.pointerId)
		player.pause()
	}
	range.oninput=()=>player.seek(Number(range.value))
	range.onlostpointercapture=()=>{
		dragging=false
		resume()
	}
	range.onchange=()=>{if(!dragging)resume()}
	movie.addEventListener("close",resume)
	document.querySelector(".watch-list").addEventListener("click",()=>player.pause())
	root.addEventListener("click",e=>{
		if(e.target.closest('[data-timeline-action="play"],[data-timeline-action="replay"]'))autoplay=player.getState().wantsPlay
	})
	motion.addEventListener("change",()=>{autoplay=!motion.matches;if(autoplay)resume();else player.pause()})
	document.addEventListener("visibilitychange",()=>{if(!document.hidden)resume()})
	sync()
	resume()
},{once:true})
