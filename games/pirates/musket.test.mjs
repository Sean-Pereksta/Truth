import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn} from './voyage.js'
import {begin,fightTick,musketHit} from './brawl.js'

function skirmish(){
  const g=newGame(),flag=flagship(g),host=spawn(g,14,0,0,3)
  flag.order='Board'
  const hero={x:3,z:-13,y:host.deck,a:0,hp:100}
  return begin(host,flag,hero)
}
// Two isolated firing lanes with nobody rushing in from either side.
function firingLine(){
  const f=skirmish()
  const red=f.units.find(u=>u.foe&&u.marksman)
  const blue=f.units.find(u=>!u.foe&&u.marksman)
  f.units=[red,blue];f.foes=f.allies=f.starting=1
  Object.assign(red,{x:3,z:6})
  Object.assign(blue,{x:3,z:-6})
  return {f,red,blue}
}

test('Both crews field muskets and swords',()=>{
  const f=skirmish()
  for(const foe of [true,false]){
    const squad=f.units.filter(u=>u.foe===foe&&!u.assault)
    const guns=squad.filter(u=>u.marksman)
    assert.ok(guns.length>0&&guns.length<squad.length)
    assert.ok(Math.abs(guns.length-squad.length/3)<1)
    assert.ok(guns.every(u=>u.musket&&u.action==='musket'))
  }
})

test('Both crews reload in about two seconds and take fresh aim before each shot',()=>{
  const {f,red,blue}=firingLine()
  const clips=new Map([[red,[]],[blue,[]]]),shots=new Map([[red,[]],[blue,[]]])
  const emit=(event,u,target)=>{
    if(event!=='musket')return
    const v=u.foe?blue:red
    const range=Math.hypot(v.x-u.x,v.z-u.z)
    assert.ok(Math.hypot(target.x-v.x,target.z-v.z)<=range*.044)
    assert.ok(Math.abs(target.y-v.y-1.18)<=range*.018)
    assert.ok(u.pitch>0)
    assert.equal(target.pitch,u.pitch)
    shots.get(u).push(f.t)
  }
  for(let i=0;i<160;i++){
    fightTick(f,.05,emit)
    for(const u of f.units){
      const poses=clips.get(u)
      if(poses.at(-1)?.action!==u.action)poses.push({action:u.action,t:f.t})
      assert.ok(u.phase>=0&&u.phase<=1)
    }
  }
  for(const u of f.units){
    const poses=clips.get(u)
    assert.deepEqual(poses.slice(0,6).map(p=>p.action),['musket','aim','fire','reload','aim','fire'])
    assert.ok(Math.abs(poses[4].t-poses[3].t-2.025)<.051)
    assert.ok(poses[5].t-poses[4].t>=.68)
    assert.equal(shots.get(u).length,3)
    assert.equal(u.hp,u.max,'a firing event must not also apply hitscan damage')
  }
})

test('A close threat interrupts aim and draws swords',()=>{
  const {f,red,blue}=firingLine()
  for(let i=0;i<14;i++)fightTick(f,.05)
  assert.equal(red.action,'aim')
  blue.z=red.z-1.35
  let shots=0
  for(let i=0;i<14;i++)fightTick(f,.05,e=>{if(e==='musket')shots++})
  assert.equal(shots,0)
  assert.ok(!red.musket&&!blue.musket)
  assert.equal(red.aimAt,null)
  assert.ok(f.units.some(u=>u.attack&&!u.attack.shot))
})

test('Projectile hits respect sides, health, crew casualties and duplicate impacts',()=>{
  const {f,red,blue}=firingLine()
  const defenders=f.opponent.crew,crew=f.flag.crew
  assert.equal(musketHit(f,blue,f.hero,105),0)
  assert.equal(musketHit(f,red,f.hero,57),57)
  assert.equal(f.hero.hp,43)
  assert.equal(musketHit(f,f.hero,red,150),red.max)
  assert.equal(musketHit(f,f.hero,red,150),0)
  assert.equal(f.foes,0)
  assert.equal(f.opponent.crew,defenders-1)
  // An already airborne shot can still land after its shooter dies.
  assert.equal(musketHit(f,red,blue,150),blue.max)
  assert.equal(f.allies,0)
  assert.equal(f.flag.crew,crew-1)
  assert.equal(fightTick(f,.05),'win')
})

test('The player weapon controller retains the musket pose and facing',()=>{
  const {f,red}=firingLine()
  const pose={action:'reload',phase:.65,a:1.5,musket:true}
  Object.assign(f.hero,pose)
  musketHit(f,red,f.hero,9)
  fightTick(f,.05)
  for(const key of Object.keys(pose))assert.equal(f.hero[key],pose[key])
  f.hero.musket=false
  for(let i=0;i<6;i++)fightTick(f,.05)
  assert.equal(f.hero.action,'idle')
})
