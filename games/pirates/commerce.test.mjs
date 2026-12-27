import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship,fleet,spawn} from './voyage.js'
import {standing,projects,startBuilding,buildingStep,lotKey,delegated} from './development.js'
import {sendShipment,quote,freightFee,merchantShips,outbound} from './shipping.js'
import {territoryIncome,wreck} from './empire.js'
import {councilAction,councilPanel} from './council.js'
import {simulate} from './admiralty.js'
import {shareSea} from './local.js'
import {province,tickCampaign,recruit,fleetPlan,canCommand} from './campaign.js'
import {tickYards,charterFleet} from './harbor.js'
import {townLots,structureAt} from './islands.js'
import {commissionPrize} from './boarding.js'
const quiet=()=>{}
function fixture(){
 const g=newGame(),p=g.ports[0],f=flagship(g)
 Object.assign(g,{ships:[f],gold:12000,t:10,emit:quiet,war:[],nextEncounter:1e7,nextConflict:1e7,nextCargo:1e7})
 Object.assign(p,{owned:true,faction:0,fort:100})
 return {g,p,f}
}
test('all waterfront sites progress through shared damage and collision footprints',()=>{
 const {g,p}=fixture()
 const income=territoryIncome(g,p)
 for(let i=0;i<4;i++){
  const spec=projects[i],gold=g.gold,site=()=>townLots(p).find(l=>l.key===lotKey(i))
  assert.equal(site(),undefined)
  startBuilding(g,p,i);startBuilding(g,p,i)
  assert.equal(g.gold,gold-spec.price)
  assert.equal(site().stage,0)
  for(let n=1;n<=3;n++){
   buildingStep(p,spec.seconds*.34)
   assert.equal(site().stage,n)
  }
  assert.equal(standing(p,i),true)
  assert.equal(structureAt(p,site().x,site().z).site,i)
 }
 assert.ok(territoryIncome(g,p)>income)
 p.buildingDamage={[lotKey(0)]:projects[0].hp}
 assert.equal(territoryIncome(g,p),income)
 assert.equal(standing(p,0),false)
})
test('a staffed convoy consumes local stock and pays once after save and actual delivery',()=>{
 const {g,p}=fixture(),q=quote(g,p),amount=p.stock[q.product],cash=g.gold
 p.estates={1:true,2:true}
 sendShipment(g,p);sendShipment(g,p)
 assert.equal(p.stock[q.product],amount-q.crates)
 assert.equal(g.gold,cash-freightFee)
 assert.equal(merchantShips(g).length,1)
 assert.ok(outbound(g,p).consignment.guard)
 const save=JSON.parse(JSON.stringify(g));save.emit=quiet
 assert.equal(fleet(save).length,1)
 for(let i=0;i<3500&&merchantShips(save).length;i++)simulate(save,.04,quiet,{play:quiet})
 assert.equal(merchantShips(save).length,0)
 assert.equal(save.ports[0].freightIncome,q.value)
 const after=save.gold
 simulate(save,.04,quiet,{play:quiet})
 assert.equal(save.gold,after)
 assert.equal(save.ships.length,1)
})
test('council filters and duties work on every detail page and respect a shared reserve',()=>{
 const {g,p}=fixture(),v=province(p)
 councilAction(g,'tab','islands')
 assert.match(councilPanel(g),/Territory overview/)
 for(const page of ['works','defenses','shipping','governor','economy']){
  councilAction(g,'harbor','0',page)
  assert.doesNotMatch(councilPanel(g),/NaN|undefined/)
 }
 Object.assign(v,{autonomy:'Full',budget:1500,reserve:2000,governor:'Merchant'})
 councilAction(g,'duty','1')
 assert.equal(delegated(v,'guards'),false)
 g.gold=v.reserve+1000;tickCampaign(g,quiet);g.t+=60;tickCampaign(g,quiet)
 assert.equal(p.project.index,0)
 assert.equal(outbound(g,p),undefined)
 assert.ok(g.gold>=v.reserve)
 assert.equal(p.guardBonus,undefined)
})
const review=g=>{g.t+=60;tickCampaign(g,quiet)}
test('governors commission real escorts only when enabled, with shared budget, reserve and queue limits',()=>{
 const {g,p}=fixture(),v=province(p)
 Object.assign(v,{governor:'Shipwright',autonomy:'Full',budget:650,reserve:2000,guardGoal:0,duties:{shipping:false,construction:false}})
 councilAction(g,'fleetPlan','0')
 assert.match(councilPanel(g),/Awaiting authorization/)
 review(g)
 assert.equal(p.yard?.length||0,0)
 councilAction(g,'duty','4')
 councilAction(g,'fleetSize','0')
 assert.equal(fleetPlan(g,p).target,1)
 g.gold=2559
 review(g)
 assert.equal(fleetPlan(g,p).reason,'Protecting gold reserve')
 assert.equal(g.gold,2559)
 g.gold=3000
 review(g);review(g)
 assert.equal(p.yard.length,1)
 assert.equal(g.gold,2440)
 assert.equal(v.commissioned,1)
 assert.equal(p.yard[0].kind,2)
 assert.ok(p.yard[0].governor)
 assert.match(councilPanel(g),/Last commission/)
 councilAction(g,'tab','islands')
 councilAction(g,'filter','5')
 assert.match(councilPanel(g),/Fleet · 0 \/ 1 \+ 1 building/)
 assert.match(councilPanel(g),/data-do="council:fleetPlan:0"/)
 const save=JSON.parse(JSON.stringify(g))
 tickYards(save,200,quiet)
 const s=fleet(save).find(s=>s.id!==save.flag)
 assert.equal(s.mission,'Follow')
 assert.equal(s.crew,20)
 save.gold=10000;review(save)
 assert.equal(save.ports[0].yard.length,0)
 s.hp=0;review(save)
 assert.equal(save.ports[0].yard.length,1)
 assert.equal(save.gold,9440)
})
test('islands count other queues and existing commands before launching a captain’s missing ships',()=>{
 const {g,p}=fixture(),q=g.ports[1]
 Object.assign(q,{owned:true,faction:0})
 recruit(g,0)
 for(const h of [p,q])Object.assign(province(h),{autonomy:'Limited',governor:'Merchant',budget:3000,
   fleetGoal:6,fleetOfficer:0,duties:{fleet:true},guardGoal:0})
 assert.ok(charterFleet(g,p,[0,0],0))
 assert.equal(fleetPlan(g,q).target,3)
 review(g)
 const cash=g.gold
 assert.equal(q.yard.length,1)
 assert.equal(q.yard[0].officer,0)
 tickYards(g,200,quiet)
 assert.equal(fleetPlan(g,p).live,3)
 assert.equal(fleetPlan(g,p).reason,'Target met')
 assert.equal(g.ships.filter(s=>s.commodore===0&&s.mission==='Patrol').length,3)
 review(g)
 assert.equal(g.gold,cash)
})
test('fleet plans observe the same spending cap as garrison and exports, and stop during siege',()=>{
 const {g,p}=fixture(),v=province(p)
 Object.assign(v,{governor:'Merchant',autonomy:'Limited',budget:1000,reserve:1000,guardGoal:10,
  duties:{guards:true,fleet:true,shipping:true}})
 tickCampaign(g,quiet);review(g)
 assert.equal(p.guardBonus,10)
 assert.equal(v.lastSpend,650+freightFee)
 assert.equal(p.yard?.length||0,0)
 p.alarm={until:g.t+80};review(g)
 assert.equal(p.yard?.length||0,0)
 review(g)
 assert.equal(p.yard.length,1)
 assert.equal(v.lastSpend,560)
 councilAction(g,'authority','0')
 tickYards(g,200,quiet);review(g)
 assert.equal(p.yard.length,0)
})
test('a shared treasury sends new ships to the helm that delegated them',()=>{
 const {g,p}=fixture(),v=province(p),other=newGame()
 shareSea(g,other,[0,0])
 Object.assign(v,{governor:'Shipwright',autonomy:'Limited',budget:1500,reserve:2000,guardGoal:0})
 councilAction(other,'fleetPlan','0')
 councilAction(other,'duty','4')
 councilAction(other,'fleetSize','0')
 review(g)
 assert.equal(p.yard[0].owner,1)
 assert.equal(fleetPlan(g,p).queued,1)
 tickYards(g,200,quiet);review(g)
 assert.equal(fleet(other).length,2);assert.equal(fleet(g).length,1)
 assert.equal(p.yard.length,0)
 recruit(g,0)
 councilAction(other,'fleetLead','0')
 review(g)
 const captain=g.council.captains[0]
 assert.equal(p.yard[0].owner,1);assert.equal(p.yard[0].officer,captain.id)
 assert.ok(!canCommand(g,captain));assert.ok(canCommand(other,captain))
 tickYards(g,200,quiet)
 assert.ok(!canCommand(g,captain))
 assert.equal(fleet(other).at(-1).commodore,captain.id)
})
test('merchant cargo transfers to a prize crew or recovered crates, never both',()=>{
 const {g,p,f}=fixture()
 g.war=[3]
 const b=spawn(g,8,p.x,p.z+255,3)
 b.consignment={value:625};b.merchant=true
 const cash=g.gold
 assert.equal(commissionPrize(g,b,f,[]),625+240)
 assert.equal(g.gold,cash+625+240)
 assert.equal(b.consignment,undefined)
 assert.ok(fleet(g).includes(b))
 wreck(g,b,quiet)
 assert.equal(g.loot.length,0)
 const other=spawn(g,8,f.x+180,f.z,3)
 other.consignment={value:600};other.merchant=true;other.lastHit=g.t
 wreck(g,other,quiet)
 assert.ok(g.loot.reduce((n,c)=>n+c.coins,0)>600)
})
