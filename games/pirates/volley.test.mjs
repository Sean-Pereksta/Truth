import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from '../stonefall/three.module.js'
import {spawn} from './voyage.js'
import {deckCrew,watchTargets} from './crew.js'
import {firearms,volleyReport} from './firearms.js'
import {muster,advanceParty,releaseParty} from './boarding.js'

function duel({range=48,speed=0,grade=1,number=6}={}){
 const g={ships:[],serial:0,war:[3],t:12,engaged:true}
 const player=spawn(g,10,0,0),enemy=spawn(g,10,range,0,3)
 g.flag=player.id;g.target=enemy.id
 const scene=new Group(),fallen=[],world={}
 for(const ship of g.ships){
  ship.watchSide=ship===player?1:-1
  ship.musketeers=number
  ship.musketOrder='Deck'
 }
 player.training={musketeers:Array(number).fill(grade)}
 enemy.speed=speed
 const dt=.04
 const arms=firearms(g,world,{yaw:-Math.PI/2,pitch:0},()=>{},
  (event,u)=>{if(event==='blood')fallen.push({time:g.t,host:u.host,index:u.index})},()=>{})
 function draw(){
  for(const ship of g.ships){
   if(!ship.view){
    ship.view=new Group()
    scene.add(ship.view)
   }
   ship.view.position.set(ship.x,0,ship.z)
   deckCrew(ship.view,ship,g.t,dt,ship===player||g.link?2:1)
  }
  scene.updateMatrixWorld()
 }
 function step(ticks,hero=null,party=null){
  for(let i=0;i<ticks;i++){
   if(party)advanceParty(party,dt)
   draw()
   arms.prepare(hero,party);arms.pose(hero,dt);arms.update(dt)
   enemy.z-=dt*enemy.speed
   g.t+=dt
  }
 }
 return {g,world,arms,player,enemy,draw,step,fallen}
}

test('Opposing rail volleys spread across exposed sailors and remove their actual berths',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,step,fallen}=duel()
 step(10)
 assert.equal(fallen.length,0)
 step(25)
 for(const ship of g.ships){
  const hits=fallen.filter(h=>h.host===ship)
  const report=volleyReport(g,ship)
  assert.ok(report.losses>=4&&report.marksmen>=2)
  assert.equal(report.losses,hits.length)
  assert.equal(new Set(hits.map(h=>h.index)).size,report.losses)
  assert.equal(ship.musketeers,6-report.marksmen)
  assert.equal(ship.crew,65-(report.losses-report.marksmen))
  assert.equal(volleyReport({t:g.t},ship),null)
  ship.musketOrder='Hold'
 }
 const first=fallen[0],last=fallen.at(-1)
 g.t=first.time+5
 assert.equal(volleyReport(g,first.host)?.losses||0,
  fallen.filter(h=>h.host===first.host&&h.time>first.time).length)
 g.t=last.time+5
 for(const ship of g.ships)assert.equal(volleyReport(g,ship),null)
})

test('A trained marksman leads a ship crossing at speed, while a passing hull screens its crew',t=>{
 t.mock.method(Math,'random',()=>.5)
 for(const [grade,cover,hit] of [[1,false,false],[2,false,true],[3,true,false]]){
  const {g,enemy,step}=duel({range:101,speed:9,grade,number:1})
  enemy.musketOrder='Hold'
  if(cover)spawn(g,19,48,0,2).musketOrder='Hold'
  step(62)
  assert.equal(enemy.musketeers,hit?0:1)
  assert.equal(!!volleyReport(g,enemy),hit)
 }
})

test('Volley fire cannot eliminate staged defenders before the captain lands',t=>{
 t.mock.method(Math,'random',()=>.5)
 const {g,player,enemy,step,draw}=duel({range:25})
 g.link=enemy.id
 draw()
 const party=muster(player,enemy,1)
 releaseParty(party)
 const foes=party.foes
 step(90,null,party)
 assert.ok(foes>0)
 assert.equal(party.foes,foes)
 assert.ok(party.members.every(u=>u.hp===u.max))
 assert.equal(volleyReport(g,enemy)?.marksmen||0,0)
})

test('A released shot keeps the aimed sight line when the camera moves and fires just once',t=>{
 t.mock.method(Math,'random',()=>.99)
 const {g,player,enemy,world,arms,draw,step}=duel({number:1})
 player.musketOrder=enemy.musketOrder='Hold'
 draw()
 const u=watchTargets(enemy).find(u=>u.specialist)
 const h={host:player,x:4,y:player.deck,z:0,hero:true,hp:100,musket:true,aiming:true,aimTime:.8}
 const eye=new Vector3(2.4,player.deck+1.62,.52)
 const goal=enemy.view.localToWorld(new Vector3(u.x,u.y+1.24,u.z))
 world.aim=()=>({...eye,dir:goal.clone().sub(eye).normalize()})
 world.muzzleOf=()=>new Vector3(5,player.deck+1.46,0)
 step(2,h)
 arms.trigger(h)
 h.aiming=false
 goal.z+=20
 step(3,h)
 arms.trigger(h)
 step(25,h)
 assert.equal(g.powder.length,1)
 assert.equal(enemy.musketeers,0)
 assert.equal(volleyReport(g,enemy).marksmen,1)
 enemy.faction=0
 assert.equal(volleyReport(g,enemy),null)
})
