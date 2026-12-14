import {readFileSync} from "node:fs"
import path from "node:path"
import {buildStory} from "../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs"
import {story,loom} from "./content.mjs"
import {narratedPlayer} from "../narrated/player.mjs"
import {opening} from "./opening.mjs"
import {slides} from "./slides.mjs"

const root=path.resolve(import.meta.dirname,"../butter-list-drag")
const narrated=narratedPlayer()
const {file,bytes}=await buildStory({
	...story,steps:narrated.steps,output:root+".html",
	sourcesHref:loom,sourcesLabel:"Project Butter · List walkthrough",sourcesDetail:"3:19",
	heroLabel:"List drag comparison",
	hero:'<!-- vpk-anatomy-hero:start id="list-drag" src="_figures/list-drag.hero.mjs" -->\n<!-- vpk-anatomy-hero:end id="list-drag" -->',
	player:narrated.player,
	videoFile:path.resolve(import.meta.dirname,"../narrated/butter-stageshow.mp4"),
	css:["list.css","opening.css","slides.css"].map(name=>readFileSync(path.join(import.meta.dirname,name),"utf8")).join("\n")+narrated.css,
	scripts:[
		{attributes:"data-list-opening",code:opening},
		narrated.script,
		{attributes:"data-list-slides",code:slides}
	]
})
console.log("Built",file,bytes)
