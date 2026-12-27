const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:1440,height:810})
 await page.evaluate(async()=>{
  const {g,input}=game
  Object.assign(g,{t:125,gold:34000})
  const p={id:'Xbox',index:0,connected:true,buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0,0,0]}
  Object.defineProperty(navigator,'getGamepads',{value:()=>[p]})
  window.drive=(ids,n=1)=>{p.buttons.forEach((b,i)=>b.pressed=ids.includes(i));for(let i=0;i<n;i++)input(1/30)}
  window.tap=i=>{drive([i]);drive([])}
  const {attach,recruit}=await mod('campaign')
  g.ports[0].owned=true
  window.contact=v.spawn(g,7,500,-1075,3)
  recruit(g,0)
  for(let i=0;i<7;i++){
   const s=v.spawn(g,5,15+i*42,-160)
   if(i<3)attach(g,g.council.captains[0],s.id)
  }
  window.measure=(selector)=>{
   return [...document.querySelectorAll(selector)].filter(n=>n.offsetWidth).map(n=>{
    const a=n.getBoundingClientRect(),x=a.x+a.width*.5,y=a.y+a.height*.5
    return [n.textContent.slice(0,20),x,y,Math.min(a.x,a.y,innerWidth-a.right,innerHeight-a.bottom),n.contains(document.elementFromPoint(x,y)),n.scrollWidth-n.clientWidth]
   }).filter(([_,x,y,gap,hit,wide])=>gap<-.01||!hit||wide>2)
  }
 })
 for(const [w,h] of [[1440,810],[1024,600],[640,670],[390,844],[844,390],[480,320],[320,568]]){
  await page.setViewportSize({width:w,height:h})
  await page.evaluate(()=>{game.show('Chart');drive([]);tap(11);drive([2],12);drive([])})
  await page.waitForTimeout(160)
  const check=async q=>(await page.evaluate(q=>measure(q),q)).map(v=>[v[0],Math.round(v[3]),v[4],v[5]])
  const keys=await page.locator('#orders-veil kbd:visible').count()
  assert.equal(keys,7,w+' × '+h+' controller legends')
  assert.deepEqual(await check('#orders-veil button,#orders-veil kbd'),[],w+' × '+h+' wheel')
  await page.evaluate(()=>{tap(1);game.chart.track(contact)})
  assert.deepEqual(await check('#chart-card .passage-actions button,#chart-card .passage-actions kbd'),[],w+' × '+h+' travel')
  await page.evaluate(()=>{drive([2],12);drive([])})
  assert.equal(await page.locator('#orders-veil kbd:visible').count(),8)
  assert.deepEqual(await check('#orders-veil button,#orders-veil kbd'),[],w+' × '+h+' ship actions')
  await page.evaluate(()=>{
   tap(1)
   const field=document.querySelector('#find-island input')
   field.value=game.g.ports[0].name;field.dispatchEvent(new Event('input'))
   document.querySelector('#find-island [data-map="port:0"]').click()
  })
  if(process.env.SNAPS)await page.screenshot({path:process.env.SNAPS+'-port-'+w+'.png'})
  assert.equal(await page.locator('#port-compass button:visible').count(),8)
  assert.deepEqual(await check('#port-compass button,#port-compass kbd'),[],w+' × '+h+' harbor')
  await page.evaluate(()=>{tap(1);game.chart.muster('Siege',game.g.ports[2]);drive([]);tap(2)})
  await page.waitForTimeout(160)
  assert.ok(await page.locator('[data-map=commitCall]').isVisible())
  assert.deepEqual(await check('[data-map=commitCall]'),[],w+' × '+h+' send')
  await page.evaluate(()=>{tap(1);tap(1)})
  assert.deepEqual(await check('.chart-tools button,.general-attack,[data-map=signal]'),[],w+' × '+h+' chart')
  console.log(w,'×',h,'wheel, labels, confirmation and chart passed')
  await page.evaluate(()=>{game.show('')})
 }
})
