'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

function controller(){
 const pad={axes:[0,0,0,0],id:'Standard USB gamepad',connected:true,index:0,
  buttons:Array.from({length:16},()=>({pressed:false,value:0,touched:false}))}
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pad.connected?[pad]:[]})
 window.testPad=pad
}
async function launchSeats(p,stack=false){
 await p.context().addInitScript(controller)
 await p.evaluate(controller)
 await p.locator('[data-do="setup:open"]').click()
 if(stack)await p.locator('[data-do="setup:axis:0"]').click()
 await p.locator('[data-do="setup:play:0"]').click()
 await p.locator('#local-play iframe').nth(1).waitFor()
 const frames=[]
 for(const i of [0,1]){
  const el=await p.locator('iframe[data-helm="'+i+'"]').elementHandle()
  const seat=await el.contentFrame()
  await seat.locator('#hud').waitFor({timeout:65000})
  frames.push(seat)
 }
 return frames
}
module.exports={controller,launchSeats}

if(require.main===module)browserTest(async({load})=>{
 for(const stack of [false,true]){
  const p=await load({width:1520,height:910,title:true})
  const [left,right]=await launchSeats(p,stack)
  const ready=()=>p.evaluate(()=>Array.from(document.querySelectorAll('iframe')).every(el=>{
   const view=el.contentWindow
   return view.game?.g?.captains?.length===2&&view.game.g.t>.2
  }))
  await p.waitForFunction(()=>window.frames[1]?.game?.g?.captains?.length===2&&window.frames[1].game.g.t>.2,undefined,{timeout:55000})
  assert.ok(await ready())
  const status=()=>p.evaluate(()=>{
   const [a,b]=[frames[0].game,frames[1].game],x=a.ship(),y=b.ship()
   return {shared:a.g.ships===b.g.ships&&a.g.ports[0]===b.g.ports[0],
    time:[a.g.t,b.g.t],funds:[a.g.gold,b.g.gold],owners:[x.owner,y.owner],
    ships:[x.name,y.name],range:[x.gunRange||100,y.gunRange||100],panels:[a.panel,b.panel],
    cameras:[a.c.yaw,b.c.yaw],ratio:[frames[0].innerWidth,frames[0].innerHeight]}
  })
  const initial=await status()
  assert.ok(initial.shared&&initial.time[0]===initial.time[1])
  assert.deepEqual(initial.owners,[0,1])
  assert.notEqual(initial.ships[0],initial.ships[1])
  assert.equal(initial.funds[0],initial.funds[1])
  assert.equal(initial.ratio[0]>1000,stack)
  // Parent calls both inputs on the same clock. Hold a range chord for
  // two frames, then move the camera after releasing View.
  await right.evaluate(()=>new Promise(resolve=>{
   const pad=testPad
   pad.buttons[8].pressed=pad.buttons[12].pressed=true
   requestAnimationFrame(()=>requestAnimationFrame(()=>{
    for(const b of pad.buttons)b.pressed=false
    pad.axes[2]=.78
    requestAnimationFrame(()=>requestAnimationFrame(()=>{pad.axes[2]=0;resolve()}))
   }))
  }))
  const after=await status()
  assert.equal(after.range[0],initial.range[0])
  assert.ok(after.range[1]>initial.range[1])
  assert.notEqual(after.cameras[1],initial.cameras[1])
  assert.ok(after.panels.every(v=>!v))
  await left.evaluate(()=>game.show('Chart'))
  const atMap=await status()
  assert.ok(atMap.panels[0]&&!atMap.panels[1])
  await right.evaluate(()=>{testPad.connected=false})
  await right.locator('.pad-lost').waitFor()
  await right.evaluate(()=>{testPad.connected=true})
  await right.locator('.pad-lost').waitFor({state:'hidden'})
  await left.evaluate(()=>game.show(''))
  const shot=await p.evaluate(()=>{
   const a=frames[0].game,b=frames[1].game
   const hits=[0,0]
   for(const [i,c] of [a,b].entries()){
    const emit=c.w.burst
    c.w.burst=(...args)=>{if(args[0]==='water')hits[i]++;emit(...args)}
   }
   a.g.emit('water',{x:a.ship().x+15,y:0,z:a.ship().z},{x:0,y:1,z:0},.2)
   const same=a.g.ships===b.g.ships
   a.saveNow(false);b.saveNow(false)
   return {hits,same,solo:!!localStorage.getItem('pirates.meridian.1')}
  })
  assert.deepEqual(shot,{hits:[1,1],same:true,solo:false})
  if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-split-'+stack+'.png'})
  console.log(stack?'stacked':'side by side',initial.ships,after.range,shot)
  await p.close()
 }
}).catch(e=>{console.error(e);process.exitCode=1})
