import {islandArt as illustration} from './ship-plate.js'
import {depthAt} from './depth.js'
import {coastPlate,district} from './coast-plate.js'
import {shore,townLots} from './islands.js'
import {works,integrity,mounted} from './fort.js'
import {beachPoint,headland,fireSector} from './headlands.js'
import {defenses,knownPort} from './flotillas.js'
import {disk,line,legend,colorsOf,pennant,ribbon,mint,ink,gold} from './engraving.js'

const TAU=2*Math.PI
const tileCache=new WeakMap()
// One small, unscaled relief per island. Detailed tiles are built only
// when inspected. The three colour channels encode depth, terrain and ink.
function soundingTile(p,detail){
 let pair=tileCache.get(p)
 if(!pair||pair.r!==p.r||pair.level!==p.level){pair={r:p.r,level:p.level};tileCache.set(p,pair)}
 const key=detail?'detail':'small'
 if(pair[key])return pair[key]
 const dim=detail?326:116,range=p.r+208,canvas=document.createElement('canvas')
 canvas.width=canvas.height=dim
 const c=canvas.getContext('2d'),pixels=c.createImageData(dim,dim),data=pixels.data
 const step=2*range/dim
 for(let j=0;j<dim;j++)for(let i=0;i<dim;i++){
  const x=(i-dim/2)*step,z=(j-dim/2)*step,at=4*(j*dim+i)
  const d=depthAt(p,p.x+x,p.z+z)
  if(d>91)continue
  const coast=Math.abs(x)+Math.abs(z)<1.65*p.r?shore(p,x,z):2
  if(coast<.91&&detail)continue
  if(coast<1){
   data[at]=255;data[at+1]=215;data[at+2]=133;data[at+3]=90
  }else{
   const q=Math.min(1,d/22),shallow=Math.max(0,1-d/5)
   data[at]=24-18*q+104*shallow;data[at+1]=232-108*q;data[at+2]=193-60*q
   data[at+3]=Math.max(0,216-2.44*d)
  }
 }
 c.putImageData(pixels,0,0)
 c.translate(dim/2,dim/2);c.scale(1/step,1/step)
 for(const amount of detail?[0,6,13,21,30,44,68,94,126]:[0,16,36,64,94]){
  const points=[]
  for(let i=0;i<=112;i++){
   const a=i*TAU/112,x=Math.sin(a),z=Math.cos(a)
   const r=p.r*(2-shore(p,p.r*x,p.r*z))+amount+Math.min(amount*.29,6)*Math.sin(a*9+p.id)
   points.push([x*r,z*r])
  }
  line(c,points,amount?amount<12?'#e9ffda7a':'#002c4d55':'#fffbdc',amount?(detail?.64:1.6):2.35)
 }
 return pair[key]={canvas,range}
}
function detailed(c,g,p,k){
 const known=knownPort(g,p),intel=known&&defenses(g,p)
 const r=p.r
 c.save();c.scale(k,k)
 const {art,extent}=coastPlate(p)
 c.drawImage(art,-extent,-extent,extent*2,extent*2)
 district(c,p,townLots(p))
 if(known){
  for(const w of works(p)){
   if(integrity(p,w,0)<=0)continue
   c.fillStyle='#442d26';c.fillRect(w.x-1.06,w.z-1.43,2.15,3.4)
   c.fillStyle=w.stone?'#fff0c2':'#bc874c';c.fillRect(w.x-1,w.z-1.13,1.93,2.3)
  }
  for(const w of intel.guns){
   const {angle,half,range}=fireSector(p,w)
   disk(c,w.x,w.z,2.65,'#d3613b',ink,.78)
   line(c,[[w.x,w.z],[w.x+4.85*Math.cos(angle),w.z+4.85*Math.sin(angle)]],ink,1.6)
   c.beginPath();c.moveTo(w.x,w.z)
   c.arc(w.x,w.z,range,angle-half,angle+half);c.closePath()
   c.fillStyle='#ff623c15';c.fill();c.strokeStyle='#ffb58499';c.lineWidth=1.1/k;c.setLineDash([4/k,4/k]);c.stroke();c.setLineDash([])
  }
  const b=beachPoint(p),u=headland(p).cross
  c.setLineDash([4/k,5/k]);line(c,[[u*(p.r+100),Math.sqrt(1-u*u)*(p.r+100)],[b.x,b.z],[b.x*.66,b.z*.53],[0,p.r*.28+4]],mint,2.2/k);c.setLineDash([])
  disk(c,b.x,b.z,5/k,mint,ink,1.5/k)
 }
 c.restore()
 if(known){
  const b=beachPoint(p)
  legend(c,headland(p).beach,b.x*k,b.z*k+18,mint,14)
  legend(c,intel.garrison+' defenders',0,p.r*.11*k-10,'#fff2cc',14)
 }else legend(c,'Unsurveyed',0,12,'#ffefd3',14)
 for(const [u,v] of [[-1.24,-.62],[1.33,.37],[.33,1.54],[-1.42,.35]]){
  const d=depthAt(p,p.x+u*r,p.z+v*r)
  legend(c,d.toFixed(1)+' m',u*r*k,v*r*k,'#d7fcf8',12)
 }
}
export function relief(c,g,p,x,y,k,sheet,select,showName){
 c.save();c.translate(x,y)
 const close=k>=1.35,world=k<.16
 const d=p.r*k
 if(!world){
  const {canvas,range}=soundingTile(p,close),r=range*k
  c.drawImage(canvas,-r,-r,2*r,2*r)
 }
 if(select||p.alarm?.until>g.t){
  c.setLineDash([3,5]);disk(c,0,0,d+13,null,p.alarm?.until>g.t?'#ff967a':gold,2);c.setLineDash([])
 }
 const width=Math.max(96,d*2.46),h=width*.88
 if(world){
  disk(c,0,0,Math.max(4,d+3),'#4cd5c59c',ink)
  disk(c,0,0,Math.max(3,d),colorsOf(p.color),p.owned?gold:'#ffe8b5',p.owned?2:1)
 }else if(close)detailed(c,g,p,k)
 else if(sheet.naturalWidth){
  const n=illustration(p),w=sheet.naturalWidth/3,s=sheet.naturalHeight/3
  c.drawImage(sheet,(n%3)*w+1,Math.floor(n/3)*s+1,w-2,s-2,-width/2,-h*.57,width,h)
 }
 if(!world)pennant(c,d*.46,close?-d*.41:-h*.25,colorsOf(p.color),Math.max(.66,Math.min(1.22,width/192)))
 const size=Math.max(14,Math.min(22,13+d/10)),dy=world?-18:close?-d-19:-h*.59-17
 let radius=0
 if(showName){
  if(world)legend(c,p.name,0,dy,select?gold:'#fff8db',13)
  else radius=ribbon(c,0,dy,p.name,select,size)
 }
 c.restore()
 return {p,x,y,r:world?Math.max(9,d):close?d:width*.44,dy,radius}
}
