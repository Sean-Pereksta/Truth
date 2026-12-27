// node island-bench.mjs
// Cost of streaming and rebuilding a port during a siege. Time the real
// game scene on the CPU, without measuring the renderer or a GPU driver.
import {newGame,flagship} from './voyage.js'
import {initPreferences} from './preferences.js'
import {works} from './fort.js'
import {buildingStep,startBuilding} from './development.js'
const quiet=()=>{}
let seed=71237
Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
// Load particle effects after seeding, as they cache the random source.
const {world}=await import('./ocean.js')
const gradient=()=>({addColorStop:quiet})
const ctx=new Proxy({
 createLinearGradient:gradient,createRadialGradient:gradient,
 measureText:()=>({width:123}),getImageData:(x,y,w,h)=>({data:new Uint8Array(w*h*4)})
},{get:(o,k)=>o[k]??quiet})
Object.assign(globalThis,{
 document:{createElement:()=>({getContext:()=>ctx}),getElementById:quiet},
 innerWidth:1600,innerHeight:900,devicePixelRatio:1
})
const renderer={shadowMap:{},setPixelRatio:quiet,setSize:quiet,
 render(scene){if(scene.matrixWorldAutoUpdate)scene.updateMatrixWorld()}}
const g=newGame(),f=flagship(g),p=g.ports[0]
g.ports=[p];g.ships=[f]
Object.assign(g,{t:15,engaged:true,gold:50000})
Object.assign(p,{owned:true,faction:0})
Object.assign(f,{x:p.x,z:p.z+p.r+95,a:0})
initPreferences(g)
const c={yaw:0,pitch:.28,zoom:1.31,walkRange:4.6,shake:0,first:false}
const w=world(null,g,renderer),stats={}
function draw(name){
 const start=performance.now()
 g.t+=1/30
 w.draw(1/30,c,[])
 if(name)(stats[name]??=[]).push(performance.now()-start)
}
for(let i=0;i<40;i++)draw()
const walls=works(p).filter(c=>c.stone)
for(let i=0;i<18;i++){
 for(let n=0;n<3;n++)draw('idle')
 // Same camera. Fire at different parts of the curtain wall.
 const column=walls[i%walls.length]
 ;(p.masonry??={})[column.key+'/0']=40-i
 p.wallRevision=(p.wallRevision||0)+1
 draw('wall')
 p.yard=[{kind:4,duration:60,left:57-i%6*10}]
 draw('shipyard')
 if(i<12){
  if(i%3===0)startBuilding(g,p,Math.floor(i/3))
  else buildingStep(p,p.project.total*.37)
  draw('construction')
  if(i%3===2){buildingStep(p,80);draw()}
 }
}
for(let i=0;i<6;i++){
 // Surrender, repair and changes of allegiance are independent of masonry.
 p.fort=i%2?100:0
 draw('fort')
 p.color=i%2?0x922513:0x267148
 draw('capture')
}
for(let i=0;i<24;i++){
 // Typical boundary jitter while turning at the marked approach.
 f.z=p.z+365+(i%2?3:-3)
 draw('boundary')
}
// Approach a busy port, then cross the detail boundary at speed.
f.z=p.z+584
for(let i=0;i<12;i++)draw()
for(let i=1;i<=320;i++){
 f.z=p.z+584-(584-206)*i/320
 draw('approach')
}
console.log('event frames meanMs p95Ms worstMs')
for(const [label,list] of Object.entries(stats)){
 list.sort((a,b)=>a-b)
 const mean=list.reduce((a,b)=>a+b,0)/list.length
 console.log(label,list.length,mean.toFixed(3),list[Math.floor(list.length*.95)].toFixed(3),list.at(-1).toFixed(3))
}
