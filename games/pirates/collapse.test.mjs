import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship} from './voyage.js'
import {joinBattle,updateLandings,archive} from './shore-war.js'
import {integrity,works,mounted,wallAt,chipWall,expandWorks,alarm} from './fort.js'
import {ground,townLots,structureAt,makeIsland,ramparts} from './islands.js'
import {purchase,rebuildCost} from './harbor.js'
import {shoreImpact} from './coastal-fire.js'
import {advanceCollapse} from './collapse.js'
import {joinSalvo,salvo,feedback} from './impact.js'
import {organize,volleyReady} from './drill.js'
const quiet=()=>{}
function scenario(){
 const g=newGame(),p=g.ports[2]
 g.ships=[flagship(g)]
 const report=salvo(1)
 function fire(c,j=0,power=3){
  const ball=joinSalvo({x:p.x+c.x,z:p.z+c.z,y:c.base+.53+1.22*j,power,ammo:4,source:g.flag,faction:0,vx:0,vz:-80},report)
  assert.ok(shoreImpact(g,p,ball,quiet))
 }
 return {g,p,report,fire}
}
test('One missing dressed stone can bridge, but losing its neighbour opens both columns',()=>{
 const {p,report,fire}=scenario()
 const [a,b]=works(p).slice(2,4)
 fire(a)
 assert.equal(integrity(p,a,0),0)
 assert.equal(integrity(p,a,1),100)
 assert.equal(ground(p,a.x,a.z),null)
 assert.equal(report.breaches,0)
 fire(b)
 assert.equal(ground(p,a.x,a.z)>0,true)
 assert.equal(integrity(p,a,1),0)
 assert.equal(integrity(p,b,1),0)
 assert.equal(report.breaches,2)
})
test('A collapsing battery disables its gun now and crushes both sides later, with one salvo credit',()=>{
 const {p,g,fire,report}=scenario(),c=works(p)[0],f=joinBattle(g,p)
 const [enemy,ally]=f.units
 for(const u of [enemy,ally])Object.assign(u,{x:c.x,z:c.z-1.65,y:3.45,hp:45})
 ally.foe=false
 fire(c)
 assert.equal(mounted(p,c),false)
 assert.equal(report.guns,1)
 assert.equal(enemy.hp,45)
 advanceCollapse(g,p,.1)
 assert.equal(ally.hp,45)
 advanceCollapse(g,p,3)
 assert.equal(enemy.hp,0)
 assert.equal(ally.hp,0)
 assert.equal(report.kills,1)
 assert.ok(feedback(g).labels.some(v=>v.kind==='crush'))
 assert.ok(p.rubble.some(r=>r.gun))
 assert.equal(p.collapse,undefined)
 assert.ok(g.loot.some(v=>Object.keys(v.materials).some(k=>['iron','bronze','shot','powder','carriages'].includes(k))))
})
test('Mid-collapse saves restore active chunks and permanent damage until a paid rebuild',()=>{
 const {g,p,fire}=scenario(),c=works(p)[0]
 fire(c)
 advanceCollapse(g,p,.65)
 const saved=JSON.parse(JSON.stringify({...g,ports:archive(g)})),copy=saved.ports[p.id]
 assert.ok(copy.collapse.length)
 advanceCollapse(saved,copy,4)
 assert.equal(mounted(copy,works(copy)[0]),false)
 assert.ok(copy.rubble.length)
 copy.owned=true;copy.faction=0;saved.gold=50000
 const cost=rebuildCost(copy)
 purchase(saved,copy,'rebuild')
 assert.equal(saved.gold,50000-cost)
 assert.ok(mounted(copy,works(copy)[0]))
 assert.equal(copy.rubble,undefined)
 assert.equal(copy.masonry,undefined)
})
test('Muskets only scar masonry and expansion preserves damage at the same address',()=>{
 const {p}=scenario(),c=works(p)[3],hit=wallAt(p,c.x,c.z,c.base+.4)
 for(let n=0;n<200;n++)chipWall(p,hit)
 assert.equal(integrity(p,c,0),1)
 assert.equal(p.collapse,undefined)
 expandWorks(p)
 const widened=wallAt(p,c.x,c.z,c.base+.4)
 assert.equal(integrity(p,widened.c,0),1)
 assert.notEqual(widened.c.key,c.key)
})
test('Destroyed warehouses and barracks leave salvage and release collision without rendering',()=>{
 const {p,g,fire}=scenario()
 for(const kind of ['warehouse','barracks','beacon']){
  const lot=townLots(p).find(v=>v.kind===kind)
  assert.equal(structureAt(p,lot.x,lot.z,lot.base+1),lot)
  fire(lot,0,6)
  assert.equal(structureAt(p,lot.x,lot.z,lot.base+1),undefined)
  assert.ok(g.loot.length)
 }
 assert.ok(p.collapse.length)
 advanceCollapse(g,p,5)
 assert.ok(p.rubble.length)
 assert.ok(makeIsland(p,1).children.length)
 assert.ok(ramparts(p,1).children.length)
})
test('Ranks march through the gate, alternate fire, lose coordination after an officer falls, and relieve a breach',()=>{
 const {p,g,fire}=scenario(),f=joinBattle(g,p)
 alarm(g,p,g.flag,0)
 makeIsland(p,1)
 for(let i=0;i<150;i++){g.t+=.1;updateLandings(g,.1)}
 assert.ok(f.units.filter(u=>u.marksman&&u.z>p.r*.7).length>=16)
 assert.equal(f.formation,'Firing line')
 const odd=f.units.find(u=>u.drilled&&u.rank===1),even=f.units.find(u=>u.drilled&&!u.rank)
 f.t=16.81
 assert.equal(volleyReady(f,even,18),true)
 assert.equal(volleyReady(f,odd,18),false)
 f.t+=1.4
 assert.equal(volleyReady(f,even,18),false)
 assert.equal(volleyReady(f,odd,18),true)
 f.units.find(u=>u.officer).hp=0
 organize(f)
 assert.equal(f.ordered,false)
 assert.equal(volleyReady(f,even,18),true)
 fire(works(p)[0])
 f.t+=4;organize(f)
 assert.equal(f.formation,'Reinforce breach')
 assert.ok(f.units.some(u=>u.reserve&&Math.abs(u.marchPost.x-works(p)[0].x)<1))
})
