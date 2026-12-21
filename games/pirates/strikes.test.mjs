import assert from 'node:assert/strict'
import test from 'node:test'
import {newGame,flagship,spawn} from './voyage.js'
import {mastLocations} from './ship.js'
import {begin,fightTick,strike} from './brawl.js'

function duel(){
 const g=newGame(),host=spawn(g,14,0,0,3)
 const h={x:3,z:3,y:host.deck,a:0,hp:100}
 const f=begin(host,flagship(g),h)
 const enemy=f.units.find(u=>u.foe&&!u.marksman)
 const ally=f.units.find(u=>!u.foe)
 f.units=[enemy];f.foes=f.starting=1;f.allies=0
 Object.assign(enemy,{x:3,z:1.55,stun:99})
 return {f,h,enemy,ally}
}

test('Cutlass sweeps between frames, hits once, and cannot turn toward a missed target',()=>{
 const {f,h,enemy}=duel()
 assert.ok(strike(f,'slash'))
 fightTick(f,.15)
 assert.equal(enemy.hp,enemy.max)
 fightTick(f,.16)
 assert.equal(enemy.hp,enemy.max-21)
 fightTick(f,.2)
 assert.equal(enemy.hp,enemy.max-21)
 enemy.z=h.z+1.4
 assert.ok(strike(f,'slash'))
 assert.equal(h.a,0)
 fightTick(f,.4)
 assert.equal(enemy.hp,enemy.max-21)
})

test('A high target and a sailor who gets behind a swinging bot both escape the blade',()=>{
 const {f,h,enemy}=duel()
 enemy.y+=2
 strike(f,'slash');fightTick(f,.55)
 assert.equal(enemy.hp,enemy.max)
 Object.assign(enemy,{y:h.y,stun:0,next:0,variant:0})
 fightTick(f,.02)
 assert.ok(enemy.attack&&!enemy.attack.shot)
 h.z=enemy.z-1.3
 fightTick(f,.54)
 assert.equal(h.hp,100)
})

test('A mast blocks a slash and a pistol fired directly across it',()=>{
 for(const action of ['slash','shoot']){
  const {f,h,enemy}=duel()
  const z=mastLocations(f.host)[1]*f.host.length
  Object.assign(h,{x:-.8,z,a:-Math.PI/2})
  Object.assign(enemy,{x:.8,z})
  assert.ok(strike(f,action))
  fightTick(f,.38)
  assert.equal(enemy.hp,enemy.max)
 }
})

test('A pistol uses the first body on its committed ray and consumes its cooldown even on a miss',()=>{
 for(const mode of ['clear','sidestep','friendly']){
  const {f,h,enemy,ally}=duel()
  enemy.z=-7
  strike(f,'shoot')
  fightTick(f,.08)
  if(mode==='sidestep')enemy.x+=1.1
  if(mode==='friendly'){
   Object.assign(ally,{x:h.x,z:1,stun:99})
   f.units.push(ally)
  }
  fightTick(f,.18)
  assert.equal(ally.hp,ally.max)
  assert.equal(enemy.hp,enemy.max-(mode==='clear'?60:0))
  assert.ok(!strike(f,'shoot'))
 }
})

test('A musketeer has angular error and holds the sight while pulling the trigger',t=>{
 t.mock.method(Math,'random',()=>.75)
 const {f,h,enemy}=duel()
 Object.assign(enemy,{z:-9,marksman:true,musket:true,stun:0,ready:0})
 for(let i=0;i<60&&enemy.phase<.85;i++)fightTick(f,.02)
 assert.equal(enemy.action,'aim')
 const oldX=h.x
 h.x+=2
 const shots=[]
 for(let i=0;i<20;i++)fightTick(f,.02,(event,u,point)=>{
  if(event==='musket')shots.push(point)
 })
 assert.equal(shots.length,1)
 const error=Math.abs(shots[0].x-oldX)
 assert.ok(error>.1&&error<.6)
 assert.ok(Math.abs(shots[0].x-h.x)>1)
 assert.equal(h.hp,100)
})
