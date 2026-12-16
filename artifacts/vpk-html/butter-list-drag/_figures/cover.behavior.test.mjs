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
		assert.equal(await page.locator(".bo-index-link").count(),story.steps.length)
		assert.equal(await page.locator(".bo-grid .bo-tile").count(),4)
		assert.equal(await page.locator(".bo-motion").count(),0)
		assert.deepEqual(await page.locator(".bo-index .bo-title").allTextContents(),story.steps.map(step=>step.title))
		assert.deepEqual(await page.locator(".bo-folio").allTextContents(),["1.1","1.2","1.3","2.1","2.2"])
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
			assert.equal(fonts.length,3+story.steps.length)
			for(const font of fonts)assert.equal(font,state.groupFont)
			const folios=await page.locator(".bo-folio").evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).fontFamily))
			for(const font of folios)assert.match(font,/^["']?Geist Mono["']?,/)
			const keyPoints=await page.locator(".story-key-points > :is(h2,h3)").first().evaluate(node=>{const css=getComputedStyle(node);return [css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.color]})
			const groups=await page.locator(".bo-chapter-group h2, #story-chapters .story-chapter-list strong").evaluateAll(nodes=>nodes.map(node=>{const css=getComputedStyle(node);return [css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.color]}))
			assert.equal(groups.length,4)
			for(const group of groups)assert.deepEqual(group,keyPoints)
			assert.ok(state.links.every(link=>link.height===32))
			const second=story.steps.findIndex(step=>step.id==="drop")
			for(const group of [state.links.slice(0,second),state.links.slice(second)])
				for(const link of group)assert.equal(link.folio,group[0].folio)
		}
		assert.equal(await page.locator(".butter-opening :is(.bo-footer,.watch-list,.story-reference,.story-reading-hint)").count(),0)
		assert.equal(await page.locator("#lift .watch-list").count(),0)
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
						const durations=[...article.querySelectorAll(".list-duration")].map(el=>el.textContent)
						return {summary:type(".story-step-summary"),body:type(".story-step-body > p"),runs,durations}
					})
					assert.deepEqual(result.body,result.summary,step.id)
					for(const [,font] of result.runs)assert.match(font,/^["']?Geist Mono["']?,/)
					const labels=result.runs.map(([label])=>label)
					// Titles say what changed in plain words, not which sample work item the figure happens to drag.
					assert.doesNotMatch(step.title,/\bR1S-\d+/,step.id)
					if(step.id==="hover")assert.deepEqual(result.durations,["600\u00a0ms","600\u00a0ms","400\u00a0ms","400\u00a0ms"])
				}
			}
		}
	})
})

test("every inset quote follows its paragraph, uses Geist Mono beside the quotation icon, aligned like a key point, and links to its own recording time",options,async()=>{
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
						const caption=article.querySelector(".story-quote figcaption")
						const credit=caption.querySelector("a")
						const by=caption.firstElementChild
						const text=document.createRange()
						text.selectNodeContents(quote)
						return {
							distance:note.top-p.bottom,inset:note.left-p.left,delta:note.width-p.width,
							sourceAfter:box(".story-reference").top>=note.bottom-1,
							text:quote.textContent,href:credit.href,cite:quote.cite,author:by.getAttribute("title")||by.textContent,mention:by.matches(".story-mention")&&!!by.querySelector("img"),
							indent:Math.round(text.getBoundingClientRect().left-note.left),size:style.fontSize,leading:style.lineHeight,
							font:style.fontFamily,style:style.fontStyle,byline:getComputedStyle(caption).fontFamily,
							icon:(()=>{const icon=article.querySelector(".story-quote > .story-quote-icon");const r=icon.getBoundingClientRect();const line=document.createRange();line.selectNodeContents(quote);const first=line.getClientRects()[0];return {width:r.width,height:r.height,left:r.left-note.left,centre:Math.round(r.top+r.height/2-(first.top+first.height/2)),color:getComputedStyle(icon).color,subtlest:getComputedStyle(icon).getPropertyValue("--subtlest-text").trim()}})(),
							rule:style.borderInlineStartWidth,
							outerBorder:getComputedStyle(quote.parentElement).borderInlineStartWidth,
							creditOffset:caption.getBoundingClientRect().left-text.getBoundingClientRect().left,
							creditGap:caption.getBoundingClientRect().top-quote.getBoundingClientRect().bottom,
							centres:[...caption.children].map(el=>{const r=el.getBoundingClientRect();return Math.round(r.top+r.height/2)}),
							accent:getComputedStyle(quote).getPropertyValue("--ill-accent").trim(),
							creditStyles:(()=>{
								const meta=document.querySelector(".story-update-meta")
								const look=el=>{const css=getComputedStyle(el);return [css.fontFamily,css.fontSize,css.fontWeight,css.lineHeight,css.color]}
								return {caption:look(caption),meta:look(meta),link:[getComputedStyle(credit).color,getComputedStyle(credit).textDecorationColor]}
							})(),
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
					assert.deepEqual(positions.creditStyles.caption,positions.creditStyles.meta,label)
					assert.equal(positions.creditStyles.link[1],"rgba(0, 0, 0, 0)",label)
					assert.equal(positions.mention,true,label)
					for(const centre of positions.centres)assert.ok(Math.abs(centre-positions.centres[0])<=1,label)
					assert.equal(positions.href,step.quote.href)
					assert.equal(positions.cite,positions.href)
					assert.equal(positions.marker,false)
					assert.equal(positions.style,"normal")
					assert.match(positions.font,/^["']?Geist Mono["']?,/)
					assert.match(positions.byline,/^["']?Geist["']?,/)
					assert.equal(positions.rule,"0px",label)
					const {icon}=positions
					assert.deepEqual([icon.width,icon.height,icon.left],[12,12,0],label)
					assert.ok(Math.abs(icon.centre)<=1,label)
					assert.equal(icon.color,"rgb("+icon.subtlest.match(/[0-9a-f]{2}/gi).map(value=>parseInt(value,16)).join(", ")+")",label)
					assert.deepEqual([positions.indent,positions.size,positions.leading],width===390?[20,"14px","22px"]:[20,"15px","24px"],label)
				}
			}
		}
	})
})

test("quotation attribution reads like an update's meta line and underlines its source on hover",options,async()=>{
	await open(async page=>{
		await page.evaluate(()=>window.__vpkStory.select(4,{animate:false}))
		const credit=page.getByRole("link",{name:"Ee Venn Soh, Walkthrough · 0:10, opens in a new tab",exact:true})
		const look=()=>credit.evaluate(node=>{const css=getComputedStyle(node);return [css.color,css.textDecorationColor]})
		const muted=await credit.evaluate(node=>getComputedStyle(node.parentElement).color)
		assert.deepEqual(await look(),[muted,"rgba(0, 0, 0, 0)"])
		await credit.hover()
		await credit.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished)))
		const [ink,line]=await look()
		assert.notEqual(ink,muted)
		assert.equal(line,ink)
		await page.mouse.move(1,1)
		await credit.evaluate(node=>Promise.all(node.getAnimations().map(animation=>animation.finished)))
		assert.deepEqual(await look(),[muted,"rgba(0, 0, 0, 0)"])
	},{reducedMotion:"reduce"})
})

test("inline playback uses neutral button and progress colors in both themes",options,async()=>{
	for(const colorScheme of ["light","dark"]){
		await open(async page=>{
			await page.evaluate(()=>window.__vpkStory.select(4,{animate:false}))
			const bar=page.locator(".clip-deck section:not([hidden]) .list-loop")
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

test("chapter sources remain available without redundant Links sections",options,async()=>{
	await open(async page=>{
		for(const mode of ["page","carousel","theater"]){
			await page.evaluate(mode=>window.__vpkStory.setMode(mode,{animate:false}),mode)
			for(let index=0;index<story.steps.length;index++){
				await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
				await settle(page)
				const chapter=page.locator("[data-story-step]").nth(index)
				assert.equal(await chapter.locator(".story-links, .story-step-play, .watch-list").count(),0)
				assert.ok(await chapter.locator(".story-reference .story-smart-link").count()>0)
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
					const label=body.closest(".story-step").querySelector(".story-reference h3")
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
				assert.ok(below>=layout.afterQuote-1,JSON.stringify({width,below,layout}))
			}
		}
	})
})

test("every index link select their chapter in Page and Slides, including keyboard activation",options,async()=>{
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

test("Slides cover navigation owns only its thumbnails and every switch into Slides or Page starts from the beginning",options,async()=>{
	await open(async page=>{
		await cover(page,"carousel")
		await page.locator(".cover-button").focus()
		await page.keyboard.press("End")
		assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),story.steps.length-1)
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
			assert.equal(await page.locator("[data-vpk-story]").getAttribute("data-cover"),"")
			assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),0)
			await page.evaluate(index=>window.__vpkStory.select(index,{animate:false}),index)
			await page.locator("button[data-story-mode='page']").click()
			await settle(page)
			assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),0)
			assert.equal(await page.evaluate(()=>window.scrollY),0)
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
	},{reducedMotion:"reduce"})
})

test("coarse-input emulation retains readable index links",options,async()=>{
	await open(async page=>{
		assert.equal(await page.evaluate(()=>matchMedia("(pointer:coarse)").matches),true)
		for(let index=0;index<4;index++){
			await cover(page)
			await page.locator(".bo-index-link").nth(index).tap()
			assert.equal(await page.evaluate(()=>window.__vpkStory.getState().index),index)
		}
		await cover(page)
		assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
	},{viewport:{width:390,height:844},isMobile:true,hasTouch:true})
})

test("the figure opens on the illustration and its toggle swaps in each chapter's recording",options,async()=>{
	await open(async page=>{
		const root=page.locator("[data-vpk-story]")
		const playing=()=>page.evaluate(()=>[...document.querySelectorAll(".clip-deck video")].map(video=>!video.paused))
		await page.evaluate(()=>{window.__vpkStory.setMode("page");window.__vpkStory.select(2,{animate:false})})
		await page.locator("#hover").scrollIntoViewIfNeeded()
		assert.equal(await root.getAttribute("data-figure-view"),"illustration")
		assert.equal(await page.locator(".hf-walkthrough").evaluate(frame=>getComputedStyle(frame).visibility),"visible")
		assert.ok((await playing()).every(on=>!on))
		await page.locator('[data-figure-choice="recording"]').click()
		assert.equal(await page.locator('[data-figure-choice="recording"]').getAttribute("aria-pressed"),"true")
		assert.equal(await page.locator(".hf-walkthrough").evaluate(frame=>getComputedStyle(frame).visibility),"hidden")
		await page.waitForFunction(()=>!document.querySelector('.clip-deck section[data-clip="hover"]').hidden)
		assert.equal(await page.locator('.clip-deck section[data-clip="hover"]').evaluate(panel=>getComputedStyle(panel.closest(".clip-deck")).visibility),"visible")
		await page.waitForFunction(()=>!document.querySelector('.clip-deck section[data-clip="hover"] video').paused)
		await page.evaluate(()=>window.__vpkStory.select(4,{animate:false}))
		await page.waitForFunction(()=>!document.querySelector('.clip-deck section[data-clip="undo"] video').paused)
		assert.deepEqual(await playing(),[false,false,false,false,true])
		await page.locator('[data-figure-choice="illustration"]').click()
		assert.ok((await playing()).every(on=>!on))
	})
})

test("a chapter change slides the figure with the reading direction: vertical in Page, horizontal in Slides",options,async()=>{
	// Samples the figure each frame after a chapter change: opacity, translate and which recording is shown.
	const watch=(page,go)=>page.evaluate(async go=>{
		const hero=document.querySelector("#story-hero"),out=[]
		new Function(go)()
		const start=performance.now()
		while(performance.now()-start<550){
			await new Promise(resolve=>requestAnimationFrame(resolve))
			const [x="0",y="0"]=getComputedStyle(hero).translate.replace("none","0").split(" ")
			out.push({opacity:Number(getComputedStyle(hero).opacity),x:parseFloat(x),y:parseFloat(y),clip:[...document.querySelectorAll(".clip-deck section")].find(panel=>!panel.hidden).dataset.clip})
		}
		return out
	},go)
	const check=(samples,to,axis,sign)=>{
		const label=JSON.stringify(samples)
		const swap=samples.findIndex(sample=>sample.clip===to)
		assert.ok(swap>0,label)
		const before=samples.slice(0,swap),after=samples.slice(swap)
		assert.ok(before.some(sample=>sample.opacity<1&&Math.sign(sample[axis])===-sign),"the old chapter leaves against the reading direction: "+label)
		assert.ok(samples[swap].opacity<.35&&Math.sign(samples[swap][axis])===sign,"the new chapter arrives from the far side while nearly blank: "+label)
		assert.ok(after.every(sample=>sample[axis==="x"?"y":"x"]===0),"it moves on one axis only: "+label)
		assert.deepEqual([samples.at(-1).opacity,samples.at(-1).x,samples.at(-1).y],[1,0,0],label)
	}
	await open(async page=>{
		await page.evaluate(()=>{window.__vpkStory.setMode("page");document.querySelector("#lift").scrollIntoView({block:"start"})})
		await page.locator('[data-figure-choice="recording"]').click()
		await page.waitForTimeout(600)
		check(await watch(page,'document.querySelector("#escape").scrollIntoView({block:"start"})'),"escape","y",1)
		await page.waitForTimeout(300)
		check(await watch(page,'document.querySelector("#lift").scrollIntoView({block:"start"})'),"lift","y",-1)
		await page.evaluate(()=>{window.__vpkStory.setMode("carousel");window.__vpkStory.select(1,{animate:false})})
		await page.waitForTimeout(700)
		check(await watch(page,"window.__vpkStory.select(2)"),"hover","x",1)
		await page.waitForTimeout(300)
		check(await watch(page,"window.__vpkStory.select(1)"),"escape","x",-1)
	})
	await open(async page=>{
		await page.evaluate(()=>{window.__vpkStory.setMode("page");document.querySelector("#lift").scrollIntoView({block:"start"})})
		await page.waitForTimeout(400)
		const frames=await page.evaluate(async()=>{
			const hero=document.querySelector("#story-hero"),out=[]
			document.querySelector("#escape").scrollIntoView({block:"start"})
			for(let i=0;i<12;i++){await new Promise(resolve=>requestAnimationFrame(resolve));const css=getComputedStyle(hero);out.push([Number(css.opacity),css.translate])}
			return out
		})
		assert.ok(frames.every(([opacity,translate])=>opacity===1&&translate==="none"),"reduced motion swaps without moving: "+JSON.stringify(frames))
	},{reducedMotion:"reduce"})
})

test("every chapter has its own illustration beat and recording",async()=>{
	const {readFileSync}=await import("node:fs")
	const source=readFileSync(new URL("../narrated/chapters.js",import.meta.url),"utf8")
	const beats=new Function("return "+source.match(/const beats=(\[[\s\S]*?\n\t\])/)[1])()
	assert.equal(beats.length,story.steps.length)
	// No two chapters loop the same cuts or rest on the same frame.
	assert.equal(new Set(beats.map(beat=>JSON.stringify(beat.cuts))).size,beats.length)
	const stills=beats.map(beat=>beat.still).sort((a,b)=>a-b)
	for(let i=1;i<stills.length;i++)assert.ok(stills[i]-stills[i-1]>=1,"two chapters rest on nearly the same frame: "+stills)
	for(const beat of beats)assert.ok(beat.cuts.some(([from,to])=>beat.still>=from&&beat.still<=to),"each still is inside its loop: "+JSON.stringify(beat))
	// Drop plays its own beat (53 to 69 s of the film) from the grab through the release on R1S-14 (61.9 s).
	const drop=beats[story.steps.findIndex(step=>step.id==="drop")]
	assert.ok(drop.cuts[0][0]<=53&&drop.cuts.at(-1)[1]>61.9,JSON.stringify(drop))
	const clips=story.steps.map(step=>readFileSync(new URL("../recordings/"+(step.clip||step.id)+".mp4",import.meta.url)).toString("base64"))
	assert.equal(new Set(clips).size,clips.length)
})

test("Video view draws the film at the player's time and leaves progress to the transport",options,async()=>{
	await open(async page=>{
		await page.evaluate(()=>window.__vpkStory.setMode("theater"))
		await page.waitForFunction(()=>document.querySelector(".hf-walkthrough")?.contentWindow?.showVideoFrame)
		const shownAt=time=>page.evaluate(async time=>{
			window.__vpkStoryPlayer.seek(time)
			await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
			const film=document.querySelector(".hf-walkthrough").contentDocument
			return {shot:[...film.querySelectorAll(".shot")].find(shot=>!shot.hidden)?.id,guide:film.querySelectorAll("#guide, #progress").length}
		},time)
		for(const [time,shot] of [[5,"shot-0"],[16,"shot-2"],[27,"shot-3"],[35,"shot-3"],[43,"shot-4"]])assert.deepEqual(await shownAt(time),{shot,guide:0})
	})
})
