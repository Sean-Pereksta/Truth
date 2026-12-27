// Save through the game in a temporary Chrome profile and reload the page.
// Exercise nontrivial orders together, including links between IDs.
const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load()
 async function read(){
  return page.evaluate(async()=>{
   const {g,ship}=game,p=g.ports[0],f=ship()
   const {outbound}=await mod('shipping')
   const {fleetPlan}=await mod('campaign')
   const cargo=outbound(g,p),job=p.yard[0]
   return {gold:g.gold,site:p.project,delegation:p.province.duties,
    target:fleetPlan(g,p).target,queued:[job.kind,job.officer,job.paid,job.left],
    cargo:[cargo.id,cargo.consignment.value,cargo.consignment.legs.length],
    escort:g.ships.find(b=>b.convoyGuard===cargo.id).id,
    orders:g.operations,course:g.course.operation,flag:f.siegeCall}
  })
 }
 await page.evaluate(async()=>{
  const {g,ship}=game,f=ship(),p=g.ports[0]
  const {sendShipment}=await mod('shipping')
  const {province,recruit,tickCampaign}=await mod('campaign')
  const {callOrders}=await mod('operations')
  const {startBuilding,buildingStep}=await mod('development')
  Object.assign(g,{gold:35000,t:72,engaged:true})
  Object.assign(p,{owned:true,faction:0,fort:100,estates:{2:true}})
  recruit(g,0)
  Object.assign(province(p),{governor:'Shipwright',autonomy:'Limited',fleetOfficer:0,
   duties:{fleet:true},fleetGoal:2,guardGoal:0,budget:1500,reserve:5000})
  startBuilding(g,p,0);buildingStep(p,19)
  sendShipment(g,p)
  const result=callOrders(g,{kind:'Siege',approach:'Blockade',ids:new Set([f.id])},g.ports[2])
  if(result.error)throw Error(result.error)
  g.council.nextReview=0
  tickCampaign(g,()=>{})
  draw()
  if(!game.saveNow(false))throw Error('Save failed')
 })
 const before=await read()
 assert.equal(before.queued[1],0);assert.equal(before.target,2)
 assert.equal(before.course,before.flag)
 await page.reload()
 await page.waitForFunction(()=>window.game)
 await page.evaluate(()=>game.launch(true))
 assert.deepEqual(await read(),before)
 const after=await page.evaluate(async()=>{
  const {g}=game,{tickYards}=await mod('harbor'),{switchSiege}=await mod('operations')
  const {fleetPlan}=await mod('campaign'),{buildingStep,standing}=await mod('development')
  const p=g.ports[0]
  tickYards(g,180);buildingStep(p,90)
  const result=switchSiege(g,g.operations[0],'Recall',()=>{})
  if(result.error)throw Error(result.error)
  return [fleetPlan(g,p).live,standing(p,0),g.operations.length,g.course]
 })
 assert.deepEqual(after,[1,true,0,null])
 console.log('Resumed a construction site, escorted cargo, governor commission and siege.',after)
})
