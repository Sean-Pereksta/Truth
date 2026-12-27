import {project} from './flotillas.js'
import {gold,ink,line} from './engraving.js'

const colors=['#fff6dd','#fff6dd','#b6fff1','#ffb187',gold]

// Lay out names in viewport space independently of the cached ocean.
// Maintain clickable bounds even when a name moves below its port.
export function chartLabels(c,g,v,lands,selected,hulls=[]){
 const {width,height,k}=v,small=width<640||height<435
 const occupied=lands.map(a=>({x:a.x,r:a.r+4,top:a.y-a.top,bottom:a.y+a.bottom}))
 occupied.push(...hulls)
 if(height>320)occupied.push({x:0,r:small?94:149,top:height-(small?100:154),bottom:height})
 if(height>250)occupied.push({x:width,r:small?110:155,top:50,bottom:99})
 if(width>960&&height>430)occupied.push({x:width/2,r:280,top:height-46,bottom:height})
 function free(x,y,r,h){
  if(x-r<4||x+r>width-4||y-h<56||y+h>height-5)return false
  return !occupied.some(b=>Math.abs(x-b.x)<r+b.r&&y-h<b.bottom&&y+h>b.top)
 }
 c.save()
 c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
 function name(text,x,y,r,color,ornament){
  occupied.push({x,r,top:y-18,bottom:y+18})
  c.strokeStyle='#00192fe6';c.lineWidth=3.5
  c.strokeText(text,x,y)
  c.fillStyle=color;c.fillText(text,x,y)
  if(ornament)for(const side of [-1,1]){
   const d=x+side*(r-15)
   line(c,[[d-3,y],[d,y-3],[d+3,y],[d,y+3]],ink,1,gold)
   line(c,[[d+side*4,y],[d+side*12,y]],gold,1)
  }
 }
 const rank=p=>p===selected?4:p.alarm?.until>g.t?3:p.owned?2:p.level>=4?1:0
 const order=lands.slice().sort((a,b)=>rank(b.p)-rank(a.p)||a.p.id-b.p.id)
 for(const a of order){
  a.radius=a.dy=0
  const {p,x,y}=a,priority=rank(p)
  if(priority<2&&(k<.16||k<.21&&!priority))continue
  const size=Math.min(21,Math.round(13+p.r*k*.07))+(p===selected?1:0)
  c.font='bold '+size+'px Georgia, serif'
  const r=Math.ceil(c.measureText(p.name).width*.5)+5
  const gap=Math.max(21,size+3)
  for(const dy of [-a.top-gap,a.bottom+gap]){
   if(!free(x,y+dy,r,18))continue
   a.dy=dy;a.radius=r
   name(p.name,x,y+dy,r,colors[priority])
   break
  }
 }
 const regions=g.regions||[]
 const middle=regions.reduce((sum,r)=>sum+r.z,0)/Math.max(1,regions.length)
 if(k<.16)for(const region of regions){
  const {x,y}=project(v,region),extent=region.r*k
  if(y+extent<0||y-extent>height)continue
  const size=Math.max(13,Math.min(23,Math.round(10+105*k)))
  c.font='italic bold '+size+'px Georgia, serif'
  const textRadius=Math.ceil(c.measureText(region.name).width/2)
  const ornament=extent>=textRadius+26
  const r=textRadius+(ornament?23:6)
  const tx=Math.max(r+5,Math.min(width-r-5,x))
  if(Math.abs(x-tx)>Math.max(22,r*.63))continue
  // Prefer open water outside the archipelago. Use the inner channel
  // when a group touches the top or bottom edge of the viewport.
  const side=region.z<middle?-1:1
  const outward=side*(extent+24)
  const edge=Math.max(72,Math.min(height-24,y+outward))-y
  for(const dy of [outward,edge,outward+side*14,outward+side*38,outward+side*72,-outward,0]){
   if(!free(tx,y+dy,r,size*.5+4))continue
   name(region.name,tx,y+dy,r,'#ffdfa0',ornament)
   break
  }
 }
 c.restore()
 return free
}
