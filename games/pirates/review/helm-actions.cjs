'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

function inspect(){
 const selectors=['#bars','#callout','#compass','#tools','#quick>button','#send-boats','#controls','#combat','#move']
 const rects=selectors.flatMap(selector=>{
  const el=document.querySelector(selector)
  const box=el.getBoundingClientRect()
  if(!box.width||!box.height||getComputedStyle(el).visibility==='hidden')return []
  return [{selector,left:box.left,top:box.top,right:box.right,bottom:box.bottom}]
 })
 const errors=[]
 for(let i=0;i<rects.length;i++){
  const a=rects[i]
  if(a.left<-.5||a.top<-.5||a.right>innerWidth+.5||a.bottom>innerHeight+.5)errors.push('Outside '+a.selector)
  for(const b of rects.slice(i+1)){
   if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)
    errors.push([a.selector,b.selector].join(' / '))
  }
 }
 return {rects,errors}
}

browserTest(async({load})=>{
 const p=await load({width:1280,height:720,touch:true})
 await p.evaluate(async()=>{
  const {g,ship,c,refresh,paint}=game
  const {stageBattle}=await mod('conflicts')
  const {issue}=await mod('command')
  const {checkTravel}=await mod('admiralty')
  const s=ship(),b=g.ships[1]
  g.t=13
  const e=stageBattle(g,36,undefined,g.ports[23])
  issue(g,'intercept',e.id)
  s.underFireUntil=22
  checkTravel(g,()=>{})
  g.target=b.id
  g.hudTestEvent=e.id
  refresh();paint(.033,performance.now()+400)
 })
 const shoot=async name=>{
  if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-'+name+'.png'})
 }
 const reports=[]
 for(const [width,height] of [[1280,720],[1100,630],[980,650],[844,390],[740,580],[720,540],[640,360],[568,320],[412,840],[390,844],[378,750],[360,780],[320,710]]){
  await p.setViewportSize({width,height})
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await p.evaluate(()=>{game.refresh();game.paint(.033,performance.now()+400)})
  await p.waitForTimeout(130)
  await shoot('layout'+width)
  const {rects,errors}=await p.evaluate(inspect)
  if(errors.length)reports.push({width,errors,rects})
  assert.ok(await p.locator('#send-boats').isVisible())
  assert.ok(await p.locator('#send-boats').innerText().then(text=>text.includes('Raid')))
  assert.match(await p.locator('#controls [data-do="key:6"]').innerText(),/Resume/)
 }
 await p.locator('#quick>button').tap()
 assert.equal(await p.locator('#send-boats').isVisible(),false)
 await p.locator('#quick>button').tap()
 await p.locator('#controls [data-do="key:6"]').tap()
 const status=()=>p.evaluate(()=>[game.g.course?.conflict===game.g.hudTestEvent,!!game.g.pausedBattle,!!game.g.fast])
 assert.deepEqual(await status(),[true,false,false])
 await p.evaluate(async()=>{
  const {g,refresh}=game
  const {checkTravel}=await mod('admiralty')
  delete g.course.resuming
  checkTravel(g,()=>{})
  refresh()
 })
 assert.deepEqual(await status(),[false,true,false])
 await p.keyboard.press('m')
 await p.locator('[data-map="battles"]').tap()
 assert.match(await p.locator('.sail-report').innerText(),/Resume course/)
 await p.locator('.sail-report').tap()
 assert.deepEqual(await status(),[true,false,false])
 if(reports.length)console.log(JSON.stringify(reports))
 assert.equal(reports.length,0)
 await p.close()
}).catch(e=>{console.error(e);process.exitCode=1})
