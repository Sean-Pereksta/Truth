'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

// A shared oak finish must never let a hole, patch or split travel between hulls.
browserTest(async({load})=>{
 const p=await load()
 for(const detail of [1,2]){
  const report=await p.evaluate(async detail=>{
   const {makeShip,updateShip}=await mod('ship')
   const {breach}=await mod('hull-damage')
   const g={ships:[],ports:[],serial:0,t:5,war:[3],ammo:0}
   const first=v.spawn(g,10,-31,-50),second=v.spawn(g,10,100,-50)
   const a=makeShip(first,detail),b=makeShip(second,detail)
   const wall=(group,d=1)=>group.userData.masks.find(m=>m.side===d).m.material
   const material=wall(b)
   function pixels(group){
    const c=wall(group).alphaMap?.image
    if(!c)return 0
    const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let dark=0
    for(let i=1;i<rgba.length;i+=4)if(rgba[i]<128)dark++
    return dark
   }
   const shared=wall(a)===material&&wall(a,-1)===material&&material.userData.shared
   breach(first,6,1.77,1.1,.65,9)
   updateShip(a,first,6,.1)
   updateShip(b,second,6,.1)
   const privateSide=wall(a)!==material&&!wall(a).userData.shared&&wall(a,-1)===material
   const cut=pixels(a),other=pixels(b)
   breach(second,6,2.65,-8,.47,11)
   updateShip(b,second,7,.1)
   const next=pixels(b)
   first.holes.length=0
   updateShip(a,first,8,.1)
   const third=makeShip(v.spawn(g,10,800,-50),detail)
   return {detail,shared,privateSide,cut,other,next,patched:pixels(a),intact:pixels(b),
    separate:wall(a).alphaMap!==wall(b).alphaMap,unmarked:wall(third)===material&&!material.alphaMap}
  },detail)
  console.log(report)
  assert.ok(report.shared&&report.privateSide&&report.unmarked&&report.separate)
  assert.ok(report.cut>0&&report.next>0)
  assert.equal(report.other,0)
  assert.equal(report.patched,0)
  assert.equal(report.intact,report.next)
 }
}).catch(e=>{console.error(e);process.exitCode=1})
