// Renders each chapter's illustration still (the reduced-motion frame of its beat) as the Slides thumbnail, light and
// dark, into assets/<prefix><id>.webp. Run after a build, then build again:
//   node artifacts/vpk-html/butter-list-drag/narrated/stills.mjs
import {writeFileSync} from "node:fs"
import path from "node:path"
import {chromium} from "@playwright/test"
import {story} from "../_figures/content.mjs"

const html=path.resolve(import.meta.dirname,"../butter-list-drag.html")
const assets=path.join(import.meta.dirname,"assets")
const browser=await chromium.launch()
for(const [scheme,prefix] of [["light",""],["dark","dark-"]]){
	const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2,colorScheme:scheme,reducedMotion:"reduce"})
	await page.goto("file://"+html)
	await page.waitForFunction(()=>window.__vpkStoryPlayer&&document.querySelector(".hf-walkthrough")?.contentWindow?.showFrame)
	for(const [index,{id}] of story.steps.entries()){
		await page.evaluate(i=>{window.__vpkStory.setMode("page");window.__vpkStory.select(i,{animate:false})},index)
		await page.waitForTimeout(900)
		const png=(await page.locator("#story-hero").screenshot()).toString("base64")
		// Chromium encodes the WebP (ffmpeg here has no WebP encoder).
		const webp=await page.evaluate(async png=>{
			const image=new Image()
			image.src="data:image/png;base64,"+png
			await image.decode()
			const canvas=document.createElement("canvas")
			canvas.width=450
			canvas.height=Math.round(450*image.height/image.width)
			canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height)
			return canvas.toDataURL("image/webp",.82).split(",")[1]
		},png)
		writeFileSync(path.join(assets,prefix+id+".webp"),Buffer.from(webp,"base64"))
	}
	await page.close()
}
await browser.close()
