import {useLayoutEffect,useRef,useState} from "react"
import {createRoot} from "react-dom/client"
import {Stage} from "stageshow/stage"
import {Row} from "stageshow/parts/Row"
import {Kbd} from "stageshow/parts/Kbd"
import {Icon} from "stageshow/parts/Icon"
import {Text,Bar} from "stageshow/window"

function Tile({name,index,title,children}){
	const ref=useRef(null)
	const [width,setWidth]=useState(0)
	useLayoutEffect(()=>{
		const observer=new ResizeObserver(([entry])=>setWidth(Math.floor(entry.contentRect.width)))
		observer.observe(ref.current)
		return ()=>observer.disconnect()
	},[])
	return <div data-crop className={"bo-tile bo-"+name}>
		<div className="bo-caption"><span>0{index}</span>{title}</div>
		<div ref={ref} className="bo-picture">{width?children(width):null}</div>
	</div>
}

const initial={order:[0,1,2,3],held:false,dy:0}
const poster={order:[0,3,1,2],held:false,dy:0}
async function lift(a){
	await a.wait(450)
	const grip=a.rect("grip")
	const slot=a.rect("slot")
	const from={x:grip.x+grip.width/2,y:grip.y+grip.height/2}
	await a.move(from)
	await a.wait(150)
	a.mark("lift")
	const pitch=(from.y-slot.y-slot.height/2)/2
	await a.drag({x:from.x,y:from.y-2*pitch},at=>{
		const dy=at.y-from.y
		const order=[0,1,2]
		order.splice(Math.max(1,Math.round(3+dy/pitch)),0,3)
		a.put({order,held:true,dy})
	},{duration:1250})
	a.put(poster)
	await a.wait(400)
}
const beat=delay=>async a=>{
	await a.wait(delay)
	await a.set({on:true})
}
const beats=[beat(2900),beat(3650),beat(4500)]
const off={on:false}, on={on:true}
const task=<span className="bo-check"><Icon name="check" size={12} stroke={2}/></span>
const epic=<Icon name="bolt" size={18} filled/>
function Lift({width,theme}){
	const pitch=46
	return <Stage width={width} height={216} theme={theme} play="once" script={lift} initial={initial} poster={poster} cursor={{at:{x:width-28,y:208},style:"real",idle:500}}>
		{s=><div className="bo-list">{["R1S-14","R1S-15","R1S-2","R1S-9"].map((key,i)=>{
			const held=i===3&&s.held
			const y=held?3*pitch+s.dy:s.order.indexOf(i)*pitch
			return <div key={key} className="bo-slot" data-held={held||undefined} data-moving={i===3||undefined} style={{transform:"translateY("+y+"px)"}}>
				<Row pad={10} lead={i===0?epic:task} title={<span className="bo-line"><Text>{key}</Text>{i===3?<Text>{width>355?"Instrument cluster":"Cluster…"}</Text>:<Bar w={i===0?72:i===1?48:60} h={7} r={4} tone={3}/>}</span>}>
					<span className="bo-grip" data-target={i===3?"grip":i===1?"slot":undefined} data-cursor="grab"><Icon name="grip" size={16}/></span>
				</Row>
			</div>
		})}</div>}
	</Stage>
}
function Grid({theme}){
	return <>
		<Tile index="1" title="Drag to reorder" name="lift">{width=><Lift width={width} theme={theme}/>}</Tile>
		<Tile index="2" title="Hover to preview" name="hover">{width=>
			<Stage width={width} height={216} theme={theme} initial={off} poster={on} play="once" script={beats[0]}>
				{s=><div className="bo-center" data-on={s.on}>
					<div className="bo-time">180<span> ms</span></div>
					<div className="bo-target">{task}<Text>R1S-9</Text><Icon name="arrow" size={18}/>{epic}<Text>R1S-14</Text></div>
				</div>}
			</Stage>}</Tile>
		<Tile index="3" title="Drop to nest" name="nest">{width=>
			<Stage width={width} height={180} theme={theme} initial={off} poster={on} play="once" script={beats[1]}>
				{s=><div className="bo-tree" data-on={s.on}>
					<div className="bo-parent">{epic}<Text>Epic</Text></div>
					<div className="bo-branch"/>
					<div className="bo-children"><span>{task}<Text>Task</Text></span><span>{task}<Text>Task</Text></span></div>
				</div>}
			</Stage>}</Tile>
		<Tile index="4" title="Undo the move" name="undo">{width=>
			<Stage width={width} height={180} theme={theme} initial={off} poster={on} play="once" script={beats[2]}>
				{s=><div className="bo-center" data-on={s.on}><Kbd keys={["⌘","Z"]}/></div>}
			</Stage>}</Tile>
	</>
}
const layout=document.querySelector(".story-layout")
const intro=document.querySelector(".story-intro")
const opening=document.createElement("div")
opening.className="butter-opening"
const grid=document.createElement("div")
grid.className="bo-grid"
grid.setAttribute("aria-hidden","true")
layout.before(opening)
opening.append(intro,grid)
intro.querySelector(".story-start").firstChild.textContent="Compare before and after "
const app=createRoot(grid)
function render(){
	app.render(<Grid theme={document.documentElement.dataset.theme==="dark"?"dark":"light"}/>)
}
render()
new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:["data-theme"]})
