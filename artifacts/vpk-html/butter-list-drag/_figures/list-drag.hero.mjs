import { story, filmTimes } from "./content.mjs"

export const hero = {
	id: "list-drag", tier: "figure", width: 656, height: 428,
	label: "Before and after the List update. R1S-9 moves under R1S-14, then returns to its original position.",
	plate: { fig: "Fig 1", title: "Nesting a task", hint: "Scrub to compare", keys: [{mark:"lit",label:"Pointer"}], caption: "The same drag in two versions of List." },
	stage: { role: "group", label: "Before and after List drag comparison" }
}
export const data = {
	rowOrigins: {before:50,after:284},
	duration: 11.64,
	states: story.steps.map(({id,title,description})=>({id,time:filmTimes[id],title,description,phase:id}))
}
export function model(input, data) {
	const time = input.time ?? 0
	const index = Math.max(0,data.states.findLastIndex(s=>s.time<=time))
	const ease=(start,duration)=>{
		const u=Math.max(0,Math.min(1,(time-start)/duration))
		return u*u*(3-2*u)
	}
	const lift=ease(1.1,.12)
	const roll=ease(1.19,.4)
	const travel=ease(2.36,1.74)
	const land=ease(6.617,.24)
	const back=ease(8.934,.24)
	const preview=ease(4.44,.14)
	const reveal=ease(4.69,.12)
	const peek=ease(4.86,.2)
	return {time,index,lift,roll,travel,land,back,preview,reveal,peek}
}
export function present(s,d) {
	const frame=d.states[s.index]
	return {readout:frame.title,valueText:frame.title+". "+frame.description}
}

export function build({k,A,camera}) {
	const plane={x:0,y:0,w:hero.width,d:hero.height,r:0}
	const P=camera.fit(k.boxCorners(plane,0,1),hero.width,hero.height,{pad:0})
	const R=A.recorder(P)
	const cam=k.cameraOf(P)
	const planPoint=([x,y])=>{
		const u=(x-P.origin[0])/cam.k
		const v=(y-P.origin[1])/(cam.k*cam.sinE)
		return [u*cam.sinA+v*cam.cosA,v*cam.sinA-u*cam.cosA]
	}
	const shapes=[]
	const text=(x,y,t,c)=>'<text class="'+c+'" x="'+x+'" y="'+(y+6)+'">'+t+'</text>'
	const box=(x,y,w,h,r,c)=>'<rect class="'+c+'" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'"/>'
	const group=(id,body,hide=false)=>'<g data-piece="'+id+'"'+(hide?' display="none"':'')+'>'+body+'</g>'
	const rows=[
		[14,"Generate…","Backlog"],[15,"Draft R1…","Planning"],[16,"Review…","In review"],[2,"Design a…","Backlog"],[9,"Instrum…","Backlog"],[10,"Powere…","Backlog"],
		[21,"Defi…","To do"],[22,"Vali…","In review"],[23,"Spe…","To do"],[24,"Docu…","Done"]
	]
	for(const [side,base] of Object.entries(data.rowOrigins)){
		const part=(name,svg,hide)=>group(side+name,svg,hide)
		const work=(x,y,key)=> (key===14?
			'<path class="epic" d="M'+(x+10)+' '+(y-10)+'l-10 12h6l-2 8 11-13h-7z"/>':
			box(x,y-7,14,14,3,"task")+'<path class="tick" d="M'+(x+3)+' '+y+'l3 3 5-6"/>')+text(x+23,y,"R1S-"+key,"key")
		const field=(y,status)=>box(330,y-12,100,24,5,"badge")+text(341,y,status,"status")+
			'<circle cx="466" cy="'+y+'" r="10" class="avatar"/><path class="person" d="M460 '+(y+5)+'q6-10 12 0"/><circle class="person" cx="466" cy="'+(y-3)+'" r="3"/>'+
			box(507,y-10,63,20,5,"field")+box(578,y-10,42,20,5,"field")
		const row=(i,slot,indent=0)=>{
			const [key,summary,status]=rows[i]
			const y=base+slot*38
			const x=44+indent
			const open=i===0?part("chevron",'<path class="tick" d="M22 '+(y-5)+'l5 5-5 5"/>'):""
			return part("row"+i,open+work(x,y,key)+text(x+112,y,summary,"summary")+field(y,status),i>5)
		}
		shapes.push(text(12,base-36,side==="before"?"Before":"After","version"))
		for(let i=0;i<4;i++){
			const plan={x:10,y:base+i*38-18,w:636,d:36,r:4}
			const name=side+"-slot-"+i
			const outline=k.roundedPlan(plan,4).map(planPoint)
			R.put({name,at:[...planPoint([328,plan.y+18]),0],svg:box(10,plan.y,636,36,4,"slot"),shapes:[R.solid(A.extruded(outline,0,.25,{name,ground:true}))]})
		}
		shapes.push(part("family",box(10,base-18,636,150,7,"family"),true))
		shapes.push(part("outline",box(10,base-18,636,150,7,"outline"),true))
		for(const i of [1,3]) shapes.push(row(i,i===3?2:1))
		for(let i=6;i<8;i++) shapes.push(row(i,i-4,28))
		shapes.push(part("target",box(10,base-18,636,36,7,"target"),true))
		shapes.push(row(0,0))
		const y=base+114
		shapes.push(part("drag",
			part("lift",box(10,y-18,636,36,7,"lift"),true)+
			part("tint",box(10,y-18,636,36,6,"tint"),true)+
			part("identity",work(44,y,9))+
			part("fields",part("brief",text(156,y,"Instrum…","summary"))+field(y,"Backlog"))+
			part("title",text(156,y,"Instrument cluster night-mode…","summary"),true)+
			part("esc",text(535,y,"Esc  Cancel","hint"),true)+
			part("undo",text(540,y,"⌘ Z  Undo","hint"),true)
		))
		shapes.push(part("pair",work(44,base,9)+'<path d="M143 '+base+'h28m-6-6 6 6-6 6" class="tick"/>'+work(190,base,14),true))
		shapes.push(part("pointer",'<circle class="pointer" data-lit="true" data-focal="drag-pointer" cx="518" cy="'+(y-4)+'" r="7"/>'))
	}
	return {P,R,after:shapes}
}

export function live(ctx) {
	const pieces=Object.fromEntries([...ctx.svg.querySelectorAll("[data-piece]")].map(el=>[el.dataset.piece,el]))
	let s
	function draw(time) {
		if(ctx.calm()) time=[1.8,5.6,7.6,10.3][ctx.model({time}).index]
		s=ctx.model({time})
		const {lift,travel,land,back,preview,reveal,peek}=s
		for(const side of ["before","after"]){
			const after=side==="after"
			const open=(after?land:peek)*(1-back)
			const target=(after?preview:travel===1?1:0)*(1-(after?land:peek))
			const pair=after?reveal*(1-land):0
			const focus=after?lift*(1-back):0
			const set=(name,a=1,x=0,y=0)=>{
				const el=pieces[side+name]
				const update=(attr,val)=>{if(el.getAttribute(attr)!==val)el.setAttribute(attr,val)}
				update("display",a<=0?"none":"inline")
				update("fill-opacity",String(a))
				update("stroke-opacity",String(a))
				const offset=x+"px "+y+"px"
				if(el.style.translate!==offset) el.style.translate=offset
			}
			set("family",open)
			set("outline",after?0:peek*(1-land))
			set("row0",pair<.5?1:0)
			const chevron=pieces[side+"chevron"]
			chevron.style.transformOrigin="24px "+ctx.data.rowOrigins[side]+"px"
			chevron.style.rotate=90*open+"deg"
			for(const i of [1,3]) set("row"+i,open<.5?1:0,0,38*Math.min(1,Math.max(0,travel*3-(i===1?1:0)))*(1-back))
			for(let i=6;i<8;i++) set("row"+i,open>=.5?1:0,0,-10*(1-open))
			set("target",target)
			set("pair",pair>=.5?1:0)
			set("drag",after&&preview>=.5&&land<.5?0:1,0,-76*Math.min(1,travel*1.5)*(1-back))
			pieces[side+"identity"].toggleAttribute("data-carrying",lift>0&&land<1)
			set("identity",1,28*open)
			set("fields",focus<.5?1:0)
			set("brief",1,28*open)
			set("lift",lift*(1-(after?preview:peek)))
			set("tint",after?open:0)
			set("title",focus>=.5?1:0,28*open,4*(1-s.roll))
			set("esc",focus*(1-preview))
			set("undo",after?open:0)
			set("pointer",Math.min(1,time/.4)*(1-back),-12,-114*travel-5*lift)
		}
		ctx.root.dataset.heroTime=String(time)
		ctx.root.dataset.heroPhase=ctx.data.states[s.index].id
		ctx.stage.setAttribute("aria-label",ctx.present(s).valueText)
		ctx.show(s)
	}
	ctx.root.addEventListener("vpk:figure-seek",e=>{
		const {time,transition:t}=e.detail
		draw(t?.from?t.from.time+(time-t.from.time)*t.progress:time)
	})
	ctx.root.addEventListener("vpk:figure-capture",e=>{e.detail.state=s})
	draw(0)
	return {tick(){return false},rest(){draw(0)}}
}
