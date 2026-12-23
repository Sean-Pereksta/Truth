import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../stonefall/three.module.js'
import {flagship,fleet,spawn,enemy,newGame} from './voyage.js'
import {eligible} from './campaign.js'
import {refitGuns} from './batteries.js'
import {shareSea} from './local.js'
import {mappedPad,swapBinding} from './pads.js'
import {issue} from './command.js'
import {commands} from './controls.js'
import {safePassage} from './empire.js'
import {simulate,checkTravel} from './admiralty.js'
import {muster,sendParty,awardPrize,advanceParty,landedOnEnemy,standDown} from './boarding.js'
import {fightTick,musketHit} from './brawl.js'
import {deckGuns,gunLine,gunnerPost} from './mounts.js'
import {createOrdnance} from './ordnance.js'
import {renderOrdnance} from './gunview.js'
import {fire,fireMount} from './battle.js'
import {gunsOnSide} from './stations.js'
import {strategicVolley} from './conflicts.js'
const noop=()=>{},sound={play:noop}
function pair(){
 const a=newGame(),b=newGame(),f=flagship(a)
 a.ships=[f];a.emit=b.emit=noop
 shareSea(a,b)
 const k=flagship(b)
 Object.assign(f,{x:12000,z:12000})
 Object.assign(k,{x:12100,z:12000})
 return {a,b,f,k}
}
test('Local helms share the sea and treasury, keep separate fleets, and may join one faction',()=>{
 const {a,b,f,k}=pair()
 assert.equal(a.ships,b.ships)
 assert.ok(!eligible(k,a))
 assert.match(refitGuns(a,k,1,0,-1,1),/Incompatible/)
 assert.equal(a.ports[0],b.ports[0])
 assert.notEqual(a.league,b.league)
 assert.deepEqual(fleet(a),[f])
 assert.deepEqual(fleet(b),[k])
 b.gold-=200
 assert.equal(b.gold,a.gold)
 const foe=spawn(a,4,14000,12000,4)
 assert.ok(enemy(a,foe,k))
 assert.ok(!enemy(b,foe,f))
 issue(b,'join',4)
 issue(a,'join',4)
 assert.equal(a.league,b.league)
 assert.ok(!enemy(a,foe,k))
 const escort=spawn(b,3,12500,12000)
 assert.equal(fleet(a).length,1)
 assert.equal(fleet(b).length,2)
 issue(a,'flag',escort.id)
 assert.equal(flagship(a),f)
})
test('A trip advances one hull five steps while its partner and the world tick once',()=>{
 const {a,b,f,k}=pair()
 const course={x:f.x,z:f.z-1500,name:'Test anchorage'}
 a.course=course;a.fast=true
 b.course={...course,x:k.x}
 f.sail=k.sail=1;f.speed=k.speed=11
 simulate(a,.025,noop,sound)
 assert.equal(a.t,b.t)
 assert.equal(b.t,.025)
 assert.ok(Math.abs((12000-f.z)/(12000-k.z)-5)<.1)
 f.struckAt=a.t
 simulate(a,.025,noop,sound)
 assert.ok(!a.fast)
 assert.ok(b.course)
 const z=k.z
 a.dock=0;f.speed=0;a.course=null
 simulate(a,.025,noop,sound)
 assert.ok(k.z<z)
 assert.equal(f.speed,0)
})
test('Controller swaps are one-to-one and can swap sticks without changing the other pad',()=>{
 const layout={buttons:Array.from({length:16},(_,i)=>i),swap:true}
 const p={index:2,axes:[1,0,0,-1],buttons:layout.buttons.map(i=>({pressed:i===2}))}
 assert.ok(swapBinding(layout,7,2))
 assert.deepEqual(mappedPad(p,layout).axes,[0,-1,1,0])
 assert.equal(mappedPad(p,layout).buttons[7].pressed,true)
 assert.equal(p.buttons[7].pressed,false)
 assert.equal(layout.buttons[2],7)
 assert.equal(new Set(layout.buttons).size,16)
})
function battle(){
 const g=newGame(),s=flagship(g),b=g.ships[1]
 Object.assign(b,{a:0,x:(s.beam+b.beam)/2+2.3,z:0})
 const h={host:s,x:0,z:4,y:s.deck,a:0,hp:100,level:0,hero:true,stun:0,move:0}
 g.ships=[s,b];g.link=b.id;g.winched=0;g.side=1
 return {g,s,b,h}
}
test('An island trip ignores mere proximity, then hands back the helm as the first salvo leaves',()=>{
 const {g,s,b}=battle()
 g.link=null
 issue(g,'fast',1)
 assert.ok(g.fast&&safePassage(g))
 assert.equal(fire(g,b,-1,s),'')
 assert.ok(g.balls.length)
 assert.equal(s.struckAt,undefined)
 checkTravel(g,noop)
 assert.ok(!g.fast)
 assert.equal(g.course,null)
})
test('Send requires boots on the prize, keeps the captain aboard, and pays just once',()=>{
 const {g,s,b,h}=battle()
 b.crew=b.musketeers=b.assault=0
 assert.equal(commands({g,s,l:b}).map[5].label,'Send')
 assert.equal(commands({g,s,l:b,hero:{...h,musket:true}}).map[5].label,'Send')
 const f=muster(s,b,1)
 assert.ok(sendParty(f,h))
 assert.equal(fightTick(f,.03),'')
 assert.ok(!awardPrize(g,f))
 for(let i=0;i<600&&!f.result;i++){
  advanceParty(f,.03)
  fightTick(f,.03)
 }
 assert.equal(f.result,'win')
 const gold=g.gold
 assert.ok(awardPrize(g,f))
 assert.ok(!awardPrize(g,f))
 assert.equal(g.gold,gold+240)
 assert.equal(h.host,s)
 assert.equal(flagship(g),s)
 assert.equal(b.faction,0)
 standDown(f)
})
test('The sent party fights on its own and loses if no raiders survive',()=>{
 const {s,b,h}=battle()
 const f=muster(s,b,1)
 assert.ok(sendParty(f,h))
 const hp=()=>f.members.reduce((sum,u)=>sum+u.hp,0),initial=hp()
 for(let i=0;i<600&&hp()===initial;i++){
  advanceParty(f,.035);fightTick(f,.035)
 }
 assert.ok(hp()<initial)
 assert.equal(h.host,s)
 for(const u of f.members)if(!u.foe)u.hp=0
 assert.equal(fightTick(f,.01),'lose')
 standDown(f)
})
test('Landing damage reduction lasts three seconds and cannot be reset by crossing back',()=>{
 const {b,s,h}=battle(),f=muster(s,b,1),foe=f.members.find(u=>u.foe)
 sendParty(f,h);f.t=8
 h.host=b;landedOnEnemy(f,h)
 assert.equal(musketHit(f,foe,h,50),14)
 f.t=10.99
 assert.equal(musketHit(f,foe,h,50),14)
 f.t=11;landedOnEnemy(f,h)
 assert.equal(musketHit(f,foe,h,50),50)
 standDown(f)
})
test('A gun swivels through its original stern stop. A missing gunner prevents live and distant shots',()=>{
 const {g,s,b,h}=battle(),v=deckGuns(s)[0]
 const ord=createOrdnance(g,{},noop,noop)
 Object.assign(h,gunnerPost(v))
 assert.ok(ord.key(h,'f'))
 const initial=v.yaw
 for(let i=0;i<32;i++)ord.look(h,Math.PI/(32*.0047),0)
 assert.ok(Math.cos(initial-v.yaw)<-.999)
 ord.key(h,'f')
 const mount=deckGuns(b)[0]
 b.view=new Group()
 renderOrdnance(b.view,b,g.t,2)
 const operator=b.gunWatch.find(u=>u.mount===mount)
 assert.ok(operator)
 operator.actor.visible=false
 const {muzzle,dir}=gunLine(b,mount)
 fireMount(g,b,mount,muzzle,dir)
 assert.ok(!g.balls?.length)
 b.vacancies=Object.fromEntries(gunsOnSide(b,1).map(v=>[v.id,50]))
 const hp=s.hp
 assert.match(fire(g,b,1,s),/staffed/)
 strategicVolley(g,b,s,1)
 assert.equal(s.hp,hp)
})
