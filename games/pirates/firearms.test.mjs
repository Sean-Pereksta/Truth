import assert from 'node:assert/strict'
import test from 'node:test'
import {createTracers} from './tracers.js'
import {catalog} from './armory.js'
import {Vector3,Matrix4,Scene} from '../stonefall/three.module.js'
import {firearms,rayBody,firstBlock} from './firearms.js'
import {newGame,flagship} from './voyage.js'
import {mastLocations} from './ship.js'
import {shots} from './battle.js'
import {begin} from './brawl.js'
import {commands} from './controls.js'

const quiet=()=>{}
const vec=(x,y,z)=>new Vector3(x,y,z)
function duel(){
 const g=newGame(),flag=flagship(g),host=g.ships[1]
 host.x=0;host.z=0;host.a=0
 const y=host.deck
 const h={x:1,y,z:5,hp:100,a:0}
 const fight=begin(host,flag,h),v=fight.units[0]
 Object.assign(v,{x:1,z:-7})
 fight.units=[v];fight.foes=1
 h.musket=true;h.aiming=true;h.aimTime=.5
 const w={aim:()=>({x:1,y:y+1.26,z:6,dir:vec(0,0,-1)}),muzzleOf:()=>vec(1,y+1.26,4.3)}
 const arms=firearms(g,w,{yaw:0,pitch:0},quiet,quiet,quiet)
 function advance(n){
  for(let i=0;i<n;i++){
   arms.prepare(h,fight);arms.pose(h,.02);arms.update(.02);g.t+=.02
  }
 }
 return {g,h,fight,v,arms,host,advance}
}
test('Swept musket and cannon paths hit bodies between frames and miss above them',()=>{
 const f=vec(0,6,0)
 assert.equal(rayBody(vec(-2,7,0),vec(2,7,0),f),.5)
 assert.equal(rayBody(vec(-2,9,0),vec(2,9,0),f),Infinity)
 assert.equal(rayBody(vec(-2,7,.72),vec(2,7,.72),f),Infinity)
})
test('A mast stops a bullet, a clear aisle allows the shot through',()=>{
 const host=flagship(newGame()),cover=[{host,inverse:new Matrix4()}]
 const z=host.length*mastLocations(host)[0],y=host.deck+1.35
 assert.ok(firstBlock(cover,vec(-2,y,z),vec(2,y,z)))
 assert.ok(!firstBlock(cover,vec(2,y,z),vec(2,y,z+3)))
})
test('Pressing just before the sights settle does not restart the full trigger delay',()=>{
 const {arms,h,advance,g}=duel()
 h.aimTime=.12
 assert.ok(arms.trigger(h))
 assert.ok(Math.abs(h.pull-.07)<1e-9)
 assert.ok(!arms.trigger(h))
 advance(3)
 assert.equal(g.rounds.length,0)
 advance(1)
 assert.equal(g.rounds.length,1)
})

test('An aimed shot takes flight, removes one defender, kicks and reloads before a second shot',()=>{
 const {g,h,v,arms,host,advance}=duel(),crew=host.crew
 arms.trigger(h);advance(2)
 assert.equal(g.rounds.length,1);assert.equal(h.action,'fire')
 assert.ok(v.hp>0)
 advance(6)
 assert.equal(v.hp,0);assert.equal(host.crew,crew-1);assert.equal(g.rounds.length,0)
 advance(40);assert.equal(h.action,'reload')
 arms.trigger(h);advance(10);assert.equal(g.powder.length,1)
 advance(170);assert.equal(h.action,'aim')
 arms.trigger(h);advance(3);assert.equal(g.powder.length,2)
 assert.ok(!JSON.parse(JSON.stringify(g)).rounds)
})
test('Real cannonball integration damages a struck boarder only once',()=>{
 const {g,h,v,arms,host,fight}=duel(),crew=host.crew
 arms.prepare(h,fight)
 g.balls=[{x:v.x-1,y:v.y+1.3,z:v.z,vx:100,vy:0,vz:0,life:1,gravity:9.81,source:g.flag,faction:0,power:1,ammo:0}]
 shots(g,.02)
 assert.equal(v.hp,0);assert.equal(host.crew,crew-1)
 assert.equal(g.balls.length,0);assert.equal(fight.foes,0)
 shots(g,.1);assert.equal(host.crew,crew-1)
})
test('Drawing the musket replaces sword actions with aim, fire and stow',()=>{
 const {g,h,fight}=duel()
 const {map,actions}=commands({g,s:flagship(g),hero:h,fight})
 assert.equal(map[6].key,'guard')
 assert.equal(map[7].key,'attack')
 assert.equal(map[2].key,'r')
 assert.equal(map[14].key,'x')
 assert.ok(!actions.some(a=>a.label==='Slash'))
})

test('A fast bullet that strikes in a single tick leaves a short wake at the body',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,h,arms,fight,v}=duel(),scene=new Scene(),draw=createTracers(scene,g)
 const weapon=catalog.firebird
 Object.assign(h,{hero:true,weapon,equipped:{rounds:5,reloadLeft:0},steady:1})
 arms.prepare(h,fight)
 assert.ok(arms.trigger(h))
 arms.pose(h,.05)
 assert.equal(g.rounds.length,1)
 const prior=v.hp
 arms.update(.05)
 assert.equal(g.rounds.length,0)
 assert.ok(v.hp<prior)
 draw(.016)
 const geo=scene.getObjectByName('Projectile wakes').geometry
 assert.equal(geo.instanceCount,1)
 assert.ok(Math.abs(geo.attributes.tip.getZ(0)-v.z)<1)
 assert.equal(geo.attributes.shape.getZ(0),1)
})
