import {clamp} from './voyage.js'
import {project} from './flotillas.js'

// A single painting spans both rows of islands. Its frame is fixed in
// metres, independent of the viewport, the flagship and any saved pan.
const origin={x:-6700,z:-6000},span=17000
const paintings=new WeakMap()
let ripples

// At sailing scale the large currents span hundreds of pixels. Restore
// fine surface strokes without enlarging the painting or repeating its art.
function whitecaps(){
 if(ripples)return ripples
 const tile=document.createElement('canvas')
 const size=tile.width=tile.height=896
 const c=tile.getContext('2d')
 let seed=347
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
 c.lineCap='round'
 for(let i=0;i<480;i++){
  const x=rand()*size,y=rand()*size
  c.save();c.translate(x,y)
  c.rotate(-.32+.28*Math.sin(y*.016+x*.009))
  for(let j=0;j<7;j++){
   const a=(rand()-.5)*56,b=(rand()-.5)*21,w=rand()**2*23
   c.strokeStyle=j%3===0?'#0019366b':j===1?'#dcfffda6':'#65d9ee75'
   c.lineWidth=.55+rand()*.88
   c.beginPath();c.moveTo(a,b)
   c.quadraticCurveTo(a+w*.5,b-rand()*2.5,a+w,b)
   c.stroke()
  }
  c.restore()
 }
 return ripples=tile
}

function feather(image){
 if(paintings.has(image))return paintings.get(image)
 const art=document.createElement('canvas')
 const w=art.width=image.naturalWidth,h=art.height=image.naturalHeight
 const c=art.getContext('2d')
 c.drawImage(image,0,0)
 // The player can sail or pan far beyond the edge of the painted world.
 c.globalCompositeOperation='destination-in'
 for(const [x,y] of [[w,0],[0,h]]){
  const gradient=c.createLinearGradient(0,0,x,y)
  for(const q of [0,1]){
   gradient.addColorStop(q,'transparent')
   gradient.addColorStop(q?1-.062:.062,'#000')
  }
  c.fillStyle=gradient;c.fillRect(0,0,w,h)
 }
 paintings.set(image,art)
 return art
}

function repeat(c,v,tile,metres,alpha){
 const size=Math.max(320,metres*v.k)
 const left=(v.width/2-v.x*v.k)%size,top=(v.height/2-v.z*v.k)%size
 c.save();c.globalAlpha=alpha
 for(let x=left>0?left-size:left;x<v.width;x+=size)
  for(let y=top>0?top-size:top;y<v.height;y+=size)
   c.drawImage(tile,Math.round(x),Math.round(y),Math.round(x+size)-Math.round(x),Math.round(y+size)-Math.round(y))
 c.restore()
}

export function seaLayer(c,water,painting){
 return v=>{
  const {width,height,k}=v
  c.fillStyle='#06304d';c.fillRect(0,0,width,height)
  if(water.naturalWidth){
   // Resolve individual waves as we zoom in. Both scales are anchored
   // to the same world origin, so the water stays put under a moving fleet.
   const fine=clamp((k-.6)/1.15)
   if(fine<1)repeat(c,v,water,1480,.87)
   if(fine)repeat(c,v,water,330,fine)
  }
  if(painting.naturalWidth){
   const art=feather(painting),{x,y}=project(v,origin)
   const w=span*k,h=w*art.height/art.width
   if(x<width&&y<height&&x+w>0&&y+h>0){
    c.save()
    c.globalAlpha=.09+.91/(1+Math.pow(k/.5,2))
    c.drawImage(art,x,y,w,h)
    c.restore()
   }
  }
  if(k>.17&&k<1.5){
   repeat(c,v,whitecaps(),1440,Math.min(.63,(k-.17)*4,1.5-k))
  }
 }
}
