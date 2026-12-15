import {readFileSync} from "node:fs"
import path from "node:path"
import {frameLoopSource} from "../../../../.agents/skills/vpk-html/scripts/anatomy/runtime.mjs"
import {buildStory} from "../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs"
import {story,loom} from "./content.mjs"
import {narratedPlayer} from "../narrated/player.mjs"
import {clipDeck} from "./clip-deck.mjs"
import {opening} from "./opening.mjs"
import {slides} from "./slides.mjs"

const root=path.resolve(import.meta.dirname,"../butter-list-drag")
// Avatars for the people the key points name, from the Teamwork Graph (scripts/twg-people.mjs).
const people=JSON.parse(readFileSync(path.join(import.meta.dirname,"people.json"),"utf8"))
// The drawn film illustrates each chapter; the figure's toggle swaps in that chapter's production recording.
const narrated=narratedPlayer()
const deck=clipDeck(story.steps,narrated.player.figure)
const {file,bytes}=await buildStory({
	...story,steps:narrated.steps,people,output:root+".html",
	sourcesHref:loom,sourcesLabel:"Project Butter · List walkthrough",sourcesDetail:"3:19",
	heroLabel:"List drag illustration and recordings",
	hero:deck.hero,
	appearance:deck.appearance,
	player:narrated.player,
	// The frame loop the film's chapter clock runs on; an anatomy hero would otherwise bring it.
	prelude:[`<script data-story-frame-loop>(() => {\n${frameLoopSource()}\ngetFrameLoop(self);\n})();</script>`],
	videoFile:path.resolve(import.meta.dirname,"../narrated/butter-stageshow.mp4"),
	css:["list.css","opening.css","slides.css"].map(name=>readFileSync(path.join(import.meta.dirname,name),"utf8")).join("\n")+narrated.css+deck.css,
	scripts:[
		{attributes:"data-list-opening",code:opening},
		deck.script,
		narrated.script,
		{attributes:"data-list-slides",code:slides}
	]
})
console.log("Built",file,bytes)
