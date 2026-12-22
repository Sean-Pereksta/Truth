// Stable column/course addresses keep damage independent of mesh detail.
const plans=new WeakMap()
export const square=p=>({x:0,z:p.r*.28+4,radius:4.4,name:'Government square',progress:0})
export function works(p){
 if(plans.has(p))return plans.get(p)
 const list=[],level=p.level||1
 function line(z,n,stone){
  for(let i=-n;i<=n;i++){
   if(Math.abs(i)<2)continue
   const turret=Math.abs(i)===n||Math.abs(i)===n-1
   const rows=turret?4+level:stone?3+(i%2===0?1:0):2
   const key=list.length
   list.push({x:i*2,z,stone,rows,key,gun:turret&&Math.abs(i)===n,base:3.45})
  }
 }
 line(p.r*.64,5+level,level>=2)
 if(level>=3)line(p.r*.42,5,true)
 plans.set(p,list)
 return list
}
export const integrity=(p,c,j)=>p.masonry?.[c.key+'/'+j]??100
export function wallAt(p,x,z,y){
 if(z<p.r*.42-1.3||z>p.r*.64+1.3)return
 for(const c of works(p)){
  if(Math.abs(c.x-x)>1.19||Math.abs(c.z-z)>1.12)continue
  const j=y==null?0:Math.max(0,Math.floor((y-c.base)/1.22))
  if(j<c.rows&&integrity(p,c,j)>0)return {c,j}
 }
}
export function breakWall(p,hit,b){
 const {c,j}=hit,m=p.masonry??={}
 const force=[19,5,1,14,48,37,6,36,58,1,13][b.ammo]??10
 const hp=Math.max(0,integrity(p,c,j)-force*b.power*(b.siege||b.breaker?2:1)*(c.stone?1:b.ammo===3?7:2.4))
 m[c.key+'/'+j]=hp
 p.wallRevision=(p.wallRevision||0)+1
 if(hp)return 0
 let falling=0
 for(let i=j+1;i<c.rows;i++){
  if(integrity(p,c,i)>0)falling++
  m[c.key+'/'+i]=0
 }
 if(c.gun)p.fort=Math.max(0,p.fort-20)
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
