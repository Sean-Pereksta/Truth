'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')
// Move the camera in and out of the same encounter. Identical formations,
// no casualties: the only changes here should be in render ownership.
browserTest(async({load})=>{
 const p=await load()
 const dev=await p.context().newCDPSession(p)
 await p.evaluate(async()=>{
  const {g,ship,paint,c}=game,s=ship()
  const {stageBattle}=await mod('conflicts')
  const {watchTargets}=await mod('crew')
  Object.assign(c,{yaw:-.2,pitch:.28,zoom:1.22})
  Object.assign(s,{x:2000,z:0,speed:0,sail:0})
  const action=stageBattle(g,60,{x:2000,z:-60})
  const fleet=g.ships.filter(s=>action.ships.includes(s.id))
  window.tour=async near=>{
   Object.assign(s,near?{x:2000,z:0}:{x:-5200,z:2800})
   for(let i=0;i<4;i++){g.t+=.11;paint(.11,performance.now())}
   await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
   return {near,shown:fleet.filter(s=>s.view).length,targets:fleet.reduce((n,s)=>n+watchTargets(s).length,0),
    stations:fleet.filter(s=>s.gunWatch).length,scene:stage.children.length,...gpu.info.memory}
  }
 })
 const readings=[]
 for(let i=0;i<+(process.env.TOURS||3);i++)for(const near of [true,false]){
  const counts=await p.evaluate(near=>tour(near),near)
  await dev.send('HeapProfiler.collectGarbage')
  const heap=await dev.send('Runtime.getHeapUsage')
  const mb=x=>Math.round(x/1048576)
  const row={...counts,jsMB:mb(heap.usedSize),buffersMB:mb(heap.backingStorageSize)}
  console.log(JSON.stringify(row))
  if(!near)readings.push(row)
  else assert.ok(counts.shown===60&&counts.targets>0)
 }
 for(const r of readings){
  assert.equal(r.shown,0)
  assert.equal(r.targets,0,'offscreen actors retired')
  assert.equal(r.stations,0,'gun meshes released')
  assert.equal(r.scene,readings[0].scene)
  assert.ok(r.geometries<=readings[0].geometries+1)
  assert.ok(r.textures<=readings[0].textures+1)
 }
}).catch(e=>{console.error(e);process.exitCode=1})
