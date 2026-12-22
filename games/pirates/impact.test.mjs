import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3,Group} from '../stonefall/three.module.js'
import {newGame,flagship} from './voyage.js'
import {shots} from './battle.js'
import {begin} from './brawl.js'
import {firearms,syncWeapon} from './firearms.js'
import {catalog,acquire,equip} from './armory.js'
import {salvo,joinSalvo,impact,feedback,reportRows} from './impact.js'
import {wallRay} from './wall-ray.js'
import {works,integrity,wallAt} from './fort.js'
import {makeMarks} from './marks.js'
const quiet=()=>{}

test('Shared broadsides total actual losses, combine local hits and stay out of saves',()=>{
 const g={t:12},p={x:4,y:5,z:0},r=salvo(-1),b=joinSalvo({},r)
 impact(g,p,4,'hull',{ball:b,breaches:1,fires:1})
 impact(g,p,15,'hull',{ball:b,kills:2})
 impact(g,p,105,'collapse',{ball:b,guns:1})
 const f=feedback(g)
 assert.equal(f.labels.length,2)
 assert.equal(f.labels[1].amount,19)
 assert.deepEqual(Object.fromEntries(reportRows(r)),{
  'Hull damage':'19','Structure damage':'105','Casualties':2,'Breaches':1,'Fires started':1,'Guns destroyed':1
 })
 assert.equal(f.reports.length,1)
 assert.equal(f.marker.kind,'collapse')
 assert.deepEqual(JSON.parse(JSON.stringify(g)),{t:12})
 g.damageNumbers=false
 impact(g,p,5,'hull',{ball:b})
 assert.equal(r.hull,24)
 assert.equal(f.labels.length,2)
 joinSalvo(b,null)
 impact(g,p,7,'hull',{ball:b})
 assert.equal(r.hull,24,'pooled shot has no old salvo')
})
test('A close cannon crosses a full masonry course in one frame and still damages the correct block',()=>{
 const g=newGame(),p=g.ports[2],s=flagship(g),c=works(p)[2]
 g.war=[p.faction];g.ports=[p];g.ships=[s]
 const r=salvo(1),b=joinSalvo({x:p.x+c.x,y:c.base+1.8,z:p.z+c.z+1.04,vx:0,vy:0,vz:-123,life:2,
  gravity:9.81,source:s.id,faction:0,power:1,ammo:0},r)
 g.balls=[b]
 shots(g,.02)
 assert.ok(integrity(p,c,1)<100)
 assert.equal(integrity(p,c,0),100)
 assert.equal(g.balls.length,0)
 assert.ok(r.structures>0)
})
test('Holes admit a shot while vertical fire hits the next intact course',()=>{
 const p={r:80,level:3,fort:100},c=works(p)[3],y=c.base+1.6
 assert.ok(wallRay(p,c.x,y,c.z+40,c.x,y,c.z-10)<1)
 p.masonry={[c.key+'/1']:0}
 assert.equal(wallRay(p,c.x,y,c.z+40,c.x,y,c.z-10),Infinity)
 const t=wallRay(p,c.x,y,c.z,c.x,c.base,c.z)
 assert.equal(wallAt(p,c.x,c.z,y-(y-c.base)*t).j,0)
})
test('A North Star shot at 310 m travels over time and reports only actual health removed',()=>{
 const g=newGame(),s=flagship(g),host=g.ships[1]
 Object.assign(host,{x:0,z:0,a:0})
 const y=host.deck,h={x:0,y,z:0,hp:100,a:0,host,hero:true}
 const f=begin(host,s,h),target=f.units[0]
 Object.assign(target,{x:310,y,z:0,hp:38})
 f.units=[target];f.foes=1
 equip(g,acquire(g,'northStar').uid,2)
 syncWeapon(g,h)
 Object.assign(h,{aiming:true,aimTime:.5,steady:1})
 const world={aim:()=>({x:0,y:y+1.67,z:0,dir:new Vector3(1,0,0)}),muzzleOf:()=>new Vector3(1,y+1.67,0)}
 const arms=firearms(g,world,{yaw:-Math.PI/2,pitch:0},quiet,quiet,quiet)
 function step(){
  arms.prepare(h,f);arms.pose(h,.02,true);arms.update(.02);g.t+=.02
 }
 step()
 assert.equal(h.holdingBreath,true)
 assert.match(h.sight,/309 m/)
 arms.trigger(h);step();step()
 assert.equal(g.rounds.length,1)
 assert.ok(g.rounds[0].vx>680)
 assert.ok(g.rounds[0].gravity<1.5)
 assert.equal(target.hp,38)
 for(let i=0;i<28;i++)step()
 assert.equal(target.hp,0)
 const label=feedback(g).labels[0]
 assert.equal(label.kind,'headshot')
 assert.equal(label.amount,38)
 for(let i=0;i<186;i++)step()
 assert.ok(h.winded&&!h.holdingBreath)
 assert.ok(catalog.militiaMusket.velocity>220)
 assert.ok(catalog.wornFlintlock.velocity>135)
})
test('A rifle chips a wall, leaves a local scar and drops the scar when the stone collapses',()=>{
 const g=newGame(),s=flagship(g),p=g.ports[4],c=works(p)[3]
 const scene=new Group(),draw=makeMarks(scene)
 p.view=new Group();p.view.position.set(p.x,0,p.z)
 scene.add(p.view);scene.updateMatrixWorld()
 g.ports=[p];g.ships=[s];g.war=[p.faction]
 Object.assign(s,{x:p.x+c.x,z:p.z+c.z+25})
 const arms=firearms(g,{}, {},quiet,quiet,quiet)
 arms.prepare(null,null)
 g.rounds.push({x:s.x,y:c.base+1.8,z:s.z,vx:0,vy:0,vz:-690,life:1,owner:s,shooter:{hero:true},damage:90,against:()=>false})
 arms.update(.05)
 draw(g)
 assert.equal(g.rounds.length,0)
 assert.equal(feedback(g).marks.length,1)
 assert.ok(integrity(p,c,1)>0&&integrity(p,c,1)<100)
 p.masonry[c.key+'/1']=0
 draw(g)
 assert.equal(feedback(g).marks.length,0)
})
