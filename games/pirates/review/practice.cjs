'use strict'
// Additional player-facing runs on the title screen encounters. Launch the
// scenario using its real button and let the helm carry the ship into range.
// Do not combine these measurements with a 161-ship campaign comparison.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')
const file=process.argv[2]||'practice.jsonl'
const seconds=+(process.env.SECONDS||60),runs=+(process.env.RUNS||3)
const entries=[['grand',60,'High'],['siege',36,'High'],['clash',18,'High'],['grand',60,'Medium']]
const only=process.argv.slice(3)
const setups=only.length?entries.filter(([mode,,q])=>only.includes(mode+q)):entries
if(only.length&&only.length!==setups.length)throw Error('Choose from grandHigh, siegeHigh, clashHigh, grandMedium')
const prior=fs.existsSync(file)?fs.readFileSync(file,'utf8').trim().split(/\r?\n/).filter(Boolean).map(s=>JSON.parse(s)):[]
async function measure({seconds,q}){
 const {g,show,action}=game
 if(g.graphics.preset!==q){
  show('Graphics')
  action('graphics:preset:'+q)
  show('Voyage')
  action('quality:'+({High:1,Medium:.8,Low:.55})[q])
  show('')
 }
 const next=()=>new Promise(r=>requestAnimationFrame(r))
 const start=await next(),frames=[]
 const event=g.quickBattle,initial=g.ships.length
 let prev=start,peak=0,pause=0,live=0,first
 for(;;){
  const stamp=await next(),elapsed=(stamp-start)/1000
  advanceFrame(stamp)
  if(elapsed>4){
   first??=g.t
   if(game.paused)pause++
   else{
    frames.push(stamp-prev)
    live+=stamp-prev
    peak=Math.max(peak,g.balls?.length||0)
   }
  }
  prev=stamp
  if(elapsed>=seconds+4)break
 }
 const saved=!!localStorage.getItem('pirates.meridian.1')
 frames.sort((a,b)=>a-b)
 const gl=gpu.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info')
 const times=[.5,.95,.99].map(k=>+frames[Math.floor(k*frames.length)].toFixed(1))
 return {event:event.title,initial,quality:g.graphics.preset,width:gpu.domElement.width,height:gpu.domElement.height,
  renderer:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER),fps:+(1000*frames.length/live).toFixed(2),
  times,slow:frames.filter(n=>n>50).length,frames:frames.length,live:+(live/1000).toFixed(1),
  sim:+(g.t-first).toFixed(1),peak,pause,saved}
}
browserTest(async({load,browser})=>{
 for(let run=1;run<=runs;run++){
  const order=run%2?setups:[...setups].reverse()
  for(const [mode,count,q] of order){
   if(prior.some(a=>a.seconds===seconds&&a.run===run&&a.mode===mode&&a.quality===q))continue
   const page=await load({title:true})
   await page.locator('[data-do="practice:open"]').click()
   await page.locator('[data-do="practice:'+mode+'"]').click()
   await page.locator('#hud').waitFor()
   const result=await page.evaluate(measure,{seconds,q})
   assert.equal(result.initial,count+1)
   assert.equal(result.quality,q)
   assert.equal(result.width,q==='High'?1280:1024)
   assert.equal(result.saved,false)
   assert.equal(result.pause,0)
   assert.ok(result.sim>0&&result.peak>0)
   const item={browser:browser.version(),run,mode,seconds,...result}
   fs.appendFileSync(file,JSON.stringify(item)+'\n')
   console.log(run,mode,q,result.times,result.slow,result.frames)
   await page.close()
  }
 }
}).catch(e=>{console.error(e);process.exitCode=1})
