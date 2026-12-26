'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')
const save=fs.readFileSync(process.argv[2]||'fixture.json','utf8')

browserTest(async({load})=>{
 for(const [mode,count,width,height] of [['clash',18,390,844],['siege',36,844,390],['grand',60,1440,810]]){
  const p=await load({save,title:true,width,height,touch:width<1000})
  const click=selector=>width<1000?p.locator(selector).tap():p.locator(selector).click()
  const open='[data-do="practice:open"]'
  const shot=async name=>{
   if(!process.env.SNAPS)return
   await p.screenshot({path:process.env.SNAPS+'-'+name+'-'+mode+'.png'})
  }
  await p.evaluate(()=>{game.w.draw(.03,game.c,[])})
  await shot('welcome')
  await click(open)
  await shot('practice')
  await p.keyboard.press('Escape')
  await p.locator(open).waitFor()
  await click(open)
  const rects=await p.locator('#welcome button').evaluateAll(nodes=>nodes.map(b=>{
   const r=b.getBoundingClientRect()
   return [r.left,r.top,r.right,r.bottom]
  }))
  for(const [x,y,X,Y] of rects)assert.ok(x>=0&&X<=width&&y>=0&&Y<=height,'Button outside screen '+[x,y,X,Y])
  await click('[data-do="practice:'+mode+'"]')
  await p.locator('#hud').waitFor()
  const start=await p.evaluate(()=>{
   const {g,paint,ship}=game
   for(let i=0;i<4;i++)paint(.03,performance.now())
   return {name:g.quickBattle?.title,event:g.conflicts[0].count,ships:g.ships.length,crew:ship().crew}
  })
  const sound=await p.evaluate(async()=>{
   const {sound}=game
   await sound.ready
   const clip=sound.foley?.data
   return {rate:clip?.sampleRate,channels:clip?.numberOfChannels,duration:clip?.duration,loop:!!sound.foley?.surf?.loop}
  })
  assert.ok(sound.rate>=32000&&sound.channels===2&&sound.duration>=23.87&&sound.loop,JSON.stringify(sound))
  console.log('Sea and battle sound',sound)
  await shot('opening')
  assert.equal(start.event,count)
  assert.equal(start.ships,count+1)
  const result=await p.evaluate(()=>{
   const {g,paint,before,after,ocean,input,ship}=game
   let peak=0
   for(let i=0;i<142;i++){
    input(.033);before(.033);ocean(.033);after()
    peak=Math.max(peak,g.balls?.length||0)
    if(i%8===0)paint(.033,performance.now())
   }
   paint(.033,performance.now())
   const time=g.t
   g.t=42
   after()
   return {time,peak,crew:ship().crew,events:g.conflicts.length}
  })
  await shot('salvo')
  assert.ok(result.peak>0&&result.events===1)
  await p.keyboard.press('p')
  await p.locator('#panel').waitFor()
  assert.equal(await p.locator('[data-do="save"]').count(),0)
  assert.equal(await p.evaluate(()=>!!game.saveNow(false)),false)
  assert.equal(await p.evaluate(()=>localStorage.getItem('pirates.meridian.1')),save)
  await click('header [data-do="show:Voyage"]')
  await click('[data-do="exit"]')
  await p.locator('[data-do="start:continue"]').waitFor({timeout:60000})
  assert.equal(await p.evaluate(()=>localStorage.getItem('pirates.meridian.1')),save)
  await click('[data-do="start:continue"]')
  assert.ok(await p.evaluate(()=>!game.g.quickBattle&&game.g.ships.length>100))
  console.log(mode,start,result,'save unchanged')
  await p.close()
 }
}).catch(e=>{console.error(e);process.exitCode=1})
