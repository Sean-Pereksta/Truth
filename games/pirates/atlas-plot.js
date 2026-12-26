import {active,clamp,flagship,hostile} from './voyage.js'
import {project,knownPort} from './flotillas.js'
import {inBox} from './chart-input.js'
import {relief} from './soundings.js'
import {seaLayer} from './atlas-sea.js'
import {chartLabels} from './chart-labels.js'
import {disk,legend,line,vessel,rose,insignia,colorsOf,mint,ink,gold,amber} from './engraving.js'

const stock={}
function art(name,invalidate){
 const img=stock[name]??=new Image()
 if(!img.src)img.src=name+'.webp'
 if(!img.complete)img.addEventListener('load',invalidate,{once:true})
 return img
}
function path(c,v,s,via,p,color,battle){
 if(!p)return
 const points=[s,...(via||[]),p].map(w=>project(v,w)).map(a=>[a.x,a.y])
 c.save();c.lineJoin='round';c.lineCap='round'
 line(c,points,'#041625cf',5)
 c.setLineDash([10,9]);c.lineDashOffset=0
 line(c,points,color,3.2);c.setLineDash([])
 const [x,y]=points.at(-1),[ax,ay]=points.at(-2)
 c.save();c.translate(x,y);c.rotate(Math.atan2(y-ay,x-ax))
 line(c,[[-7,0],[-23,-7],[-21,0],[-23,7]],ink,1,color);c.restore()
 if(battle!=null)insignia(c,x,y,battle)
 else disk(c,x,y,4,color,ink,1)
 c.restore()
}
function route(c,v,row,plan){
 if(!row.ship)return
 const m=plan||row.captain?.mission||(row.ship.guardStation?{kind:'Defend',...row.ship.guardStation}:row.ship.assaultPlan?{kind:'Invade'}:null)
 const attack=['Invade','Bombard','Blockade'].includes(m?.kind)
 const defend=['Defend','Patrol'].includes(m?.kind)
 const target=plan?.port||row.end
 const via=plan?.paths?.[row.ship.id]||row.ship.passage
 if(!target&&!via?.length)return
 const goal=via?.at(-1)||target
 path(c,v,row.ship,via?.slice(0,-1),goal,attack?amber:defend?mint:'#f4f7e6',attack||defend?attack:null)
 if(defend&&m.radius&&target){
  const {x,y}=project(v,target)
  c.save();c.setLineDash([7,5]);disk(c,x,y,m.radius*v.k,'#70ffea0b','#90ffdbba',1.6)
  disk(c,x,y,m.pursuit*v.k,null,'#90ffdb77',1);c.restore()
 }
}
function scale(c,v){
 const k=v.k,width=v.width
 const d=[10,20,50,100,200,500,1000,2000,5000,10000].filter(x=>x*k<(width<600?75:118)).at(-1)||10
 c.save();c.translate(width-24-d*k,69)
 line(c,[[0,0],[d*k,0]],ink,6);line(c,[[0,0],[d*k,0]],gold,2.5)
 for(let i=0;i<=4;i++)line(c,[[i*d*k/4,-4],[i*d*k/4,4]],gold,1.7)
 legend(c,d>=1000?d/1000+' km':d+' m',d*k/2,15,'#f4ebd3',13)
 c.restore()
}
export function plot(canvas,invalidate){
 const c=canvas.getContext('2d',{alpha:false})
 const base=document.createElement('canvas'),b=base.getContext('2d',{alpha:false})
 const sea=art('chart-water',invalidate),sheet=art('atlas-isles',invalidate)
 const ports=art('atlas-ports',invalidate)
 const painting=art('atlas-sea',invalidate),water=seaLayer(b,sea,painting)
 let previous='',lands=[],marks=[],ratio=1,frame
 const inside=(v,x,y,r)=>x>-r&&y>-r&&x<v.width+r&&y<v.height+r
 function repaint(g,v,selected){
  const {k}=v
  const key=[v.width,v.height,ratio,k,selected?.id,sea.naturalWidth,painting.naturalWidth,sheet.naturalWidth,ports.naturalWidth,
   ...g.ports.map(p=>[p.x,p.z,p.r,p.region,p.faction,p.owned,p.alarm?.until>g.t,p.wallRevision,p.townRevision,p.level].join(':'))].join('|')
  // Cache a margin around the camera. Panning then needs just a blit
  // and a fresh projection of labels and interactive targets.
  const margin=Math.min(160,Math.ceil(Math.min(v.width,v.height)*.18))
  if(previous===key&&Math.max(Math.abs(frame.x-v.x),Math.abs(frame.z-v.z))*k<=margin)return
  previous=key
  const width=v.width+margin*2,height=v.height+margin*2
  frame={...v,width,height,margin}
  const w=Math.round(v.width*ratio),h=Math.round(v.height*ratio)
  if(canvas.width!==w||canvas.height!==h){
   canvas.width=w;canvas.height=h
  }
  if(base.width!==Math.ceil(width*ratio)||base.height!==Math.ceil(height*ratio)){
   base.width=Math.ceil(width*ratio);base.height=Math.ceil(height*ratio)
  }
  b.setTransform(ratio,0,0,ratio,0,0)
  b.imageSmoothingQuality='low'
  water(frame)
  b.imageSmoothingQuality='medium'
  b.lineJoin='round'
  lands=[]
  const visible=[]
  for(const p of g.ports){
   const {x,y}=project(frame,p)
   if(!inside(frame,x,y,Math.max(130,(p.r+210)*k)))continue
   visible.push({p,x,y})
  }
  visible.sort((a,b)=>Number(a.p===selected)-Number(b.p===selected))
  for(const {p,x,y} of visible){
   lands.push(relief(b,g,p,x,y,k,sheet,ports,p===selected))
  }
  const edge=b.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.hypot(width,height)/2)
  edge.addColorStop(0,'#05223a00');edge.addColorStop(.7,'#05223a00');edge.addColorStop(1,'#00152833')
  b.fillStyle=edge;b.fillRect(0,0,width,height)
 }
 function render(g,v,rows,chosen,selected,plan,quarry,mark,division,spot,reports=[],reading){
  if(!v.width||!v.height)return
  ratio=Math.min(2,devicePixelRatio||1)
  repaint(g,v,selected)
  const dx=(frame.x-v.x)*v.k-frame.margin,dy=(frame.z-v.z)*v.k-frame.margin
  c.resetTransform();c.drawImage(base,Math.round(dx*ratio),Math.round(dy*ratio))
  c.setTransform(ratio,0,0,ratio,0,0);c.lineJoin='round'
  for(const a of lands)Object.assign(a,project(v,a.p))
  chartLabels(c,g,v,lands,selected)
  const k=v.k,world=k<.16,groups=new Map(),ports=new Set(lands.map(l=>l.p.id))
  marks=[]
  const dispatch=reports.find(r=>r.key===reading)
  if(dispatch)path(c,v,flagship(g),[],dispatch,amber,null)
  for(const row of rows){
   const picked=chosen.has(row.key)
   if(picked&&plan?.paths&&!plan.error){
    const ship=row.ships.find(s=>plan.paths[s.id])
    if(ship)route(c,v,{...row,ship},plan)
   }
   else if(row.captain?.mission||row.lead||picked||row.ship?.passage?.length||row.ship?.guardStation||row.ship?.assaultPlan)route(c,v,row)
   if(!row.ship)continue
   const ships=k>=.34||picked?row.ships:[row.ship]
   for(const s of ships){
    const {x,y}=project(v,s)
    if(!inside(v,x,y,55))continue
    if(world&&!picked&&!row.lead){
     const key=Math.round(x/42)+','+Math.round(y/42)
     const a=groups.get(key)||{x,y,rows:[],count:0}
     a.rows.push(row);a.count+=row.ships.length;groups.set(key,a)
    }else marks.push({x,y,row,s,group:ships!==row.ships,picked:picked&&(!division||division.has(s.id))})
   }
  }
  for(const a of groups.values()){
   disk(c,a.x,a.y,13,'#085865',gold,1.5);legend(c,a.count,a.x,a.y,mint,13)
   marks.push(a)
  }
  for(const s of g.ships){
   if(!s.faction||!active(s))continue
   const {x,y}=project(v,s),picked=s===quarry
   if(!inside(v,x,y,44)||!picked&&(world||s.guard!=null&&(!ports.has(s.guard)||!knownPort(g,g.ports[s.guard]))))continue
   const r=clamp(k*20,5,14)
   if(k>.82||picked||dispatch?.hulls.has(s.id))vessel(c,x,y,s,colorsOf(s.color),k>.82||picked?.65:clamp(k*.86,.38,.59),picked)
   else{
    c.save();c.translate(x,y);c.rotate(-s.a)
    line(c,[[0,-r*1.3],[-r*.64,r],[0,.55*r],[r*.64,r]],hostile(g,s)?'#ffdbb4':'#091e2b',1.4,colorsOf(s.color))
    c.restore()
   }
   marks.push({x,y,target:s})
  }
  marks.sort((a,b)=>Number(!!a.picked)-Number(!!b.picked))
  const labels=[]
  for(const m of marks){
   if(!m.s)continue
   const {x,y,s,picked,row}=m
   const scale=world?.48:clamp(k*1.33,.57,1.06)*(row.lead?1.21:1)
   vessel(c,x,y,s,row.lead?'#0d9685':'#167582',scale,picked)
   if(s.id===spot){disk(c,x,y,35*scale,null,mint,2.1);legend(c,s.name,x,y-36*scale-10,mint,15)}
   if(s===row.ship&&(picked||row.lead)&&!world&&(!plan||v.width>600))labels.push({row,x,y:y+34*scale+8,scale})
   if(!world&&k<.34&&!picked&&row.ships.length>1)legend(c,row.ships.length,x+17,y+6,mint,13)
  }
  for(const label of labels){
   const {row,x,scale}=label
   for(const m of marks)if(m.row===row&&m.s&&Math.abs(x-m.x)<84)
    label.y=Math.max(label.y,m.y+34*scale+9)
   for(const a of lands)if(Math.abs(x-a.x)<a.r+63&&label.y>a.y-a.top-10&&label.y<a.y+a.bottom+10)
    label.y=Math.min(label.y+28,a.y+a.bottom+13)
   legend(c,row.lead?row.ship.name:row.title,x,label.y,'#fff6ce',15)
  }
  if(mark){
   const {x,y}=project(v,mark)
   for(const side of [-1,1])line(c,[[x+side*9,y-9],[x-side*9,y+9]],gold,3)
  }
  for(const report of reports){
   const {x,y}=project(v,report)
   if(!inside(v,x,y,62))continue
   // Offset the pennant from the action to leave the hulls selectable.
   const mx=x+13,my=y-34,picked=dispatch===report
   line(c,[[x,y],[mx,my]],ink,4);line(c,[[x,y],[mx,my]],gold,1.7)
   disk(c,mx,my,picked?21:18,report.home?'#104c5a':'#862d22',ink,5)
   disk(c,mx,my,picked?21:18,null,picked?'#fff5a9':gold,picked?3:1.6)
   c.save();c.translate(mx,my);c.scale(.75,.75);insignia(c,0,0,!report.home);c.restore()
   if(report.size){
    disk(c,mx+15,my+13,11,ink,gold,1)
    legend(c,report.size,mx+15,my+13,'#fff5b9',12)
   }
   if(picked||!world&&k>.36)legend(c,report.name,mx,my-33,'#ffecb2',14)
   marks.push({x:mx,y:my,report})
  }
  const small=v.width<640||v.height<435
  if(v.height>320)rose(c,small?53:82,v.height-(small?60:88),small?.52:.88)
  if(v.height>250)scale(c,v)
 }
 function islandAt(x,y){
  let nearest,delta=Infinity,label
  for(let i=lands.length-1;i>=0;i--){
   const a=lands[i]
   const d=Math.hypot(x-a.x,y-a.y)
   if(d<a.r&&d<delta){nearest=a;delta=d}
   if(Math.abs(x-a.x)<a.radius&&Math.abs(y-a.y-a.dy)<18)label=a
  }
  return nearest||label
 }
 function pick(x,y,command=false){
  // A battle pennant or a guard ship often covers an island under siege.
  const port=command&&islandAt(x,y)
  if(port)return port
  let best,delta=Infinity
  for(const m of marks){
   const d=Math.hypot(x-m.x,y-m.y)
   if(m.report&&d<20)return m
   if(d<=(m.target?14:23)&&d<=delta){best=m;delta=d}
  }
  return best||islandAt(x,y)
 }
 return {render,pick,box:(a,b)=>inBox(marks,a,b),invalidate(){previous=''}}
}
