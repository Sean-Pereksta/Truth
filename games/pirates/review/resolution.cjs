'use strict'
// Exercise the actual Voyage control, presentation and save path. Synthetic
// timestamps make this deterministic on both fast and slow WebGL hosts.
const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:960,height:540})
 await page.evaluate(()=>game.show('Voyage'))
 await page.locator('[data-do="quality:auto"]').click()
 const result=await page.evaluate(()=>{
  const {g,show,input,w,c,paint}=game,canvas=gpu.domElement
  const key='pirates.meridian.1'
  const auto=()=>!!document.querySelector('[data-do="quality:auto"].on')
  if(!auto())throw Error('Auto was not selected')
  show('');input(0)
  const scale=()=>{
   const r=canvas.getBoundingClientRect()
   return [canvas.width,canvas.height,r.width,r.height,cam.aspect]
  }
  const before=scale(),draw=w.draw
  // Skip intermediate GPU work, then draw at every observed size.
  w.draw=()=>{}
  let time=0
  function frames(n,dt){
   for(let i=0;i<n;i++)paint(dt/1000,time+=dt)
   if(!game.paused)draw(.016,c,[])
   return scale()
  }
  const busy=frames(66,30)
  game.saveNow(false)
  const save=localStorage.getItem(key)
  show('Voyage');input(0)
  const label=document.querySelector('[data-do="quality:auto"]').parentElement.innerText
  const paused=frames(320,16)
  show('');input(0)
  const recovered=frames(380,16)
  show('Voyage');game.action('quality:0.8');show('');input(0)
  const manual=frames(220,42)
  w.draw=draw
  return {before,busy,paused,recovered,manual,label,save,preset:g.graphics.preset}
 })
 const {before,busy,paused,recovered,manual,label,save,preset}=result
 console.log({before,busy,paused,recovered,manual,label,preset})
 assert.equal(preset,'High')
 assert.deepEqual(before,[960,540,960,540,960/540])
 assert.deepEqual(busy,[864,486,...before.slice(2)])
 assert.deepEqual(paused,busy)
 assert.deepEqual(recovered,before)
 assert.deepEqual(manual,[768,432,...before.slice(2)])
 assert.match(label,/90%/)
 assert.equal(JSON.parse(save).settings.adaptive,true)
 await page.close()
 const next=await load({width:390,height:740,save})
 await next.evaluate(()=>game.show('Voyage'))
 const button=next.locator('[data-do="quality:auto"].on')
 assert.equal(await button.count(),1)
 const bounds=await button.boundingBox()
 assert.ok(bounds.x>=0&&bounds.x+bounds.width<=390)
 await button.scrollIntoViewIfNeeded()
 await next.locator('[data-do="quality:1"]').click()
 assert.equal(await button.count(),0)
 await next.evaluate(()=>game.saveNow(false))
 assert.equal(await next.evaluate(()=>JSON.parse(localStorage.getItem('pirates.meridian.1')).settings.adaptive),false)
}).catch(e=>{console.error(e);process.exitCode=1})
