import {dist,hostile} from './voyage.js'
import {guards} from './empire.js'
import {raidsOn} from './raid-boats.js'

const escape=text=>String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
// Layout in screen pixels without a DOM read per marker. Anchor the
// selected vessel first and leave enough room around it for a fingertip.
export function tagLayout(width,height,touch=false){
 const small=width<720,short=height<510
 const h=touch?34:25,sep=h+6
 const slots=[]
 function reserve(left,top,right,bottom){slots.push({left,top,right,bottom})}
 reserve(0,0,small?159:238,short?74:small?111:145)
 reserve(width-(small?188:279),0,width,short?76:113)
 reserve(width*.5-135,0,width*.5+135,49)
 const top=short?56:70,bottom=height-(short?83:small?133:127)
 return (point,caption,key,selected=false)=>{
  if(!point||point.x<0||point.x>width||point.y<0||point.y>height)return
  const w=Math.ceil(Math.min(small?160:219,Math.max(79,caption.length*(small?6.75:7.55)+22)))
  const x=Math.round(Math.max(w/2+6,Math.min(width-6-w/2,point.x)))
  const y=Math.round(Math.min(bottom,Math.max(top+h,point.y)))
  if(!selected&&Math.abs(point.y-y)>69)return
  for(const step of (selected?[0,-1,1,2,3,4]:[0,-1,1])){
   const py=y+step*sep
   if(py>bottom||py-h<top)continue
   const rect={left:x-w/2-4,right:x+w/2+4,top:py-h-2,bottom:py+2}
   if(slots.some(r=>rect.left<r.right&&rect.right>r.left&&rect.top<r.bottom&&rect.bottom>r.top))continue
   slots.push(rect)
   return {x,y:py,w,h,key,caption}
  }
 }
}
export function seaTags(g,s,selected,collector,ships,project,width,height,touch){
 const small=width<720,place=tagLayout(width,height,touch)
 const candidates=[]
 function add(o,kind){
  const chest=kind==='salvage'
  const origin=chest?collector:s
  if(!origin||o===s||o.sinking||chest&&o.collected!=null)return
  const d=dist(origin,o)
  if(d>(chest?420:o.r?530:300))return
  const flag=o===selected&&!chest,foe=!chest&&hostile(g,o)
  if(!chest&&!foe&&!o.r&&d>(flag?115:90))return
  const threat=!chest&&!o.r&&g.hookWarning?.id===o.id
  const priority=flag?0:threat?1:chest&&d<80?2:foe?3:chest?4:5
  candidates.push({o,d,flag,foe,threat,chest,priority})
 }
 if(ships){for(const o of g.ships)add(o);for(const p of g.ports)add(p)}
 if(collector)for(const chest of g.loot)add(chest,'salvage')
 candidates.sort((a,b)=>a.priority-b.priority||a.d-b.d||a.o.id-b.o.id)
 let html='',markers=0,crates=0
 for(const {o,d,flag,foe,threat,chest} of candidates){
  if(chest?crates>=(small?2:4):markers>=(small?2:5))continue
  const screen=project(o,chest?3.8:o.r?28:o.deck+o.length*.39)
  if(!screen)continue
  const waves=flag&&!o.r?raidsOn(g,o):0
  const where=Math.round(d)+' m'
  const title=(threat?'⚓ GRAPPLING · ':'')+(chest?'◆ '+o.coins+' g':o.name)
  const extra=waves?' · '+waves+' waves':o.r&&foe?' · '+guards(g,o).length+' guards':''
  const key=chest?'salvage:'+o.id:o.r?'island:'+o.id:foe?'target:'+o.id:'show:Fleet'
  const text=title+' · '+where+extra
  const box=place(screen,text,key,flag)
  if(!box)continue
  if(chest)crates++
  else markers++
  html+='<button class="sea-tag '+(chest?'salvage':foe?'foe':'')+(flag?' selected':'')+
   '" data-do="'+key+'" style="left:'+box.x+'px;top:'+box.y+'px;width:'+box.w+'px;height:'+box.h+'px">'+
   '<span>'+escape(title)+'</span><small>'+where+extra+'</small></button>'
 }
 return html
}
