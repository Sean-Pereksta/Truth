'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

// No battle fixture. Use the campaign's actual first dispatch and both
// hostile ships parked within the starting fast-sailing perimeter.
browserTest(async({load})=>{
 const p=await load({width:1320,height:800,touch:true})
 const shot=async label=>{
  await p.waitForTimeout(250)
  if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-'+label+'.png'})
 }
 await p.keyboard.press('m')
 await p.locator('[data-map="battles"]').click()
 const watch=p.locator('#chart-card [data-do="clock"]')
 assert.match(await watch.innerText(),/Watch for battles/)
 await shot('first-watch')
 await watch.click()
 assert.match(await watch.innerText(),/Pause/)
 const live=await p.evaluate(()=>{
  game.input(.03)
  if(game.paused)throw Error('Frozen clock')
  game.g.t=11.93
  for(let i=0;i<6;i++){
   game.before(.03);game.ocean(.03);game.after()
  }
  return game.chart.live
 })
 assert.ok(live)
 const sail=p.locator('#chart-card .sail-report[data-do^="cmd:intercept:"]')
 await p.locator('#chart-card [data-do^="cmd:intercept:"][data-do$=":normal"]').waitFor()
 await sail.waitFor()
 assert.ok(await p.locator('.dispatch').count()>=2)
 assert.match(await p.locator('.dispatch.reading').innerText(),/Siege|Invasion/)
 assert.ok(!await p.evaluate(()=>game.g.course))
 await shot('first-dispatch')
 await sail.click()
 const read=()=>p.evaluate(()=>[game.panel||'',!!game.g.course,!!game.g.fast,!!game.g.course?.departing])
 assert.deepEqual(await read(),['',true,false,true])
 await p.evaluate(()=>{game.input(.02);game.refresh()})
 await shot('first-helm')
 await p.keyboard.press('6')
 assert.deepEqual(await read(),['',true,false,false])
 await p.keyboard.press('m')
 await p.locator('[data-map="battles"]').click()
 await sail.click()
 assert.deepEqual(await read(),['',true,false,true])
 // Move beyond the starting patrol. A second approach may slow down again
 // and must stay at combat speed for the remainder of this voyage.
 await p.evaluate(()=>{
  Object.assign(game.ship(),{x:-5200,z:2800})
  game.g.t+=.5
  game.input(.03);game.before(.03);game.ocean(.03);game.after()
 })
 assert.deepEqual(await read(),['',true,true,false])
 await p.keyboard.down('a')
 await p.evaluate(()=>{game.input(.03);game.before(.03)})
 await p.keyboard.up('a')
 assert.deepEqual(await read(),['',false,false,false])
 console.log('Fresh dispatch, live clock, siege focus, waiting for safe water, speed cancellation and manual steering OK')
}).catch(e=>{console.error(e);process.exitCode=1})
