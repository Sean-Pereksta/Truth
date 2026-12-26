'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')
browserTest(async({load})=>{
 const p=await load({width:1400,height:820,touch:true})
 const scene=await p.evaluate(async()=>{
  const {g,ship,show}=game
  const {stageBattle}=await mod('conflicts')
  const s=ship()
  Object.assign(g,{t:13,dock:null,conflicts:[],nextEncounter:500})
  Object.assign(s,{x:-5200,z:2800,a:0,speed:0,sail:0})
  const quiet=JSON.stringify([g.gold,g.war,g.course])
  show('Chart')
  game.chart.battles()
  if(!document.querySelector('#chart-card').textContent.includes('All quiet'))throw Error('Empty state')
  show('')
  const e=stageBattle(g,60,{x:160,z:-376})
  const town=g.ports.find(p=>p.level>=3&&p.faction===1)
  const raid=stageBattle(g,36,undefined,town)
  if(!raid.port)throw Error('Siege not created')
  show('Chart')
  return {town:town.name,raid:raid.id,id:e.id,quiet}
 })
 const sheet=p.locator('#chart-card')
 await p.locator('[data-map="battles"]').click()
 assert.ok((await sheet.textContent()).includes('60 ships'))
 assert.ok((await sheet.textContent()).includes(scene.town))
 const snap=async label=>{
  await p.waitForTimeout(210)
  if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-'+label+'.png'})
  const fits=await p.evaluate(()=>{
   const toolbar=document.querySelector('.chart-tools')
   const b=document.querySelector('.sail-report').getBoundingClientRect()
   return [toolbar.scrollWidth<=toolbar.clientWidth+1,b.bottom<innerHeight,b.top>0]
  })
  assert.deepEqual(fits,[true,true,true])
 }
 await snap('battles')
 await p.locator('[data-map="report:e'+scene.raid+'"]').click()
 await snap('siege')
 for(const [width,height] of [[390,844],[844,390]]){
  await p.setViewportSize({width,height});await snap('dispatch'+width)
 }
 assert.equal(await p.evaluate(()=>{const {g}=game;return JSON.stringify([g.gold,g.war,g.course])}),scene.quiet)
 await p.locator('.sail-report').tap()
 const result=await p.evaluate(()=>[game.panel||'',game.g.course?.conflict,game.g.fast])
 assert.deepEqual(result,['',scene.raid,true])
 await p.evaluate(()=>{game.show('Chart');game.chart.pad([10],()=>0,.016)})
 assert.equal(await p.locator('.dispatch').count(),2)
 await p.evaluate(()=>{game.chart.pad([13],()=>0,.016);game.chart.pad([0],()=>0,.016)})
 assert.equal(await p.evaluate(()=>game.g.course?.conflict),scene.id)
 console.log('Map: empty, 60-ship encounter, siege, desktop, portrait, landscape, controller, fast departure OK')
}).catch(e=>{console.error(e);process.exitCode=1})
