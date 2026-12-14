import {readFileSync} from "node:fs"
import {createRequire} from "node:module"

const require=createRequire(import.meta.url)

// Reuse the SVG payload of VPK’s Atlaskit logo entry points without their browser CSS loader.
function logo(name){
	const module=readFileSync(require.resolve("@atlaskit/logo/"+name+"/icon"),"utf8")
	const svg=JSON.parse(module.match(/^var svg = (".*");$/m)[1])
		.replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" ')
	return "data:image/svg+xml;base64,"+Buffer.from(svg).toString("base64")
}

function mount(walkthrough,icons){
	const intro=document.createElement("a")
	intro.href=walkthrough
	intro.textContent="Project Butter · List walkthrough"
	document.querySelector(".story-reading-hint").after(intro)
	const links=[intro,...document.querySelectorAll(".story-step-link")]
	links.forEach((link,index)=>{
		const url=new URL(link.href)
		const video=url.hostname==="www.loom.com"
		const provider=video?"Loom":"Bitbucket"
		const seconds=Number(url.searchParams.get("t"))
		const time=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0")
		const detail=video?(seconds?time:"3:19"):url.pathname.split("/src/")[1].slice(0,7)
		const label=link.firstChild.textContent.trim()
		const row=document.createElement("div")
		row.className="list-reference"
		const number=document.createElement("span")
		number.textContent="["+(index+1)+"]"
		number.setAttribute("aria-hidden","true")
		const icon=document.createElement("img")
		icon.src=icons[provider]
		icon.width=icon.height=14
		icon.alt=""
		const title=document.createElement("span")
		title.textContent=label
		const metadata=document.createElement("span")
		metadata.textContent=detail
		link.className="list-smart-link"
		link.target="_blank"
		link.rel="noopener noreferrer"
		link.setAttribute("aria-label","Reference "+(index+1)+", "+provider+", "+label+", "+detail+" (opens in a new tab)")
		link.title=provider+" · "+label+" · "+detail
		link.replaceChildren(icon,title,metadata)
		link.before(row)
		row.append(number,link)
	})
}

export function citationScript(loom){
	const icons={Loom:logo("loom"),Bitbucket:logo("bitbucket")}
	return {attributes:"data-list-citations",code:"("+mount.toString()+")("+JSON.stringify(loom)+","+JSON.stringify(icons)+")"}
}

export const citationStyles=`
.list-reference {
	display:flex;align-items:center;gap:var(--space-8);max-width:100%;min-height:32px;
	color:var(--muted-text);font:var(--size-small)/var(--line-16) var(--font-mono);
}
body[data-vpk-layout="story"] .list-reference .list-smart-link {
	display:inline-flex;align-items:center;gap:var(--space-4);min-width:0;max-width:100%;
	border:var(--stroke-rule) solid var(--rule);border-radius:var(--radius-control);padding:var(--space-2) var(--space-6) var(--space-2) var(--space-2);
	font:var(--size-body)/var(--line-20) var(--font-body);color:var(--link);text-decoration:none;
}
.list-smart-link img {flex:none;width:14px;height:14px;margin:0}
.list-smart-link span:first-of-type {overflow-wrap:anywhere}
.list-smart-link span:last-child {margin-left:var(--space-4);color:var(--muted-text);font:var(--size-small)/var(--line-16) var(--font-mono)}
body[data-vpk-layout="story"] .list-reference .list-smart-link:is(:hover,:focus-visible) {
	border-color:var(--focus-ring);background:var(--surface-sunken);
}
.list-smart-link:is(:hover,:focus-visible) span:first-of-type {text-decoration:underline}
.list-smart-link:focus-visible {outline:var(--stroke-focus) solid var(--focus-ring);outline-offset:var(--space-2)}
`
