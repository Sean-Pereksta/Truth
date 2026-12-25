import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,classes,flagship,spawn,fleet,dist,pier} from './voyage.js'
import {purchase,harbor,initYards,tickYards,yardReport,yardStatus,tavern,tavernRoster,charterQuote,charterFleet} from './harbor.js'
import {managePrize} from './flotilla.js'

test('Large commissions charge the same premium locally and in remote squadrons',()=>{
  const g=newGame(),p=g.ports[0]
  Object.assign(p,{owned:true,level:5})
  assert.deepEqual([0,5,8,23,29].map(i=>classes[i].cost),[300,1325,2540,1480,1920])
  assert.deepEqual([16,17,18,28].map(i=>classes[i].cost),[38000,52000,70000,46000])
  assert.match(harbor(g,p,'Shipyard'),/70,000 g/)
  g.gold=69999
  purchase(g,p,'launch',18)
  assert.equal(p.yard.length,0)
  assert.equal(g.gold,69999)
  g.reserve=20
  const quote=charterQuote(g,p,[18,16,28])
  assert.equal(quote.total,70000+38000+46000-20*8)
  assert.equal(charterFleet(g,p,[18,16,28]),false)
  assert.equal(g.reserve,20)
  purchase(g,p,'launch',18)
  assert.equal(p.yard[0].paid,quote.jobs[0].paid)
  assert.equal(g.gold,159)
  purchase(g,p,'cancel',0)
  assert.equal(g.gold,69999)
  g.gold=quote.total
  assert.equal(charterFleet(g,p,[18,16,28]),true)
  assert.equal(g.gold,0)
  assert.equal(g.reserve,0)
})

test('Older paid orders and captured hulls retain their original values',()=>{
  const g=newGame(),p=g.ports[0],f=flagship(g)
  g.gold=0
  p.yard=[{kind:18,paid:9840,reserve:0,left:70,duration:70}]
  purchase(g,p,'cancel',0)
  assert.equal(g.gold,9840)
  const prize=spawn(g,18,f.x+80,f.z)
  prize.prize=true
  g.dock=p.id
  managePrize(g,'sell',prize.id)
  assert.equal(g.gold,9840+Math.floor(9840*.48))
})

test('An order charges once and launches once after saving and resuming',()=>{
  let g=newGame(),p=g.ports[0]
  const cash=g.gold,count=fleet(g).length
  purchase(g,p,'launch',0)
  assert.equal(g.gold,cash-classes[0].cost)
  assert.equal(fleet(g).length,count)
  const time=p.yard[0].duration
  tickYards(g,time/2)
  assert.match(harbor(g,p,'Shipyard'),/50%/)
  assert.match(yardReport(g),/50%/)
  assert.match(yardStatus(g),/Cutter/)
  g=JSON.parse(JSON.stringify(g))
  initYards(g)
  const notes=[]
  tickYards(g,time/2,m=>notes.push(m))
  tickYards(g,600,m=>notes.push(m))
  assert.equal(g.gold,cash-classes[0].cost)
  assert.equal(fleet(g).length,count+1)
  assert.equal(notes.length,1)
  assert.equal(yardStatus(g),'')
  assert.equal(yardReport(g),'')
  const escort=fleet(g).at(-1)
  assert.equal(escort.crew,classes[0].crew)
  assert.equal(escort.mission,'Follow')
  assert.ok(dist(escort,pier(p))<200)
})

test('Three serial berths per port, parallel production at other ports and a wartime hold',()=>{
  const g=newGame(),p=g.ports[0],q=g.ports[1]
  g.gold=50000
  g.war=[]
  for(let i=0;i<3;i++)purchase(g,p,'launch',i)
  const cash=g.gold
  purchase(g,p,'launch',0)
  assert.equal(g.gold,cash)
  assert.equal(p.yard.length,3)
  purchase(g,q,'launch',0)
  tickYards(g,2)
  assert.equal(p.yard[0].duration-p.yard[0].left,2)
  assert.equal(p.yard[1].left,p.yard[1].duration)
  assert.equal(q.yard[0].duration-q.yard[0].left,2)
  g.war.push(q.faction)
  tickYards(g,200)
  assert.equal(p.yard.length,0)
  assert.equal(q.yard[0].duration-q.yard[0].left,2)
  assert.match(yardStatus(g),/suspended/)
  g.war=[]
  tickYards(g,200)
  assert.equal(q.yard.length,0)
  const ships=fleet(g)
  for(let i=1;i<ships.length;i++)for(let j=0;j<i;j++)
    assert.ok(dist(ships[i],ships[j])>(ships[i].length+ships[j].length)*.5)
})

test('Reserve contracts refund the correct hands and never create gold',()=>{
  const g=newGame(),p=g.ports[0]
  g.reserve=10
  const cash=g.gold
  purchase(g,p,'launch',0)
  assert.equal(g.reserve,Math.max(0,10-classes[0].crew))
  assert.equal(cash-g.gold,classes[0].cost-Math.min(10,classes[0].crew)*8)
  purchase(g,p,'cancel',0)
  purchase(g,p,'cancel',0)
  assert.equal(g.reserve,10)
  assert.equal(g.gold,cash)
  purchase(g,p,'launch',0)
  tickYards(g,1)
  purchase(g,p,'cancel',0)
  assert.equal(g.reserve,10)
  assert.ok(g.gold<cash)
  tickYards(g,200)
  assert.equal(fleet(g).length,1)
})

test('Recruitment uses the reserve first and rejects enemies, lost vessels and distant escorts',()=>{
  const g=newGame(),p=g.ports[0],pos=pier(p)
  const f=flagship(g),s=spawn(g,1,pos.x+70,pos.z),foe=spawn(g,2,pos.x+20,pos.z,3)
  s.crew-=4;f.crew-=9;foe.crew-=6
  g.reserve=10
  const cash=g.gold
  purchase(g,p,'hire',0)
  assert.equal(g.gold,cash)
  assert.equal(g.reserve,1)
  purchase(g,p,'muster',s.id)
  assert.equal(s.crew,classes[1].crew)
  assert.equal(g.reserve,0)
  assert.equal(g.gold,cash-24)
  s.crew--
  s.x+=1000
  purchase(g,p,'muster',s.id)
  s.x-=1000;s.sinking=1
  purchase(g,p,'muster',s.id)
  purchase(g,p,'muster',foe.id)
  assert.equal(g.gold,cash-24)
  assert.equal(foe.crew,classes[2].crew-6)
  assert.equal(s.crew,classes[1].crew-1)
})

test('Every tavern fills ordinary berths in one order without changing its specialist list',()=>{
  const g=newGame(),s=flagship(g),max=classes[s.kind].crew
  g.war=[]
  for(const p of g.ports){
    g.dock=p.id
    const recruits=structuredClone(tavernRoster(g,p))
    s.crew=1
    g.gold=(max-1)*8
    assert.match(tavern(g,p,s,'Hire'),/Fill crew/)
    assert.match(tavern(g,p,s,'Hands'),/Fill crew/)
    purchase(g,p,'muster',s.id)
    assert.equal(s.crew,max,p.name)
    assert.equal(g.gold,0)
    assert.match(tavern(g,p,s,'Hands'),/disabled>Crew full/)
    assert.deepEqual(tavernRoster(g,p),recruits)
  }
})

test('An exhausted legacy tavern still supplies reserves and affordable crew without rerolling specialists',()=>{
  const g=newGame(),p=g.ports[0],s=flagship(g),max=classes[s.kind].crew
  p.signing={hands:0,list:[],until:g.t+420}
  s.crew=max-12
  g.gold=8*10+3
  for(let i=0;i<6;i++)purchase(g,p,'reserve',1)
  assert.equal(g.reserve,6)
  assert.match(tavern(g,p,s,'Hire'),/No specialists left/)
  assert.match(tavern(g,p,s,'Hands'),/Add 10 · 32 g/)
  purchase(g,p,'muster',s.id)
  assert.equal(g.gold,3)
  assert.equal(g.reserve,0)
  assert.equal(s.crew,max-2)
  assert.match(tavern(g,p,s,'Hands'),/disabled>Need 8 g/)
  purchase(g,p,'reserve',1)
  purchase(g,p,'muster',s.id)
  assert.equal(g.gold,3)
  assert.equal(s.crew,max-2)
  g.gold=24
  purchase(g,p,'hire',1)
  assert.equal(s.crew,max-1)
  purchase(g,p,'hire',0)
  purchase(g,p,'muster',s.id)
  assert.equal(s.crew,max)
  assert.equal(g.gold,8)
  assert.deepEqual(p.signing.list,[])
  assert.equal(p.signing.until,g.t+420)
})

test('All 19 available hulls have finite costs and build times, the four prize hulls are exclusive',()=>{
  const g=newGame(),p=g.ports[0]
  g.gold=100000
  p.level=5
  for(let i=0;i<19;i++){
    purchase(g,p,'launch',i)
    const job=p.yard[0]
    assert.ok(job.duration>=15&&job.duration<=120)
    assert.equal(job.paid,classes[i].cost)
    purchase(g,p,'cancel',0)
  }
  for(const i of [-1,1.7,NaN,19,20,21,22,classes.length])purchase(g,p,'launch',i)
  assert.equal(g.gold,100000)
  assert.equal(p.yard.length,0)
})
