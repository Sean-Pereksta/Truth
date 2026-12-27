'use strict'
const {browserTest}=require('./lab.cjs'),assert=require('node:assert/strict')
async function seed(page,n=6){
 return page.evaluate(async n=>{
  const {g}=game,{recruit,attach}=await mod('campaign'),{sendOrder,prepareOrder}=await mod('expedition'),{roster}=await mod('flotillas')
  g.gold=6000;g.war.push(4)
  const positions=[[111,-554],[-511,93],[412,135],[-256,-311],[367,522],[987,312]]
  g.ports[3].surveyed=true
  for(let i=0;i<n;i++){
   if(i<6)recruit(g,i)
   else g.council.captains.push({id:i,name:i===126?'Hawke':'Captain '+i,rank:1,fleetName:i===126?'Ruby Fleet':'Division '+i,navigation:80,gunnery:80,discipline:85,retreat:20})
   const a=g.council.captains[i]
   const [x,z]=positions[i]||[3000+i*15,600]
   if(i<2)a.rank=3
   for(let j=0;j<(i===0?5:i===1?3:1);j++){
    const ship=v.spawn(g,11+i%4,x-64*(j%2),z+43*j)
    if(i===126)ship.name='Eider'
    ship.a=i*.65+.08*j;ship.speed=6
    attach(g,a,ship.id)
   }
  }
  const out=[]
  for(const [i,kind,p] of [[0,'Invade',3],[1,'Defend',0]]){
   const rows=[roster(g)[i]]
   const plan=prepareOrder(g,rows,kind,{port:g.ports[p]})
   if(plan.error)throw Error(plan.error)
   out.push(sendOrder(g,rows,plan,console.log))
  }
  game.show('Fleet')
  return out
 },n)
}
browserTest(async({load})=>{
 const p=await load({width:1310,height:768,touch:true})
 await seed(p,130)
 await p.waitForLoadState('networkidle')
 const list=p.locator('#fleet-list'),term=p.locator('#fleet-search')
 const view=()=>p.evaluate(()=>[document.querySelector('#caribbean').toDataURL().slice(-850),game.c.zoom,game.g.council.captains.filter(c=>c.mission).length])
 const state=async()=>list.evaluate(l=>({n:l.querySelectorAll('button').length,top:l.scrollTop,active:l.getAttribute('aria-activedescendant'),last:l.querySelector('[data-fleet]:last-child')?.dataset.index}))
 const type=async(value,expected)=>{await term.fill(value);if(expected)await p.waitForSelector('[data-fleet="'+expected+'"]',{timeout:5000})}
 await list.focus()
 await p.keyboard.press('End')
 await p.waitForTimeout(200)
 const last=await state()
 assert.equal(last.last,'130')
 assert.ok(last.n<19)
 await list.hover()
 await p.mouse.wheel(0,-498)
 await p.waitForTimeout(350)
 const initial=await state()
 assert.ok(initial.top<last.top)
 const before=await view()
 for(const value of ['  haWkE ','   RuBy Fle  ',' EIdEr','  idE'])await type(value,'c126')
 await type('xyzzy123456')
 assert.equal(await p.locator('.empty-chart').count(),1)
 await p.locator('.find-fleet [data-map="reset"]').click()
 assert.equal((await state()).top,initial.top)
 assert.deepEqual(await view(),before)
 await type('  EidEr','c126')
 await p.locator('[data-fleet="c126"]').click()
 assert.match(await p.locator('#chart-card').innerText(),/Hawke/)
 await p.evaluate(()=>{game.g.council.captains[125].name='Hawke';game.g.council.captains[124].name='Hawker';game.g.t+=.3})
 await type(' HawKE ')
 assert.equal(await p.locator('[data-fleet]').count(),3)
 assert.equal(await p.locator('[data-fleet]').first().getAttribute('data-fleet'),'c125')
 await p.waitForTimeout(450)
 assert.equal(await p.locator('[data-fleet="c126"]').getAttribute('aria-selected'),'true')
 assert.deepEqual((await view()).slice(1),before.slice(1))
 await type('')
 await p.keyboard.press('ArrowDown')
 const pad=async(b,xy=[0,0])=>p.evaluate(([b,xy])=>game.chart.pad(b===null?[]:[b],i=>xy[i]||0,.1),[b,xy])
 // Enter the roster first. On the chart the shoulder buttons zoom.
 await pad(14)
 assert.equal(await list.evaluate(l=>document.activeElement===l),true)
 for(let k=0;k<22;k++)await pad(5)
 assert.equal((await state()).last,'130')
 await pad(12);await pad(0);await pad(null,[.9,-.25])
 assert.equal(await p.locator('#chart-cursor').isVisible(),true)
 await pad(4);await pad(5)
 await p.setViewportSize({width:390,height:844})
 await pad(14)
 assert.ok(await list.isVisible())
 const client=await p.context().newCDPSession(p)
 const swipe=async points=>{
  const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
  await touch('touchStart',points[0])
  for(const q of points.slice(1)){await touch('touchMove',q);await p.waitForTimeout(18)}
  await touch('touchEnd',[])
  await p.waitForTimeout(350)
 }
 const box=await list.boundingBox()
 await swipe(Array.from({length:12},(_,i)=>[{x:box.x+90,y:box.y+90+i*23}]))
 assert.ok((await state()).top<initial.top)
 await p.locator('.fleet-heading .drawer-toggle').tap()
 const prior=await view()
 await swipe(Array.from({length:10},(_,i)=>[{id:1,x:145-i*9,y:282-i*8},{id:2,x:225+i*9,y:320+i*8}]))
 assert.notDeepEqual((await view())[0],prior[0])
 console.log('PASS',last,initial,await state(),'130 captains, no unintended orders, live selection, wheel, keyboard, pad input, touch swipe + pinch')
}).catch(e=>{console.error(e);process.exitCode=1})
