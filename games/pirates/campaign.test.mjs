import test from 'node:test'
import assert from 'node:assert/strict'
import {classes,newGame,pier,spawn,flagship,fleet,hostile} from './voyage.js'
import {guards,territoryIncome} from './empire.js'
import {councilAction as order,councilPanel} from './council.js'
import {dispatch,attach,build,province,recruit,squadron,tickCampaign,contracts} from './campaign.js'
import {council,infamy,recordLoss,settleWarrants,warrantShips} from './notoriety.js'
import {tickYards} from './harbor.js'
import {simulate} from './admiralty.js'
import {issue,tradeAim} from './command.js'
import {archive} from './shore-war.js'

const quiet=()=>{}
const sound={play:quiet}
const setup=()=>{
 const g=newGame(),p=g.ports[0]
 p.owned=true;p.faction=0
 Object.assign(g,{gold:50000,nextDispatch:1e6,emit:quiet})
 recruit(g,0)
 const a=council(g).captains[0]
 return {g,p,a}
}
const save=g=>JSON.parse(JSON.stringify({...g,ports:archive(g)}))
const advance=(g,time)=>{g.t+=time;tickCampaign(g,quiet)}
test('Remote squadron contracts prepay once, survive a lost port, resume on capture and launch staffed patrols',()=>{
 const {g,p,a}=setup()
 order(g,'yardFor',a.id)
 order(g,'package',0)
 assert.equal(g.gold,49600-3*classes[2].cost)
 assert.equal(p.yard.length,3)
 assert.match(build(g,p,[1],a),/command slots/)
 const copy=save(g),home=copy.ports[0]
 home.owned=false
 tickYards(copy,500)
 assert.equal(fleet(copy).length,1)
 home.owned=true
 tickYards(copy,500)
 assert.equal(squadron(copy,a).length,3)
 assert.ok(squadron(copy,a).every(s=>s.crew===classes[2].crew&&s.mission==='Patrol'&&s.patrol===0))
 assert.equal(copy.gold,g.gold)
})
test('Blueprints, replacements and priority changes preserve reserve and respect the treasury floor',()=>{
 const {g,p,a}=setup()
 const s=spawn(g,4,150,280)
 attach(g,a,s.id)
 order(g,'yardFor',a.id)
 order(g,'saveLayout')
 assert.deepEqual(g.council.custom[0][1],[4])
 order(g,'replace')
 s.hp=0
 const v=province(p)
 v.reserve=5000;g.gold=5001
 advance(g,60)
 assert.equal(p.yard?.length||0,0)
 g.gold=9000
 advance(g,60)
 assert.equal(p.yard[0].kind,4)
 assert.equal(p.replacements.budget,5000-classes[4].cost)
 g.stores={iron:4}
 order(g,'rush')
 assert.equal(g.stores.iron,0)
 assert.ok(p.yard[0].left<p.yard[0].duration)
})
test('Governor policies change real taxes, public order and approvals, with no automatic spending before opt in',()=>{
 const {g,p}=setup()
 const start=g.gold
 const income=territoryIncome(g,p)
 order(g,'port',0)
 order(g,'appoint',0)
 assert.equal(g.gold,start-300)
 assert.ok(territoryIncome(g,p)>income)
 order(g,'tax',2)
 const take=territoryIncome(g,p)
 advance(g,60)
 assert.ok(p.province.happiness<70)
 assert.equal(g.gold,start-300)
 order(g,'tax',0)
 assert.ok(territoryIncome(g,p)<take)
 order(g,'budget',1)
 order(g,'authority',2)
 advance(g,60)
 assert.equal(p.guardBonus,10)
 assert.equal(g.gold,start-950)
 order(g,'reserve',3)
 g.gold=20000
 advance(g,60)
 assert.equal(g.gold,20000)
 assert.equal(p.guardBonus,10)
})
test('A captain launches actual assault boats, recalls undeployed crews and honors an explicit tactical override',()=>{
 const {g,a}=setup(),p=g.ports[2]
 g.ships=[flagship(g)]
 const s=spawn(g,11,p.x,pier(p).z)
 attach(g,a,s.id)
 dispatch(g,a,'Invade',p.id)
 simulate(g,.05,quiet,sound)
 assert.ok(g.cuttings.some(b=>b.source===s.id&&b.goal===p.id))
 assert.ok(s.crew<classes[11].crew)
 assert.equal(save(g).council.captains[0].mission.kind,'Invade')
 order(g,'recall')
 assert.equal(s.landing,undefined)
 assert.equal(s.mission,'Follow')
 assert.equal(a.mission,undefined)
 dispatch(g,a,'Patrol',0)
 issue(g,'signal',10)
 assert.equal(s.mission,'Patrol')
 assert.equal(a.mission.token,s.campaignOrder)
 issue(g,'only',s.id)
 issue(g,'signal',10)
 advance(g,1)
 assert.equal(a.mission,undefined)
 assert.equal(s.task,'Hold')
})
test('Real trade contracts pay on delivery and recall restores undelivered freight',()=>{
 const {g,p,a}=setup()
 const s=spawn(g,8,p.x,pier(p).z)
 attach(g,a,s.id)
 const dest=g.ports.find(q=>q!==p&&!hostile(g,q))
 dispatch(g,a,'Trade',dest.id)
 const stock=p.stock[0]
 tradeAim(g,s)
 assert.ok(s.freight)
 assert.ok(p.stock[0]<stock)
 order(g,'recall')
 assert.equal(p.stock[0],stock)
 const gold=g.gold
 dispatch(g,a,'Trade',dest.id)
 tradeAim(g,s)
 Object.assign(s,pier(dest))
 tradeAim(g,s)
 advance(g,1)
 assert.ok(g.gold>gold)
 assert.equal(a.wins,1)
 assert.equal(s.freight,null)
})
test('Dynamic warrants group ships by squadron and pay only for secured prizes and player-credit deaths',()=>{
 const {g,a}=setup()
 const [s,t]=guards(g,g.ports[2])
 const escort=spawn(g,10,245,300)
 attach(g,a,escort.id)
 const score=g.gold
 const other=spawn(g,4,114,300,1)
 other.lastStriker=s.id;other.struckAt=g.t
 recordLoss(g,other)
 const w=g.council.warrants[0]
 assert.equal(warrantShips(g,w).length,2)
 dispatch(g,a,'Hunt',w.id)
 assert.equal(escort.orderTarget,s.id)
 s.sinking=.1
 advance(g,1)
 assert.equal(g.gold,score)
 assert.equal(escort.orderTarget,t.id)
 t.faction=0;t.prize=true
 advance(g,1)
 assert.ok(g.gold>score)
 assert.equal(a.wins,1)
 const paid=g.gold
 const copy=save(g)
 settleWarrants(copy,quiet)
 assert.equal(copy.gold,paid)
 assert.ok(!copy.ships.find(q=>q.id===t.id).warrant)
})
test('Truces suspend payment and recalls work from the missions tab',()=>{
 const {g,a}=setup(),p=g.ports[2],s=guards(g,p)[0]
 const escort=spawn(g,4,210,220)
 attach(g,a,escort.id)
 infamy(g,s,4,'ports')
 order(g,'dispatch','Hunt',s.warrant)
 g.war=[]
 advance(g,1)
 assert.equal(a.mission,undefined)
 assert.equal(escort.task,undefined)
 const gold=g.gold
 s.lastHit=g.t;s.sinking=1
 advance(g,2)
 assert.equal(g.gold,gold)
})
test('Every council page renders with no holdings, assigned fleets, active missions and a saved warrant',()=>{
 const {g,p,a}=setup()
 const s=spawn(g,2,123,234)
 attach(g,a,s.id)
 infamy(g,guards(g,g.ports[2])[0],6,'ports')
 for(const state of [newGame(),save(g),g]){
  for(const tab of ['war','captains','yards','missions','islands','wanted','reports']){
   order(state,'tab',tab)
   assert.doesNotMatch(councilPanel(state),/undefined|NaN/)
  }
 }
 order(g,'dispatch','Patrol',p.id)
 order(g,'tab','missions')
 assert.match(councilPanel(g),/Recall squadron/)
})
test('Foreign yards pay for delayed replacements and send hunters only after devastation',()=>{
 const {g}=setup()
 const s=flagship(g)
 infamy(g,s,9,'ports')
 advance(g,60)
 advance(g,60)
 assert.ok(g.ports.some(p=>p.drydock?.hunter))
 assert.ok(g.ships.every(v=>!v.bountyHunter))
 advance(g,60)
 const hunters=g.ships.filter(v=>v.bountyHunter===s.id)
 assert.ok(hunters.length>0)
 assert.ok(hunters.every(v=>hostile(g,v)))
 assert.ok(g.council.reserves.every(n=>n>=0))
})
test('Opt-in grand strategy dispatches idle ships and respects isolation',()=>{
 const {g,a}=setup()
 attach(g,a,spawn(g,2,123,234).id)
 order(g,'auto')
 order(g,'priority',5)
 advance(g,60)
 assert.equal(a.mission,undefined)
 order(g,'priority',1)
 advance(g,60)
 assert.equal(a.mission.kind,'Patrol')
})
test('A patrol contract reserves one job, survives a save and only pays on timely completion',()=>{
 const {g,p,a}=setup()
 const s=spawn(g,4,p.x,pier(p).z)
 attach(g,a,s.id)
 const bonus=contracts(g).find(q=>q.kind==='Patrol')
 order(g,'contract',bonus.id)
 assert.ok(!contracts(g).includes(bonus))
 order(g,'recall')
 assert.ok(contracts(g).includes(bonus))
 order(g,'contract',bonus.id)
 const loaded=save(g)
 g.council.captains[0].mission.contract.deadline=g.t+12
 for(let i=0;i<96;i++){
  advance(g,1);advance(loaded,1)
 }
 assert.equal(loaded.gold,g.gold+bonus.coins)
 assert.equal(loaded.council.captains[0].wins,1)
 assert.match(loaded.council.reports[0].detail,/paid/)
 assert.match(g.council.reports[0].detail,/No commission/)
 order(loaded,'contract',bonus.id)
 assert.equal(loaded.council.captains[0].mission,undefined)
})
test('Battle journal groups physical impacts and delayed kills once, even after reloading',()=>{
 const {g}=setup()
 tickCampaign(g,quiet)
 g.recordImpact(g,58,'hull',{fires:1})
 g.recordImpact(g,37,'collapse',{guns:1,breaches:2})
 g.recordImpact(g,70,'crush',{kills:1})
 const restored=save(g)
 advance(restored,30)
 advance(restored,30)
 const summaries=restored.council.reports.filter(r=>r.title.startsWith('Battle report'))
 assert.equal(summaries.length,1)
 assert.match(summaries[0].detail,/58 hull damage.*37 structural damage.*1 crushed.*1 guns destroyed.*2 breaches/)
})
