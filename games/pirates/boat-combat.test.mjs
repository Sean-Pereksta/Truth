import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {newGame,flagship} from './voyage.js'
import {boatContact,strikeBoat,seatPose} from './boat-combat.js'
import {firearms} from './firearms.js'
import {drawLandings} from './siege-view.js'
import {updateLandings} from './shore-war.js'
import {feedback} from './impact.js'

function scene(){
 const g=newGame(),f=flagship(g)
 const b={x:0,y:0,z:0,id:7,a:0,hp:80,rescue:true,faction:3,color:0xdd3311,team:{crew:1,assault:0,musketeers:0}}
 Object.assign(g,{ships:[f],ports:[],cuttings:[b],war:[3],t:43})
 return {g,f,b}
}
test('A musket crosses a passenger in one tick. Wounds persist, then the last casualty stops the boat',()=>{
 const {g,f,b}=scene(),effects=[]
 const arms=firearms(g,{}, {},k=>effects.push(k),()=>{},()=>{})
 function fire(y,damage){
  g.rounds.push({x:-6,y,z:-1.425,vx:600,vy:0,vz:0,life:1,gravity:0,damage,shooter:{hero:true},owner:f,against:()=>false})
  arms.update(.02)
  assert.equal(g.rounds.length,0)
 }
 fire(.8,28)
 assert.equal(b.seats[0].hp,42)
 assert.ok(seatPose(b,0,g.t).recoil)
 assert.equal(JSON.parse(JSON.stringify(b)).seats[0].hp,42)
 g.t+=.4
 fire(1.26,22)
 assert.equal(b.team.crew,0)
 assert.equal(b.hp,80)
 assert.equal(feedback(g).marker.kind,'headshot')
 assert.deepEqual(effects,['blood','blood'])
 assert.equal(g.boatFalls.length,1)
 assert.ok(!Object.hasOwn(JSON.parse(JSON.stringify(g)),'boatFalls'))
 g.emit=k=>effects.push(k)
 g.t+=.8;updateLandings(g,.02)
 assert.equal(g.boatFalls.length,0)
 assert.equal(effects.at(-1),'water')
 g.t+=1;updateLandings(g,.02)
 assert.equal(g.cuttings.length,0)
})

test('Rolling boats use the drawn seat positions and remove only the struck specialist',()=>{
 const {g,f,b}=scene(),root=new Group()
 Object.assign(b,{a:1.13,speed:8,team:{musketeers:2,assault:1,crew:1,
  squads:{musketeers:['a','b']},training:{musketeers:[2,4]}}})
 const draw=()=>{
  drawLandings(g,f,b,(x,z)=>.6+.16*x+.08*z,(obj,id,key,make)=>{
   if(!obj.view){obj.view=make();root.add(obj.view)}
   return obj.view
  })
  root.updateMatrixWorld(true)
 }
 draw()
 const body=b.view.userData.launch.body
 const p=(x,y,z=-1.425)=>body.localToWorld(new Vector3(x,y,z))
 const hit=boatContact(g,p(5,.8),p(-5,.8))
 assert.equal(hit.i,1)
 assert.equal(boatContact(g,p(5,.22),p(-5,.22)).seat,undefined)
 assert.equal(boatContact(g,p(5,2),p(-5,2)),undefined)
 strikeBoat(g,hit,{source:f.id,crewDamage:91},p(.39,.8),()=>{})
 assert.deepEqual(b.team.training.musketeers,[2])
 assert.deepEqual(b.team.squads.musketeers,['a'])
 assert.deepEqual(b.seats.map(v=>v.slot),[0,2,3])
 assert.equal(boatContact(g,p(5,.8),p(.05,.8)),undefined)
 g.t+=.2;draw()
 assert.equal(b.view.userData.rowers.count,23)
 const fall=root.getObjectByName('Sailor overboard')
 assert.ok(fall&&fall.rotation.z<0&&fall.position.toArray().every(Number.isFinite))
})
