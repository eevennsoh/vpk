import assert from "node:assert/strict"
import {after,before,test} from "node:test"
import {fileURLToPath} from "node:url"

const enabled=process.env.VPK_HTML_BROWSER==="1"
const options={skip:enabled?false:"set VPK_HTML_BROWSER=1 to run the browser suite",timeout:30000}
const files=["../butter-list-drag.html","butter-stageshow.html"]
// Each page reads its chapter start times from its own player model.
// Video view runs on its own clock (__timelines.video): the film's beats in story order, so film time differs from it.
const videoClock=()=>document.querySelector(".hf-walkthrough").contentWindow.__timelines.video.time()
const chapterTimes=page=>page.evaluate(()=>JSON.parse(document.querySelector("[data-story-player-model]").textContent).states.map(state=>state.time))
let browser
before(async()=>{
	if(!enabled)return
	const {chromium}=await import("@playwright/test")
	browser=await chromium.launch({headless:true})
})
after(async()=>browser?.close())
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
// Chapter changes slide the figure out before the new chapter draws, so wait for that swap to finish.
const swapped=async page=>{await settle(page);await page.waitForFunction(()=>!document.querySelector("#story-hero").getAnimations().length)}
// The first chapter (lift, index 0) plays the carry: one cut from 46s of the film, so local 2.25 is film 48.25.
const directionAt225=48.25
async function open(file,run,settings={}){
	const page=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"light",...settings})
	const errors=[]
	page.on("pageerror",error=>errors.push(String(error)))
	try{
		await page.goto("file://"+fileURLToPath(new URL(file,import.meta.url)))
		await page.waitForFunction(()=>window.__vpkStory&&document.querySelector("iframe.hf-walkthrough")?.contentWindow.showFrame)
		await run(page)
		assert.deepEqual(errors,[])
	}finally{
		await page.close()
	}
}
async function mode(page,value,keyboard=false){
	const button=page.locator("button[data-story-mode='"+value+"']")
	if(keyboard){await button.focus();await button.press("Enter")}
	else await button.click()
	await settle(page)
}
const position=page=>page.evaluate(()=>{
	const state=window.__vpkStoryPlayer.getState()
	return {index:state.selectedIndex,time:state.time,renderTime:state.renderTime,playing:state.wantsPlay,transitioning:state.transitioning,audioPaused:document.querySelector("#narrator")?.paused}
})
async function assertChapter(page,index){
	const times=await chapterTimes(page)
	assert.deepEqual(await position(page),{index,time:times[index],renderTime:times[index],playing:false,transitioning:false,audioPaused:true})
	if(await page.locator("[data-vpk-story]").getAttribute("data-story-mode")==="theater"){
		await page.waitForFunction(`Math.abs((${videoClock})()-${times[index]})<.001`)
	}
}

for(const file of files){
	test(file+" starts every view from its beginning through pointer and keyboard mode changes",options,async()=>{
		await open(file,async page=>{
			// The standalone stageshow has no cover slide; Slides there opens on its first chapter.
			const covered=await page.locator(".cover-button").count()>0
			const cover=()=>page.locator("[data-vpk-story]").getAttribute("data-cover")
			for(const [width,height] of [[1440,900],[390,844]]){
				await page.setViewportSize({width,height})
				for(const keyboard of [false,true]){
					const count=(await chapterTimes(page)).length
					for(const index of [1,count-1]){
						// Slides opens on its cover, Page at the top, Video at 0:00, wherever the last view was.
						await mode(page,"page",keyboard)
						await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
						await mode(page,"carousel",keyboard)
						assert.equal(await cover(),covered?"":null)
						assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),0)
						await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
						await mode(page,"page",keyboard)
						await assertChapter(page,0)
						assert.equal(await page.evaluate(()=>window.scrollY),0)
						await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
						await mode(page,"theater",keyboard)
						await assertChapter(page,0)
						await page.evaluate(()=>window.__vpkStoryPlayer.seek(20))
						await mode(page,"page",keyboard)
						await assertChapter(page,0)
						assert.equal(await page.evaluate(()=>window.scrollY),0)
					}
				}
			}
			await mode(page,"page")
			assert.match(await page.locator(".butter-opening h1").evaluate(element=>getComputedStyle(element).fontFamily),/^["']?Geist["']?,/)
			assert.match(await page.locator(".bo-chapter-group h2").first().evaluate(element=>getComputedStyle(element).fontFamily),/^["']?Geist["']?,/)
			const quote=page.locator("#lift .story-quote blockquote")
			assert.equal(await quote.evaluate(element=>getComputedStyle(element).fontStyle),"normal")
			assert.match(await quote.evaluate(element=>getComputedStyle(element).fontFamily),/^["']?Geist Mono["']?,/)
			assert.ok(await page.evaluate(async()=>{
				await document.fonts.ready
				return [...document.fonts].some(face=>face.family.replaceAll('"',"")==="Geist Mono"&&face.style==="normal"&&face.status==="loaded")
			}))
		})
	})
}

test("the cropped board has transparent corners and Video retains its backdrop",options,async()=>{
	await open(files[0],async page=>{
		await page.evaluate(()=>window.__vpkStory.select(1,{animate:false}))
		const scene=page.frameLocator(".hf-walkthrough").locator("#root")
		for(const view of ["page","carousel","theater","page"]){
			await mode(page,view)
			const background=await scene.evaluate(root=>getComputedStyle(root).backgroundColor)
			if(view==="theater")assert.notEqual(background,"rgba(0, 0, 0, 0)")
			else assert.equal(background,"rgba(0, 0, 0, 0)")
		}
	})
})

test("a jump back from a later chapter draws the undo chapter as a straight run does",options,async()=>{
	await open(files[0],async page=>{
		await page.evaluate(()=>window.__vpkStory.select(1,{animate:false}))
		const film=page.frameLocator(".hf-walkthrough").locator("#root")
		const rows=()=>film.evaluate(()=>[...document.querySelectorAll(".t21,.t22")].map(row=>gsap.getProperty(row,"y")))
		// Film 31 s opens the undo chapter; the drop chapter (53 to 69 s) and the undo loop's own end (36.5 s) come after it.
		await film.evaluate(()=>{window.filmAt(0);window.filmAt(31)})
		const straight=await rows()
		for(const from of [65,36.5]){
			await film.evaluate(from=>{window.filmAt(from);window.filmAt(31)},from)
			assert.deepEqual(await rows(),straight)
		}
		// The Video's undo beat (40 s) follows the drop chapter.
		await film.evaluate(()=>{const video=window.__timelines.video;video.seek(30);video.seek(40.2)})
		assert.deepEqual(await rows(),straight)
	})
})

test("the Before preview clips R1S-14 inside the group ring and keeps the R1S-9 row clear",options,async()=>{
	for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
		await open(files[0],async page=>{
			await mode(page,"theater")
			// Video 19 s is film 19 s, the epic preview.
			await page.evaluate(()=>window.__vpkStoryPlayer.seek(19))
			await page.waitForFunction(()=>document.querySelector(".hf-walkthrough").contentWindow.__timelines?.main.time()===19)
			const colors=await page.frameLocator(".hf-walkthrough").locator(".prior").evaluate(list=>{
				const style=selector=>getComputedStyle(list.querySelector(selector))
				return [style(".family").borderLeftColor,style(".t9").backgroundColor,style(".t21").backgroundColor]
			})
			const [outline,moved,sibling]=colors
			assert.notEqual(outline,"rgba(0, 0, 0, 0)")
			assert.equal(moved,sibling)
			assert.equal(moved,"rgba(0, 0, 0, 0)")
			const frame=page.frameLocator(".hf-walkthrough")
			const epic=frame.locator(".prior .t14")
			const clip=()=>epic.evaluate(row=>getComputedStyle(row).clipPath)
			const expected=await frame.locator(".prior .family").first().evaluate(group=>{
				const style=getComputedStyle(group)
				const edge=style.borderTopWidth
				const radius=parseFloat(style.borderTopLeftRadius)-parseFloat(edge)
				return "inset("+edge+" "+edge+" 0px round "+radius+"px "+radius+"px 0px 0px)"
			})
			assert.equal(await clip(),expected)
			assert.equal(await frame.locator(".revised .t14").evaluate(row=>getComputedStyle(row).clipPath),"none")
			// [video, film] seconds: the video runs the film to 24 s, the drop beat (film 53 s) from 24 s, then the undo.
			for(const [video,time] of [[35,64],[44,36],[35,64],[19,19],[9,9]]){
				await page.evaluate(video=>window.__vpkStoryPlayer.seek(video),video)
				await page.waitForFunction(time=>document.querySelector(".hf-walkthrough").contentWindow.__timelines.main.time()===time,time)
				// An open parent keeps its highlighted fill, clipped inside the ring, while it is open (the preview and the drop).
				assert.equal(await clip(),time===19||time===64?expected:"none")
				const corners=await frame.locator(".compare .t14").evaluateAll(rows=>rows.map(row=>{
					const css=getComputedStyle(row)
					return [css.borderTopLeftRadius,css.borderTopRightRadius,css.borderBottomLeftRadius,css.borderBottomRightRadius]
				}))
				const radius=viewport.width===390?"6px":"13px"
				const closed=[radius,radius,radius,radius]
				const expanded=[radius,radius,"0px","0px"]
				assert.deepEqual(corners,[time===19||time===64?expanded:closed,time===64?expanded:closed])
			}
		},{viewport})
	}
})

test("a chapter jump cut short by a switch to Video starts the Video at 0:00 and its audio stays synchronized at 17 seconds",options,async()=>{
	await open(files[0],async page=>{
		await mode(page,"carousel")
		await page.evaluate(()=>{
			window.__vpkStory.select(3)
			window.__vpkStory.setMode("theater")
		})
		await assertChapter(page,0)
		await page.evaluate(()=>window.__vpkStoryPlayer.seek(17))
		await page.locator("[data-timeline-action='play']").click()
		await page.waitForFunction(()=>{
			const state=window.__vpkStoryPlayer.getState()
			const audio=document.querySelector("#narrator")
			const clock=document.querySelector(".hf-walkthrough").contentWindow.__timelines.video.time()
			return state.time>17.2&&!audio.paused&&Math.abs(audio.currentTime-state.time)<.28&&Math.abs(clock-state.time)<.2
		})
		await page.evaluate(()=>window.__vpkStoryPlayer.pause())
		const paused=await position(page)
		assert.equal(paused.index,(await chapterTimes(page)).findLastIndex(time=>time<=paused.time))
		assert.equal(paused.audioPaused,true)
		await mode(page,"page")
		await assertChapter(page,0)
		await mode(page,"theater")
		await assertChapter(page,0)
	})
})

test("hidden cover resizes do no iframe work and visible breakpoint changes keep the paused chapter pose",options,async()=>{
	await open(files[0],async page=>{
		await mode(page,"page")
		await page.evaluate(()=>window.__vpkStory.select(0,{animate:false}))
		await swapped(page)
		const pause=page.locator("#story-hero + .list-loop button")
		await page.locator(".story-figure").hover({position:{x:24,y:24}})
		if(await pause.getAttribute("aria-label")==="Pause chapter")await pause.click()
		await page.locator("#story-hero + .list-loop input").evaluate(element=>{element.value="2.25";element.dispatchEvent(new Event("input",{bubbles:true}))})
		await mode(page,"carousel")
		await page.locator(".cover-button").click()
		await settle(page)
		await page.evaluate(()=>{
			window.__frameChanges=0
			new MutationObserver(records=>{window.__frameChanges+=records.filter(record=>record.attributeName==="srcdoc").length}).observe(document.querySelector(".hf-walkthrough"),{attributes:true})
		})
		for(const [width,height] of [[390,844],[1110,1100],[320,568]]){
			await page.setViewportSize({width,height})
			await settle(page)
		}
		assert.equal(await page.evaluate(()=>window.__frameChanges),0)
		await page.locator("[data-story-slide-index='0']").click()
		await swapped(page)
		await page.waitForFunction(()=>document.querySelector(".hf-walkthrough").contentDocument.querySelector("#root")?.classList.contains("compact"))
		assert.equal(await page.locator("#story-hero + .list-loop input").inputValue(),"2.25")
		await page.waitForFunction(target=>Math.abs(document.querySelector(".hf-walkthrough").contentWindow.__timelines.main.time()-target)<.001,directionAt225)
		await page.setViewportSize({width:1440,height:900})
		await page.waitForFunction(()=>!document.querySelector(".hf-walkthrough").contentDocument.querySelector("#root")?.classList.contains("compact"))
		assert.equal(await page.locator("#story-hero + .list-loop input").inputValue(),"2.25")
		await page.waitForFunction(target=>Math.abs(document.querySelector(".hf-walkthrough").contentWindow.__timelines.main.time()-target)<.001,directionAt225)
		assert.equal(await page.evaluate(()=>window.__frameChanges),2)
	})
})

test("each local progress position survives revisits and reduced motion does not reset scrubs or explicit playback",options,async()=>{
	await open(files[0],async page=>{
		await mode(page,"page")
		for(let index=0,count=(await chapterTimes(page)).length;index<count;index++){
			await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
			await swapped(page)
			const button=page.locator("#story-hero + .list-loop button")
			await page.locator(".story-figure").hover({position:{x:24,y:24}})
			if(await button.getAttribute("aria-label")==="Pause chapter")await button.click()
			await page.locator("#story-hero + .list-loop input").evaluate((element,value)=>{element.value=String(value);element.dispatchEvent(new Event("input",{bubbles:true}))},2+index/4)
		}
		await mode(page,"theater")
		await mode(page,"carousel")
		for(let index=0,count=(await chapterTimes(page)).length;index<count;index++){
			await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
			await swapped(page)
			assert.equal(await page.locator("#story-hero + .list-loop input").inputValue(),String(2+index/4))
			assert.equal(await page.locator("#story-hero + .list-loop button").getAttribute("aria-label"),"Play chapter")
		}
		const last=String(2+((await chapterTimes(page)).length-1)/4)
		await page.emulateMedia({reducedMotion:"reduce"})
		await settle(page)
		assert.equal(await page.locator("#story-hero + .list-loop input").inputValue(),last)
		await page.locator(".story-figure").hover({position:{x:24,y:24}})
		await page.locator("#story-hero + .list-loop button").click()
		await page.waitForFunction(last=>Number(document.querySelector("#story-hero + .list-loop input").value)>Number(last)+.05,last)
		await page.locator("#story-hero + .list-loop button").click()
		const paused=await page.locator("#story-hero + .list-loop input").inputValue()
		await page.emulateMedia({reducedMotion:"no-preference"})
		await settle(page)
		assert.equal(await page.locator("#story-hero + .list-loop input").inputValue(),paused)
		assert.equal(await page.locator("#story-hero + .list-loop button").getAttribute("aria-label"),"Play chapter")
		assert.equal((await position(page)).audioPaused,true)
	})
})

test("the compressed offline film decodes once and keeps rapid first-frame seeks in Chromium, Firefox and WebKit",options,async()=>{
	const engines=await import("@playwright/test")
	for(const name of ["chromium","firefox","webkit"]){
		const engine=await engines[name].launch({headless:true})
		try{
			for(const file of files){
				const page=await engine.newPage({viewport:{width:1440,height:900}})
				await page.addInitScript(()=>{
					const NativeDecompressionStream=window.DecompressionStream
					window.__filmDecodes=0
					window.__filmGate=new Promise(resolve=>window.__releaseFilm=resolve)
					window.DecompressionStream=class{
						constructor(format){
							window.__filmDecodes++
							const native=new NativeDecompressionStream(format)
							this.writable=native.writable
							this.readable=native.readable.pipeThrough(new TransformStream({async transform(chunk,controller){
								await window.__filmGate
								controller.enqueue(chunk)
							}}))
						}
					}
				})
				await page.goto("file://"+fileURLToPath(new URL(file,import.meta.url)))
				await page.waitForFunction(()=>window.__vpkStory&&document.querySelector(".hf-walkthrough")&&window.__filmDecodes===1)
				await page.evaluate(()=>{
					window.__vpkStory.setMode("page")
					window.__vpkStory.select(2,{animate:false})
					window.__vpkStory.setMode("carousel")
					window.__vpkStory.select(3,{animate:false})
					window.__vpkStory.setMode("theater")
					window.__vpkStoryPlayer.seek(17)
					window.__releaseFilm()
				})
				await page.waitForFunction(()=>Math.abs(document.querySelector(".hf-walkthrough").contentWindow.__timelines?.video.time()-17)<.001)
				assert.equal((await position(page)).time,17,name+" "+file)
				assert.equal((await position(page)).playing,false,name+" "+file)
				assert.equal(await page.evaluate(()=>window.__filmDecodes),1,name+" "+file)
				await page.setViewportSize({width:390,height:844})
				await page.waitForFunction(()=>document.querySelector(".hf-walkthrough").contentDocument.querySelector("#root")?.classList.contains("compact"))
				await page.waitForFunction(()=>Math.abs(document.querySelector(".hf-walkthrough").contentWindow.__timelines?.video.time()-17)<.001)
				assert.equal(await page.evaluate(()=>window.__filmDecodes),1,name+" "+file)
				await page.close()
			}
		}finally{
			await engine.close()
		}
	}
})

test("preview hover, keyboard and scrubbing reveal the inline controls while coarse input keeps them visible",options,async()=>{
	await open(files[0],async page=>{
		await mode(page,"page")
		await page.evaluate(()=>window.__vpkStory.select(1,{animate:false}))
		const bar=page.locator("#story-hero + .list-loop")
		await page.mouse.move(0,0)
		await page.waitForFunction(()=>getComputedStyle(document.querySelector("#story-hero + .list-loop")).opacity==="0")
		await page.locator(".story-figure").hover({position:{x:24,y:24}})
		await page.waitForFunction(()=>getComputedStyle(document.querySelector("#story-hero + .list-loop")).opacity==="1")
		const range=page.locator("#story-hero + .list-loop input")
		const bounds=await range.boundingBox()
		await page.mouse.move(bounds.x+bounds.width/2,bounds.y+bounds.height/2)
		await page.mouse.down()
		await page.mouse.move(0,0)
		assert.equal(await bar.evaluate(element=>getComputedStyle(element).opacity),"1")
		assert.equal(await bar.evaluate(element=>getComputedStyle(element).transitionDuration),"0s")
		await page.mouse.up()
		await range.focus()
		await page.keyboard.press("ArrowRight")
		assert.equal(await range.evaluate(element=>element===document.activeElement),true)
		assert.equal(await bar.evaluate(element=>getComputedStyle(element).opacity),"1")
		assert.equal(await bar.evaluate(element=>getComputedStyle(element).pointerEvents),"auto")
	})
	await open(files[0],async page=>{
		await mode(page,"page")
		await page.evaluate(()=>window.__vpkStory.select(1,{animate:false}))
		assert.equal(await page.locator("#story-hero + .list-loop").evaluate(element=>getComputedStyle(element).opacity),"1")
		assert.equal(await page.locator("#story-hero + .list-loop").evaluate(element=>getComputedStyle(element).pointerEvents),"auto")
	},{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
})

test("the comparison and its destinations follow the reader palette in both themes",options,async()=>{
	await open(files[0],async page=>{
		await mode(page,"theater")
		// Video 19 s is film 19 s, the epic preview.
		await page.evaluate(()=>window.__vpkStoryPlayer.seek(19))
		for(const theme of ["dark","light"]){
			await page.evaluate(theme=>document.documentElement.dataset.theme=theme,theme)
			await page.waitForFunction(theme=>{
				const frame=document.querySelector(".hf-walkthrough")
				return frame.contentDocument?.documentElement?.dataset.theme===theme&&frame.contentWindow.__timelines?.main.time()===19
			},theme)
			const roles=await page.evaluate(()=>{
				const frame=document.querySelector(".hf-walkthrough").contentDocument
				const styles=selector=>getComputedStyle(frame.querySelector(selector))
				const probe=document.createElement("span")
				document.body.append(probe)
				const color=token=>{probe.style.color="var(--"+token+")";return getComputedStyle(probe).color}
				const result=[
					[styles(".revised .t15").backgroundColor,color("ill-tone1")],
					[styles(".t9 .task").backgroundColor,color("ill-accent")],
					[styles(".t15 .status").backgroundColor,color("neutral-rest")],
					[styles(".t15 .status").color,color("neutral-muted")],
					[styles(".t2 .status").backgroundColor,color("neutral-rest")],
					[styles(".destination .task").backgroundColor,color("ill-accent")],
					[styles(".destination .epic").color,color("neutral-muted")],
					[styles(".destination").borderTopColor,color("drop-target")],
					[styles(".destination").backgroundColor,color("ui-preview")],
					[styles(".prior .t14").backgroundColor,color("ui-preview")],
				]
				for(const time of [3,9,36,9,3]){
					frame.defaultView.showFrame(time)
					for(const row of frame.querySelectorAll(".ticket:is(.t14,.t15,.t2,.t9)")){
						const token=time===9&&row.matches(".t9")?"ui-lift":"ill-tone1"
						result.push([getComputedStyle(row).backgroundColor,color(token)])
						const task=row.querySelector(".task")
						if(task){
							const carrying=time===9&&row.matches(".t9")
							result.push([getComputedStyle(task).backgroundColor,color(carrying?"ill-accent":"neutral-muted")])
							result.push([getComputedStyle(task).color,color(carrying?"ill-accent-ink":"neutral-on-solid")])
						}else result.push([styles(".t14 .epic").color,color("neutral-muted")])
					}
				}
				frame.defaultView.showFrame(19)
				probe.remove()
				return result
			})
			for(const [actual,expected] of roles)assert.equal(actual,expected)
		}
	})
})

// The Artifacts viewer runs the story in a srcdoc frame sandboxed without allow-same-origin, so the nested film frame gets
// its own opaque origin: the story must drive it by message. Direct calls into the film threw, left it blank, and stopped
// the narration from being set up.
test("butter-list-drag.html draws the film and plays narration inside the Artifacts viewer sandbox",options,async()=>{
	const {readFile}=await import("node:fs/promises")
	const {VIEWER_CSP,viewerHostHtml}=await import("../../../../scripts/verify-artifact-html.mjs")
	const html=await readFile(new URL("../butter-list-drag.html",import.meta.url),"utf8")
	const page=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"light"})
	const errors=[]
	page.on("pageerror",error=>errors.push(String(error)))
	try{
		await page.route("https://artifacts-viewer.test/**",route=>{
			const {pathname}=new URL(route.request().url())
			if(pathname==="/")return route.fulfill({body:viewerHostHtml("allow-scripts"),contentType:"text/html",headers:{"content-security-policy":VIEWER_CSP}})
			if(pathname==="/artifact.html")return route.fulfill({body:html,contentType:"text/html"})
			return route.fulfill({status:404,body:""})
		})
		await page.goto("https://artifacts-viewer.test/")
		const story=await (async()=>{
			for(;;){
				const frame=page.frames().find(candidate=>candidate.url()==="about:srcdoc"&&candidate.parentFrame()===page.mainFrame())
				if(frame&&await frame.evaluate(()=>!!window.__vpkStory).catch(()=>false))return frame
				await page.waitForTimeout(100)
			}
		})()
		const film=async()=>{
			for(;;){
				const frame=page.frames().find(candidate=>candidate.parentFrame()===story)
				if(frame&&await frame.evaluate(()=>!!window.__timelines?.video).catch(()=>false))return frame
				await page.waitForTimeout(100)
			}
		}
		// Page view: the first chapter's beat draws on the film's main clock.
		await story.locator("button[data-story-mode='carousel']").click()
		await story.locator("button[aria-label='Next slide']").click()
		await (await film()).waitForFunction(()=>window.__timelines.main.time()>0)
		// Video view: the film follows the player's clock and the narration plays.
		await story.locator("button[data-story-mode='theater']").click()
		await story.locator("button[aria-label='Play video preview']").click()
		await story.waitForFunction(()=>{const audio=document.querySelector("#narrator");return audio&&!audio.paused&&audio.currentTime>1})
		await (await film()).waitForFunction(()=>window.__timelines.video.time()>1)
		assert.deepEqual(errors,[])
	}finally{
		await page.close()
	}
})
