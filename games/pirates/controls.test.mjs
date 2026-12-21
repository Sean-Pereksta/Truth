import test from 'node:test'
import assert from 'node:assert/strict'
import {commands, firstPad, keyName, padNames, PadState, AimHold} from './controls.js'
import {newGame, flagship, rate} from './voyage.js'

const pad = (index,...down) => ({
  index, connected:true,
  buttons:Array.from({length:16},(_,i)=>({pressed:down.includes(i)}))
})
function voyage(){
  const g=newGame(),s=flagship(g),b=g.ships[1]
  const p={...g.ports[0],x:s.x,z:s.z-g.ports[0].r-38,faction:0}
  return {g,s,b,p}
}
const crew=(ctx,level=0)=>({...ctx,hero:{host:ctx.s,level}})
const melee=ctx=>({...crew(ctx),fight:{cd:{shoot:1.2,dash:0,rally:3.02}}})

// Visible prompts and actual physical inputs must use the same command record.
function verify(ctx,role,expected){
  const {actions,tools,map,role:actual}=commands(ctx)
  assert.equal(actual,role)
  const visible=[...actions,...tools]
  assert.equal(new Set(visible.map(a=>a.button)).size,visible.length)
  for(const a of visible)assert.equal(map[a.button],a)
  for(const [id,[key,label,held=false]] of Object.entries(expected)){
    assert.ok(map[id],role+' missing button '+id)
    assert.deepEqual([map[id].key,map[id].label,map[id].held],[key,label,held])
  }
  return map
}

test('Helm prompts track sail, shot timers, loot, fast travel and boarding eligibility',()=>{
  const h=voyage(),{s,g}=h
  s.sail=0;s.lastPort=g.t-rate(s)+1.1;s.lastStarboard=g.t-rate(s)-1
  const helm=verify(h,'Helm',{
    0:[' ','Volley'],1:['f','Deck'],2:['g','Grapple'],3:['h','Dock'],
    4:['q','Port'],5:['e','Starboard'],7:['r','Sail'],8:['m','Chart'],
    9:['p','Menu'],11:['v','View'],12:['o','Orders'],13:['tab','Fleet']
  })
  assert.equal(helm[4].cool,2)
  assert.equal(helm[5].cool,0)
  assert.equal(helm[15],undefined)
  assert.equal(helm[10],undefined)
  g.loot=[{x:s.x,z:s.z}];g.course={portId:0};g.fast=true;s.sail=1
  h.b={...h.b,kind:19}
  const underway=verify(h,'Helm',{7:['r','Anchor'],10:['6','Slow'],15:['y','Loot']})
  assert.equal(underway[2].key,'g')
  g.loot[0].collected=0
  assert.equal(commands(h).map[15],undefined)
  assert.equal(commands({...h,b:null}).map[2],undefined)
  assert.equal(commands({...h,b:null}).map[0].key,' ')
})

test('Hostile port prompts progress from guards to invasion or surrender',()=>{
  const h=voyage(),{g,p}=h
  p.faction=g.war[0];p.fort=100
  const guard={...h.b,guard:p.id,faction:p.faction,hp:1,sinking:0}
  g.ships=[h.s,guard]
  verify(h,'Helm',{3:['h','Guards']})
  p.fort=0
  verify(h,'Helm',{3:['h','Invade']})
  guard.hp=0
  verify(h,'Helm',{3:['h','Claim']})
  p.x+=p.r+110
  verify(h,'Helm',{3:['h','Find port']})
})

test('Main deck, gun decks and shore use their own commands',()=>{
  const h=voyage(),main=crew(h)
  verify(main,'Main deck',{0:[' ','Jump'],1:['f','Helm'],2:['j','Below'],
    3:['k','Lookout'],6:['shift','Sprint',true],7:['g','Grapple']})
  assert.equal(commands({...main,b:null}).map[7],undefined)
  const top=verify(crew(h,1),'Gun deck 1',{
    2:['j','Below'],3:['u','Up'],4:['q','Port'],5:['e','Starboard'],7:['r','Repair',true]
  })
  assert.equal(top[0],undefined)
  assert.equal(commands(crew(h,h.s.rows)).map[2],undefined)
  verify({...h,hero:{host:h.p}},'Ashore',{0:[' ','Jump'],1:['f','Return'],3:['h','Market']})
  main.hero.climb={p:1}
  const lookout=verify(main,'Lookout',{3:['k','Descend'],1:['f','Helm']})
  assert.equal(lookout[6],undefined)
})

test('Combat holds, cooldowns and retreat depend on attack or defence',()=>{
  const f=melee(voyage())
  const map=verify(f,'Boarding',{
    0:['j','Slash',true],1:['n','Recall'],2:['z','Jump'],4:['q','Guard',true],
    5:['e','Pistol'],6:[' ','Dodge'],7:['r','Rally'],9:['p','Menu']
  })
  assert.deepEqual([map[5].cool,map[6].cool,map[7].cool],[2,0,4])
  assert.equal(map[8],undefined)
  assert.equal(verify({...f,defence:true},'Repel boarders',{})[1],undefined)
  verify({...f,hero:{host:f.p}},'Landing party',{1:['n','Recall']})
})

test('Grappled ships cannot be claimed by hull damage and transit states suppress bindings',()=>{
  const h=voyage()
  h.g.winched=h.g.t+1.4
  h.l={...h.b,crew:1,hp:31,max:100}
  const map=verify(h,'Grappled',{0:['t','Prepare'],1:['g','Cut lines'],2:['b','Winching']})
  assert.equal(map[2].cool,2)
  assert.equal(map[3],undefined)
  h.l.hp=30
  assert.equal(verify(h,'Grappled',{2:['b','Winching']})[3],undefined)
  h.l.hp=1
  assert.ok(!commands(h).actions.some(a=>a.key==='c'))
  h.l.hp=100;h.l.crew=0;h.l.musketeers=0;h.l.assault=0;h.g.t+=2
  assert.equal(commands(h).map[3],undefined)
  assert.equal(commands(h).map[12].key,'o')
  assert.equal(commands(h).map[2].label,'Board')
  assert.equal(commands({...crew(h),crossing:1}).map.length,0)
  assert.equal(commands({...crew(h),hero:{host:h.s,level:0,stair:{level:1}}}).map.length,0)
  h.s.sinking=.1
  assert.equal(commands(h).map.length,0)
})

test('Pad detection skips holes, disconnected and incomplete controllers',()=>{
  const p=pad(3)
  assert.equal(firstPad([null,{...pad(0),connected:false},{buttons:[]},p]),p)
  assert.equal(firstPad([]),null)
  assert.equal(firstPad(null),null)
  assert.deepEqual(padNames('Xbox Wireless Controller').slice(0,4),['A','B','X','Y'])
  assert.deepEqual(padNames('057e:2009').slice(0,4),['B','A','Y','X'])
  assert.deepEqual(padNames('DualSense').slice(0,4),['×','○','□','△'])
  assert.deepEqual(padNames('Vendor: 054c'),padNames('PlayStation'))
  assert.deepEqual(padNames('Joy-Con'),padNames('Nintendo'))
  assert.deepEqual(padNames('unrecognized'),padNames())
  assert.deepEqual([' ','shift','tab','g'].map(keyName),['Space','Shift','Tab','G'])
})

test('PadState emits leading edges, releases separate holds and resets on disconnection',()=>{
  const input=new PadState(),map=commands(melee(voyage())).map
  assert.deepEqual(input.read(pad(0,0,4,5),map),[0,4,5])
  assert.deepEqual(input.held,new Set(['j','q']))
  assert.deepEqual(input.read(pad(0,0,4,5),map),[])
  assert.deepEqual(input.read(pad(0,4),map),[])
  assert.deepEqual(input.held,new Set(['q']))
  assert.deepEqual(input.read(pad(0,4,0),map),[0])
  assert.deepEqual(input.read(pad(1,4),map),[4])
  assert.deepEqual(input.read(null,map),[])
  assert.equal(input.held.size,0)
  assert.deepEqual(input.read(pad(1,4),map),[4])
  input.reset()
  assert.equal(input.held.size,0)
})

test('Holding a shared keyboard equivalent across a station change cannot start a new action',()=>{
  const ctx=voyage()
  for(const [from,to,button] of [[ctx,melee(ctx),0],[crew(ctx),melee(ctx),0],
    [ctx,melee(ctx),4],[ctx,crew(ctx,1),7],[ctx,crew(ctx),6]]){
    const state=new PadState(),key=pad(0,button),dest=commands(to).map
    state.read(key,commands(from).map)
    assert.deepEqual(state.read(key,dest),[])
    assert.equal(state.held.size,0,'unexpected hold on button '+button)
    state.read(pad(0),dest)
    assert.deepEqual(state.read(key,dest),[button])
    assert.deepEqual(state.held,new Set([dest[button].key]))
  }
})

test('Each sight hold fires on its own release, never on a stale release or after stowing',()=>{
 const hero={musket:true,hp:100},shots=[]
 const hold=new AimHold(h=>shots.push(h.aiming))
 for(const source of ['keyboard','pad',7]){
  assert.ok(hold.start(hero,source))
  assert.equal(hold.start(hero,'other'),false)
  hold.release(hero,'other')
  assert.equal(hero.aiming,true)
  hold.release(hero,source)
  hold.release(hero,source)
  assert.equal(hero.aiming,false)
 }
 assert.deepEqual(shots,[true,true,true])
 for(const interrupt of [()=>hold.cancel(),()=>hero.stun=1,()=>hero.musket=false,()=>hero.hp=0]){
  Object.assign(hero,{musket:true,stun:0,hp:100})
  hold.start(hero,5)
  interrupt()
  hold.release(hero,5)
  assert.equal(hero.aiming,false)
 }
 assert.equal(shots.length,3)
 hero.hp=100
 hold.start(hero,'pad')
 hold.fire(hero)
 hold.release(hero,'pad')
 assert.equal(shots.length,4)
})

test('Pad prompts distinguish holding the sight from guarding and allow cycling the crossing',()=>{
 const ctx=voyage(),armed=crew(ctx)
 armed.hero.musket=true
 verify(armed,'Musket',{6:['q','Aim',true],7:['e','Fire']})
 armed.hero.aiming=true
 verify(armed,'Musket',{6:['q','Release',true]})
 for(const [i,name] of ['Swing','High arc','Vault'].entries()){
  ctx.g.swingStyle=i
  verify({...ctx,l:ctx.b},'Grappled',{5:['r',name]})
 }
})
