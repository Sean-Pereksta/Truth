// node battle-scene-bench.mjs [ships] [flagship Z]
// CPU only. Include the real scene, crew, volleys and naval simulation.
// Replace canvas painting, audio and WebGL. These timings are not FPS.
import {Frustum,Matrix4} from '../stonefall/three.module.js'
import {newGame,flagship} from './voyage.js'
import {simulate} from './admiralty.js'
import {stageBattle} from './conflicts.js'
import {createOrdnance} from './ordnance.js'
import {firearms} from './firearms.js'
import {initPreferences} from './preferences.js'
import {watchTargets} from './crew.js'

const quiet=()=>{},sound={play:quiet},dt=1/30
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

// Walk the visible scene and update skeletons that survive mesh culling.
// Count individual meshes, not GPU calls or shadow passes.
const frustum=new Frustum(),projection=new Matrix4()
let meshes,skinned,powder,batteries
const renderer={
 shadowMap:{},setPixelRatio:quiet,setSize:quiet,
 render(scene,camera){
  // drawFleet can already have updated the scene for the watch batch.
  if(scene.matrixWorldAutoUpdate)scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  meshes=skinned=powder=batteries=0
  scene.traverseVisible(v=>{
   if(!v.isMesh||!v.material.visible||v.frustumCulled&&!frustum.intersectsObject(v))return
   meshes++
   if(v.name==='Salt spray and gunpowder')powder+=v.geometry.instanceCount
   if(v.name==='Fleet battery')batteries+=v.count
   if(v.isSkinnedMesh){skinned++;v.skeleton.update()}
  })
 }
}
const g=newGame(),c={yaw:0,pitch:.21,zoom:1.31,walkRange:4.6,shake:0,first:false}
Object.assign(flagship(g),{x:2000,z:Number(process.argv[3]||0),a:0})
Object.assign(g,{t:15,engaged:true,nextDispatch:9999})
initPreferences(g)
const event=stageBattle(g,Number(process.argv[2]||60),{x:2000,z:0})
const w=world(null,g,renderer)
g.emit=w.burst
const arms=firearms(g,w,c,w.burst,quiet,quiet)
const guns=createOrdnance(g,c,w.burst,quiet)
const samples=[]
let peakBalls=0,peakTargets=0,firstMs=0,worstMs=0,firstRigs=0
for(let i=0;i<240;i++){
 // Drawing a new hull or skeleton also consumes random UUIDs. Start
 // each physics tick on the same stream when comparing renderers.
 seed=(71237+Math.imul(7919,i))>>>0
 const start=performance.now()
 arms.prepare(null,null)
 guns.update(null,dt,null)
 arms.update(dt)
 simulate(g,dt,quiet,sound)
 const draw=performance.now()
 w.draw(dt,c,[])
 const end=performance.now()
 if(!i){
  firstMs=+(end-start).toFixed(2)
  for(const s of g.ships)s.view?.traverse(m=>{if(m.isSkinnedMesh)firstRigs++})
 }
 if(i>=30)worstMs=Math.max(worstMs,end-start)
 if(i>=30)samples.push([end-start,draw-start,end-draw,meshes,skinned,powder,batteries])
 peakBalls=Math.max(peakBalls,g.balls?.length||0)
 peakTargets=Math.max(peakTargets,g.ships.reduce((n,s)=>n+watchTargets(s).length,0))
}
console.log({ships:event.count,crew:event.crew,peakBalls,peakTargets,frames:samples.length})
console.log({firstMs,firstRigs,worstMs:+worstMs.toFixed(3)})
const summary={}
for(const [i,name] of ['cpuMs','simulationMs','sceneMs','meshes','skinned','powder','batteries'].entries()){
 const x=samples.map(s=>s[i]).sort((a,b)=>a-b)
 const mean=x.reduce((a,b)=>a+b)/x.length
 summary[name]={mean:+mean.toFixed(3),p95:+x[Math.floor(x.length*.95)].toFixed(3)}
}
console.table(summary)
