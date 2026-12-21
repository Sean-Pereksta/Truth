import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,classes} from './voyage.js'
import {muster,standDown} from './boarding.js'
import {crewProfile} from './opposition.js'
import {cutlassPose,cutStart,cutEnd} from './cutlass.js'
import {begin,defenderCount,fightTick,strike} from './brawl.js'

function duel(kind=14){
  const g={ships:[],serial:0}
  const flag=spawn(g,10,0,0),host=spawn(g,kind,0,0,3)
  const hero={x:3,z:3,y:host.deck,a:0,hp:100}
  const f=begin(host,flag,hero)
  const enemy=f.units.find(u=>u.foe&&!u.marksman)
  f.units=[enemy];f.foes=f.starting=1;f.allies=0
  Object.assign(enemy,{x:hero.x,z:hero.z-1.35,stun:99})
  return {f,hero,enemy}
}

test('One attack button chains four strokes, commits each heading and resets after a pause',()=>{
  const {f,hero,enemy}=duel()
  enemy.hp=enemy.max=300
  const times=new Set()
  for(const [name,power] of [['slash',21],['backhand',23],['thrust',29],['overhead',43]]){
    const before=enemy.hp
    Object.assign(enemy,{x:hero.x,z:hero.z-1.35,stun:99})
    assert.ok(strike(f,'slash'))
    assert.equal(hero.action,name)
    assert.ok(!strike(f,'slash'))
    const {duration}=hero.attack
    times.add(duration)
    hero.a=Math.PI
    fightTick(f,duration*.28)
    assert.equal(hero.a,0)
    assert.equal(enemy.hp,before)
    fightTick(f,duration*.51)
    assert.equal(enemy.hp,before-power)
    fightTick(f,duration*.21+.04)
    assert.equal(enemy.hp,before-power)
    for(let i=0;i<=30;i++){
      const [x,y,z,a,b,c]=cutlassPose(name,cutStart+(cutEnd-cutStart)*i/30)
      assert.ok(Math.abs(Math.hypot(x-a,y-b,z-c)-1.05)<1e-9)
    }
  }
  assert.equal(times.size,4)
  assert.ok(strike(f,'slash'))
  assert.equal(hero.action,'slash')
  fightTick(f,1.1)
  assert.ok(strike(f,'slash'))
  assert.equal(hero.action,'slash')
})

test('Backhand reverses a sweep and thrust reaches beyond the tips of the lateral strokes',()=>{
  for(let i=0;i<4;i++){
    const {f,hero,enemy}=duel()
    Object.assign(enemy,{x:hero.x-1.1,z:hero.z-.55})
    const right={...enemy,x:hero.x+1.1},far={...enemy,x:hero.x-.08,z:hero.z-2.28}
    f.units=[right,far,enemy];f.foes=f.starting=3
    f.chain=i-1;f.lastCut=0
    strike(f,'slash')
    const hits=[]
    fightTick(f,.75,(event,u)=>{if(event==='hit')hits.push(u)})
    const expected=[[enemy,right],[right,enemy],[far],[]][i]
    assert.deepEqual(hits,expected)
  }
})

test('Trained guards read a windup, but the overhead finisher breaks their guard',()=>{
  for(const [kind,chain,damage] of [[9,0,21],[16,0,8],[16,3,43]]){
    const {f,hero,enemy}=duel(kind)
    Object.assign(enemy,{stun:0,next:3})
    f.chain=chain-1;f.lastCut=0
    strike(f,'slash')
    const dt=hero.attack.duration
    fightTick(f,dt*.25)
    assert.equal(enemy.action==='guard',kind===16)
    fightTick(f,dt*.35)
    assert.equal(enemy.max-enemy.hp,damage)
    assert.equal(enemy.brace,0)
  }
})

test('Ratings improve enemy health, attack speed and damage without promoting the player crew',()=>{
  const stats=[]
  for(const kind of [9,14,18]){
    const {f,enemy}=duel(kind)
    Object.assign(enemy,{stun:0,next:0,variant:0})
    fightTick(f,.02)
    stats.push([enemy.hp,enemy.attack.power,-enemy.attack.duration])
    assert.equal(enemy.tier,stats.length)
    assert.equal(crewProfile(f.flag).tier,1)
    const defence=begin(f.flag,f.flag,{x:0,z:3},false,f.host)
    assert.ok(defence.units.every(u=>u.tier===(u.foe?enemy.tier:1)))
    f.host.faction=0
    assert.equal(crewProfile(f.host).tier,1)
    assert.equal(crewProfile(f.host).cutters,false)
  }
  for(let i=1;i<stats.length;i++)assert.ok(stats[i].every((v,j)=>v>stats[i-1][j]))
})

test('The reported defence matches every hull at full strength and after regular and specialist losses',()=>{
  const g={ships:[],serial:0},flag=spawn(g,10,0,0)
  for(const [kind,hull] of classes.entries()){
    const s=spawn(g,kind,40,0,3)
    assert.equal(crewProfile(s).cutters,[6,7,11,12,14,16,17,18,19].includes(kind))
    let previous=Infinity
    for(const left of [s.crew,Math.floor(s.crew/3),0]){
      s.crew=left
      const n=defenderCount(s)
      assert.ok(n<previous,hull.name)
      previous=n
      const f=muster(flag,s,1)
      assert.equal(n,f.members.filter(u=>u.foe).length,hull.name)
      standDown(f)
    }
    assert.equal(previous,s.assault+s.musketeers)
    s.musketeers--
    assert.equal(defenderCount(s),previous-1)
    s.assault=s.musketeers=0
    assert.equal(defenderCount(s),0)
  }
})
