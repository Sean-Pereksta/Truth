import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera} from '../stonefall/three.module.js'
import {spawn,damageControl,newGame} from './voyage.js'
import {adjustRange,broadside,batteryReadiness,fire,gunRange,shots,siegeAim,siegeTarget} from './battle.js'
import {deckGuns,gunnerPost,patterns} from './mounts.js'
import {createOrdnance,closestMount,gunLine} from './ordnance.js'
import {renderOrdnance,gunCamera} from './gunview.js'
import {gunCount,gunsOnSide} from './stations.js'
import {clearLine} from './traversal.js'

function encounter(kind=10,range=140){
 const g={ships:[],ports:[],serial:0,t:20,wood:12,ammo:2,engaged:true,war:[3]}
 const s=spawn(g,20,0,0),b=spawn(g,kind,0,-range,3)
 g.flag=s.id;g.target=b.id
 b.a=Math.PI/2;b.deckOrder='Hold'
 const v=deckGuns(s)[0],events=[],messages=[],c={}
 const ord=createOrdnance(g,c,(...args)=>events.push(args),m=>messages.push(m))
 return {g,s,b,v,c,ord,events,messages}
}

test('The Sea Kraken carries one bow siege gun and no hidden side batteries',()=>{
 const {g,s,v}=encounter()
 assert.equal(deckGuns(s).length,1)
 assert.equal(v.type,'siege')
 assert.equal(v.x,0)
 assert.ok(v.z<-.4*s.length)
 assert.ok(gunLine(s,v).muzzle.z<-.5*s.length)
 const p=gunnerPost(v)
 assert.ok(clearLine(s,0,p,p))
 for(let l=1;l<=s.rows;l++)assert.equal(gunCount(s,l),0)
 for(const side of [-1,1])assert.equal(gunsOnSide(s,side).length,0)
 for(const kind of [21,22]){
  const giant=spawn(g,kind,1000,0,3)
  assert.equal(gunsOnSide(giant,1).length,giant.guns/2)
  assert.ok(deckGuns(giant).some(v=>v.type==='mortar'))
  assert.ok(deckGuns(giant).every(v=>v.type!=='siege'))
 }
})

test('Both helm triggers operate the same breech, including over a save',()=>{
 const {g,s,b,v,ord,messages}=encounter()
 assert.equal(broadside(s,b).side,0)
 assert.ok(broadside(s,b).aligned)
 for(const key of ['q','e']){ord.key(null,key);ord.key(null,key,false)}
 assert.equal(g.balls.length,1)
 assert.ok(g.balls[0].siege)
 assert.match(messages.at(-1),/Reload/)
 assert.equal(v.ready,g.t+patterns.siege.reload)
 assert.match(ord.hud(null),/Kraken siege/)
 assert.equal(batteryReadiness(g,s,0).ready,0)
 const saved=JSON.parse(JSON.stringify(g))
 assert.match(fire(saved,saved.ships[0],1,saved.ships[1]),/Reload/)
 saved.t=v.ready
 assert.equal(fire(saved,saved.ships[0],-1,saved.ships[1]),'')
})

test('An off-axis or distant target cannot turn the siege barrel through the hull',()=>{
 const {g,s,b,v}=encounter()
 for(const [x,z] of [[130,0],[0,85],[-125,-65],[0,-330]]){
  b.x=x;b.z=z
  assert.ok(!broadside(s,b).aligned)
  assert.match(fire(g,s,1,b),/bow/)
  assert.equal(v.ready,0)
 }
 assert.ok(!g.balls?.length)
})

test('Manual operation uses the large carriage, physical muzzle and single-shot reload',()=>{
 const {g,c,s,v,ord,b}=encounter()
 const root=new Group()
 Object.defineProperty(s,'view',{value:root})
 root.updateMatrixWorld()
 renderOrdnance(root,s,g.t,2)
 const h={host:s,hp:100,level:0,y:s.deck,...gunnerPost(v)}
 assert.equal(closestMount(h),v)
 assert.ok(ord.key(h,'f'))
 assert.match(ord.hud(h),/waterline/)
 const camera=new PerspectiveCamera()
 gunCamera(camera,h,c)
 assert.ok(camera.position.y>s.deck+v.height+1)
 ord.look(h,999,0)
 assert.ok(Math.abs(v.yaw)>patterns.siege.autoArc)
 const aim=siegeAim(s,b)
 Object.assign(v,aim)
 const {muzzle}=gunLine(s,v)
 ord.key(h,' ')
 ord.key(h,' ')
 assert.equal(g.balls.length,1)
 assert.ok(g.balls[0].manual&&muzzle.distanceTo(g.balls[0])<1e-5)
 ord.key(h,'r')
 assert.ok(v.ready>g.t)
 shots(g,2)
 assert.equal(b.holes.length,1)
})

test('Waterline hits open repairable breaches on cutters and six-deck capital ships',()=>{
 for(const kind of [0,10,20,21,22]){
  const {g,s,b}=encounter(kind)
  assert.equal(fire(g,s,0,b),'')
  shots(g,2)
  assert.equal(b.holes.length,1)
  const h=b.holes[0]
  assert.ok(h.size>=2.2&&h.y<2.35)
  assert.ok(b.max-b.hp>100)
  damageControl(b,1,0,0)
  assert.ok(b.flood>0)
  b.order='Repair'
  for(let i=0;i<50;i++)damageControl(b,.1,3,20)
  assert.ok(h.patched)
 }
})

test('An autonomous Kraken waits for orders and a clear firing lane, then leads a moving target',()=>{
 const {g,s,b,ord}=encounter(10,175)
 s.faction=3;b.faction=0;g.flag=b.id;s.focusId=b.id
 s.deckOrder='Hold';b.speed=7
 function advance(n){
  for(let i=0;i<n;i++){g.t+=.25;ord.update(null,.25)}
 }
 advance(5)
 assert.ok(!g.balls?.length)
 s.deckOrder='Nearest'
 const block=spawn(g,5,0,-90,3)
 block.deckOrder='Hold'
 advance(5)
 assert.ok(!g.balls?.length)
 block.x=200
 advance(6)
 assert.equal(g.balls.length,1)
 assert.ok(g.balls[0].vx<0)
 for(let i=0;i<100;i++){b.x-=b.speed*.02;shots(g,.02)}
 assert.ok(b.holes.some(h=>h.size>=2.2))
})

test('Forward sights have their own range and choose the nearest hostile in the arc',()=>{
 const {g,s,b}=encounter()
 const closer=spawn(g,5,0,-88,3)
 spawn(g,5,48,0,3)
 assert.equal(siegeTarget(g,s),b)
 g.target=null
 assert.equal(siegeTarget(g,s),closer)
 for(let i=0;i<12;i++)adjustRange(s,2,1)
 assert.equal(gunRange(s,2),320)
 for(let i=0;i<12;i++)adjustRange(s,2,-1)
 assert.equal(gunRange(s,2),60)
})

test('A bow bombardment crosses the quay and damages a hostile fort',()=>{
 const g=newGame(),p=g.ports[0]
 g.ships.length=0
 const s=spawn(g,20,p.x,p.z+200)
 g.flag=s.id;g.target=-p.id-1
 p.faction=3
 const before=p.fort
 assert.equal(siegeTarget(g,s),p)
 assert.equal(fire(g,s,0,p),'')
 shots(g,2)
 assert.ok(before-p.fort>15)
 assert.equal(g.engagedFort,p.id)
})
