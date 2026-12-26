'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

// Fire from the real animated first-person muzzle into the same working
// aperture. Lock the scene to the aim frame during trigger travel so both
// quality presets see identical deck roll, powder charge, spread and lead.
async function sight(quality){
 const {g,c,w,ship,stepAboard,muskets,refresh}=game
 const {acquire,equip}=await mod('armory')
 const {changeGraphics}=await mod('preferences')
 const {gunStation,gunManned}=await mod('stations')
 const {Vector3}=await import('../stonefall/three.module.js')
 changeGraphics(g,'preset',quality)
 g.view.flash=g.view.bob=false
 w.size(quality==='Low'?.63:1)
 const s=ship(),b=v.spawn(g,10,2132,0,3)
 Object.assign(g,{t:13,day:.39,weather:.14,wind:.6,engaged:true,ships:[s,b]})
 Object.assign(s,{x:2000,z:0,a:0,sail:0,speed:0,watchSide:-1,soldierOrder:'hold'})
 Object.assign(b,{a:0,watchSide:1,soldierOrder:'hold',musketeers:0})
 const gun=gunStation(b,-1,1,4)
 const item=acquire(g,'osprey')
 stepAboard(s)
 equip(g,item.uid,2)
 const h=game.hero
 game.syncWeapon(g,h)
 Object.assign(h,{x:s.beam*.5-1.58,y:s.deck,z:gun.z,a:-Math.PI/2,draw:0,action:'aim',aiming:true,
  aimTime:1,scopeZoom:7,steady:1,breath:1,move:0,pitch:.02})
 Object.assign(c,{first:true,yaw:-Math.PI/2,pitch:.02})
 const draw=()=>w.draw(.06,c,[h])
 const point=()=>b.view.localToWorld(new Vector3(gun.portX,gun.portY+.354,gun.z+.263))
 const visible=()=>{
  const batch=b.view.getObjectByName('Gun room watch')
  if(!batch?.visible)return false
  for(let i=0;i<batch.count;i++){
   const a=batch.instanceMatrix.array,j=i*16+12
   if(Math.abs(a[j]-gun.x)+Math.abs(a[j+1]-gun.y)+Math.abs(a[j+2]-gun.z)<.001)return true
  }
  return false
 }
 draw()
 for(let i=0;i<11;i++){
  const a=point().sub(cam.position)
  c.yaw=Math.atan2(-a.x,-a.z);c.pitch=Math.atan2(-a.y,Math.hypot(a.x,a.z))
  h.sightAt=0
  muskets.prepare(h,null);muskets.pose(h,.05,true)
  draw()
  if(i<9)g.t+=.052
 }
 refresh()
 const before={role:h.sight,staffed:visible(),crew:b.crew,quality:g.graphics.preset,
  detail:b.view.userData.detail,aim:point().toArray(),muzzle:w.muzzleOf(h).toArray()}
 window.fireTest=()=>{
  reseed(37123)
  if(!muskets.trigger(h))throw Error('Trigger blocked')
  let airborne=0
  for(let i=0;i<52;i++){
   g.t+=.02
   muskets.prepare(h,null);muskets.pose(h,.02,true);muskets.update(.02)
   if(g.rounds.length)airborne++
  }
  draw()
  refresh()
  return {airborne,crew:b.crew,staffed:visible(),manned:gunManned(b,gun),lost:Object.keys(b.vacancies||{})}
 }
 return before
}
browserTest(async({load})=>{
 const results=[]
 for(const quality of ['Low','High']){
  const p=await load({width:1360,height:764})
  const before=await p.evaluate(sight,quality)
  if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-scope-'+quality+'.png'})
  const after=await p.evaluate(()=>window.fireTest())
  console.log(quality,before,after)
  assert.equal(before.quality,quality)
  assert.equal(before.detail,1)
  assert.match(before.role,/Gunner/)
  assert.ok(before.staffed&&!after.staffed&&!after.manned)
  assert.ok(after.airborne>4)
  assert.equal(before.crew-after.crew,1)
  assert.deepEqual(after.lost,['-1/1/4'])
  results.push({role:before.role,aim:before.aim,muzzle:before.muzzle,after})
  await p.close()
 }
 assert.deepEqual(results[0],results[1])
 console.log('Low and High agree on target, muzzle, flight, vacant gun and crew loss')
}).catch(e=>{console.error(e);process.exitCode=1})
