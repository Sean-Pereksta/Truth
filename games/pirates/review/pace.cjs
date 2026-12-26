'use strict'
// Pass a common fixture save, output prefix and optional case names.
// WebGL runs in a real browser. The timing surface is the same as frame()
// in tides.js. Setup and post-sample cleanup are excluded from percentiles.
const {browserTest}=require('./lab.cjs')
const fs=require('node:fs'),assert=require('node:assert/strict')
const [file,label,...selected]=process.argv.slice(2)
const sample=()=>require('node:os').cpus().reduce((s,cpu)=>{
 s.total+=Object.values(cpu.times).reduce((a,b)=>a+b)
 s.idle+=cpu.times.idle
 return s
},{total:0,idle:0})
const save=fs.readFileSync(file,'utf8')
const runs=+(process.env.RUNS||3),seconds=+(process.env.SECONDS||60)
async function measure({scenario,seconds}){
 const {g,c,w,ship,stepAboard,before,ocean,after,paint,input}=game
 const {stageBattle}=await mod('conflicts'),{sendBoats,evacuate,archive}=await mod('shore-war')
 const campaign=await mod('campaign'),arms=await mod('armory'),yard=await mod('mounts')
 const {sendRaid}=await mod('raid-boats')
 const s=ship(),p=g.ports[3],home=g.ports[0]
 Object.assign(s,{x:home.x-37,z:home.z+home.r+133,a:0,speed:8,sail:1})
 Object.assign(g.ships[1],{x:s.x+77,z:s.z-64,a:1.3,speed:6,sail:1})
 Object.assign(c,{yaw:-.35,pitch:.28,zoom:1.28,first:false})
 const battle=scenario==='battle'||scenario==='giant',scope=scenario==='scope'
 const rifle=arms.acquire(g,'osprey')
 let event,rotary,raids=0,landed=0
 reseed(12431)
 if(battle||scope||scenario==='return'){
  Object.assign(s,{x:2000,z:0,a:0,speed:0,sail:0})
  event=stageBattle(g,scenario==='giant'?60:battle?40:scope?24:12,{x:2000,z:-60})
  if(battle){
   const find=i=>g.ships.find(u=>u.id===event.ships[i])
   const fire=find(1)
   fire.hp=90;fire.fire=3
   evacuate(g,find(3))
   g.dock=0;g.gold+=24000
   yard.fitGatling(g,s,1);g.dock=null
   rotary=yard.swivel(s,1)
   if(rotary.type!=='gatling')throw Error('No rotary')
   s.deckOrder='Nearest'
   const target=event.ships.map(id=>g.ships.find(u=>u.id===id)).filter(b=>b.faction===3&&!b.abandoned&&b!==fire)
     .sort((a,b)=>v.dist(s,a)-v.dist(s,b))[0]
   raids=sendRaid(g,s,target,true)
  }
  if(scope){stepAboard(s);arms.equip(g,rifle.uid,2);game.syncWeapon(g,game.hero);c.first=true}
 }
 if(scenario==='assault'){
  Object.assign(s,{x:p.x,z:p.z+p.r+95,sail:0,speed:0,a:0})
  if(!g.war.includes(p.faction))g.war.push(p.faction)
  home.owned=true;home.faction=0
  campaign.recruit(g,0)
  const escort=v.spawn(g,7,-250,215)
  campaign.attach(g,g.council.captains[0],escort.id)
  campaign.dispatch(g,g.council.captains[0],'Patrol',0)
  landed=sendBoats(g,p)
 }
 const peak={balls:0,actors:0,particles:0,boats:0,marks:0},samples=[]
 const fx=stage.children.find(m=>m.geometry?.attributes?.origin&&m.geometry?.attributes?.tint)
 const next=()=>new Promise(r=>requestAnimationFrame(r))
 const start=await next()
 let prev=start,section=-1,live=0,serializations=0
 const countDraw=gpu.renderBufferDirect.bind(gpu)
 let actors=0,drawn=false
 gpu.renderBufferDirect=(camera,scene,geo,mat,object,group)=>{
  if(camera===cam){
   drawn=true
   if(object.isSkinnedMesh)actors+=object.userData.members?.length||1
   else if(object.isInstancedMesh&&(object.name.startsWith('Distant')||object.name==='Lower deck hands'||object.name==='Gun room watch'))actors+=object.count
  }
  return countDraw(camera,scene,geo,mat,object,group)
 }
 function cycle(elapsed){
  if(scenario==='harbor'){
   const part=Math.floor(elapsed/5)%6
   if(section!==part){
    section=part
    game.hero=null
    if(part!==0&&part!==5){
     stepAboard(s)
     if(part===2)Object.assign(game.hero,{level:1,y:s.deck-2.65,x:1.25})
     if(part===3){arms.equip(g,rifle.uid,2);game.syncWeapon(g,game.hero)}
     if(part===4&&s.topGuns?.length)game.hero.mount=s.topGuns[0]
    }
    c.first=!!game.hero
   }
   if(game.hero&&!game.hero.mount)game.hero.z=7*Math.cos(elapsed*.64)
   c.yaw=s.a-.32+.42*Math.cos(elapsed*.39);c.pitch=.17
  }
  if(scope||scenario==='harbor'&&section===3){
   if(!game.hero){stepAboard(s);game.syncWeapon(g,game.hero)}
   s.hp=s.max;s.flood=0;game.hero.hp=100
   Object.assign(game.hero,{aiming:true,scopeZoom:8,aimTime:1})
   c.yaw=-.6+.12*Math.sin(elapsed*.4);c.pitch=.025
  }
  if(battle)c.yaw=Math.sin(elapsed*.16)*1.5
  if(scenario==='assault'){
   const part=Math.floor(elapsed/4)%2
   if(part!==section){section=part;game.show(part?'Chart':'')}
   if(part&&Math.floor(elapsed*3)!==game.lastZoom){
    game.lastZoom=Math.floor(elapsed*3)
    const node=document.querySelector('article canvas,article svg')
    if(node){
     const box=node.getBoundingClientRect()
     node.dispatchEvent(new WheelEvent('wheel',{deltaY:elapsed%2<1?-65:65,clientX:box.left+box.width*(.5+.2*Math.sin(elapsed)),clientY:box.top+box.height*.52,bubbles:true,cancelable:true}))
    }
   }
  }
  if(scenario==='return'&&Math.floor(elapsed/12)!==section){
   section=Math.floor(elapsed/12)
   const copy=JSON.parse(JSON.stringify({...g,ports:archive(g)}))
   if(!copy.ships.length)throw Error('Empty save')
   serializations++
   if(section>0)Object.assign(s,{x:section%2?-170:2000,z:section%2?212:0})
  }
 }
 for(;;){
  const stamp=await next(),elapsed=(stamp-start)*.001
  const delta=stamp-prev,dt=Math.max(.001,Math.min(.115,delta*.001));prev=stamp
  const t0=performance.now()
  cycle(elapsed)
  input(dt)
  const steps=Math.ceil(dt/.034)
  if(!game.paused)for(let j=0;j<steps;j++){before(dt/steps);ocean(dt/steps);after();live++}
  const t1=performance.now()
  actors=0;drawn=false
  paint(dt,stamp)
  const t2=performance.now(),info=gpu.info.render
  if(elapsed>4){
   samples.push([delta,t1-t0,t2-t1,drawn?info.calls:0,drawn?info.triangles:0,actors])
   peak.balls=Math.max(peak.balls,g.balls?.length||0)
   peak.particles=Math.max(peak.particles,fx?.visible?fx.geometry.instanceCount:0)
   peak.boats=Math.max(peak.boats,g.cuttings?.length||0)
   peak.actors=Math.max(peak.actors,actors)
   peak.marks=Math.max(peak.marks,g.rounds?.length||0)
  }
  if(elapsed>=seconds+4)break
 }
 const stats={gpu:rendererName,scenario,seconds,width:gpu.domElement.width,height:gpu.domElement.height,
  quality:g.graphics.preset,frames:samples.length,over50:samples.filter(s=>s[0]>50).length,
  over100:samples.filter(s=>s[0]>100).length,peak,ships:event?.count,men:event?.crew,raids,landed,
  rounds:rotary?.volley,live,serializations,elapsedGame:+(g.t-13).toFixed(2),...gpu.info.memory}
 for(const [i,k] of ['frame','simulation','draw','calls','triangles','actors'].entries()){
  const a=samples.map(s=>s[i]).sort((a,b)=>a-b)
  stats[k]=[.5,.95,.99].map(q=>+a[Math.floor(q*a.length)].toFixed(2))
 }
 if(game.panel)game.show('')
 game.helm()
 Object.assign(ship(),{x:-5200,z:2800,speed:0,sail:0})
 for(let j=0;j<12;j++){g.t+=.6;paint(.6,performance.now())}
 await next()
 window.gc?.()
 stats.cleanup={...gpu.info.memory,heapMB:Math.round(performance.memory.usedJSHeapSize/1048576)}
 return stats
}
browserTest(async({browser,load})=>{
 const cases=selected.length?selected:['giant','harbor','battle','scope','assault','return']
 for(const scenario of cases)for(let run=1;run<=runs;run++){
  const page=await load({save})
  const first=sample()
  const stats=await page.evaluate(measure,{scenario,seconds})
  const last=sample()
  stats.systemCpuPct=+(100-100*(last.idle-first.idle)/(last.total-first.total)).toFixed(1)
  if(scenario==='giant')assert.equal(stats.ships,60)
  if(scenario==='assault')assert.ok(stats.landed>0)
  const result={run,browser:browser.version(),label,...stats}
  console.log(JSON.stringify(result))
  fs.appendFileSync(label+'.jsonl',JSON.stringify(result)+'\n')
  await page.close()
 }
}).catch(e=>{console.error(e);process.exitCode=1})
