'use strict'
// Follow a new game's real siege to its near battle line. Do not skip the
// opening patrol, relocate either fleet or force a dispatch to appear.
// Sample the renderer occasionally, while taking every simulation step.
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

function sail(frames){
 const {g,ship,input,before,ocean,after,paint}=game
 const step=1/30,f=ship(),event=window.report
 for(let n=0;n<frames&&g.course;n++){
  const {x,z}=f
  input(step)
  if(game.paused)throw Error('Paused during passage')
  before(step);ocean(step);after()
  if(n%9===0)paint(.3,performance.now())
  const d=Math.hypot(f.x-x,f.z-z)
  if(d>4||f!==ship()||f.sinking)throw Error('Lost the flagship or skipped movement')
  if(g.fast){
   if(f.underFireUntil>g.t||f.struckAt>g.t-8||f.fire||f.holes.some(h=>!h.patched))throw Error('Fast travel in danger')
   window.fastSailing=true
  }
 }
 const participants=g.ships.filter(b=>b.conflict===event.id&&b.faction&&v.active(b))
 return {
  time:+g.t.toFixed(1),range:Math.round(v.dist(f,event)),ships:participants.length,
  nearest:Math.round(Math.min(...participants.map(b=>v.dist(b,f)))),
  active:event.ended==null,following:g.course?.conflict,interrupted:g.pausedBattle?.key,
  fast:!!g.fast,accelerated:!!window.fastSailing,hull:f.hp,timber:g.wood
 }
}
browserTest(async({load})=>{
 const p=await load()
 const snap=async label=>{
  await p.evaluate(()=>{game.refresh();game.paint(.033,performance.now()+300)})
  if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-'+label+'.png'})
 }
 await p.keyboard.press('m')
 await p.locator('[data-map="battles"]').click()
 await p.locator('#chart-card [data-do="clock"]').click()
 await p.evaluate(()=>{
  for(let i=0;i<370;i++){
   game.input(1/30)
   if(game.paused)throw Error('Dispatch clock stopped')
   game.before(1/30);game.ocean(1/30);game.after()
  }
 })
 await p.locator('.sail-report').click()
 const first=await p.evaluate(()=>{
  const {g}=game
  const e=window.report=g.conflicts.find(e=>e.id===g.course?.conflict)
  return {name:e.name,id:e.id,ships:e.count,distance:Math.round(v.dist(game.ship(),e)),time:g.t}
 })
 console.log('Selected',first)
 assert.equal(first.ships,36)
 const stop=await p.evaluate(sail,975)
 assert.equal(stop.interrupted,'e'+first.id)
 assert.ok(!stop.following&&!stop.fast)
 await snap('pause')
 const resume=p.locator('#controls [data-do="key:6"]')
 assert.match(await resume.innerText(),/Resume/)
 // Use the game's ordinary crew assignments and battery commands. The
 // ship must survive the voyage with only the starting complement.
 await p.evaluate(()=>{
  game.action('duty:damage')
  game.action('fireOrder:starboard:auto')
  game.action('fireOrder:port:auto')
  game.show('')
 })
 await p.keyboard.press('2')
 await p.keyboard.press('6')
 assert.deepEqual(await p.evaluate(()=>[game.g.course?.conflict,game.g.course?.resuming,game.g.fast]),[first.id,true,false])
 await snap('resume')
 let interruptions=1,arrival
 for(let n=0;n<14;n++){
  const r=await p.evaluate(sail,900)
  assert.ok(r.active&&r.ships>1)
  if(r.following){assert.equal(r.following,first.id);continue}
  if(!r.interrupted){arrival=r;break}
  assert.equal(r.interrupted,'e'+first.id)
  await p.evaluate(()=>game.refresh())
  await resume.click()
  interruptions++
  assert.equal(await p.evaluate(()=>game.g.course?.conflict),first.id)
 }
 console.log('At the fleet',arrival,'interruptions',interruptions)
 assert.ok(arrival?.accelerated&&!arrival.fast&&arrival.hull>0)
 assert.ok(arrival.nearest<350||arrival.range<195)
 await snap('approach')
 await p.close()
}).catch(e=>{console.error(e);process.exitCode=1})
