import test from 'node:test'
import assert from 'node:assert/strict'
import {move,point,classes,newGame,spawn,flagship,speed,turn,hullStrength,dist,capacity} from './voyage.js'
import {challenge,legendPanel} from './legends.js'
import {upgradeVoyage} from './empire.js'
import {awardPrize} from './boarding.js'
import {charterQuote,harbor,purchase,yardTier,tickYards} from './harbor.js'
import {steer} from './sailing.js'
import {fire,shots} from './battle.js'
import {sendRaid} from './raid-boats.js'
import {updateLandings} from './shore-war.js'
import {openGunport} from './ship.js'
import {Scene,PerspectiveCamera} from '../stonefall/three.module.js'
import {createSea} from './sea.js'
import {gunLine,deckGuns} from './mounts.js'
import {gunsOnSide} from './stations.js'

const citadels=g=>g.ships.filter(s=>s.role==='citadel')
const reload=g=>upgradeVoyage(JSON.parse(JSON.stringify(g)))

test('Three unique citadels exceed royal specifications and can never be commissioned',()=>{
 const g=newGame(),p=g.ports[0],royal=classes[18]
 p.level=5;p.owned=true
 g.gold=1000000
 const yard=harbor(g,p,'Shipyard')
 assert.equal(citadels(g).length,3)
 assert.equal(new Set(citadels(g).map(s=>s.kind)).size,3)
 for(const s of citadels(g)){
  assert.ok(s.prizeOnly&&s.faction&&s.guard!=null)
  assert.ok(s.length>royal.length*1.45&&s.max>hullStrength(18)*2)
  assert.ok(s.assault>80&&s.crew>royal.crew&&s.musketeers>royal.musketBerths)
  assert.ok(s.guns>royal.guns&&deckGuns(s).length>=24)
  assert.equal(gunsOnSide(s,1).length,s.guns/2)
  for(const side of [-1,1])for(const v of gunsOnSide(s,side))assert.ok(openGunport(s,v.z,v.portY))
  for(const gun of deckGuns(s))assert.ok(Number.isFinite(gunLine(s,gun).muzzle.length()))
  assert.ok(g.ports.every(p=>dist(s,p)>p.r+s.length*.5+70))
  assert.ok(!yard.includes(s.name))
  purchase(g,p,'launch',s.kind)
  assert.equal(charterQuote(g,p,[s.kind]),undefined)
  assert.equal(p.yard.length,0)
  assert.equal(g.gold,1000000)
 }
})

test('Chart tracks the actual hostile hull. A prize persists and a sunken citadel never respawns',()=>{
 let g=newGame()
 const [iron,crown]=citadels(g)
 assert.match(legendPanel(g),/Sea citadels/)
 g.war=[5]
 assert.match(challenge(g,iron.kind),/peace/)
 assert.equal(g.target,null)
 assert.match(challenge(g,crown.kind),/Crown of Embers/)
 assert.equal(g.target,crown.id)
 assert.equal(g.course.hunt,crown.id)
 const f=flagship(g)
 g.link=crown.id
 const fight={host:crown,opponent:crown,flag:f,landed:true,released:true,hero:{host:crown},members:[],result:'win'}
 assert.ok(awardPrize(g,fight))
 g.link=null
 assert.equal(g.course,null)
 g.ships=g.ships.filter(s=>s!==iron)
 g=reload(g)
 assert.equal(citadels(g).length,2)
 assert.match(challenge(g,iron.kind),/Lost at sea/)
 assert.match(challenge(g,crown.kind),/Already/)
 const prize=g.ships.find(s=>s.id===crown.id)
 assert.equal(prize.faction,0)
 assert.equal(prize.guard,undefined)
 assert.equal(prize.lair,undefined)
 assert.ok(prize.prize)
 turn(prize,1,.2)
 assert.ok(prize.a!==crown.a&&speed(prize)>0)
})

test('Existing campaigns receive offshore patrols once, without changing player-owned ports or crews',()=>{
 const g=newGame()
 g.ships=g.ships.filter(s=>!s.role)
 delete g.citadelsDeployed
 g.ports[23].owned=true;g.ports[23].faction=0
 flagship(g).crew=9
 const loaded=reload(reload(g))
 assert.equal(citadels(loaded).length,3)
 assert.ok(citadels(loaded).every(s=>s.faction&&s.guard!==23))
 assert.ok(loaded.ports[23].owned)
 assert.equal(flagship(loaded).crew,9)
})

test('Nine specialist classes have buildable tiers, crew space, working steering and distinct handling',()=>{
 for(const [kind,k] of classes.entries()){
  if(!k.role||k.prizeOnly)continue
  const g=newGame(),p=g.ports[0]
  g.gold=200000
  p.owned=true
  const tier=yardTier(kind)
  assert.ok(tier>=1&&tier<=5)
  p.level=tier-1
  assert.equal(charterQuote(g,p,[kind]),undefined)
  p.level=tier
  assert.ok(charterQuote(g,p,[kind]))
  const yard=harbor(g,p,'Shipyard')
  assert.ok(yard.includes(k.name))
  purchase(g,p,'launch',kind)
  const job=p.yard[0]
  assert.ok(job.duration>0&&job.duration<=120)
  tickYards(g,job.duration+1)
  const s=g.ships.at(-1)
  assert.equal(s.kind,kind)
  assert.ok(speed(s)>10&&capacity(s)>0&&deckGuns(s).length>0)
  const angle=s.a
  turn(s,angle+.4,.1)
  assert.ok(s.a>angle)
  if(s.role==='galley'){
   s.rig=0
   assert.ok(speed(s)>5&&s.assaultBerths>=40)
  }else if(s.role==='gunship'){
   assert.ok(s.rangeBonus>0&&s.accuracyBonus>0&&s.max<hullStrength(10))
  }else{
   assert.ok(s.boats>=2&&speed(s)>speed(spawn(g,0,0,0)))
  }
 }
})

test('Distant crews can take the Worldbreaker across a save, then sail it and fire nine decks',t=>{
 // Hold the target in place and advance the waterborne and deck combat.
 let seed=197
 t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296))
 let g=newGame(),b=g.ships.find(s=>s.kind===34)
 assert.ok(dist(flagship(g),b)>9000)
 for(const side of [-1,1])for(const z of [-60,60]){
  const at=point(b,side*115,z),s=spawn(g,28,at.x,at.z)
  s.a=b.a;s.raidBoat=2;s.assault=130
  s.squads={assault:Array(130).fill('armored')}
  assert.ok(sendRaid(g,s,b,true)>0)
 }
 for(let i=0;i<1200&&b.faction;i++){
  g.t+=.1
  updateLandings(g,.1)
  if(i===185){
   assert.ok(b.faction&&b.raiding.units.length)
   g=reload(g)
   b=g.ships.find(s=>s.kind===34)
  }
 }
 assert.equal(b.faction,0)
 assert.equal(g.prizes,1)
 g.flag=b.id
 b.order='Battle';b.sail=1
 const start={x:b.x,z:b.z,a:b.a}
 for(let i=0;i<200;i++){
  steer(g,b,.5,.05)
  move(g,b,.05)
 }
 assert.ok(dist(start,b)>35&&Math.abs(start.a-b.a)>1)
 const at=point(b,120,0),target=spawn(g,18,at.x,at.z,5)
 target.a=b.a
 assert.equal(fire(g,b,1,target,()=>{},'full',120),'')
 assert.equal(g.balls.length,198)
 shots(g,2.4)
 assert.ok(target.hp<target.max)
})

test('Long-range helm view keeps the flagship and its wake visible in heavy fog',()=>{
 const scene=new Scene(),camera=new PerspectiveCamera()
 const g=newGame(),s=g.ships.find(v=>v.kind===34)
 const sea=createSea(scene,{capabilities:{isWebGL2:false}},g.ports)
 camera.position.set(s.x,s.deck+840,s.z+600)
 sea.update(camera,1,1,.5,[s],s)
 const water=scene.children.find(m=>m.renderOrder===4&&m.material?.uniforms?.keels)
 assert.equal(water.position.x,s.x)
 assert.equal(water.position.z,s.z)
 assert.ok(scene.fog.density*Math.hypot(840,600)<.81)
 assert.equal(water.material.uniforms.mist.value,scene.fog.density)
 assert.equal(water.material.uniforms.keels.value[0].x,s.x)
 sea.update(camera,2,1,.5,[s])
 assert.ok(scene.fog.density>.005)
 assert.equal(water.position.z,camera.position.z)
})
