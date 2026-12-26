import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,spawn,dist,navigate,move} from './voyage.js'
import {simulate} from './admiralty.js'
import {avoidTraffic,collideShips,driftShip} from './collisions.js'

const quiet=()=>{},sound={play:quiet}
test('Fast courses steer a Leviathan around two stationary cutters without moving either one',()=>{
 for(const escort of [false,true]){
  const g=newGame(),goal={x:12000,z:11300,name:'Open water'}
  Object.assign(g,{ships:[],emit:quiet,nextDispatch:999,nextEncounter:999})
  const ship=spawn(g,18,12000,12000),a=spawn(g,0,12000,11760),b=spawn(g,0,12000,11550)
  a.moored=b.moored=true;b.a=Math.PI/2;ship.speed=12
  if(escort){
   g.flag=spawn(g,3,11000,12000).id
   Object.assign(ship,{task:'Move',station:goal,passage:[goal],fastPassage:true})
  }else Object.assign(g,{flag:ship.id,course:goal,fast:true})
  let offset=0
  while(g.t<25&&(escort?ship.passage:g.course)){
   simulate(g,.034,quiet,sound)
   offset=Math.max(offset,Math.abs(ship.x-goal.x))
  }
  assert.ok(offset>25&&dist(ship,goal)<22)
  assert.deepEqual([a.x,a.z,b.x,b.z],[12000,11760,12000,11550])
  for(const s of [ship,a,b])assert.equal(s.hp,s.max)
 }
})

test('A fast helm overtakes, crosses astern and passes oncoming ships on their normal clock',()=>{
 for(const [x,heading,speed] of [[0,0,12],[40,Math.PI/2,10],[0,Math.PI,12]]){
  const dt=.034,g={serial:0,ships:[],ports:[],t:0,weather:0,wind:0,war:[3],league:1,fast:true,course:{x:0,z:-700}}
  const s=spawn(g,18,0,0),b=spawn(g,0,x,-240,1)
  g.flag=s.id;s.speed=13;b.speed=speed;b.a=heading
  while(g.t<25&&dist(s,g.course)>20){
   g.t+=dt
   for(let i=0;i<5;i++){
    const initial=s.a
    navigate(g,s,g.course,dt,10)
    avoidTraffic(g,s,g.ships,dt,initial,5)
    driftShip(s,dt);move(g,s,dt)
   }
   b.x-=Math.sin(b.a)*b.speed*dt;b.z-=Math.cos(b.a)*b.speed*dt
   assert.equal(collideShips(g,s,b,dt),false)
  }
  assert.ok(dist(s,g.course)<=20)
 }
})

test('Unavoidable automatic contacts separate without damage, including the arrival tick and a second helm',()=>{
 for(const mode of ['arriving','second','manual','hostile']){
  const g={t:8,serial:0,ships:[],war:[3],league:2}
  const a=spawn(g,18,0,0),b=spawn(g,0,0,-64,mode==='second'?1:mode==='hostile'?3:0)
  a.speed=14;b.a=Math.PI/2;g.flag=a.id
  if(mode==='second'){
   a.owner=1;g.flag=99
   g.captains=[g,{flag:a.id,league:1,fast:true}]
  }else if(mode!=='manual'){
   g.course={x:0,z:-70}
   if(mode==='arriving'){
    avoidTraffic(g,a,[a],.034,a.a)
    g.course=null
   }
  }
  assert.ok(collideShips(g,b,a,.16))
  assert.ok(b.z<-64)
  if(mode==='manual'||mode==='hostile')assert.ok(b.split)
  else for(const s of [a,b]){
   assert.equal(s.hp,s.max)
   assert.equal(s.holes.length,0)
   assert.ok(!s.split&&!s.disruptedUntil)
  }
 }
})
