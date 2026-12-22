import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,spawn} from './voyage.js'
import {issue,command} from './command.js'
import {assign,areaTarget,resetTactics} from './tactics.js'
import {quarry,manoeuvre} from './captains.js'
import {initLook,sensitivity,freeLook,toggleView,lookPanel} from './look.js'
import {assignLoot,lootOrder} from './salvage.js'
import {scatter,unpack,sellStore} from './spoils.js'
import {salvage} from './empire.js'

function ships(){
 const g=newGame(),f=flagship(g)
 g.ships=[f]; g.t=40;g.emit=()=>{}
 Object.assign(f,{x:2000,z:0})
 const s=spawn(g,5,2020,20),near=spawn(g,4,1990,-80,3),far=spawn(g,4,2640,210,3)
 return {g,s,f,near,far}
}
test('Hunt picks the nearest hostile to the chart point even beyond the escort sector',()=>{
 const {g,s,f,near,far}=ships()
 const neutral=spawn(g,10,2660,215,2)
 issue(g,'radius',0);issue(g,'zone',1)
 g.chartAim={x:2660,z:215}
 issue(g,'place')
 assert.equal(quarry(g,s,f,[near],{}),far)
 assert.match(command(g,'Fleet'),/Attack near point/)
 far.sinking=.1
 assert.equal(areaTarget(g,s,f,{}),undefined)
 assert.equal(neutral.faction,2)
 assert.deepEqual(s.area,{x:2660,z:215,radius:100})
})
test('Battle near me follows the flagship, drops enemies that leave, and respects a truce',()=>{
 const {g,s,f,near,far}=ships()
 issue(g,'cover')
 assert.equal(quarry(g,s,f,[],{}),near)
 f.x=2600;f.z=225
 assert.equal(quarry(g,s,f,[],{}),far)
 g.war=[]
 assert.equal(quarry(g,s,f,[],{}),undefined)
 resetTactics(s)
 assert.ok(!s.area&&!s.station)
})
test('Shift queues an attack move after an ordinary waypoint and saves it',()=>{
 const {g,s,f}=ships()
 assign(g,'Move',()=>{},s)
 assign(g,'Advance',()=>{},{x:4000,z:0},true)
 const restored=JSON.parse(JSON.stringify(s))
 manoeuvre(g,restored,f,null,null,.03,[],{})
 assert.equal(restored.task,'Advance')
 assert.equal(restored.area.x,4000)
 assert.equal(restored.waypoints.length,0)
})
test('Independent captains keep their mission unless a specific escort is selected',()=>{
 const {g,s}=ships()
 s.campaignOrder=44;s.mission='Siege'
 issue(g,'Follow');issue(g,'cover')
 assert.equal(s.campaignOrder,44)
 issue(g,'only',s.id);issue(g,'cover')
 assert.equal(s.campaignOrder,undefined)
 assert.equal(s.task,'Cover')
})
test('Camera settings survive saving and distinguish helms, aiming and camera modes',()=>{
 const g={}
 initLook(g)
 assert.equal(freeLook(null),false)
 assert.equal(freeLook({launch:{}}),false)
 assert.equal(freeLook({ashore:true}),true)
 const scope={aiming:true,weapon:{scope:8}}
 assert.ok(sensitivity(g.view,{})>sensitivity(g.view,null))
 assert.ok(sensitivity(g.view,scope)<sensitivity(g.view,{aiming:true}))
 g.view.walk=105
 toggleView(g,'damageNumbers')
 const copy=JSON.parse(JSON.stringify(g));initLook(copy)
 assert.equal(copy.view.walk,105)
 assert.equal(copy.damageNumbers,false)
 assert.match(lookPanel(copy),/Capture mouse/)
})
test('Gun salvage spawns offshore, merges, and can be collected and sold once',()=>{
 const {g,s}=ships(),p=g.ports[2]
 scatter(g,p,'gun');scatter(g,p,'gun')
 assert.equal(g.loot.length,1)
 const chest=g.loot[0]
 assert.ok(chest.z>p.z+p.r)
 s.x=chest.x;s.z=chest.z
 salvage(g,2,()=>{},{play(){}})
 assert.deepEqual(g.stores,chest.materials)
 const item=Object.keys(g.stores)[0]
 sellStore(g,item)
 const gold=g.gold
 sellStore(g,item)
 assert.equal(g.gold,gold)
 assert.equal(unpack(g,{}),'')
})
test('Military salvage orders prioritize powder and leave the patrol intact',()=>{
 const {g,s}=ships()
 g.loot=[{id:1,age:3,x:2022,z:23,coins:40,wood:2},{id:2,age:3,x:2222,z:20,coins:2,materials:{powder:2}}]
 s.mission='Patrol'
 issue(g,'prefer2',s.id);lootOrder(g,[s]);assignLoot(g)
 assert.equal(s.search.chest,2)
 assert.equal(s.mission,'Patrol')
})
import {joinBattle,updateLandings} from './shore-war.js'
import {siegeTarget} from './empire.js'
test('A quiet distant outpost stands down, preserving casualties without blocking another landing',()=>{
 const {g,f,s}=ships(),p=g.ports[2]
 const battle=joinBattle(g,p),n=battle.units.length
 battle.units[0].hp=0
 updateLandings(g,.03)
 assert.equal(p.battle,null)
 assert.equal(p.outpost.units.length,n-1)
 f.x=p.x;f.z=p.z+p.r+71
 updateLandings(g,.03)
 assert.equal(p.battle.units.length,n-1)
 Object.assign(s,{x:p.x+70,z:p.z+p.r+65,patrol:2,mission:'Siege'})
 siegeTarget(g,s,()=>{})
 assert.equal(s.landing.port,2)
 delete s.landing
 siegeTarget(g,s,()=>{})
 assert.equal(s.landing,undefined)
 resetTactics(s)
 siegeTarget(g,s,()=>{})
 assert.equal(s.landing.port,2)
})
