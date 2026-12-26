import test from 'node:test'
import assert from 'node:assert/strict'
import {resolveTraffic,sectors} from './admiralty.js'
import {active,spawn,resolvePier} from './voyage.js'
import {collideShips,driftShip,towGrapple} from './collisions.js'

// Deliberately simple oracle. Visit every sector pair on all settling
// passes, including hulls whose positions have not changed.
function exhaustive(g,near,pairs,dt){
 for(let pass=0;pass<3;pass++){
  let touched=false
  for(const a of g.ships){
   if(!active(a))continue
   for(const b of near(a)){
    if(a.id>=b.id||!active(b)||pairs.some(({f,link})=>a===f&&b===link||a===link&&b===f))continue
    const limit=(a.length+b.length)*.76
    if(Math.abs(a.x-b.x)>limit||Math.abs(a.z-b.z)>limit)continue
    if(!collideShips(g,a,b,pass?0:dt))continue
    touched=true;resolvePier(g,a);resolvePier(g,b)
   }
  }
  for(const {f,link} of pairs){
   if(touched)towGrapple(g,f,link,0)
   for(const [a,b] of [[f,link],[link,f]]){
    const shift=resolvePier(g,a)
    if(shift){b.x+=shift.x;b.z+=shift.z;touched=true}
   }
  }
  if(!touched)break
 }
}
test('Sixty ships settle against other hulls, a linked pair, a pier and a sector seam exactly as in the exhaustive solver',()=>{
 let seed=12934
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const g={flag:1,link:2,winched:0,side:1,t:20,serial:0,ships:[],ports:[{id:0,x:500,z:-110,r:95}]}
 for(let i=0;i<60;i++){
  const s=spawn(g,[10,4,8,6,1,2,36,9,2,0][i%10],500+((i%10)-5)*25+rand()*8,((i/10|0)-3)*39+rand()*11,i%2?3:0)
  s.a=rand()*6;s.speed=rand()*13
 }
 const sample=(world,resolve)=>{
  const [f,link]=world.ships
  for(let i=0;i<18;i++){
   const near=sectors(world.ships)
   world.t+=.032
   for(const s of world.ships){
    driftShip(s,.032)
    s.x-=Math.sin(s.a)*s.speed*.032;s.z-=Math.cos(s.a)*s.speed*.032
   }
   resolve(world,near,[{g:world,f,link}],.032)
  }
  return world.ships.map(({x,z,a,hp,crew,speed,slip,spin,split,holes})=>({x,z,a,hp,crew,speed,slip,spin,split,holes}))
 }
 const expectation=sample(structuredClone(g),exhaustive)
 assert.deepEqual(sample(g,resolveTraffic),expectation)
})
