import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn} from './voyage.js'
import {simulate} from './admiralty.js'
import {fire} from './battle.js'
import {loads,refitGuns} from './batteries.js'
import {alarm,works,integrity,prizeColors,raiseColors,square} from './fort.js'
import {ground} from './islands.js'
import {hitCutter,shoreImpact,counterFire} from './coastal-fire.js'
import {archive,count,evacuate,joinBattle,relief,sendBoats,updateLandings} from './shore-war.js'
const quiet=()=>{}
function setup(){
 const g=newGame(),s=flagship(g),p=g.ports[2]
 g.ships=[s];g.emit=quiet
 Object.assign(s,{x:p.x,z:p.z+p.r+77})
 const step=n=>{for(let i=0;i<n;i++){g.t+=.1;updateLandings(g,.1)}}
 return {g,s,p,step}
}
test('Prize colors take four seconds and exchange flags at the foot of the mast',()=>{
 const f={opponent:{}}
 assert.equal(prizeColors(f,1,55),false)
 assert.equal(f.opponent.hoisted,undefined)
 assert.equal(prizeColors(f,1,55),false)
 assert.equal(f.opponent.lowerColors,1)
 assert.equal(f.opponent.hoisted,55)
 assert.equal(prizeColors(f,2,55),true)
 assert.equal(f.opponent.lowerColors,undefined)
})
test('Only purchased compatible gun positions fire heavy shot',()=>{
 const {g,s}=setup()
 g.ammo=4
 assert.ok(fire(g,s,1,null))
 refitGuns(g,s,1,1,0,3)
 assert.equal(g.gold,800)
 assert.deepEqual(loads(s),[0,1,2,4])
 assert.ok(fire(g,s,-1,null))
 assert.equal(fire(g,s,1,null),'')
 assert.equal(g.balls.length,1)
 refitGuns(g,s,1,1,1,3)
 assert.equal(Object.keys(s.artillery).length,1)
})
test('Attacked ports call their own nearby warships and release them on expiry',()=>{
 const {g,s,p}=setup()
 const v=spawn(g,7,s.x+500,s.z,p.faction)
 alarm(g,p,s.id,s.faction)
 assert.equal(relief(g,v,[p]).attacker,s)
 v.x+=500
 assert.equal(relief(g,v,[p]),undefined)
 v.x-=500;v.faction=2
 assert.equal(relief(g,v,[p]),undefined)
 v.faction=p.faction;g.t=34
 assert.equal(relief(g,v,g.ports.filter(x=>x.alarm?.until>g.t)),undefined)
 assert.equal(relief(g,v,[p]),undefined)
})
test('A raiding squadron can take a player island and keep sailing after the alarm clears',()=>{
 const g=newGame(),p=g.ports[10],f=flagship(g),messages=[]
 Object.assign(g,{t:200,engaged:true,ships:[f],emit:quiet,nextDispatch:9999})
 Object.assign(p,{owned:true,faction:0,color:f.color,fort:7})
 const raiders=[spawn(g,6,p.x,p.z+p.r+78,3),spawn(g,8,p.x+90,p.z+p.r+48,3)]
 for(const s of raiders)Object.assign(s,{raid:p.id,patrol:p.id,wave:3})
 const step=()=>simulate(g,1/30,message=>messages.push(message),{play:quiet})
 step()
 assert.ok(p.owned&&p.alarm&&p.occupation)
 // One captain clears the alarm during the same tick in which the next
 // captain checks the list of ports that called for help.
 for(let i=0;i<600&&p.owned;i++)step()
 assert.equal(p.owned,false)
 assert.equal(p.faction,3)
 assert.equal(p.fort,28)
 assert.equal(p.alarm,undefined)
 assert.equal(p.occupation,undefined)
 for(const s of raiders){
  assert.equal(s.guard,p.id)
  assert.equal(s.raid,undefined)
 }
 const captured=g.t
 for(let i=0;i<60;i++)step()
 assert.ok(g.t>captured+1.9)
 assert.equal(messages.filter(m=>m===p.name+' fell to raiders').length,1)
})
test('A breach collapses supported courses and opens only the struck column',()=>{
 const {g,s,p}=setup(),c=works(p)[1]
 assert.equal(ground(p,c.x,c.z),null)
 const b={x:p.x+c.x,z:p.z+c.z,y:4,power:3,ammo:4,source:s.id,faction:0}
 assert.ok(shoreImpact(g,p,b,quiet))
 assert.equal(integrity(p,c,c.rows-1),0)
 assert.ok(ground(p,c.x,c.z)>0)
 assert.equal(ground(p,c.x+2,c.z),null)
 const f=p.battle,u=f.units[0]
 assert.ok(shoreImpact(g,p,{...b,x:p.x+u.x,y:u.y+.8,z:p.z+u.z},quiet))
 assert.equal(u.hp,0)
 assert.equal(p.owned,false)
})
test('Capture needs ten consecutive seconds and a living attacker',()=>{
 const z=square({r:75}),f={zones:[z],hero:{...z,hp:1},units:[]}
 assert.equal(raiseColors(f,9.99),false)
 f.units.push({...z,hp:70,foe:true})
 assert.equal(raiseColors(f,.1),false)
 assert.equal(f.hold,0)
 f.units[0].hp=0
 assert.equal(raiseColors(f,9.9),false)
 assert.equal(raiseColors(f,.1),true)
})
test('Ships share one island target and outposts survive a save without a circular graph',()=>{
 const {g,s,p}=setup(),v=spawn(g,11,s.x+21,s.z)
 assert.equal(sendBoats(g,p,true,false,19),38)
 assert.equal(g.cuttings.length,6)
 assert.ok(g.cuttings.every(b=>b.goal===p.id&&count(b.team)<=8))
 assert.equal(v.crew,131)
 const save=JSON.parse(JSON.stringify({...g,ports:archive(g)}))
 assert.equal(joinBattle(save,save.ports[p.id]).units.length,p.battle.units.length)
})
test('Boat and pier landings actually walk to an undefended square before taking it',()=>{
 for(const dock of [false,true]){
  const {g,s,p,step}=setup()
  if(dock)g.dock=p.id
  assert.equal(sendBoats(g,p,false,dock,16),16)
  p.battle.units=[]
  step(80)
  assert.ok(!p.owned)
  step(440)
  assert.equal(p.owned,true)
  assert.equal(p.veterans.length,16)
  assert.equal(s.crew,84)
 }
})
test('Sinking ship transfers survivors only once, cannon losses do not reappear',()=>{
 const {g,s,step}=setup(),v=spawn(g,3,s.x+24,s.z)
 v.sinking=1;v.crew=15;v.musketeers=1;s.crew=80
 evacuate(g,v);evacuate(g,v)
 assert.equal(g.cuttings.length,2)
 assert.equal(count(v),0)
 const b=g.cuttings[1]
 assert.ok(hitCutter(g,{...b,ammo:4,power:1},quiet))
 step(100)
 assert.equal(count(s),88)
 assert.equal(g.cuttings.length,0)
})

test('Knocking out each gun platform stops the coastal response',()=>{
 const {g,s,p}=setup()
 assert.equal(counterFire(g,p,s),true)
 assert.equal(g.balls.at(-1).coastId,p.id)
 for(const c of works(p).filter(v=>v.gun)){
  shoreImpact(g,p,{x:p.x+c.x,z:p.z+c.z,y:4,power:3,ammo:4,source:s.id,faction:0},quiet)
 }
 p.battle.t=10
 assert.equal(counterFire(g,p,s),false)
})
