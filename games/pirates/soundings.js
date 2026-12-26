import {depthAt} from './depth.js'
import {coastPlate,district} from './coast-plate.js'
import {shore,townLots} from './islands.js'
import {works,integrity,mounted} from './fort.js'
import {beachPoint,headland,fireSector} from './headlands.js'
import {defenses,knownPort} from './flotillas.js'
import {disk,line,legend,colorsOf,pennant,mint,ink,gold} from './engraving.js'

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
   data[at]=48;data[at+1]=211;data[at+2]=188;data[at+3]=181
  }else{
   const q=Math.min(1,d/22),shallow=Math.max(0,1-d/5)
   data[at]=24-18*q+104*shallow;data[at+1]=232-108*q;data[at+2]=193-60*q
   data[at+3]=Math.max(0,210-2.4*d)
  }
 }
 c.putImageData(pixels,0,0)
 c.translate(dim/2,dim/2);c.scale(1/step,1/step)
 if(detail)for(const amount of [0,6,13,21,30,44,68,94,126]){
  const points=[]
  for(let i=0;i<=112;i++){
   const a=i*TAU/112,x=Math.sin(a),z=Math.cos(a)
   const r=p.r*(2-shore(p,p.r*x,p.r*z))+amount+Math.min(amount*.29,6)*Math.sin(a*9+p.id)
   points.push([x*r,z*r])
  }
  line(c,points,amount?amount<12?'#e9ffda7a':'#002c4d55':'#fffbdc',amount?.64:2.35)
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
// Indexed by permanent port ID. The two 4 x 4 sheets are arranged by biome.
// Red Bay gets the active crater, Pearl Cay the reef, Crossbones the skull.
const paintings=[
 0,1,22,19,16,17,12,30,13,23,0,1,
 18,28,3,2,30,16,18,3,19,17,2,0,
 20,5,4,21,12,0,16,31,4,21,20,13,5,
 7,6,22,6,23,7,1,23,22,29,26,6,
 9,8,24,25,8,24,9,7,25,13,8,24,
 27,11,10,27,26,11,23,10,0,27,10,26,
 29,12,13,28,1,12,21,29,6,13,28,12,
 14,30,15,31,18,14,3,14,30,31,10
]
const shelves=[]
function shelf(seed){
 if(shelves[seed])return shelves[seed]
 const art=document.createElement('canvas')
 art.width=256;art.height=192
 const c=art.getContext('2d')
 let index=seed+35
 const rand=()=>((index=Math.imul(index,1664525)+1013904223)>>>0)/4294967296
 // Broken bands of shoals and foam, worn away on the harbour side.
 const rim=[]
 for(let i=0;i<160;i++){
  const a=i*TAU/160,r=1+.12*Math.sin(3*a+seed)+.08*Math.sin(5*a-seed)+.047*Math.cos(13*a+seed)+rand()*.035
  rim.push([Math.cos(a)*r,Math.sin(a)*r])
 }
 c.translate(128,96)
 for(let j=0;j<11;j++){
  const bank=rim.map(([x,y])=>[x*(98-j*3+rand()*4),y*(73-j*2+rand()*3)])
  line(c,bank,null,0,j<4?'#02b3bb12':j<8?'#17cccc22':'#6be8c62d')
 }
 for(let i=0;i<290;i++){
  const k=Math.floor(rand()*rim.length),t=.68+rand()*.42
  const points=[]
  for(let j=0;j<2+rand()*4;j++){
   const [x,y]=rim[(k+j)%rim.length]
   points.push([x*t*91+rand()*2,y*t*64+rand()*2])
  }
  line(c,points,i%4?'#00677e42':'#dcffef96',.55+rand()*1.45)
 }
 return shelves[seed]=art
}

function island(c,p,sheet,ports,w,h){
 const choice=paintings[p.id]??0
 const n=choice%16
 if(!sheet.naturalWidth||choice>=16&&ports.naturalWidth)sheet=ports
 if(sheet.naturalWidth){
  const sw=sheet.naturalWidth/4,sh=sheet.naturalHeight/4
  c.save()
  if((p.id>>1)%2)c.scale(-1,1)
  c.drawImage(sheet,(n%4)*sw+2,Math.floor(n/4)*sh+2,sw-4,sh-4,-w/2,-h*.57,w,h)
  c.restore()
 }else{
  // Keep an island visible and selectable on slow or offline connections.
  disk(c,0,0,w*.36,'#72a54d','#ffe398',w*.06)
  disk(c,-w*.05,-w*.05,w*.18,'#2c7748')
 }
}

export function relief(c,g,p,x,y,k,sheet,ports,select){
 c.save();c.translate(x,y)
 const close=k>=1.35,world=k<.16,d=p.r*k
 const width=Math.max(10,Math.min(422*k,2.45*d+Math.min(16,k*163)))
 const h=width*(.78+.12*Math.sin(p.id*5.9)**2)
 if(k>.33){
  const {canvas,range}=soundingTile(p,close),r=range*k
  c.save()
  c.globalAlpha=close?1:Math.min(.56,(k-.33)*2)
  c.drawImage(canvas,-r,-r,2*r,2*r)
  c.restore()
 }
 const radius=close?d:Math.max(9,width*.49)
 if(close)detailed(c,g,p,k)
 else{
  c.drawImage(shelf(p.id%9),-width*.93,-h*.77,width*1.86,h*1.58)
  island(c,p,sheet,ports,width,h)
 }
 if(select||p.alarm?.until>g.t){
  c.setLineDash([3,5]);disk(c,0,0,radius+(world?4:10),null,p.alarm?.until>g.t?'#ff967a':gold,2);c.setLineDash([])
 }
 const flagSize=Math.min(1.16,Math.max(p.owned?.51:.32,width/105*.79))
 const flagY=close?-d*.41:-h*.24
 if(k>=.055||p.owned||select){
  pennant(c,close?d*.46:width*.22,flagY,colorsOf(p.color),flagSize)
 }else{
  disk(c,width*.3,-h*.32,1.9,colorsOf(p.color),'#fff6d4',.65)
 }
 c.restore()
 return {p,x,y,r:radius,top:close?d:Math.max(h*.57,flagSize*30-flagY),bottom:close?d:h*.45,dy:0,radius:0}
}
