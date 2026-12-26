import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {newGame,spawn,flagship,turn,damageControl} from './voyage.js'
import {watchTargets,deckCrew,dropWatch} from './crew.js'
import {firearms} from './firearms.js'
import {loseStation,unmannedHelm,relieveWatch,roleName} from './watch-bill.js'
import {assignHands,dutyCounts} from './duties.js'
import {commissionPrize} from './boarding.js'
import {gunManned,killGunner,relieveGunners} from './stations.js'

function scene(){
 const g=newGame(),s=flagship(g),b=spawn(g,10,53,0,3)
 Object.assign(g,{ships:[s,b],engaged:true,t:10})
 const root=new Group()
 for(const host of g.ships){
  const node=new Group()
  node.position.x=host.x;root.add(node)
  Object.defineProperty(host,'view',{value:node,configurable:true})
  host.musketOrder='Hold';host.musketeers=0
 }
 function draw(t){
  g.t=t
  deckCrew(b.view,b,t,.05,2)
  root.updateMatrixWorld()
 }
 draw(10)
 const who=k=>watchTargets(b).find(u=>u.post===k)
 const eye=new Vector3(4,s.deck+1.56,who('helm').z),at=eye.clone().setX(100)
 const muzzle=eye.clone().setX(5.1)
 const notes=[],quiet=()=>{}
 const w={aim:()=>({...eye,dir:at.clone().sub(eye).normalize()}),muzzleOf:()=>muzzle.clone()}
 const arms=firearms(g,w,{pitch:0,yaw:-Math.PI/2},quiet,quiet,msg=>notes.push(msg))
 const h={hero:true,hp:100,musket:true,x:eye.x,y:s.deck,z:eye.z,host:s,aiming:true}
 function step(count){
  for(let i=0;i<count;i++){
   draw(g.t+.05);arms.prepare(h,null);arms.pose(h,.05);arms.update(.05)
  }
 }
 return {g,b,s,h,arms,notes,draw,step,at,who}
}

test('Only a settled muzzle identifies a visible helmsman. A real shot delays the turn until the relief walks up',()=>{
 const {g,b,h,step,arms,notes,who}=scene()
 const crew=b.crew
 step(3);assert.equal(h.sight,'')
 step(9);assert.match(h.sight,/Helmsman/)
 assert.equal(arms.trigger(h),true)
 step(1);assert.equal(b.crew,crew)
 step(12)
 assert.equal(b.crew,crew-1)
 assert.match(notes.join(' '),/Helm unmanned/)
 assert.equal(who('helm'),undefined)
 assert.ok(unmannedHelm(b))
 const restored=JSON.parse(JSON.stringify(b))
 const steer=s=>{s.a=0;turn(s,1,1);return s.a}
 assert.equal(steer(restored),steer(b))
 const slow=steer(b)
 step(86)
 const relief=watchTargets(b).find(u=>u.index===2)
 assert.ok(relief&&!relief.post&&relief.y<b.deck)
 step(170)
 assert.ok(who('helm'))
 assert.ok(steer(b)>slow*1.9)
 relieveWatch(restored,g.t-5);relieveWatch(restored,g.t)
 assert.equal(steer(restored),steer(b))
 assert.equal(b.crew,crew-1)
})

test('Loss of an officer interrupts only that hull. A second officer cannot reset the cooldown',()=>{
 const {s,b,who}=scene()
 const officer=who('officer')
 assert.equal(roleName(officer),'Officer')
 assert.ok(dropWatch(b,officer,10))
 assert.ok(!dropWatch(b,officer,10))
 assert.equal(b.disruptedUntil,13.6)
 assert.equal(s.disruptedUntil,undefined)
 relieveWatch(b,16.5);relieveWatch(b,24)
 loseStation(b,officer,24)
 assert.equal(b.disruptedUntil,13.6)
 assert.ok(!unmannedHelm(b))
})

test('A struck pump hand cannot contribute until relieved. A deckhand does not disable steering or commands',()=>{
 const {b,draw}=scene()
 assignHands(b,'pumps',4)
 for(let i=0;i<400;i++)draw(11+i*.05)
 const pump=watchTargets(b).find(u=>u.duty==='pumps')
 assert.ok(dropWatch(b,pump));b.crew--
 assert.equal(dutyCounts(b).pumps,3)
 const saved=structuredClone(b)
 saved.flood=.5;damageControl(saved,.5,0,0)
 const one=saved.flood
 relieveWatch(saved,39);relieveWatch(saved,55)
 assert.equal(dutyCounts(saved).pumps,4)
 saved.flood=.5;damageControl(saved,.5,0,0)
 assert.ok(saved.flood<one)
 loseStation(saved,{index:5},60)
 assert.ok(!saved.disruptedUntil&&!unmannedHelm(saved)&&!saved.vacancies)
})

test('A vacant gun keeps its remaining reload, even across save, a casualty en route and a second relief',()=>{
 const {b,draw}=scene()
 const target=watchTargets(b).find(v=>v.gun),gun=target.gun
 const state={ready:14,damage:0}
 b.batteries={[gun.id]:state}
 assert.ok(killGunner(b,gun,10)&&dropWatch(b,target))
 draw(27.1)
 const helper=watchTargets(b).find(v=>v.relieving===gun.id)
 assert.ok(helper&&!helper.gun);assert.ok(!gunManned(b,gun))
 assert.ok(dropWatch(b,helper,27.1));b.crew--
 const load=JSON.parse(JSON.stringify(b))
 relieveGunners(load,29)
 assert.ok(!gunManned(load,gun))
 relieveGunners(load,46)
 assert.ok(gunManned(load,gun))
 assert.equal(load.batteries[gun.id].ready,50)
 relieveGunners(load,58)
 assert.equal(load.batteries[gun.id].ready,50)
})

test('A prize keeps its structural damage and releases the former watch',()=>{
 const {g,b,s,who}=scene()
 dropWatch(b,who('helm'))
 dropWatch(b,who('officer'))
 b.parts={wheel:.5};b.vacancies={'1/1/1':45}
 commissionPrize(g,b,s,[])
 assert.equal(b.parts.wheel,.5)
 assert.ok(!b.watchLost&&!b.vacancies&&!b.disruptedUntil)
})
