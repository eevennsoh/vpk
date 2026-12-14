const theme=getComputedStyle(document.documentElement)
const paint=name=>theme.getPropertyValue("--"+name).trim()
const shadow=(y,blur,alpha)=>"0 "+y+"px "+blur+"px "+paint("ill-accent-ink")+alpha
for(const side of ["prior","revised"]){
	const root=document.querySelector("."+side)
	const el=query=>root.querySelector(query)
	const newer=side==="revised"
	const epic=el(".t14")
	const task=el(".t9")
	task.dataset.carrying="false"
	const restingRow=getComputedStyle(task).backgroundColor
	const handle=el(".t9 .handle")
	const hand=el(".hand")
	const indent=task.offsetHeight<50?12:36
	const pitch=el(".t15").offsetTop-epic.offsetTop
	const x=el(".work").offsetLeft+handle.offsetLeft+handle.offsetWidth/2-hand.offsetWidth/2
	const y=task.offsetTop+(task.offsetHeight-hand.offsetHeight)/2
	const show=(q,at,d=.22)=>tl.to(el(q),{opacity:1,duration:d},at)
	const hide=(q,at,d=.18)=>tl.to(el(q),{opacity:0,duration:d},at)
	const change=(from,to,at)=>{
		hide(from,at,.09)
		tl.fromTo(el(to),{opacity:0,scale:.78},{opacity:1,scale:1,duration:.13},at)
	}
	const up=(q,at,dy=-9)=>{
		tl.fromTo(el(q),{opacity:0,y:-dy},{opacity:1,y:0,duration:.36},at)
	}
	const carry={duration:1.25,ease:"power2.inOut"}
	const open=newer?24.28:15.54
	const closedRadius=getComputedStyle(epic).borderBottomLeftRadius
	tl.set(epic,{borderBottomLeftRadius:0,borderBottomRightRadius:0},open)
	tl.set(hand,{x:x+1.5*pitch,y:y+.27*pitch},0)
	tl.to(hand,{opacity:1,duration:.23},4.3)
	tl.to(hand,{x,y,duration:.9,ease:"power2.inOut"},4.34)
	tl.to(task,{backgroundColor:paint("ui-hover"),duration:.25},4.87)
	change(".point",".open",5.14)
	change(".open",".grab",7.19)
	tl.set(task,{attr:{"data-carrying":"true"}},7.19)
	tl.to(task,{scale:.991,duration:.105,transformOrigin:(x+hand.offsetWidth/2)+"px center"},7.19)
	tl.to(task,{scale:1.005,backgroundColor:paint("ui-lift"),boxShadow:shadow(7,18,"30"),duration:.24},7.3)
	if(newer){
		tl.to(el(".t9 .short"),{opacity:0,y:-8,duration:.16},7.35)
		hide(".t9 .status",7.35)
		up(".long",7.52)
		up(".cancel",7.68)
		tl.to(el(".cancel .ss-kbd"),{scale:.91,y:3,duration:.15,yoyo:true,repeat:1},12.56)
	}
	tl.to(hand,{y:y-pitch*2,...carry},10.63)
	tl.to(task,{y:-pitch*2,...carry},10.63)
	for(const [q,at] of [[".t2",10.97],[".t15",11.32]]){
		tl.to(el(q),{y:pitch,duration:.47,ease:"power3.out"},at)
	}
	tl.to(hand,{y:y-pitch*3,duration:.68,ease:"power2.inOut"},14.06)
	if(newer){
		tl.to(task,{scale:1,boxShadow:shadow(0,0,"00"),duration:.29},14.66)
		tl.to(task,{y:-pitch*3,opacity:0,duration:.31,ease:"power2.inOut"},14.9)
		hide(".cancel",14.94)
		hide(".t14",14.77,.19)
		show(".destination",14.92,.15)
		up(".relationship",15.17)
		tl.fromTo(el(".arrow"),{x:-10,opacity:0},{x:0,opacity:1,duration:.35},15.35)
		tl.fromTo(el(".relationship .issue:last-child"),{x:-14,opacity:0},{x:0,opacity:1,duration:.4},15.39)
		tl.to(el(".destination"),{backgroundColor:paint("ui-pressed"),duration:.4,repeat:1,yoyo:true},19.8)
		hide(".destination",24.25,.12)
		show(".t14",24.37)
		tl.to(task,{opacity:1,y:-pitch*2,backgroundColor:paint("selected"),duration:.42,ease:"power2.out"},open)
		up(".undo",open+.4)
		tl.to(el(".undo .ss-kbd"),{scale:1.09,duration:.3,repeat:1,yoyo:true},31.95)
		for(const [i,key] of [...root.querySelectorAll(".undo kbd")].entries()){
			tl.to(key,{y:3,scale:.93,backgroundColor:paint("ill-accent"),color:paint("ill-accent-ink"),duration:.13,repeat:1,yoyo:true},33.62+i*.12)
		}
		hide(".undo",34)
		hide(".long",34)
		tl.fromTo(el(".t9 .short"),{opacity:0,y:-10},{opacity:1,y:0,duration:.35,immediateRender:false},34.25)
		show(".t9 .status",34.3)
	}else{
		const ring=getComputedStyle(el(".family"))
		const inset=ring.borderTopWidth
		const radius=parseFloat(ring.borderTopLeftRadius)-parseFloat(inset)
		tl.to(epic,{backgroundColor:paint("ui-preview"),duration:.18},14.74)
		tl.set(epic,{clipPath:`inset(${inset} ${inset} 0 round ${radius}px ${radius}px 0 0)`},open)
		tl.to(task,{scale:1,boxShadow:shadow(0,0,"00"),backgroundColor:"transparent",duration:.26},open)
		tl.to(el(".family"),{borderColor:"transparent",duration:.2},24.25)
		tl.to(epic,{backgroundColor:"transparent",duration:.2},24.26)
		tl.set(epic,{clipPath:"none"},">")
		tl.to(epic,{backgroundColor:restingRow,duration:.4},34.1)
	}
	tl.to(el(".t14 .handle"),{rotation:90,duration:.26},open)
	tl.fromTo(el(".family"),{opacity:0,scaleY:.26,transformOrigin:"top center"},{opacity:1,scaleY:1,duration:.45},open)
	for(const [i,pair] of [[".t15",".t21"],[".t2",".t22"]].entries()){
		const at=open+i*.065
		tl.to(el(pair[0]),{opacity:0,y:pitch+15,duration:.2},at)
		up(pair[1],at+.18,18)
		tl.to(el(pair[1]),{backgroundColor:"transparent",duration:.1},at)
		tl.set(el(pair[1]+" .identity .issue"),{x:indent},at)
		tl.set(el(pair[1]+" .summary"),{x:indent},at)
		hide(pair[1],34.04+i*.05,.19)
		tl.fromTo(el(pair[0]),{y:pitch,opacity:0},{y:0,opacity:1,duration:.47,ease:"power2.inOut",immediateRender:false},34.17+i*.06)
	}
	for(const selector of [".t9 .identity .issue",".t9 .summary"]){
		tl.to(el(selector),{x:indent,duration:.4},open)
		tl.to(el(selector),{x:0,duration:.3},34.07)
	}
	change(".grab",".open",24.25)
	tl.set(task,{attr:{"data-carrying":"false"}},24.25)
	tl.to(hand,{x:x+64,y:y-3*pitch+20,opacity:0,duration:.55},24.75)
	tl.to(el(".t14 .handle"),{rotation:0,duration:.26},34.08)
	hide(".family",34.1,.4)
	tl.set(epic,{borderBottomLeftRadius:closedRadius,borderBottomRightRadius:closedRadius},34.5)
	tl.to(task,{boxShadow:shadow(6,12,"20"),duration:.18},34.04)
	tl.to(task,{y:0,backgroundColor:paint("ui-hover"),duration:.68,ease:"power2.inOut"},34.07)
	tl.to(task,{boxShadow:shadow(0,0,"00"),backgroundColor:restingRow,duration:.58},35.15)
}
