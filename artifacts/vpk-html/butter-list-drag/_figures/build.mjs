import {readFileSync} from "node:fs"
import path from "node:path"
import {buildStory} from "../../../../.agents/skills/vpk-html/scripts/story/build-story.mjs"
import {story,loom} from "./content.mjs"
import {clipDeck} from "./clip-deck.mjs"
import {opening} from "./opening.mjs"
import {slides} from "./slides.mjs"

const root=path.resolve(import.meta.dirname,"../butter-list-drag")
// Avatars for the people the key points name, from the Teamwork Graph (scripts/twg-people.mjs).
const people=JSON.parse(readFileSync(path.join(import.meta.dirname,"people.json"),"utf8"))
// One real Before / After recording per chapter (recordings/record.mjs, then recordings/compose.mjs).
const deck=clipDeck(story.steps)
const {file,bytes}=await buildStory({
	...story,steps:deck.steps,player:deck.player,prelude:deck.prelude,people,output:root+".html",
	sourcesHref:loom,sourcesLabel:"Project Butter · List walkthrough",sourcesDetail:"3:19",
	heroLabel:"Before and after recordings of the List drag",
	hero:deck.hero,
	css:["list.css","opening.css","slides.css"].map(name=>readFileSync(path.join(import.meta.dirname,name),"utf8")).join("\n")+deck.css,
	scripts:[
		{attributes:"data-list-opening",code:opening},
		deck.script,
		{attributes:"data-list-slides",code:slides}
	]
})
console.log("Built",file,bytes)
