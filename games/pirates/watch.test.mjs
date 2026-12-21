import test from 'node:test'
import assert from 'node:assert/strict'
import {Group} from '../stonefall/three.module.js'
import {classes,spawn} from './voyage.js'
import {clearLine} from './traversal.js'
import {musketLimit,killGunner,relieveGunners} from './stations.js'
import {deckCrew,watchTargets,aimWatch,dropWatch,boardingWatch,returnWatch,loseWatch} from './crew.js'

function ship(kind=10){
 const s=spawn({serial:0,ships:[]},kind,0,0)
 s.musketeers=musketLimit(s)
 s.watchSide=1
 const group=new Group()
 const draw=(time,detail=2)=>deckCrew(group,s,time,.05,detail)
 const line=()=>watchTargets(s).filter(u=>u.specialist)
 draw(0)
 return {s,draw,line}
}

test('Every hull has a clear lane for each hired musketeer, in addition to the regular watch',()=>{
 for(let i=0;i<classes.length;i++){
  const {s,line}=ship(i)
  const hired=line()
  assert.equal(hired.length,musketLimit(s))
  assert.equal(new Set(hired.map(u=>u.z)).size,hired.length,s.name)
  assert.equal(watchTargets(s).filter(u=>!u.specialist&&u.musket).length,2)
  for(const u of hired){
   assert.ok(u.musket&&u.level===0&&u.y===s.deck&&u.x>0)
   assert.ok(clearLine(s,0,u,{x:-u.x,z:u.z}),classes[i].name)
  }
 }
})

test('The firing line changes rail while regular sailors pump, retaining individual reloads',()=>{
 const {s,draw,line}=ship()
 const [a,b]=line()
 assert.ok(aimWatch(s,a,'fire'))
 assert.ok(!aimWatch(s,a,'fire'))
 assert.ok(aimWatch(s,b,'aim'))
 assert.deepEqual(line().filter(u=>u.reloading).map(u=>u.index),[a.index])
 s.order='Pumps';s.watchSide=-1
 draw(.05)
 assert.ok(line()[0].x<a.x&&line()[0].x>0&&!line()[0].musket)
 for(let i=2;i<=110;i++)draw(i*.05)
 assert.equal(line()[0].actor,a.actor)
 assert.ok(line().every(u=>u.x<0&&u.musket&&!u.reloading))
 assert.ok(aimWatch(s,a,'fire'))
})

test('A specialist casualty stays gone and leaves neighbors and regular sailors intact',()=>{
 const {s,draw,line}=ship()
 const crew=s.crew,before=line(),victim=before[4]
 assert.ok(aimWatch(s,before[0],'fire'))
 assert.ok(dropWatch(s,victim))
 assert.ok(!dropWatch(s,victim))
 assert.equal(s.crew,crew)
 assert.equal(s.musketeers,before.length-1)
 draw(.1)
 assert.ok(line()[0].reloading)
 for(const u of line())assert.equal(u.actor,before.find(b=>b.index===u.index).actor)
 draw(30)
 assert.equal(line().length,before.length-1)
 s.musketeers++;draw(31)
 assert.equal(line().length,before.length)
 assert.ok(!dropWatch(s,victim))
})

test('A vacant gun has no visible cannoneer until a replacement arrives',()=>{
 const {s,draw}=ship()
 const u=watchTargets(s).find(t=>t.gun)
 assert.equal(u.level,u.gun.level)
 assert.equal(u.z,u.gun.z)
 assert.ok(killGunner(s,u.gun,0))
 assert.ok(dropWatch(s,u))
 const staffed=()=>watchTargets(s).some(t=>t.gun===u.gun)
 draw(.1);assert.ok(!staffed())
 relieveGunners(s,17);draw(17);assert.ok(!staffed())
 relieveGunners(s,19);draw(19);assert.ok(staffed())
})

test('Only the selected watch leaves its posts and stops shooting or repairing',()=>{
 const {s,draw,line}=ship(),before=boardingWatch(s)
 assert.deepEqual(boardingWatch({}),[])
 assert.equal(before.length,watchTargets(s).filter(u=>!u.specialist).length)
 const gunner=before.find(m=>m.gun),top=before[0]
 const oldTarget=watchTargets(s).find(u=>!u.specialist&&u.index===top.index)
 s.detached=new Set([top.id,gunner.id])
 assert.ok(!aimWatch(s,oldTarget,'fire')&&!dropWatch(s,oldTarget))
 assert.equal(watchTargets(s).length,before.length-2+line().length)
 s.order='Board';draw(.1)
 assert.ok(!oldTarget.actor.visible)
 assert.deepEqual(boardingWatch(s),before)
 assert.ok(watchTargets(s).every(u=>u.specialist||!s.detached.has('watch:'+u.index)))
 assert.equal(line().length,s.musketeers)
 s.order='Repair'
 s.holes=[{x:3,y:s.deck-2.65,z:1,patched:false}]
 for(let i=1;i<=200;i++)draw(.1+.05*i)
 assert.deepEqual(boardingWatch(s).find(m=>m.id===gunner.id),gunner)
 assert.equal(s.holes[0].workers,2)
})

test('A returned survivor starts where handed back, a casualty stays absent until a reserve climbs up',()=>{
 const {s,draw}=ship()
 const [a,b,c]=boardingWatch(s)
 s.detached=new Set([a.id,b.id,c.id]);draw(.1)
 s.crew--;const remaining=s.crew
 draw(26)
 assert.equal(boardingWatch(s).filter(u=>s.detached.has(u.id)).length,3)
 assert.ok(loseWatch(s,a));assert.ok(!loseWatch(s,a))
 assert.ok(!returnWatch(s,a))
 assert.ok(returnWatch(s,{...b,x:1,z:1}))
 assert.ok(returnWatch(s,{...c,below:true}))
 s.detached.clear();draw(26.1)
 const member=v=>boardingWatch(s).find(u=>u.id===v.id)
 assert.equal(member(a),undefined)
 assert.ok(Math.hypot(member(b).x-1,member(b).z-1)<.2)
 assert.equal(member(c).level,1)
 draw(48.1)
 assert.equal(member(a).level,1)
 assert.equal(member(a).y,s.deck-2.65)
 for(let i=1;i<=200;i++)draw(48.1+i*.05)
 assert.equal(member(a).level,0)
 assert.equal(s.crew,remaining)
})

test('A cutter with no spare hands cannot repopulate its deck by waiting',()=>{
 const {s,draw}=ship(0)
 const victim=watchTargets(s).find(u=>!u.specialist&&u.musket)
 assert.ok(dropWatch(s,victim))
 s.crew--
 const replacements=()=>watchTargets(s).filter(u=>u.index===victim.index)
 draw(60)
 assert.equal(replacements().length,0)
 assert.equal(boardingWatch(s).length,s.crew)
 s.crew++;draw(61)
 assert.equal(replacements()[0].level,1)
})
