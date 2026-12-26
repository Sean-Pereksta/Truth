import assert from 'node:assert/strict'
import test from 'node:test'
import {newGame} from './voyage.js'
import {fitBounds,project,worldBounds} from './flotillas.js'
import {plot} from './atlas-plot.js'

// Exercise the map renderer and its hit list without a browser or a GPU.
const images=new Map(),draws=[]
const noop=()=>{},gradient=()=>({addColorStop:noop})
function canvas(){
 const ctx=new Proxy({
  createLinearGradient:gradient,createRadialGradient:gradient,
  measureText:value=>({width:String(value).length*8}),
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  drawImage(source,...args){draws.push({source,args})}
 },{get:(o,k)=>o[k]??noop})
 return {width:300,height:150,getContext:()=>ctx}
}
globalThis.document={createElement:canvas}
globalThis.devicePixelRatio=1
globalThis.Image=class{
 naturalWidth=0
 naturalHeight=0
 set src(s){this.name=s;images.set(s,this)}
 get src(){return this.name}
 addEventListener(){}
}
function ready(){
 for(const [name,img] of images){
  const ocean=name==='atlas-sea.webp'
  img.naturalWidth=ocean?1672:1254
  img.naturalHeight=ocean?941:1254
 }
}
const paint=(chart,g,v)=>{
 draws.length=0
 chart.render(g,v,[],new Set())
 return draws.filter(d=>d.source.width===1672)
}
const hits=(chart,g,v)=>{
 for(const p of g.ports){
  const {x,y}=project(v,p)
  assert.equal(chart.pick(x,y,true)?.p?.id,p.id,p.name)
 }
}

test('World art loads over the fallback with all 96 ports at their actual chart positions',()=>{
 const g=newGame(),v={width:1440,height:905,min:.012}
 fitBounds(v,worldBounds(g))
 const chart=plot(canvas(),noop)
 assert.equal(paint(chart,g,v).length,0)
 hits(chart,g,v)
 ready()
 const [ocean]=paint(chart,g,v)
 assert.ok(ocean)
 assert.equal(draws.filter(d=>d.source.name?.match(/atlas-(isles|ports)/)).length,g.ports.length)
 hits(chart,g,v)
 const [left,top,w,h]=ocean.args
 // The same painting follows world metres, even after a recenter and zoom.
 v.k*=2;v.x+=90
 const [zoom]=paint(chart,g,v)
 assert.ok(Math.abs(zoom.args[2]-w*2)<.001)
 assert.ok(Math.abs(zoom.args[3]-h*2)<.001)
 assert.ok(zoom.args[0]<left&&zoom.args[1]<top)
})

test('Overlapping hit areas on narrow screens select the nearest port at both pixel densities',()=>{
 const v={width:375,height:675,min:.012},g=newGame(),screen=canvas()
 const chart=plot(screen,noop)
 ready()
 fitBounds(v,worldBounds(g))
 for(const ratio of [1,2]){
  globalThis.devicePixelRatio=ratio
  paint(chart,g,v)
  assert.equal(screen.width,v.width*ratio)
  hits(chart,g,v)
 }
 globalThis.devicePixelRatio=1
})

test('Panning reuses the painting and reprojects targets until the margin is exhausted',()=>{
 const v={width:1200,height:725,min:.012},g=newGame()
 const chart=plot(canvas(),noop)
 ready()
 fitBounds(v,worldBounds(g))
 assert.equal(paint(chart,g,v).length,1)
 v.x+=29/v.k;v.z+=14/v.k
 assert.equal(paint(chart,g,v).length,0)
 hits(chart,g,v)
 v.x+=210/v.k
 assert.equal(paint(chart,g,v).length,1)
 const p=g.ports[12]
 p.owned=true
 assert.equal(paint(chart,g,v).length,1)
 const {x,y}=project(v,p)
 assert.equal(chart.pick(x,y,true).p,p)
})
