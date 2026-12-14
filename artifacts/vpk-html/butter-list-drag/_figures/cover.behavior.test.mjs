import assert from "node:assert/strict"
import {after,before,test} from "node:test"
import {fileURLToPath} from "node:url"
import {story} from "./content.mjs"

const enabled=process.env.VPK_HTML_BROWSER==="1"
const options={skip:enabled?false:"set VPK_HTML_BROWSER=1 to run the browser suite",timeout:30000}
const file=fileURLToPath(new URL("../butter-list-drag.html",import.meta.url))
let browser

before(async()=>{
	if(!enabled)return
	const {chromium}=await import("@playwright/test")
	browser=await chromium.launch({headless:true})
})
after(async()=>browser?.close())

async function open(run,settings={}){
	const page=await browser.newPage({viewport:{width:1440,height:900},colorScheme:"light",...settings})
	const errors=[]
	page.on("pageerror",error=>errors.push(String(error)))
	try{
		await page.goto("file://"+file)
		await page.waitForFunction(()=>window.__vpkStory&&window.__vpkStoryPlayer&&document.querySelector(".story-slide-thumb.cover-button"))
		await page.evaluate(()=>document.fonts.ready)
		await run(page)
		assert.deepEqual(errors,[])
	}finally{
		await page.close()
	}
}
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
async function cover(page,mode="page"){
	await page.evaluate(()=>{
		window.__vpkStory.setMode("page")
		window.scrollTo(0,0)
	})
	await settle(page)
	if(mode==="carousel"){
		await page.evaluate(()=>window.__vpkStory.setMode("carousel"))
		await page.waitForFunction(()=>document.querySelector("[data-vpk-story]").hasAttribute("data-cover"))
	}
}

test("the cover keeps the reference type, exact chapter titles and decimal folios without overflow",options,async()=>{
	await open(async page=>{
		assert.equal(await page.locator(".bo-index-link").count(),4)
		assert.equal(await page.locator(".bo-grid .bo-tile").count(),4)
		assert.equal(await page.locator(".bo-motion").count(),0)
		assert.deepEqual(await page.locator(".bo-index .bo-title").allTextContents(),story.steps.map(step=>step.title))
		assert.deepEqual(await page.locator(".bo-folio").allTextContents(),["1.1","1.2","2.1","2.2"])
		const picker=page.locator("#story-chapters")
		assert.deepEqual(await page.locator(".bo-chapter-group h2").allTextContents(),["I. Before you let go","II. After the drop"])
		assert.deepEqual(await picker.locator("strong").allTextContents(),["Before you let go","After the drop"])
		assert.deepEqual(await picker.locator("[data-story-jump] span:first-child").allTextContents(),await page.locator(".bo-folio").allTextContents())
		assert.deepEqual(await picker.locator("[data-story-jump] span:last-child").allTextContents(),story.steps.map(step=>step.title))
		assert.equal(await page.locator(".cover-button").getAttribute("aria-label"),"Cover: "+story.title)
		for(const [width,height] of [[1440,900],[1110,1100],[390,844],[320,844]]){
			await page.setViewportSize({width,height})
			const state=await page.evaluate(()=>{
				const heading=getComputedStyle(document.querySelector(".butter-opening h1"))
				const group=getComputedStyle(document.querySelector(".bo-chapter-group h2"))
				const links=[...document.querySelectorAll(".bo-index-link")].map(link=>{
					const rect=link.getBoundingClientRect()
					const folio=link.lastElementChild.getBoundingClientRect()
					return {height:rect.height,folio:folio.right}
				})
				return {overflow:document.documentElement.scrollWidth-innerWidth,font:heading.fontFamily,size:heading.fontSize,line:heading.lineHeight,groupFont:group.fontFamily,groupSize:group.fontSize,groupWeight:group.fontWeight,links}
			})
			assert.equal(state.overflow,0,JSON.stringify({width,state}))
			assert.match(state.font,/^["']?Geist["']?,/)
			assert.equal(state.size,width<=760?"42px":"64px")
			assert.equal(state.line,width<=760?"48px":"64px")
			assert.match(state.groupFont,/^["']?Geist["']?,/)
			const fonts=await page.locator(".butter-opening .story-kicker, .butter-opening .story-deck, .bo-index, .bo-title").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).fontFamily))
			assert.equal(fonts.length,7)
			for(const font of fonts)assert.equal(font,state.groupFont)
			const folios=await page.locator(".bo-folio").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).fontFamily))
			for(const font of folios)assert.match(font,/^["']?Geist Mono["']?,/)
			assert.equal(state.groupSize,"16px")
			assert.equal(state.groupWeight,"400")
			assert.ok(state.links.every(link=>link.height===32))
			assert.equal(state.links[0].folio,state.links[1].folio)
			assert.equal(state.links[2].folio,state.links[3].folio)
		}
		assert.equal(await page.locator(".butter-opening :is(.bo-footer,.watch-list,.story-reference,.story-reading-hint)").count(),0)
		assert.equal(await page.locator("#lift .watch-list").count(),1)
		assert.equal(await page.locator("#lift .story-reference a").count(),2)
		assert.equal(await page.locator(".bo-folio").first().evaluate(element=>getComputedStyle(element).fontWeight),"420")
	})
})

test("Page and Slides place the grid directly after the question, then the description and chapter index",options,async()=>{
	await open(async page=>{
		for(const [width,height] of [[1440,900],[1280,720],[958,794],[390,844],[320,568]]){
			await page.setViewportSize({width,height})
			for(const mode of ["page","carousel"]){
				await cover(page,mode)
				const layout=await page.locator(".butter-opening").evaluate(opening=>{
					const box=selector=>opening.querySelector(selector).getBoundingClientRect()
					const title=box("h1"),grid=box(".bo-grid"),index=box(".bo-index"),deck=box(".story-deck")
					const tiles=[...opening.querySelectorAll(".bo-tile")].map(el=>el.getBoundingClientRect())
					return {
						titleGap:grid.top-title.bottom,copyGap:deck.top-grid.bottom,indexGap:index.top-deck.bottom,
						aligned:[title,grid,deck,index].every(rect=>Math.abs(rect.x+rect.width/2-innerWidth/2)<1),
						indexBottom:index.bottom,visibleBottom:Math.min(opening.getBoundingClientRect().bottom,document.querySelector(".story-slide-carousel").getBoundingClientRect().top),
						equal:tiles.every(tile=>Math.abs(tile.width-tiles[0].width)<1&&Math.abs(tile.height-tiles[0].height)<1),
						overflow:opening.scrollWidth-opening.clientWidth,
					}
				})
				const label=JSON.stringify({width,mode,layout})
				assert.ok(layout.titleGap>=16&&layout.titleGap<=56,label)
				for(const gap of [layout.titleGap,layout.copyGap,layout.indexGap])assert.equal(gap%2,0,label)
				assert.ok(layout.indexGap>=layout.copyGap&&layout.indexGap<=104&&layout.copyGap>=16,label)
				assert.ok(layout.aligned&&layout.equal&&layout.overflow===0,label)
				if(mode==="page")assert.ok(layout.indexGap>layout.copyGap,label)
				if(mode==="carousel"&&width>760)assert.ok(layout.indexBottom<=layout.visibleBottom,label)
			}
		}
	})
})

test("chapter paragraphs match their summaries and numbers and issue keys stay in Geist Mono",options,async()=>{
	await open(async page=>{
		for(const width of [1440,390]){
			await page.setViewportSize({width,height:900})
			for(const mode of ["page","carousel"]){
				await page.evaluate(mode=>window.__vpkStory.setMode(mode),mode)
				for(const [index,step] of story.steps.entries()){
					await page.evaluate(i=>window.__vpkStory.select(i,{animate:false}),index)
					await settle(page)
					const result=await page.locator("#"+step.id).evaluate(article=>{
						const type=selector=>{
							const css=getComputedStyle(article.querySelector(selector))
							return [css.fontFamily,css.fontSize,css.lineHeight,css.fontWeight,css.color,css.letterSpacing]
						}
						const runs=[...article.querySelectorAll(".list-number")].map(el=>[el.textContent,getComputedStyle(el).fontFamily])
						return {summary:type(".story-step-summary"),body:type(".story-step-body > p"),runs}
					})
					assert.deepEqual(result.body,result.summary,step.id)
					for(const [,font] of result.runs)assert.match(font,/^["']?Geist Mono["']?,/)
					const labels=result.runs.map(([label])=>label)
					if(step.id==="lift")assert.ok(labels.includes("R1S-9"))
					if(step.id==="hover")assert.ok(labels.includes("600"))
				}
			}
		}
	})
})

test("every inset quote follows its paragraph, uses Geist Mono and an orange rule and links to its own recording time",options,async()=>{
	await open(async page=>{
		for(const [width,height] of [[1440,900],[1110,1100],[390,844]]){
			await page.setViewportSize({width,height})
			for(const mode of ["page","carousel"]){
				await page.evaluate(mode=>window.__vpkStory.setMode(mode),mode)
				for(const [index,step] of story.steps.entries()){
					await page.evaluate(i=>window.__vpkStory.select(i,{animate:false}),index)
					await settle(page)
					const positions=await page.locator("#"+step.id).evaluate(article=>{
						const box=selector=>article.querySelector(selector).getBoundingClientRect()
						const p=box(".story-step-body p"),note=box(".story-quote")
						const quote=article.querySelector(".story-quote blockquote")
						const style=getComputedStyle(quote)
						const credit=article.querySelector(".story-quote figcaption a")
						const text=document.createRange()
						text.selectNodeContents(quote)
						return {
							distance:note.top-p.bottom,inset:note.left-p.left,delta:note.width-p.width,
							sourceAfter:box(".story-reference").top>=note.bottom-1,
							text:quote.textContent,href:credit.href,cite:quote.cite,author:credit.querySelector("strong").textContent,
							indent:Math.round(text.getBoundingClientRect().left-note.left),size:style.fontSize,leading:style.lineHeight,
							font:style.fontFamily,style:style.fontStyle,byline:getComputedStyle(credit).fontFamily,
							rule:style.borderInlineStartColor,
							outerBorder:getComputedStyle(quote.parentElement).borderInlineStartWidth,
							creditOffset:credit.getBoundingClientRect().left-p.left,
							creditGap:credit.getBoundingClientRect().top-quote.getBoundingClientRect().bottom,
							accent:getComputedStyle(quote).getPropertyValue("--ill-accent").trim(),
							creditStyles:[credit,...credit.querySelectorAll("*")].map(el=>{
								const css=getComputedStyle(el)
								return [css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.color,css.textDecorationLine]
							}),
							marker:!!article.querySelector("sup[data-quote-offset]"),
						}
					})
					const label=JSON.stringify({width,mode,step:step.id,positions})
					assert.ok(positions.distance>=12&&Math.abs(positions.delta)<1&&Math.abs(positions.inset)<1,label)
					assert.ok(positions.sourceAfter,label)
					assert.equal(positions.text,step.quote.text)
					assert.equal(positions.author,step.quote.author)
					assert.equal(positions.outerBorder,"0px",label)
					assert.ok(Math.abs(positions.creditOffset)<1&&positions.creditGap>=0,label)
					for(const style of positions.creditStyles){
						assert.deepEqual(style,positions.creditStyles[0],label)
						assert.equal(style.at(-1),"none",label)
					}
					assert.equal(positions.href,step.quote.href)
					assert.equal(positions.cite,positions.href)
					assert.equal(positions.marker,false)
					assert.equal(positions.style,"normal")
					assert.match(positions.font,/^["']?Geist Mono["']?,/)
					assert.match(positions.byline,/^["']?Geist["']?,/)
					const rgb=positions.accent.match(/[0-9a-f]{2}/gi).map(value=>parseInt(value,16)).join(", ")
					assert.equal(positions.rule,"rgb("+rgb+")")
					assert.deepEqual([positions.indent,positions.size,positions.leading],width===390?[16,"14px","22px"]:[20,"15px","24px"],label)
				}
			}
		}
	})
})

test("quotation attribution underlines both labels on hover without changing ink",options,async()=>{
	await open(async page=>{
		await page.evaluate(()=>window.__vpkStory.select(2,{animate:false}))
		const credit=page.getByRole("link",{name:"Ee Venn Soh, Walkthrough · 0:10, opens in a new tab",exact:true})
		const styles=()=>credit.locator(":scope > *").evaluateAll(nodes=>nodes.map(node=>{
			const {color,textDecorationLine}=getComputedStyle(node)
			return [color,textDecorationLine]
		}))
		const ink=await credit.evaluate(node=>getComputedStyle(node).color)
		const rest=[[ink,"none"],[ink,"none"]]
		assert.deepEqual(await styles(),rest)
		await credit.hover()
		assert.deepEqual(await styles(),[[ink,"underline"],[ink,"underline"]])
		await page.mouse.move(1,1)
		assert.deepEqual(await styles(),rest)
	},{reducedMotion:"reduce"})
})

test("inline playback uses neutral button and progress colors in both themes",options,async()=>{
	for(const colorScheme of ["light","dark"]){
		await open(async page=>{
			await page.evaluate(()=>window.__vpkStory.select(2,{animate:false}))
			const bar=page.locator(".list-loop")
			await page.locator(".story-figure").hover({position:{x:24,y:24}})
			assert.equal(await bar.evaluate(node=>getComputedStyle(node).opacity),"1")
			const {fill,icon,track,solid,onSolid}=await bar.evaluate(node=>{
				const button=getComputedStyle(node.querySelector("button"))
				const rgb=name=>"rgb("+button.getPropertyValue(name).match(/[0-9a-f]{2}/gi).map(hex=>parseInt(hex,16)).join(", ")+")"
				return {
					fill:button.backgroundColor,icon:button.color,track:getComputedStyle(node.querySelector("input")).backgroundImage,
					solid:rgb("--neutral-solid"),onSolid:rgb("--neutral-on-solid"),
				}
			})
			assert.equal(fill,solid)
			assert.equal(icon,onSolid)
			assert.ok(track.includes(solid),track)
		},{colorScheme,reducedMotion:"reduce"})
	}
})

test("text links keep their color, underline only on hover and stack playback actions",options,async()=>{
	await open(async page=>{
		await page.evaluate(()=>window.__vpkStory.select(0,{animate:false}))
		const chapter=page.locator("#lift")
		const heading=chapter.getByRole("heading",{name:"Links",level:3,exact:true})
		const source=chapter.getByRole("heading",{name:"Sources",level:3,exact:true})
		const headingStyle=node=>[getComputedStyle(node).font,getComputedStyle(node).color]
		assert.deepEqual(await heading.evaluate(headingStyle),await source.evaluate(headingStyle))
		const style=locator=>locator.evaluate(node=>{
			const {color,textDecorationLine}=getComputedStyle(node)
			return [color,textDecorationLine]
		})
		const color=await chapter.locator(".story-step-play").evaluate(node=>getComputedStyle(node).color)
		const labels=chapter.locator(".story-action-label")
		assert.equal(await labels.count(),2)
		for(const link of await chapter.locator(".story-smart-link").all()){
			await link.hover()
			assert.equal((await style(link))[1],"none")
			assert.equal((await style(link.locator(":scope > span")))[1],"none")
		}
		for(const text of await labels.all()){
			const label=await text.innerText()
			await page.mouse.move(1,1)
			assert.deepEqual(await style(text),[color,"none"],label)
			await text.hover()
			assert.deepEqual(await style(text),[color,"underline"],label)
			await page.mouse.move(1,1)
			assert.deepEqual(await style(text),[color,"none"],label)
		}
		for(const width of [1440,390]){
			await page.setViewportSize({width,height:900})
			await settle(page)
			const moment=await chapter.locator(".story-step-play").boundingBox()
			const moments=await page.locator(".story-reading .story-step-play").evaluateAll(links=>links.map(link=>{
				const {font,color,gap,height}=getComputedStyle(link)
				return {font,color,gap,height}
			}))
			assert.equal(moments.length,story.steps.length)
			for(const link of moments.slice(1))assert.deepEqual(link,moments[0])
			const recording=await chapter.locator(".watch-list").boundingBox()
			assert.ok(Math.abs(recording.y-moment.y-moment.height)<1)
			assert.ok(Math.abs(recording.x-moment.x)<1)
		}
	})
})

test("each chapter groups its actions under a Links heading",options,async()=>{
	await open(async page=>{
		for(const mode of ["page","carousel","theater"]){
			await page.evaluate(mode=>window.__vpkStory.setMode(mode,{animate:false}),mode)
			for(let index=0;index<story.steps.length;index++){
				await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
				await settle(page)
				const chapter=page.locator("[data-story-step]").nth(index)
				const group=chapter.locator(".story-links")
				assert.deepEqual(await group.locator("h3").allTextContents(),["Links"])
				assert.equal(await group.locator(".story-step-play").count(),1)
				if(mode==="page")assert.equal(await group.isVisible(),true)
				if(mode!=="page"&&index>0)assert.equal(await group.isVisible(),false)
			}
		}
	},{reducedMotion:"reduce"})
})

test("the cover's dotted rule follows the last paragraph or the full quote and attribution",options,async()=>{
	await open(async page=>{
		await page.evaluate(()=>window.__vpkStory.select(0,{animate:false}))
		for(const width of [1440,390]){
			await page.setViewportSize({width,height:900})
			await settle(page)
			const measurements=await page.locator(".story-step-body").evaluateAll(bodies=>{
				const cover=getComputedStyle(document.querySelector(".bo-chapter-group h2"),"::after")
				return bodies.map(body=>{
					const rule=getComputedStyle(body,"::after")
					const quote=body.querySelector(".story-quote")
					const ruleBottom=()=>body.getBoundingClientRect().bottom-parseFloat(getComputedStyle(body).paddingBottom)
					const gap=()=>ruleBottom()-parseFloat(rule.height)-body.lastElementChild.getBoundingClientRect().bottom
					const afterQuote=gap()
					const label=body.closest(".story-step").querySelector(".story-links h3")
					const below=label.getBoundingClientRect().top-ruleBottom()
					quote.remove()
					const afterText=gap()
					body.append(quote)
					return {matchesCover:rule.backgroundImage===cover.backgroundImage,height:rule.height,afterQuote,afterText,below}
				})
			})
			assert.equal(measurements.length,story.steps.length)
			for(const {below,...layout} of measurements){
				assert.deepEqual(layout,{matchesCover:true,height:"1px",afterQuote:24,afterText:20})
				assert.ok(Math.abs(below-layout.afterQuote)<=1,JSON.stringify({width,below,layout}))
			}
		}
	})
})

test("all four index links select their chapter in Page and Slides, including keyboard activation",options,async()=>{
	await open(async page=>{
		for(const mode of ["page","carousel"]){
			for(let index=0;index<story.steps.length;index++){
				await cover(page,mode)
				await page.locator(".bo-index-link").nth(index).click()
				assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),index)
				assert.equal(await page.locator("[data-vpk-story]").getAttribute("data-cover"),null)
			}
			await cover(page,mode)
			await page.evaluate(()=>{
				window.__coverSelections=[]
				const select=window.__vpkStory.select
				window.__vpkStory.select=(...args)=>{
					window.__coverSelections.push(args)
					return select(...args)
				}
			})
			await page.locator(".bo-index-link").nth(2).focus()
			await page.keyboard.press("ArrowRight")
			assert.equal(await page.evaluate(()=>window.__coverSelections.length),0)
			await page.keyboard.press("Enter")
			assert.deepEqual(await page.evaluate(()=>window.__coverSelections.at(-1)),[2,{animate:false}])
			assert.equal(await page.locator("[data-story-step]").nth(2).locator("h2").evaluate(element=>element===document.activeElement),true)
		}
	})
})

test("slide arrows use neutral interaction colors in both themes",options,async()=>{
	for(const colorScheme of ["light","dark"]){
		await open(async page=>{
			await cover(page,"carousel")
			const previous=page.getByRole("button",{name:"Previous slide",exact:true})
			const next=page.getByRole("button",{name:"Next slide",exact:true})
			const neutral=async(button,property,state)=>{
				await button.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished)))
				const expected=await button.evaluate((node,state)=>getComputedStyle(node).getPropertyValue("--neutral-"+state).trim(),state)
				const rgb=expected.match(/[0-9a-f]{2}/gi).map(hex=>parseInt(hex,16)).join(", ")
				assert.equal(await button.evaluate((node,key)=>getComputedStyle(node)[key],property),"rgb("+rgb+")",state)
			}
			await neutral(previous,"backgroundColor","disabled")
			await neutral(previous,"color","disabled-ink")
			await neutral(next,"backgroundColor","rest")
			await neutral(next,"color","ink")
			await next.focus()
			await neutral(next,"outlineColor","focus")
			await next.hover()
			await neutral(next,"backgroundColor","hover")
			await page.mouse.down()
			await neutral(next,"backgroundColor","pressed")
			await page.mouse.up()
			await previous.hover()
			await neutral(previous,"backgroundColor","hover")
		},{colorScheme,reducedMotion:"reduce"})
	}
})

test("Slides cover navigation owns only its thumbnails and keeps chapter selections across modes",options,async()=>{
	await open(async page=>{
		await cover(page,"carousel")
		await page.locator(".cover-button").focus()
		await page.keyboard.press("End")
		assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),3)
		await page.keyboard.press("Home")
		assert.equal(await page.locator("[data-vpk-story]").getAttribute("data-cover"),"")
		assert.equal(await page.locator(".cover-button").evaluate(element=>element===document.activeElement),true)
		for(let index=0;index<story.steps.length;index++){
			await page.evaluate(index=>{
				window.__vpkStory.setMode("page")
				window.__vpkStory.select(index,{animate:false})
			},index)
			await settle(page)
			await page.locator("button[data-story-mode='carousel']").click()
			assert.equal(await page.locator("[data-vpk-story]").getAttribute("data-cover"),null)
			assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),index)
			await page.locator("button[data-story-mode='page']").click()
			assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),index)
		}
		await cover(page,"carousel")
		await page.locator("button[data-story-mode='page']").click()
		await settle(page)
		assert.equal(await page.evaluate(()=>window.scrollY),0)
		await page.setViewportSize({width:390,height:844})
		await page.evaluate(()=>window.scrollTo(0,500))
		await settle(page)
		await page.locator("button[data-story-mode='carousel']").click()
		assert.equal(await page.locator("[data-vpk-story]").getAttribute("data-cover"),"")
	})
})

test("recording semantics close immediately and a rapid reopen cannot pause or close the new presentation",options,async()=>{
	await open(async page=>{
		await page.locator(".watch-list").click()
		await page.waitForFunction(()=>document.querySelector(".list-recording").open)
		assert.equal(await page.locator(".list-recording").evaluate(element=>element.contains(document.activeElement)),true)
		await page.locator(".list-recording button").click()
		assert.equal(await page.locator(".list-recording").evaluate(element=>element.open),false)
		assert.equal(await page.locator(".list-recording video").evaluate(element=>element.paused),true)
		assert.equal(await page.locator(".watch-list").evaluate(element=>element===document.activeElement),true)
		await page.evaluate(()=>{
			document.querySelector(".watch-list").click()
			document.querySelector(".list-recording button").click()
			document.querySelector(".watch-list").click()
		})
		await settle(page)
		assert.equal(await page.locator(".list-recording").evaluate(element=>element.open),true)
		await page.waitForFunction(()=>!document.querySelector(".list-recording video").paused)
		await page.keyboard.press("Escape")
		assert.equal(await page.locator(".list-recording").evaluate(element=>element.open),false)
		assert.equal(await page.locator(".list-recording video").evaluate(element=>element.paused),true)
	})
})

test("recording pointer actions keep their timings while keyboard, Escape and reduced motion are immediate",options,async()=>{
	const timings=page=>page.locator(".list-recording").evaluate(element=>{
		const dialog=getComputedStyle(element)
		const backdrop=getComputedStyle(element,"::backdrop")
		return {open:element.open,source:element.dataset.recordingMotion,duration:dialog.transitionDuration,transform:dialog.transform,opacity:dialog.opacity,backdropDuration:backdrop.transitionDuration,animations:element.getAnimations().length}
	})
	const assertInstant=state=>{
		assert.equal(state.duration,"0s")
		assert.equal(state.backdropDuration,"0s")
		assert.equal(state.transform,"none")
		assert.equal(state.animations,0)
	}
	await open(async page=>{
		await page.locator(".watch-list").click()
		let state=await timings(page)
		assert.equal(state.source,"pointer")
		assert.equal(state.duration,"0.24s")
		assert.equal(state.backdropDuration,"0.24s")
		await page.locator(".list-recording button").click()
		state=await timings(page)
		assert.equal(state.open,false)
		assert.ok(state.duration.split(", ").every(duration=>duration==="0.14s"))
		assert.ok(state.backdropDuration.split(", ").every(duration=>duration==="0.14s"))
		await page.locator(".watch-list").focus()
		await page.keyboard.press("Enter")
		state=await timings(page)
		assert.equal(state.open,true)
		assert.equal(state.source,"instant")
		assert.equal(state.opacity,"1")
		assertInstant(state)
		await page.locator(".list-recording button").focus()
		await page.keyboard.press("Enter")
		state=await timings(page)
		assert.equal(state.open,false)
		assertInstant(state)
		await page.locator(".watch-list").focus()
		await page.keyboard.press("Space")
		assertInstant(await timings(page))
		await page.keyboard.press("Escape")
		assert.equal((await timings(page)).open,false)
		assertInstant(await timings(page))
		await page.locator(".watch-list").click()
		await page.keyboard.press("Escape")
		state=await timings(page)
		assert.equal(state.source,"instant")
		assert.equal(state.open,false)
		assertInstant(state)
		await page.evaluate(()=>{
			const pointer=()=>new MouseEvent("click",{bubbles:true,detail:1})
			document.querySelector(".watch-list").dispatchEvent(pointer())
			document.querySelector(".list-recording button").dispatchEvent(pointer())
			document.querySelector(".watch-list").dispatchEvent(pointer())
		})
		await settle(page)
		assert.equal((await timings(page)).open,true)
		assert.equal((await timings(page)).source,"pointer")
		await page.waitForFunction(()=>!document.querySelector(".list-recording video").paused)
	})
	await open(async page=>{
		await page.locator(".watch-list").click()
		assertInstant(await timings(page))
		await page.locator(".list-recording button").click()
		assert.equal((await timings(page)).open,false)
		assertInstant(await timings(page))
	},{reducedMotion:"reduce"})
})

test("each cover tile shows its orange subject without hover in both themes",options,async()=>{
	await open(async page=>{
		await page.mouse.move(1,1)
		for(const colorScheme of ["light","dark"]){
			await page.emulateMedia({colorScheme,reducedMotion:"reduce"})
			for(const mode of ["page","carousel"]){
				await cover(page,mode)
				const tiles=await page.locator(".butter-opening .bo-tile").evaluateAll(nodes=>nodes.map(tile=>{
					const subject=tile.querySelector(".bo-orange :is(.bo-face,.bo-cursor)")
					const accent=getComputedStyle(tile).getPropertyValue("--ill-accent").trim()
					const rgb=accent.match(/[0-9a-f]{2}/gi).map(value=>parseInt(value,16)).join(", ")
					return {hover:tile.matches(":hover"),fill:getComputedStyle(subject).fill,expected:"rgb("+rgb+")"}
				}))
				assert.equal(tiles.length,4)
				for(const tile of tiles){
					assert.equal(tile.hover,false)
					assert.equal(tile.fill,tile.expected)
				}
			}
		}
	})
})

test("returning the orange row passes beneath the lifted white rows",options,async()=>{
	await open(async page=>{
		const tile=page.locator(".butter-opening .bo-tile").first()
		const samples=await tile.evaluate(tile=>{
			const animations=tile.getAnimations({subtree:true})
			for(const animation of animations)animation.pause()
			const rear=tile.querySelector(".bo-rows-rear")
			const front=tile.querySelector(".bo-rows-front")
			const orange=tile.querySelector(".bo-carry")
			return [2200,2400,2800,3200,3440,4000].map(time=>{
				for(const animation of animations)animation.currentTime=time
				const matrix=node=>{const m=new DOMMatrix(getComputedStyle(node).transform);return [m.e,m.f]}
				return {rear:getComputedStyle(rear).opacity,front:getComputedStyle(front).opacity,
					rows:[...front.querySelectorAll(".bo-shift-one,.bo-shift-two")].map(matrix),
					orange:matrix(orange),frontAbove:Boolean(orange.compareDocumentPosition(front)&Node.DOCUMENT_POSITION_FOLLOWING)}
			})
		})
		assert.deepEqual(samples[0].rows,[[-36,18],[-36,18]])
		assert.deepEqual(samples[1].rows,[[-36,-6],[-36,-6]])
		for(const sample of samples.slice(1,4)){
			assert.equal(sample.rear,"0")
			assert.equal(sample.front,"1")
			assert.equal(sample.frontAbove,true)
			assert.ok(sample.rows.every(([,y])=>y<18))
		}
		assert.ok(samples[2].orange[0]>0&&samples[2].orange[0]<72)
		assert.deepEqual(samples[3].orange,[0,0])
		assert.deepEqual(samples[4].rows,[[0,0],[0,0]])
		assert.equal(samples[4].rear,"1")
		assert.equal(samples[4].front,"0")
		assert.deepEqual(samples[5],samples[4])
	})
})

test("Undo keycaps stay behind the front edge of each base during press and release",options,async()=>{
	await open(async page=>{
		const tile=page.locator(".butter-opening .bo-tile").last()
		await tile.scrollIntoViewIfNeeded()
		const samples=await tile.evaluate(tile=>{
			const animations=tile.getAnimations({subtree:true})
			for(const animation of animations)animation.pause()
			const caps=[...tile.querySelectorAll(".bo-command,.bo-z")]
			return [0,280,420,1200,2650,4000].map(time=>{
				for(const animation of animations)animation.currentTime=time
				return caps.map(cap=>{
					const wall=cap.querySelector(".bo-side").getBBox()
					const covered=offset=>{
						const point=new DOMPoint(0,wall.y+wall.height+offset).matrixTransform(cap.parentNode.getScreenCTM())
						return document.elementsFromPoint(point.x,point.y).some(el=>cap.contains(el))
					}
					return {above:covered(-3),below:covered(4),travel:new DOMMatrix(getComputedStyle(cap).transform).f}
				})
			})
		})
		assert.deepEqual(samples[3].map(cap=>cap.travel),[12,12])
		assert.deepEqual(samples.at(-1),samples[0])
		for(const {above,below} of samples.flat())assert.ok(above&&!below)
	})
})

test("all four tiles animate together, loop seamlessly, pause offscreen and respect reduced motion",options,async()=>{
	await open(async page=>{
		const samples=await page.evaluate(()=>{
			const tiles=[...document.querySelectorAll(".bo-grid .bo-tile")]
			const animations=tiles.map(tile=>tile.getAnimations({subtree:true}))
			for(const animation of animations.flat())animation.pause()
			const sample=time=>animations.map(group=>group.map(animation=>{
				animation.currentTime=time
				const style=getComputedStyle(animation.effect.target)
				return [style.transform,style.strokeOpacity,style.strokeDashoffset]
			}))
			return {first:sample(0),moving:sample(300),last:sample(4000)}
		})
		assert.deepEqual(samples.first,samples.last)
		assert.equal(samples.first.length,4)
		samples.first.forEach((start,i)=>assert.notDeepEqual(start,samples.moving[i],`Tile ${i+1} should move with the others`))
		await page.evaluate(()=>document.querySelector(".butter-opening").scrollIntoView({block:"end"}))
		await page.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
		await page.waitForFunction(()=>document.querySelector(".bo-grid").dataset.offscreen==="true")
	})
	await open(async page=>{
		assert.equal(await page.locator(".bo-grid").evaluate(element=>element.getAnimations({subtree:true}).length),0)
		assert.equal(await page.locator(".bo-connect").first().evaluate(element=>getComputedStyle(element).strokeDashoffset),"0px")
		await page.locator(".watch-list").click()
		assert.equal(await page.locator(".list-recording").evaluate(element=>getComputedStyle(element).transform),"none")
		await page.keyboard.press("Escape")
	},{reducedMotion:"reduce"})
})

test("coarse-input emulation retains readable index links and native recording targets",options,async()=>{
	await open(async page=>{
		assert.equal(await page.evaluate(()=>matchMedia("(pointer:coarse)").matches),true)
		for(let index=0;index<4;index++){
			await cover(page)
			await page.locator(".bo-index-link").nth(index).tap()
			assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),index)
		}
		await cover(page)
		await page.locator(".watch-list").tap()
		assert.equal(await page.locator(".list-recording").evaluate(element=>element.open),true)
		await page.locator(".list-recording button").tap()
		assert.equal(await page.locator(".list-recording").evaluate(element=>element.open),false)
		assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
	},{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
})
