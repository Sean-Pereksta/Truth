'use strict'
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')
const button=name=>'[data-signal="'+name+'"]'
const open=p=>p.locator('.crew-signals').waitFor({timeout:4000})
const state=p=>p.evaluate(()=>[game.ship().soldierOrder,game.panel||'',!!document.querySelector('.crew-signals'),game.ship().fireEpoch||0,game.g.balls?.length||0])
async function center(el){
 const b=await el.boundingBox()
 assert.ok(b)
 return {x:b.x+b.width/2,y:b.y+b.height/2}
}
async function snap(p,name){
 if(process.env.SNAPS)await p.screenshot({path:process.env.SNAPS+'-'+name+'.png'})
 const fits=await p.evaluate(()=>Array.from(document.querySelectorAll('[data-signal]')).map(b=>{
  const {left,right,top,bottom}=b.getBoundingClientRect()
  return left>=0&&right<=innerWidth&&top>=0&&bottom<=innerHeight&&b.scrollHeight<=b.clientHeight+2
 }))
 assert.equal(fits.length,11)
 assert.ok(fits.every(Boolean),JSON.stringify(fits))
}
browserTest(async({load})=>{
 const p=await load()
 const {mouse,keyboard:k}=p
 await p.evaluate(()=>{game.refresh();game.paint(.03,performance.now())})
 await k.press('c');await open(p)
 await snap(p,'commands')
 await k.press('r')
 assert.deepEqual((await state(p)).slice(0,3),['boats','',false])
 await p.evaluate(async()=>{const {remap}=await mod('preferences');remap(game.g,'c',';')})
 const start=await state(p)
 await k.down(';')
 const a=await center(p.locator(button('cover')))
 await mouse.move(a.x,a.y)
 await k.up(';')
 assert.deepEqual(await state(p),['cover','',false,start[3]+1,0])
 await k.down(';');await mouse.move(640,360);await p.waitForTimeout(310);await k.up(';')
 assert.deepEqual(await state(p),['cover','',false,start[3]+1,0])
 await p.evaluate(()=>{
  const buttons=Array.from({length:16},()=>({pressed:false}))
  const pad={buttons,axes:[0,0,0,0],index:0,id:'USB Gamepad',connected:true}
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]})
  window.padTest=(ids,x=0,y=0)=>{
   buttons.forEach((b,i)=>b.pressed=ids.includes(i))
   pad.axes=[x,y,0,0]
   game.input(.05)
  }
  padTest([]);padTest([8,4])
 })
 await open(p)
 await p.evaluate(()=>padTest([8,4],0,-1))
 await p.waitForSelector(button('free')+'.selected',{timeout:4000})
 await p.evaluate(()=>padTest([]))
 await p.waitForSelector('.crew-signals',{state:'detached',timeout:4000})
 assert.deepEqual(await state(p),['free','',false,start[3]+2,0])
 await p.close()
 console.log('Crew wheel: tap, hotkey, remapped hold, neutral cancel and simulated View + LB OK')
 for(const [width,height] of [[390,844],[844,390]]){
  const p=await load({width,height,touch:true})
  await p.evaluate(()=>{game.refresh();game.paint(.03,performance.now())})
  const trigger=p.locator('#tools [data-do="key:o"]')
  const b=await center(trigger)
  const cdp=await p.context().newCDPSession(p)
  const send=(type,point)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:point?[{...point,id:2}]:[]})
  await send('touchStart',b)
  await open(p)
  await send('touchMove',await center(p.locator(button('boats'))))
  await p.waitForSelector(button('boats')+'.selected',{timeout:4000})
  await snap(p,'wheel'+width)
  await send('touchEnd')
  await p.waitForTimeout(135)
  assert.deepEqual((await state(p)).slice(0,3),['boats','',false])
  await trigger.tap({timeout:4000})
  assert.equal((await state(p))[1],'Orders')
  await p.close()
  console.log(width+'x'+height+' press, slide and release, no double action, tap Orders OK')
 }
}).catch(e=>{console.error(e);process.exitCode=1})
