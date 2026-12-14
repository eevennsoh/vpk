import {inlineIcon} from "../../../../.agents/skills/vpk-html/scripts/icons.mjs"

function mount(left,right){
	const root=document.querySelector("[data-vpk-story]")
	const story=window.__vpkStory
	const player=window.__vpkStoryPlayer
	const track=root.querySelector(".story-slide-carousel")
	const opening=root.querySelector(".butter-opening")
	const chapters=[...track.querySelectorAll("[data-story-slide-index]")]
	let navigationEpoch=0
	const item=document.createElement("li")
	item.className="story-slide-item"
	const cover=document.createElement("button")
	cover.type="button"
	cover.className="story-slide-thumb cover-button"
	cover.setAttribute("aria-label","Cover: "+opening.querySelector("h1").textContent.replace(/\s+/g," ").trim())
	cover.innerHTML='<span class="story-state-thumb story-slide-image cover-art bo-picture" aria-hidden="true"></span><span class="story-slide-caption">Cover</span>'
	const art=cover.firstElementChild
	art.style.cssText=opening.querySelector(".bo-grid").style.cssText
	for(const picture of opening.querySelectorAll(".bo-picture svg")){
		const thumbnail=picture.cloneNode(true)
		for(const clip of thumbnail.querySelectorAll("clipPath[id]")){
			const reference="url(#"+clip.id+")"
			clip.id+="-thumb"
			for(const layer of thumbnail.querySelectorAll('[clip-path="'+reference+'"]'))layer.setAttribute("clip-path","url(#"+clip.id+")")
		}
		art.append(thumbnail)
	}
	item.append(cover)
	track.prepend(item)

	function arrow(label,icon,step){
		const button=document.createElement("button")
		button.type="button"
		button.className="slide-arrow"
		button.setAttribute("aria-label",label)
		button.innerHTML=icon
		button.onclick=()=>go(position()+step)
		return button
	}
	const previous=arrow("Previous slide",left,-1)
	const next=arrow("Next slide",right,1)
	track.before(previous)
	track.after(next)
	const position=()=>root.hasAttribute("data-cover")?-1:story.getState().index
	function sync(){
		if(root.dataset.storyMode!=="carousel")return
		const current=position()
		previous.disabled=current===-1
		next.disabled=current===chapters.length-1
		if(current===-1){
			cover.setAttribute("aria-current","step")
			cover.tabIndex=0
			const active=track.querySelector("[data-story-slide-index][aria-current]")
			if(active){
				active.removeAttribute("aria-current")
				active.tabIndex=-1
			}
		}else{
			cover.removeAttribute("aria-current")
			cover.tabIndex=-1
		}
	}
	function showCover(){
		const restoreFocus=root.querySelector(".story-layout").contains(document.activeElement)
		root.setAttribute("data-cover","")
		player.pause()
		if(restoreFocus)cover.focus({preventScroll:true})
		opening.scrollTop=0
		requestAnimationFrame(()=>{
			if(root.hasAttribute("data-cover"))track.scrollLeft=0
		})
		sync()
	}
	function go(index,options){
		index=Math.max(-1,Math.min(chapters.length-1,index))
		if(index===-1)showCover()
		else if(chapters[index])story.select(index,options)
	}
	cover.onclick=showCover
	root.addEventListener("vpk:story-mode",event=>{
		const wasCover=root.hasAttribute("data-cover")||
			(event.detail.previousMode==="page"&&opening.isPageCover(event.detail.previousScrollY))
		root.removeAttribute("data-cover")
		if(event.detail.mode==="carousel"){
			if(wasCover)showCover()
			else sync()
		}else if(wasCover&&event.detail.mode==="page"){
			const epoch=navigationEpoch
			requestAnimationFrame(()=>{
				if(epoch===navigationEpoch&&root.dataset.storyMode==="page")window.scrollTo(0,0)
			})
		}
	})
	root.addEventListener("vpk:story-frame",event=>{
		if(event.detail.reason==="navigate")navigationEpoch++
		if(event.detail.reason!=="navigate"||root.dataset.storyMode!=="carousel"||!root.hasAttribute("data-cover"))return
		root.removeAttribute("data-cover")
		const chapter=chapters[event.detail.index]
		requestAnimationFrame(()=>chapter.scrollIntoView({block:"nearest",inline:"center"}))
	},true)
	root.addEventListener("vpk:story-player-state",sync)
	window.addEventListener("keydown",event=>{
		if(root.dataset.storyMode!=="carousel"||event.altKey||event.ctrlKey||event.metaKey)return
		const targetElement=event.target instanceof Element?event.target:null
		const thumbnail=targetElement?.closest(".story-slide-thumb")
		if(!thumbnail&&targetElement?.closest("a,button,input,textarea,select,summary,dialog,[contenteditable],[role='button'],[role='slider'],[role='textbox'],[data-vpk-scroll]"))return
		const index=position()
		const target={ArrowLeft:index-1,ArrowUp:index-1,ArrowRight:index+1,ArrowDown:index+1,Home:-1,End:chapters.length-1}[event.key]
		if(target===undefined)return
		event.preventDefault()
		event.stopPropagation()
		go(target,{animate:false})
		if(track.contains(event.target))(target===-1?cover:chapters[target])?.focus({preventScroll:true})
	},true)
}

export const slides="window.addEventListener('load',()=>("+mount.toString()+")("+["chevron-left","chevron-right"].map(name=>JSON.stringify(inlineIcon(name,{size:20}))).join(",")+"),{once:true})"
