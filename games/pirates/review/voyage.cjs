'use strict'
const fs=require('node:fs'),assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')

// A fixture made on the older revision, without the benchmark's opt-out.
// Let the real migration deploy the new prizes exactly once.
const save=JSON.parse(fs.readFileSync(process.argv[2]||'fixture.json','utf8'))
delete save.admiralsDeployed
const start=save.prizes
async function take(i){
 const {g,ship,w,paint}=game
 const {spawn}=await mod('voyage')
 const {breach}=await mod('hull-damage')
 const {muster,releaseParty,landCaptain,advanceParty,awardPrize,standDown}=await mod('boarding')
 const {musketHit,fightTick}=await mod('brawl')
 const {swingRoute}=await mod('traversal')
 const {prizeColors}=await mod('fort')
 const {killGunner,gunsOnSide,gunManned}=await mod('stations')
 const f=ship()
 Object.assign(f,{x:-5100,z:2900,a:0,speed:0,sail:0})
 const b=spawn(g,10,f.x+18,f.z,3)
 Object.assign(b,{musketeers:0,crew:1,assault:0,a:0,sail:0,speed:0})
 if(!g.war.includes(3))g.war.push(3)
 const show=()=>paint(.03,performance.now())
 show()
 g.link=b.id;g.side=1
 const fight=muster(f,b,1),swing=swingRoute(f,b,1)
 releaseParty(fight);swing.p=1
 const hero={host:f,hero:true,hp:100,a:0,swing}
 if(!landCaptain(fight,hero))throw Error('No landing')
 const victim=fight.members.find(u=>u.foe)
 for(let k=0;k<500&&victim.entering;k++)advanceParty(fight,.04)
 musketHit(fight,fight.hero,victim,180,(kind,u,source)=>{
  if(kind==='blood')w.fall(u,source)
 })
 if(fightTick(fight,.02)!=='win')throw Error('Deck still contested')
 const gold=g.gold,prizes=g.prizes
 let colors=false
 for(let n=0;n<90&&!colors;n++){
  colors=prizeColors(fight,.05,f.color);g.t+=.05
  if(n%10===0)w.draw(.05,game.c,[hero],b)
 }
 if(!colors||!awardPrize(g,fight)||awardPrize(g,fight))throw Error('Prize or double award')
 standDown(fight);game.helm()
 const gun=gunsOnSide(f,1).find(gun=>gunManned(f,gun))
 if(!gun||!killGunner(f,gun,g.t))throw Error('No gunner')
 breach(b,6,1.77,1.1,.4,i+1)
 show()
 const ret={prizes:g.prizes,delta:g.gold-gold,claims:g.prizes-prizes,id:b.id,gun:gun.id,
  vacancy:f.vacancies?.[gun.id],marks:b.holes.length}
 if(!game.saveNow(false))throw Error('Save failed')
 const raw=localStorage.getItem('pirates.meridian.1')
 if(/Fallen sailor|gunWatch|Dropped musket/.test(raw))throw Error('Render record in save')
 return ret
}

async function losePort(){
 const {g,ship,paint}=game
 const {spawn}=await mod('voyage'),{battleCourse,battleReports}=await mod('battle-reports')
 const home=g.ports[0],f=ship()
 Object.assign(home,{owned:true,fort:0,faction:0,occupation:{faction:3,since:g.t-12}})
 Object.assign(f,{x:home.x-1800,z:home.z+500,speed:0,sail:0,a:0})
 // Isolate the final bombardment so no nearby patrol can win it instead.
 g.ships=[f];g.conflicts=[];g.balls=[];g.cuttings=[]
 const enemy=spawn(g,10,home.x,home.z+home.r+78,3)
 Object.assign(enemy,{a:-Math.PI*.5,raid:0,bombarded:g.t-9,crew:40})
 if(!g.war.includes(3))g.war.push(3)
 g.course=battleCourse(g,'p0')
 if(g.course?.relief!==0)throw Error('Missing relief voyage')
 g.fast=true
 const t=g.t
 game.show('Chart')
 game.chart.battles()
 const messages=[]
 const {simulate}=await mod('admiralty')
 for(let i=0;i<50;i++){
  simulate(g,.033,s=>messages.push(s),game.sound)
  if(i%8===0)paint(.033,performance.now())
 }
 game.show('')
 f.sail=1
 for(let i=0;i<36;i++){
  game.before(.033);game.ocean(.033);game.after()
  if(i%8===0)paint(.033,performance.now())
 }
 return {name:home.name,held:home.owned,faction:home.faction,relief:!!g.course,fast:!!g.fast,
  report:battleReports(g).some(v=>v.key==='p0'),messages,underWay:f.speed>0,elapsed:g.t-t}
}

browserTest(async({load})=>{
 const p=await load({save:JSON.stringify(save)})
 const dev=await p.context().newCDPSession(p)
 const listeners=async()=>{
  const counts=[]
  for(const expression of ['window','document','document.querySelector("#ocean")']){
   const {result}=await dev.send('Runtime.evaluate',{expression})
   const list=await dev.send('DOMDebugger.getEventListeners',{objectId:result.objectId,depth:0})
   counts.push(list.listeners.length)
   await dev.send('Runtime.releaseObject',{objectId:result.objectId})
  }
  return counts
 }
 let baseline
 for(let i=1;i<=3;i++){
  const capture=await p.evaluate(take,i)
  assert.equal(capture.delta,240);assert.equal(capture.claims,1)
  assert.equal(capture.prizes,start+i)
  assert.ok(capture.vacancy&&capture.marks>0)
  await p.reload({timeout:90000})
  await p.locator('[data-do="start:continue"]').click()
  await p.locator('#hud').waitFor()
  const check=await p.evaluate(({id,gun})=>{
   const {g,ship,paint}=game
   const b=g.ships.find(b=>b.id===id)
   for(let n=0;n<3;n++)paint(.02,performance.now())
   return {claims:g.prizes,admirals:g.ships.filter(s=>s.major).length,owners:b.faction,prize:b.prize,
    holes:b.holes.length,vacancy:ship().vacancies?.[gun],atHelm:!game.hero&&!game.panel}
  },capture)
  assert.deepEqual(check,{claims:start+i,admirals:12,owners:0,prize:true,holes:capture.marks,
   vacancy:capture.vacancy,atHelm:true})
  const list=await listeners()
  baseline??=list
  assert.deepEqual(list,baseline)
  console.log('Saved and reloaded prize',i,check,'listeners',list)
 }
 const outcome=await p.evaluate(losePort)
 console.log('Raid',outcome)
 assert.equal(outcome.faction,3)
 assert.ok(!outcome.held&&!outcome.relief&&!outcome.fast&&!outcome.report)
 assert.ok(outcome.underWay&&outcome.elapsed>2.7)
 assert.equal(outcome.messages.filter(x=>x.includes('fell to raiders')).length,1)
}).catch(e=>{console.error(e);process.exitCode=1})
