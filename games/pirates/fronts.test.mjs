import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn,dist,active} from './voyage.js'
import {ground} from './islands.js'
import {landingSite,deploy} from './fronts.js'
import {joinBattle,updateLandings,archive,sendBoats} from './shore-war.js'
import {organize} from './drill.js'
import {stageBattle,tickConflicts,remoteShip} from './conflicts.js'
import {battleReports} from './battle-reports.js'
import {shareSea} from './local.js'
import {simulate} from './admiralty.js'
import {crouch,stanceStep,lowered,shotHeight,stability,headHeight} from './stance.js'
import {rayBody} from './firearms.js'
import {planPassage} from './passage.js'
const quiet=()=>{}
function scene(){
 const g=newGame(),f=flagship(g),p=g.ports[2]
 Object.assign(g,{ships:[f],t:15,engaged:true,emit:quiet,war:[3],nextDispatch:0,nextEncounter:1e7,nextCargo:1e7})
 Object.assign(p,{owned:false,faction:3})
 Object.assign(f,{x:p.x,z:p.z+p.r+109,a:0})
 return {g,f,p}
}
test('the center leaves the pier open and both flanks land on walkable ground in every port',()=>{
 for(const p of newGame().ports){
  p.estates={0:true,1:true,2:true,3:true}
  for(let i=0;i<14;i++)for(const wing of [-1,0,1]){
   const b=landingSite(p,wing,i)
   assert.notEqual(ground(p,b.x,b.z),null,p.name)
   if(wing)assert.ok(b.x*wing>p.r*.34,p.name)
   else assert.ok(Math.abs(b.x)>3&&Math.abs(b.x)<p.r*.31,p.name)
  }
 }
})
test('coordinated landings split across both beaches and inland, preserving companies on load',()=>{
 const {g,p,f}=scene()
 f.siegeCall=3
 for(const sign of [-1,1])spawn(g,12,p.x+91*sign,p.z+p.r+97).siegeCall=3
 assert.ok(sendBoats(g,p,true,false,38)>80)
 assert.deepEqual(new Set(g.cuttings.map(b=>b.wing)),new Set([0,1,-1]))
 for(let i=0;i<405;i++){g.t+=.05;updateLandings(g,.05)}
 const units=p.battle.units.filter(u=>!u.foe&&u.hp>0)
 assert.ok(units.length>30)
 for(const wing of [-1,1])assert.ok(units.some(u=>u.wing===wing&&u.x*wing>p.r*.23))
 const ports=JSON.parse(JSON.stringify(archive(g)))
 const restored=joinBattle(g,ports[p.id])
 assert.equal(restored.fronts.length,3)
 assert.deepEqual(restored.units.filter(u=>!u.foe).map(u=>u.wing),units.map(u=>u.wing))
 assert.equal(restored.zones.length,1)
})
test('taking out a landed officer interrupts nearby files and their sights, then they recover',()=>{
 const {g,p}=scene()
 p.level=5
 const f=joinBattle(g,p)
 deploy(f);organize(f)
 assert.equal(new Set(f.leaders.map(o=>o.wing)).size,3)
 const [officer]=f.leaders
 const [near,far]=f.units.filter(u=>!u.officer&&!u.drilled)
 Object.assign(near,{x:officer.x+2,z:officer.z,aimAt:f.hero,aimTime:.5})
 Object.assign(far,{x:officer.x+23,z:officer.z})
 officer.hp=0;f.t+=.3;organize(f)
 assert.equal(near.aimAt,null)
 assert.equal(near.aimTime,0)
 assert.ok(near.disrupted>f.t)
 assert.equal(far.disrupted,undefined)
 assert.equal(f.ordered,false)
 f.t+=4;organize(f)
 assert.ok(near.disrupted<f.t&&f.ordered)
})
test('stealth boats stay silent outside lookout range and sound the alarm at the beach',()=>{
 const {g,p,f}=scene()
 f.flankPort=p.id;f.landing={port:p.id,left:8,stealth:true}
 for(let i=0;i<60;i++){g.t+=.05;updateLandings(g,.05)}
 assert.equal(g.cuttings[0].stealth,true)
 assert.equal(p.alarm,undefined)
 for(let i=0;i<400&&!p.alarm;i++){g.t+=.05;updateLandings(g,.05)}
 assert.ok(p.alarm.until>g.t)
})
test('a badly outmatched detachment flees on a persisted course and remains boardable during pursuit',()=>{
 const {g,f}=scene()
 f.x=35000;f.z=800
 const e=stageBattle(g,18,{x:f.x,z:0})
 const wing=g.ships.filter(s=>s.faction===3)
 for(const s of wing.slice(4))s.hp=0
 tickConflicts(g,quiet)
 assert.equal(e.retreating,undefined)
 for(const s of wing.slice(0,2))s.hp=0
 g.t+=3;tickConflicts(g,quiet)
 assert.equal(e.retreating,3)
 assert.ok(battleReports(g)[0].sides.some(s=>s.includes('Withdrawing')))
 const ship=wing.find(active)
 assert.ok(ship.withdraw)
 const copy=JSON.parse(JSON.stringify(g))
 assert.deepEqual(copy.ships.find(s=>s.id===ship.id).withdraw,ship.withdraw)
 const start=dist(ship,ship.withdraw)
 for(let i=0;i<190;i++)simulate(g,1/30,quiet,{play:quiet})
 assert.ok(dist(ship,ship.withdraw)<start)
 g.target=ship.id;f.z=5000;e.ended=g.t;g.t+=61
 tickConflicts(g,quiet)
 assert.ok(g.ships.includes(ship))
})
test('aggregate fire stays out of both views and follows the scoped captain away from the flagship',()=>{
 const {g,f}=scene(),b=newGame()
 shareSea(g,b)
 const peer=flagship(b),s=spawn(g,5,f.x+2000,f.z,3)
 assert.equal(remoteShip(g,s,f),true)
 peer.x=s.x+80
 assert.equal(remoteShip(g,s,f),false)
 peer.x=f.x
 b.observer={x:s.x+510,z:s.z};b.scoutingScope=true
 assert.equal(remoteShip(g,s,f),false)
 b.scoutingScope=false
 assert.equal(remoteShip(g,s,f),true)
})
test('squadron routes share reef surveys without sharing mutable waypoints or ignoring a crippled keel',()=>{
 const {g,f,p}=scene()
 const rock=g.ports[1]
 Object.assign(rock,{x:31000,z:0,r:124})
 Object.assign(p,{x:31000,z:-810})
 Object.assign(f,{x:31000,z:700})
 const b=spawn(g,f.kind,f.x+3,f.z+54)
 const plan=planPassage(g,[f,b],p,'Invade')
 assert.ok(plan.paths[f.id].length>1)
 const shared=plan.paths[b.id].at(-1)
 assert.deepEqual(shared,plan.paths[f.id].at(-1))
 assert.notEqual(shared,plan.paths[f.id].at(-1))
 b.rig=0
 assert.ok(planPassage(g,[f,b],p,'Invade').error)
})
test('crouching moves the body and muzzle below chest-high cover, steadies aim and cancels on sprint or jump',()=>{
 const h={aiming:true},feet={x:0,y:0,z:0},a={x:-3,y:1.62,z:0},b={x:3,y:1.62,z:0}
 const hit=()=>rayBody(a,b,feet,.39,headHeight(h))
 assert.ok(hit()<1)
 assert.ok(crouch(h));stanceStep(h,.18,false)
 assert.equal(hit(),Infinity)
 assert.equal(lowered(h),.42)
 assert.ok(shotHeight(h)<1.1&&stability(h)<.8)
 h.move=1;assert.equal(stability(h),1)
 stanceStep(h,.2,true);assert.ok(hit()<1)
 h.air={};assert.equal(crouch(h),false)
})
