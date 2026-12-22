// Stable column/course addresses keep damage independent of mesh detail.
// Plans and their row index are immutable and never enter voyage JSON.
const plans=new WeakMap()
export const square=p=>({x:0,z:p.r*.28+4,radius:4.4,name:'Government square',progress:0})
export const course=1.22
export function works(p){
 const level=p.level||1
 const old=plans.get(p)
 if(old?.level===level&&old.radius===p.r)return old.list
 const list=[],lines=[]
 function line(z,n,stone,keep=false){
  const row=new Map()
  for(let i=-n;i<=n;i++){
   if(Math.abs(i)<(keep?1:2))continue
   const turret=Math.abs(i)>=n-1
   const rows=keep?(turret?5+level:4+Math.ceil(level*.5)):turret?4+level:stone?3+(i%2===0?1:0):2
   const key=list.length
   const c={x:i*2,z,stone,rows,key,gun:turret&&Math.abs(i)===n,base:3.45,turret,keep}
   list.push(c);row.set(i,c)
  }
  lines.push({z,row})
 }
 line(p.r*.64,5+level,level>=2)
 if(level>=3)line(p.r*.42,5,true)
 line(p.r*.28-2.4,5,true,true)
 plans.set(p,{level,radius:p.r,list,lines})
 return list
}
export const integrity=(p,c,j)=>p.masonry?.[c.key+'/'+j]??100
export const durability=(p,c,j)=>!c.stone?(j?200:350):c.keep?900:!j?850:c.turret?780:650
export const mounted=(p,c)=>c.gun&&p.fort>0&&integrity(p,c,c.rows-1)>0
export function wallAt(p,x,z,y){
 if(Math.abs(x)>21.2||z<p.r*.28-3.75||z>p.r*.64+2.1)return
 works(p)
 const walking=y==null
 for(const {z:depth,row} of plans.get(p).lines){
  const dz=z-depth
  if(dz< -1.12||dz>2.05)continue
  const nearest=Math.round(x/2)
  for(let k=0;k<(walking?2:1);k++){
   const c=row.get(nearest+(k?Math.sign(x-nearest*2):0))
   if(!c)continue
   if(walking){
    if(Math.abs(c.x-x)>1.19||Math.abs(dz)>1.12)continue
    // A single low missing course cannot admit a standing soldier.
    for(let j=0;j<2;j++)if(integrity(p,c,j)>0)return {c,j}
    continue
   }
   const j=Math.floor((y-c.base)/course)
   if(j<0)continue
   if(j===c.rows&&Math.abs(x-c.x)<.7&&mounted(p,c))return {c,j:j-1,gun:true}
   if(Math.abs(dz)<=.88&&j<c.rows&&integrity(p,c,j)>0)return {c,j}
  }
 }
}
function changed(p){p.wallRevision=(p.wallRevision||0)+1}
// A shoulder arm can leave scars, but can never remove a load-bearing block.
export function chipWall(p,{c,j},power=1){
 const before=integrity(p,c,j)
 const damage=Math.min(Math.max(0,before-1),Math.max(0,power)*(c.stone?.7:1.8))
 if(damage){
  ;(p.masonry??={})[c.key+'/'+j]=before-damage
  if(before===100||Math.floor(before/10)!==Math.floor((before-damage)/10))changed(p)
 }
 return damage
}
// Port expansion widens the outer curtain, shifting old numeric keys.
// Transfer scars by geography and extend breaches through newly added courses.
export function expandWorks(p){
 const previous=works(p),damage=p.masonry
 p.level++
 const next=works(p)
 if(damage){
  const mapped={}
  for(const old of previous){
   const c=next.find(v=>v.x===old.x&&v.z===old.z)
   if(!c)continue
   for(let j=0;j<c.rows;j++){
    const hp=integrity(p,old,Math.min(j,old.rows-1))
    if(hp<100&&(j<old.rows||!hp))mapped[c.key+'/'+j]=hp
   }
  }
  p.masonry=mapped
 }
 changed(p)
}
function release(p,c,j,b,gun,fragment=0){
 const n=(c.key*73+j*37+fragment*113+(gun?1:0))%31
 const speed=Math.hypot(b.vx||0,b.vz||0)
 const dx=speed?(b.vx||0)/speed:0,dz=speed?(b.vz||0)/speed:-1
 const spill=fragment?3.7:1.05+n*.052
 const angle=n*2.4
 const size=fragment?.35+n*.008:1
 const y=c.base+(j+.5)*course
 ;(p.collapse??=[]).push({
  x:c.x+(fragment?.45*Math.sin(angle):0),y,z:c.z+(gun?.38:0),
  vx:dx*spill+Math.sin(angle)*(fragment?4:1.12),vy:fragment?2.6+n*.08:.17,
  vz:dz*spill+Math.cos(angle)*(fragment?4.3:1.2),size,gun,stone:c.stone,
  delay:fragment?0:.16+j*.035,spin:(n%2?1:-1)*(.84+n*.074),turn:0,
  source:b.source
 })
}
export function bringDown(p,lot,b){
 const damage=p.buildingDamage??={}
 const previous=damage[lot.key]||0
 const force=[130,26,5,100,313,236,42,240,380,6,92][b.ammo]??70
 const amount=Math.min(lot.hp-previous,force*b.power*(b.siege||b.breaker?2:1)*(lot.kind==='timber'&&b.ammo===3?4:1))
 const total=damage[lot.key]=previous+amount
 if(total>=lot.hp||previous<=lot.hp*.5&&total>lot.hp*.5)p.townRevision=(p.townRevision||0)+1
 if(total>=lot.hp){
  const tower=lot.kind==='beacon'
  const count=tower?18:9
  for(let i=0;i<count;i++){
   const q={key:lot.key*5+i,stone:tower||lot.kind!=='timber'&&i%3===0,
    x:lot.x+Math.sin(i*2.4)*lot.w*.36,z:lot.z+Math.cos(i*2.4)*lot.d*.36,base:lot.base}
   release(p,q,Math.floor(i*lot.h/(count*course)),b,false)
  }
 }
 return {amount,destroyed:total>=lot.hp}
}
// Compression carries directly upward. A dressed curtain course can bridge
// one missing stone between intact piers; a loaded gun tower cannot cantilever.
// Recompute only the struck row, bottom up, after an actual break.
export function breakWall(p,hit,b){
 const {c,j}=hit,m=p.masonry??={}
 const force=[19,5,1,14,48,37,6,36,58,1,13][b.ammo]??10
 const max=durability(p,c,j),before=integrity(p,c,j)
 const raw=force*6.5*b.power*(b.siege||b.breaker?2:1)*(!c.stone&&b.ammo===3?3.5:1)
 const hp=Math.max(0,before-raw*100/max)
 hit.damage=(before-hp)*max/100;hit.guns=0;hit.breaches=0
 if(!before)return 0
 m[c.key+'/'+j]=hp
 changed(p)
 if(hp)return 0
 const row=works(p).filter(v=>v.z===c.z)
 const openings=row.filter(v=>(v!==c||j>1)&&!integrity(p,v,0)&&!integrity(p,v,1)).length
 const guns=row.filter(v=>v.gun&&p.fort>0&&(v===c&&j===c.rows-1||integrity(p,v,v.rows-1)>0))
 let falling=0
 for(let i=1;i<=4;i++)release(p,c,j,b,false,i)
 const top=Math.max(...row.map(v=>v.rows))
 for(let h=1;h<top;h++){
  for(let i=0;i<row.length;i++){
   const v=row[i]
   if(h>=v.rows||!integrity(p,v,h)||integrity(p,v,h-1))continue
   const supports=q=>q&&Math.abs(q.x-v.x)===2&&h<q.rows&&integrity(p,q,h)>35&&integrity(p,q,h-1)>35
   if(v.stone&&!v.turret&&supports(row[i-1])&&supports(row[i+1]))continue
   hit.secondary=(hit.secondary||0)+integrity(p,v,h)*durability(p,v,h)/100
   m[v.key+'/'+h]=0;falling++
   release(p,v,h,b,false)
  }
 }
 for(const v of guns)if(!integrity(p,v,v.rows-1)){
  release(p,v,v.rows,b,true)
  p.fort=Math.max(0,p.fort-100/works(p).filter(w=>w.gun).length)
  hit.guns++
 }
 hit.breaches=row.filter(v=>!integrity(p,v,0)&&!integrity(p,v,1)).length-openings
 return falling
}
export function alarm(g,p,source,faction){
 if(faction===p.faction)return
 p.alarm={until:g.t+32,source,faction}
}
export function raiseColors(f,dt){
 const zone=f.zones[0]
 let present=false,contested=false
 for(const u of [f.hero,...f.units]){
  if(!(u.hp>0)||u.entering||Math.hypot(u.x-zone.x,u.z-zone.z)>zone.radius)continue
  if(u.foe)contested=true
  else present=true
 }
 f.contested=contested&&present
 f.hold=present&&!contested?Math.min(10,(f.hold||0)+dt):0
 zone.progress=f.hold/10
 return f.hold>=10-1e-7
}

export function prizeColors(f,dt,color){
 const b=f.opponent
 f.raising=Math.min(4,(f.raising||0)+dt)
 b.lowerColors=1-Math.abs(f.raising-2)/2
 if(f.raising>=2)b.hoisted=color
 if(f.raising<4)return false
 delete b.hoisted;delete b.lowerColors
 return true
}
