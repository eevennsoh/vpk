import {story} from "./content.mjs"
import * as kit from "../../../../.agents/skills/vpk-html/scripts/anatomy/vendor/kit/iso-kit.mjs"

const camera={origin:[0,0],scale:Math.sqrt(1.25),azimuth:45,elevation:30}
const group=(cls,body,x=0,y=0)=>`<g transform="translate(${x} ${y})"><g class="${cls}">${body}</g></g>`
const path=(d,cls)=>d?`<path class="${cls}" d="${d}"/>`:""
const plane=(height,body)=>`<g transform="${kit.topMatrix([0,0],height,camera)}">${body}</g>`
const rect=(x,y,w,h,r,cls)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${cls}"/>`
const repeat=(n,render)=>Array.from({length:n},(_,i)=>render(i)).join("")
function solid(s){
	return path(s.fill,"bo-side")+s.shades.map((d,i)=>path(d,"bo-shade-"+i)).join("")+path(s.top,"bo-face")+path(s.outline+s.crease,"bo-edge")
}
function plate(w,d,h,r=6,z=0){
	return solid(kit.slabOf({x:-w/2,y:-d/2,w,d,r},z,h,camera,5))
}
const tick=rect(-9,-9,18,18,4,"bo-stroke")+path("M-5 0l4 4 6-8","bo-stroke")
const bolt=path("M1-12L-9 2h8l-2 10L9-3H2l2-9Z","bo-mark")
const spec=(cls,body,x,y)=>`<g class="${cls}" transform="translate(${x} ${y})">${body}</g>`

function rows(){
	const row=(i,cls)=>group(cls,plate(172,28,5,5)+plane(5,
		spec("",i===0?bolt:tick,-67,0)+rect(-46,-3,[70,53,77,90][i],6,3,"bo-rule")+
		repeat(6,j=>`<circle class="bo-mark" cx="${65+6*(j%2)}" cy="${-6+6*Math.floor(j/2)}" r="1.6"/>`)
	),-36*i,18*i)
	return group("",plate(192,150,5,10,-6),-54,27)+row(0,"")+group("bo-rows-rear",row(1,"bo-shift-one")+row(2,"bo-shift-two"))+row(3,"bo-orange bo-carry")+group("bo-rows-front",row(1,"bo-shift-one")+row(2,"bo-shift-two"))
}
function hover(){
	const cursor=path("M0 0L45 14 28 21 42 38 33 45 19 27 10 43Z","bo-cursor")
	const rim=kit.planOutline({x:-77,y:-32,w:154,d:64,r:10},7,camera)
	return plate(170,80,7,14)+path(rim,"bo-dashed bo-highlight")+plane(7,spec("",tick,-42,0)+path("M-15 0h30m-9-8 9 8-9 8","bo-stroke")+spec("",bolt,42,0))+
		group("bo-orange bo-hover-hand",cursor,58,18)
}
function nest(){
	const issue=(symbol,cls,x,y)=>group(cls,plate(74,56,9,9)+plane(9,symbol),x,y)
	const branch="M0-43V-14L-90 31V48M0-14L90 31V48"
	return path(branch,"bo-branch")+path("M0-43V-14L-90 31V48","bo-connect")+issue(bolt,"",0,-52)+
		issue(tick,"",90,52)+group("",path(kit.planOutline({x:-37,y:-28,w:74,d:56,r:9},0,camera),"bo-dashed"),-90,52)+
		issue(tick,"bo-orange bo-join",-90,52)
}
function undo(){
	const cmd="M-9-9h18v18h-18zM-9-9h-6a6 6 0 1 1 6-6v6M9-9v-6a6 6 0 1 1 6 6h-6M9 9h6a6 6 0 1 1-6 6V9M-9 9v6a6 6 0 1 1-6-6h6"
	const plan={x:-38.5,y:-38.5,w:77,d:77,r:9}
	const base=plate(82,82,6,10,-7)
	const rim=kit.slabOf(plan,0,0,camera,5).crease
	const opening=`<defs><clipPath id="bo-key-well"><path d="${rim}H-82V-82H82V0Z"/></clipPath></defs>`
	const body=solid(kit.slabOf(plan,0,16,camera,5))+plate(71,71,4,8,16)
	const key=(symbol,motion,x,y,tone="")=>{
		const cap=group(motion,body+plane(20,path(symbol,"bo-symbol")))
		const travel=`<g clip-path="url(#bo-key-well)">${cap}</g>`
		return group("",base+group(tone,travel+path(rim,"bo-edge")),x,y)
	}
	return opening+key(cmd,"bo-command",-45,-22.5)+key("M-14-17h28l-28 34h28","bo-z",45,22.5,"bo-orange")
}

const tiles=[
	["Drag to reorder","-235 -124 362 290",rows()],
	["Hover to preview","-148 -104 296 194",hover()],
	["Drop to nest","-192 -114 384 222",nest()],
	["Undo the move","-148 -116 296 210",undo()]
]
export function markNumbers(element){
	for(const node of [...element.childNodes]){
		if(node.nodeType!==Node.TEXT_NODE)continue
		const text=node.data
		let start=0
		const parts=[]
		// A duration (600 ms) reads as one chip in the shortcut hints' style; other runs with a digit set in mono.
		for(const match of text.matchAll(/\b(\d+(?:\.\d+)?)[ \u00a0]?(ms|s)\b|\b(?=[A-Za-z0-9]*\d)[A-Za-z0-9]+(?:[-.:][A-Za-z0-9]+)*\b/g)){
			const run=document.createElement("bdi")
			run.className=match[1]?"list-duration":"list-number"
			run.textContent=match[1]?match[1]+"\u00a0"+match[2]:match[0]
			parts.push(text.slice(start,match.index),run)
			start=match.index+match[0].length
		}
		if(start)node.replaceWith(...parts,text.slice(start))
	}
}
function mount(markup,markNumbers){
	const root=document.querySelector("[data-vpk-story]")
	const layout=document.querySelector(".story-layout")
	const intro=document.querySelector(".story-intro")
	intro.querySelector(".story-reading-hint")?.remove()
	const opening=document.createElement("div")
	opening.className="butter-opening"
	layout.before(opening)
	opening.insertAdjacentHTML("beforeend",markup)
	opening.querySelector(".bo-overview").prepend(intro)
	intro.querySelector(".story-start")?.remove()
	const kicker=intro.querySelector(".story-kicker")
	const project=document.createElement("span")
	project.textContent=kicker.textContent.split(" / ")[0]
	kicker.replaceChildren(project)
	markNumbers(project)
	const title=intro.querySelector("h1")
	const label=document.createElement("p")
	label.className="bo-label"
	label.textContent="List view"
	title.before(label)
	// The cover sets the question on two lines, breaking after its first comma.
	const [first,...rest]=title.textContent.split(", ")
	if(rest.length)title.replaceChildren(document.createTextNode(first+", "),document.createElement("br"),document.createTextNode(rest.join(", ")))
	const reference=intro.querySelector(".story-reference")
	if(reference){
		const first=layout.querySelector("[data-story-step]")
		const sources=first.querySelector(".story-reference ul")
		if(sources){
			sources.append(...reference.querySelectorAll("li"))
			reference.remove()
		}else first.append(reference)
	}
	opening.querySelector(".bo-index").before(intro.querySelector(".story-deck"))
	const keyPoints=intro.querySelectorAll(".story-key-points")
	if(keyPoints.length){
		const block=document.createElement("div")
		block.className="bo-key-points"
		block.append(...keyPoints)
		opening.querySelector(".bo-index").after(block)
	}
	const picker=root.querySelector("#story-chapters .story-chapter-list")
	if(picker){
		const chapters=picker.querySelectorAll("[data-story-jump]")
		picker.querySelector("strong")?.remove()
		for(const group of opening.querySelectorAll(".bo-chapter-group")){
			const heading=document.createElement("strong")
			heading.textContent=group.querySelector(".bo-group-label").textContent
			const links=group.querySelectorAll("[data-cover-index]")
			chapters[links[0].dataset.coverIndex].before(heading)
			for(const link of links)chapters[link.dataset.coverIndex].firstElementChild.textContent=link.querySelector(".bo-folio").textContent
		}
	}
	root.querySelectorAll([
		".bo-title",".story-deck",".story-step h2",".story-step-summary",".story-step-body > p",
		".story-quote blockquote",".story-smart-link > span",".story-key-points li > p:not(.story-update-meta)",
		".story-chapter-list button > span:last-child"
	].join(",")).forEach(markNumbers)
	window.addEventListener("load",()=>{
		root.querySelectorAll(".story-slide-title").forEach(markNumbers)
		const changes=new MutationObserver(records=>{
			for(const {target} of records)if(target.childElementCount===0)markNumbers(target)
		})
		for(const label of root.querySelectorAll(".story-context-title > span:last-child,[data-share-mp4] > span")){
			markNumbers(label)
			changes.observe(label,{childList:true})
		}
	},{once:true})
	let coverEnd=0
	new ResizeObserver(()=>{
		if(root.dataset.storyMode==="page")coverEnd=window.scrollY+opening.getBoundingClientRect().bottom
	}).observe(opening)
	opening.isPageCover=scrollY=>coverEnd>0?Number(scrollY)+innerHeight*.4<coverEnd:Number(scrollY)<innerHeight/2
	opening.addEventListener("click",event=>{
		const link=event.target.closest("[data-cover-index]")
		if(!link||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return
		event.preventDefault()
		const index=Number(link.dataset.coverIndex)
		const keyboard=event.detail===0
		root.removeAttribute("data-cover")
		window.__vpkStory.select(index,{animate:!keyboard})
		if(keyboard||root.dataset.storyMode==="carousel"){
			const heading=root.querySelectorAll("[data-story-step]")[index]?.querySelector("h2")
			heading?.setAttribute("tabindex","-1")
			heading?.focus({preventScroll:true})
		}
	})
	const grid=opening.querySelector(".bo-grid")
	new IntersectionObserver(([entry])=>grid.dataset.offscreen=String(!entry.isIntersecting)).observe(grid)
}
const escape=value=>String(value).replace(/[&<>\"]/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[char]))
// Chapters before the drop (lifting, carrying, cancelling, previewing a parent) and after it (landing, undoing).
const firstAfterDrop=story.steps.findIndex(step=>step.id==="drop")
const groups=[["I","Before you let go",0,firstAfterDrop],["II","After the drop",firstAfterDrop,story.steps.length]]
const markup=`<div class="bo-overview">
<div class="bo-grid" aria-hidden="true">
	${tiles.map(([,view,svg])=>`<div class="bo-tile"><div class="bo-picture"><svg viewBox="${view}" aria-hidden="true">${svg}</svg></div></div>`).join("")}
</div>
<nav class="bo-index" aria-label="Chapters">
	${groups.map(([numeral,label,from,to],g)=>`<section class="bo-chapter-group" aria-labelledby="bo-group-${g}">
		<h2 id="bo-group-${g}">${numeral}. <span class="bo-group-label">${escape(label)}</span></h2>
		${story.steps.slice(from,to).map((step,j)=>{
			const i=from+j
			return `<a class="bo-index-link" href="#${escape(step.id)}" data-cover-index="${i}">
				<span class="bo-title">${escape(step.title)}</span><span class="bo-folio">${g+1}.${j+1}</span>
			</a>`
		}).join("")}
	</section>`).join("")}
</nav></div>`
export const opening="("+mount.toString()+")("+JSON.stringify(markup)+","+markNumbers.toString()+")"
