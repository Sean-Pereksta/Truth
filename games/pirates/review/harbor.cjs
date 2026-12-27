'use strict'
// Deterministic High snapshot, including shadow draws. Set PIRATES_ROOT
// to a second checkout to compare the same composition and shot sequence.
const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:960,height:540,seed:76543})
 const info=await page.evaluate(async()=>{
  const {g,w,c,ship}=game,f=ship(),p=g.ports[0]
  g.ships=[f]
  Object.assign(g,{t:15,engaged:true,weather:.32,day:.45,nextDispatch:9999})
  Object.assign(f,{x:p.x,z:p.z+p.r+223,a:0,sail:.45})
  Object.assign(c,{pitch:.38,yaw:.07,zoom:2.25,first:false,shake:0})
  Object.assign(g.graphics,{shadows:1,water:2,shipDetail:250,crewRange:235,animation:30,distance:960})
  document.getElementById('hud').hidden=true
  document.getElementById('toast').hidden=true
  reseed(4372)
  const e=(await mod('conflicts')).stageBattle(g,60,{x:f.x,z:f.z})
  const {simulate}=await mod('admiralty')
  const noop=()=>{},sound={play:noop}
  for(let i=0;i<124;i++){reseed(77453+i*7919);simulate(g,1/30,noop,sound)}
  w.size(1)
  for(let i=0;i<6;i++)draw(1/30)
  let rigs=0,bones=0
  stage.traverse(m=>{if(m.isSkinnedMesh)rigs++;if(m.isBone)bones++})
  const gl=gpu.getContext()
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
  return {renderer:rendererName,ships:e.count,shadows:gpu.shadowMap.enabled,rigs,bones,
   ...gpu.info.render,...gpu.info.memory}
 })
 console.log(info)
 assert.ok(info.shadows&&info.ships===60&&info.calls>0&&info.triangles>0)
 if(process.env.SNAPS)await page.screenshot({path:process.env.SNAPS+'-harbor.png'})
}).catch(e=>{console.error(e);process.exitCode=1})
