const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:1360,height:764})
 const before=await page.evaluate(async()=>{
  const {g,c,w,ship,stepAboard,muskets,refresh}=game
  const {acquire,equip}=await mod('armory')
  g.view.flash=g.view.bob=false
  const s=ship(),b=v.spawn(g,10,2074,0,3)
  Object.assign(g,{t:13,day:.39,weather:.14,wind:.6,engaged:true,ships:[s,b]})
  Object.assign(s,{x:2000,z:0,a:0,sail:0,speed:0,watchSide:-1,soldierOrder:'hold'})
  Object.assign(b,{a:0,watchSide:1,soldierOrder:'hold',musketeers:0})
  const item=acquire(g,'heavyMusket')
  stepAboard(s);equip(g,item.uid,2)
  const h=game.hero
  game.syncWeapon(g,h)
  Object.assign(h,{x:s.beam*.5-1.02,y:s.deck,z:2.8,a:-Math.PI/2,draw:0,action:'aim',aiming:true,
   aimTime:1,steady:1,breath:1,move:0,pitch:-.011})
  Object.assign(c,{first:true,yaw:-Math.PI/2,pitch:-.011})
  window.draw=()=>{
   for(let i=0;i<4;i++){muskets.prepare(h,null);muskets.pose(h,.04);w.draw(.04,c,[h])}
   refresh()
   return [h.weapon.name,cam.position.y,w.muzzleOf(h).y,h.duck?.value,h.aiming]
  }
  for(let i=0;i<7;i++)game.before(1/30)
  return draw()
 })
 const snap=async name=>{if(process.env.SNAPS)await page.screenshot({path:process.env.SNAPS+'/'+name+'.png'})}
 console.log(before);await snap('musket')
 await page.keyboard.press('c')
 const low=await page.evaluate(()=>{for(let i=0;i<6;i++)game.before(.0333);return draw()})
 console.log('Keyboard',low)
 assert.equal(low[0],'Heavy Musket')
 assert.ok(low[4])
 for(const k of [1,2])assert.ok(Math.abs((before[k]-low[k])-.42)<.01)
 await snap('crouched')
 const res=await page.evaluate(()=>{
  const p={id:'Xbox',index:0,connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0,0,0]}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[p]})
  window.press=(...ids)=>{p.buttons.forEach((b,i)=>b.pressed=ids.includes(i));game.input(1/30)}
  press(8,3);press()
  for(let i=0;i<7;i++)game.before(1/30)
  const raised=draw()
  press(8,3);press()
  for(let i=0;i<7;i++)game.before(1/30)
  return {raised,low:draw()}
 })
 console.log(res)
 assert.ok(Math.abs((res.raised[1]-res.low[1])-.42)<.01)
 assert.ok(Math.abs((res.raised[2]-res.low[2])-.42)<.01)
 await page.evaluate(()=>{game.c.first=false;game.hero.aiming=false;return draw()})
 await snap('pose')
})
