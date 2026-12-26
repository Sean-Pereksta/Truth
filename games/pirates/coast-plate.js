import {disk,line,ink} from './engraving.js'
import {floor,shore} from './terrain.js'
import {hasRedoubt,landmark} from './headlands.js'
import {developed} from './settlement.js'
const {abs,sin,cos,PI,min,max,hypot}=Math,TAU=2*PI
const plates=new Map()
const shade='#0625328a',salt='#fff5bb',brown='#523424'

// Keep a small cache of static relief art. Buildings, fort damage and
// intelligence are drawn separately. Surveying a port never repaints trees.
export function coastPlate(p){
 const key=[p.id,p.r,p.level,p.region].join()
 if(plates.has(key))return plates.get(key)
 const art=document.createElement('canvas'),r=p.r,extent=r*1.105
 art.width=art.height=804
 const c=art.getContext('2d'),scale=art.width/(2*extent)
 c.translate(402,402);c.scale(scale,scale);c.lineJoin='round';c.lineCap='round'
 let seed=p.id*707+5397
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 function coast(delta){
  const points=[]
  for(let i=0;i<=192;i++){
   const a=i*TAU/192,u=sin(a),v=cos(a),d=r*(2-shore(p,u*r,v*r))+delta
   points.push([u*d,v*d])
  }
  return points
 }
 line(c,coast(2.1),'#fff9baaa',.53)
 line(c,coast(0),'#fffbd0',1.4,'#edce84')
 line(c,coast(-1.3),'#895a3656',.39)
 line(c,coast(-5),'#995f3d',.66,p.id===6?'#cfca6e':'#96af52')
 // Distinct triangular facets use the same heights as the walking mesh.
 const step=r/17
 c.save();c.clip()
 function facet(a,b,d){
  const h=(a[2]+b[2]+d[2])/3
  const slope=(b[2]+d[2]-2*a[2])/step*Math.sign(b[0]-a[0])
  const rock=p.id===3&&h>r*.19||h>r*.31||abs(slope)>2.15
  const f=max(-.9,min(1,slope*.47))+(rand()-.5)*.13
  const l=rock?46+21*f:39+16*f
  const color=rock?'hsl('+(p.id===3?15:31)+' 19% '+l+'%)':'hsl('+(76+h*.25)+' 47% '+l+'%)'
  line(c,[a,b,d],color,.23,color)
 }
 for(let j=-18;j<18;j++)for(let i=-18;i<18;i++){
  const x=i*step,z=j*step
  if(hypot(x,z)>r*1.12)continue
  const a=[x,z,floor(p,x,z)],b=[x+step,z,floor(p,x+step,z)]
  const d=[x,z+step,floor(p,x,z+step)],e=[x+step,z+step,floor(p,x+step,z+step)]
  facet(a,b,d);facet(e,d,b)
  if(rand()<.65&&(a[2]>r*.12||abs(b[2]-a[2])>1.5)){
   for(let n=0;n<3;n++)line(c,[[x+n*.62,z],[x+step*.45+n*.62,z+step*.57]],'#322d297d',.29)
  }
 }
 // Sunlit contour hatching and palms around the clearings.
 const mark=landmark(p)
 for(let i=0;i<1260;i++){
  const a=rand()*TAU,d=r*Math.sqrt(rand()),x=sin(a)*d,z=cos(a)*d
  if(shore(p,x,z)>.90||z>0&&abs(x)<r*.64&&z<r*.75||z>0&&abs(x)<9||
    hasRedoubt(p)&&hypot(x-mark.x,z-mark.z)<16||
    p.id===3&&hypot(x+r*.136,z+r*.43)<r*.36)continue
  const h=floor(p,x,z),k=1.1+rand()*2.7
  if(h>r*.29||rand()>.8){
   line(c,[[x-k,z],[x,z-k*.68],[x+k*.8,z+.45*k]],'#4138247d',.41)
   continue
  }
  disk(c,x+k*.4,z+k*.55,k,shade)
  disk(c,x,z,k,'#3d731f','#2e441c',.39)
  disk(c,x-.14*k,z-.2*k,.79*k,rand()>.6?'#adbf37':'#76a636')
  line(c,[[x-k*.68,z],[x-k*.4,z-k*.5],[x+k*.23,z-k*.53]],'#ffe07eab',.52)
 }
 if(p.id===3)crater(c,r,rand)
 c.restore()
 if(hasRedoubt(p)){
  const {x,z}=mark
  c.fillStyle='#b6a16d';c.fillRect(x-12,z-5.5,24,11)
 }
 // Paving leads to the square, where the garrison is counted.
 const width=developed(p)?.44:.28
 line(c,[[0,r*.94],[0,r*.38]],brown,7)
 line(c,[[0,r*.94],[0,r*.38]],'#e6c77f',5.5)
 for(const t of [.27,.42,.53]){
  line(c,[[-r*width,r*t],[r*width,r*t]],'#745428',2.5)
  line(c,[[-r*width,r*t],[r*width,r*t]],'#e5cb91',1.85)
 }
 for(let i=0;i<48;i++){
  const x=(rand()-.5)*r*1.52,z=r*(.56+.35*rand())
  if(shore(p,x,z)>.913||abs(x)<6||floor(p,x,z)<1.5)continue
  c.save();c.translate(x,z)
  const q=.5+rand()*.74
  c.scale(q,q)
  for(let j=0;j<7;j++){
   c.rotate(.91)
   line(c,[[0,0],[-1.1,-2.3],[.13,-4.8],[.8,-2.45]],'#25431c',.51,j%3?'#789b21':'#becc42')
  }
  c.restore()
 }
 if(plates.size>=6)plates.delete(plates.keys().next().value)
 const value={art,extent}
 plates.set(key,value)
 return value
}
function crater(c,r,rand){
 c.save();c.translate(-r*.136,-r*.43)
 for(let j=0;j<68;j++){
  const a=j*TAU/68,d=(.2+.18*rand())*r
  line(c,[[sin(a)*r*.1,cos(a)*r*.1],[sin(a+.05)*r*.193,cos(a+.05)*r*.193],[sin(a+.03)*d,cos(a+.03)*d]],j%6===1?'#ed6c28':j%2?'#f8b69b91':'#312233a3',j%4?.5:1.06)
 }
 for(let j=0;j<5;j++){
  const vertices=[]
  for(let i=0;i<26;i++){
   const a=TAU*i/26,d=(.133-.022*j)*r*(.92+.18*rand())
   vertices.push([sin(a)*d,cos(a)*d*.88])
  }
  line(c,vertices,j>1?'#ffa034':ink,.64,['#613032','#291d26','#b42c1d','#f47520','#fff38e'][j])
 }
 c.restore()
}
export function district(c,p,lots){
 const r=p.r
 for(const b of lots){
  const {x,z,w,d}=b
  if((p.buildingDamage?.[b.key]||0)>=b.hp){
   line(c,[[x-w*.5,z-d*.39],[x+w*.16,z-d*.3],[x+w*.47,z+d*.48],[x-w*.4,z+d*.35]],'#61432b',.5,'#917561')
   continue
  }
  c.save();c.translate(x,z)
  if(b.kind==='beacon'||b.style==='tower'){
   disk(c,1,1,w*.56,shade);disk(c,0,0,w*.53,'#ffdfaa',ink,.61)
   disk(c,0,0,w*.38,'#b65a34',brown,.48);disk(c,-.52,-.45,w*.21,'#f6af4d')
   disk(c,0,0,.57,salt);c.restore();continue
  }
  const left=-w*.5,right=w*.5,top=-d*.5
  c.fillStyle=shade;c.fillRect(left+1,top+1,w,d)
  c.fillStyle='#fbe0a4';c.fillRect(left,top,w,d)
  c.fillStyle=b.style==='arcade'?'#236962':'#b74b30';c.fillRect(left,top,w,d-1)
  line(c,[[left,top],[right,top],[right-1,-.3],[left+1,-.3]],'#794021',.24,b.style==='arcade'?'#6fb9a8':'#ff9a54')
  c.strokeStyle=brown;c.lineWidth=.5;c.strokeRect(left,top,w,d)
  for(let x=left+1.5;x<right;x+=2)line(c,[[x,-top-1],[x,-top-.28]],ink,.7)
  c.restore()
 }
 const quay=(a,b)=>{
  line(c,[a,b],ink,5.4);line(c,[a,b],'#b57538',4.4);line(c,[a,b],'#dcb578',2)
  const m=hypot(b[0]-a[0],b[1]-a[1])
  for(let i=1;i<m;i+=3.7)for(const side of [-1,1]){
   const u=i/m,dx=b[0]-a[0],dz=b[1]-a[1]
   disk(c,a[0]+dx*u+side*2*dz/m,a[1]+dz*u-side*2*dx/m,.6,'#744121',ink,.35)
  }
 }
 quay([0,r*.91],[0,r+27])
 if(developed(p))quay([-min(20,r*.23),r+.6],[min(20,r*.23),r+.6])
}
