import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship} from './voyage.js'
import {shoreLanding,lowerBoat,launchTick} from './launch.js'
import {nearLaunch,startShoreStep,advanceShoreStep,launchSave,restoreLanding} from './landfall.js'

function approach(){
 const g=newGame(),f=flagship(g),p=g.ports[0]
 const h={host:f,hero:true,x:0,y:f.deck,z:0,level:0,hp:81}
 lowerBoat(g,h)
 launchTick(g,h,1)
 Object.assign(h.launch,{x:p.x,z:p.z+p.r+29.4,hp:60,speed:2,a:0})
 const landing=shoreLanding(g,h)
 assert.ok(landing?.pier)
 return {g,f,p,h,landing}
}

test('The captain can step ashore, walk, save and return to the parked boat',()=>{
 const {g,f,p,h,landing}=approach(),boat=h.launch
 assert.ok(startShoreStep(h,landing))
 assert.equal(boat.speed,0)
 assert.equal(startShoreStep(h,landing),false)
 assert.equal(advanceShoreStep(h,.1,()=>0,f),'')
 assert.equal(h.action,'jump')
 assert.equal(advanceShoreStep(h,1,()=>0,f),'landed')
 assert.equal(h.host,p)
 assert.equal(h.launch,undefined)
 assert.equal(h.ashore.boat,boat)
 assert.ok(nearLaunch(h))
 h.z-=8
 assert.equal(startShoreStep(h),false)
 const saved=JSON.parse(JSON.stringify(launchSave(h)))
 const restored={host:f}
 restoreLanding(g,restored,saved)
 assert.equal(restored.host,p)
 assert.deepEqual([restored.x,restored.z,restored.hp],[h.x,h.z,81])
 assert.equal(nearLaunch(restored),false)
 restored.z=landing.z
 assert.ok(startShoreStep(restored))
 assert.equal(advanceShoreStep(restored,1,()=>.5,f),'afloat')
 assert.equal(restored.host,f)
 assert.equal(restored.ashore,undefined)
 assert.equal(restored.launch.hp,60)
 assert.equal(restored.launch.x,boat.x)
 assert.equal(restored.launch.z,boat.z)
 assert.equal(restored.launch.speed,0)
 assert.equal(launchSave(restored).hp,81)
})

test('Landing waits for the captain to be free and recovers if the shore is invalid',()=>{
 const {f,h,landing}=approach()
 for(const state of [{stun:1},{attack:{}},{hp:0},{boardClimb:{}},{air:1}]){
  assert.equal(startShoreStep({...h,...state},landing),false)
 }
 assert.ok(startShoreStep(h,{...landing,z:landing.port.r+100}))
 assert.equal(advanceShoreStep(h,100,()=>0,f),'blocked')
 assert.equal(h.host,f)
 assert.equal(h.launch.hp,60)
 assert.equal(h.ashore,undefined)
})

test('A shore visit uses the landing port for services without moving ship or boat',async()=>{
 const {visitingPort}=await import('./voyage.js')
 const {harbor,purchase}=await import('./harbor.js')
 const {bountyPanel,bountyAction}=await import('./bounties.js')
 const {commands}=await import('./controls.js')
 const {g,f,p,h,landing}=approach()
 startShoreStep(h,landing)
 assert.equal(advanceShoreStep(h,1,()=>0,f),'landed')
 g.shoreVisit=h.ashore.portId
 const boat=structuredClone(h.ashore.boat),at=[f.x,f.z]
 const portKey=()=>commands({g,s:f,hero:h}).map[12]?.key
 assert.equal(portKey(),'h')
 assert.equal(visitingPort(g),p)
 for(const tab of ['Market','Shipyard','Refit','Tavern','Governor'])assert.ok(harbor(g,p,tab).length)
 assert.match(bountyPanel(g,p),/Wanted captains/)
 const mark=g.ships.find(v=>v.name==='Red Jack')
 bountyAction(g,'accept',mark.id)
 assert.equal(g.bounty.id,mark.id)
 const reserve=g.reserve
 purchase(g,p,'reserve',1)
 assert.equal(g.reserve,reserve+1)
 purchase(g,p,'charter')
 assert.ok(p.owned)
 assert.deepEqual([f.x,f.z],at)
 assert.deepEqual(h.ashore.boat,boat)
 assert.equal(g.dock==null,true)
 delete g.shoreVisit
 assert.equal(portKey(),undefined)
 assert.equal(visitingPort(g),null)
 g.shoreVisit=p.id
 p.faction=g.war[0]
 assert.equal(visitingPort(g),null)
 assert.equal(portKey(),undefined)
})
