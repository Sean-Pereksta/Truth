import test from 'node:test'
import assert from 'node:assert/strict'
import {commands, firstPad, keyName, padNames, PadState} from './controls.js'
import {newGame, flagship, rate} from './voyage.js'
import {launchSeat} from './launch.js'
import {renderHUD} from './hud.js'
import {controlsPanel} from './preferences.js'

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

test('Beach and ship boarding commands follow the captain and count available relief',()=>{
  const h=voyage(),pilot={host:h.s,launch:{hp:65,max:65}}
  const landing={...h,hero:pilot,shore:{port:h.p}}
  verify(landing,'Lifeboat',{3:['e','Land']})
  verify({...landing,boatTarget:h.s},'Lifeboat',{3:['e','Board'],1:['h','Land']})
  const hero={host:h.p,x:0,z:0,ashore:{x:0,z:0}}
  const beside=verify({...h,hero},'Ashore',{1:['f','Embark']})
  assert.equal(beside[3],undefined)
  hero.z+=10
  verify({...h,hero},'Ashore',{1:['f','Find boat'],3:['e','Search']})
  hero.weapon={style:'bayonet'}
  verify({...h,hero},'Ashore',{15:['e','Search'],3:['brace','Block',true]})
  const wave=verify({...melee(h),l:h.b,raiders:10,party:{nextCall:5,elapsed:3}},'Boarding',{13:['t','Call +10']})
  assert.equal(wave[13].cool,2)
})

test('Helm prompts track sail, shot timers, loot, fast travel and boarding eligibility',()=>{
  const h=voyage(),{s,g}=h
  s.sail=0;s.lastPort=g.t-rate(s)+1.1;s.lastStarboard=g.t-rate(s)-1
  const helm=verify(h,'Helm',{
    0:[' ','Volley'],1:['f','Deck'],2:['g','Grapple'],3:['h','Dock'],
    4:['q','Port',true],5:['e','Starboard',true],7:['r','Sail'],8:['m','Chart'],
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
    3:['k','Lookout'],10:['shift','Sprint',true],4:['g','Grapple'],7:['attack','Strike',true]})
  assert.equal(commands({...main,b:null}).map[4],undefined)
  const top=verify(crew(h,1),'Gun deck 1',{
    2:['j','Below'],3:['u','Up'],4:['q','Port',true],5:['e','Starboard',true],7:['r','Repair',true]
  })
  assert.equal(top[0],undefined)
  assert.equal(commands(crew(h,h.s.rows)).map[2],undefined)
  verify({...h,hero:{host:h.p}},'Ashore',{0:[' ','Jump'],1:['f','Return'],3:['e','Market']})
  main.hero.climb={p:1}
  const lookout=verify(main,'Lookout',{3:['k','Descend'],1:['f','Helm']})
  assert.equal(lookout[6],undefined)
  main.hero.musket=true
  verify(main,'Lookout',{2:['r','Reload'],6:['guard','Aim',true],7:['attack','Fire',true]})
  main.s.sinking=1;main.hero.swimming={air:25}
  verify(main,'Overboard',{})
})

test('Combat holds, cooldowns and retreat depend on attack or defence',()=>{
  const f=melee(voyage())
  const map=verify(f,'Boarding',{
    7:['attack','Strike',true],15:['n','Recall'],0:[' ','Jump'],6:['guard','Block',true],
    4:['alt','Dodge'],5:['q','Rally'],9:['p','Menu'],8:['i','Inventory']
  })
  assert.deepEqual([map[4].cool,map[5].cool],[0,4])
  verify({...f,defence:true},'Repel boarders',{15:['o','Orders']})
  verify({...f,l:f.b,hero:{host:f.s,weapon:{style:'bayonet'},musket:true}},'Boarding',{
    3:['brace','Block',true],10:['b','Cross'],5:['bayonet','Thrust',true]
  })
  verify({...f,hero:{host:f.p}},'Landing party',{15:['n','Recall']})
})

function hud(ctx){
  const result={}
  renderHUD((id,html)=>result[id]=html,ctx,commands(ctx))
  return result
}

test('A last stand shows only the remaining fight on either deck, even as the flagship sinks',()=>{
  for(const defence of [false,true]){
    const ctx=melee(voyage()),{s,b,g,hero,fight}=ctx
    g.link=g.cutOff=b.id
    b.faction=g.war[0]
    Object.assign(ctx,{defence,l:b,party:fight,raiders:10,boarding:'B · Swing to another ship'})
    Object.assign(fight,{cutOff:true,allies:0,foes:defence?2:1,resolve:0,zones:[{name:'Bow',progress:1}],
      members:[{foe:true,hp:30,entering:true}]})
    Object.assign(hero,{host:defence?s:b,hp:83})
    if(!defence){s.sinking=3;ctx.canEscape=true}
    const map=verify(ctx,'Last stand',{
      3:['k','Lookout'],5:['q','Rally'],6:['guard','Block',true],7:['attack','Strike',true],8:['i','Inventory']
    })
    assert.ok(!map.some(a=>['t','c','g','h','o','b','n'].includes(a.key)))
    assert.equal(map[1]?.label,defence?'Use gun':undefined)
    const ui=hud(ctx)
    assert.match(ui['#bars'],/Lines cut/)
    assert.match(ui['#bars'],defence?/2 raiders left/:/1 defender left/)
    assert.match(ui['#motion'],/Move/)
    assert.match(ui['#combat'],/Fight to the death.*You stand alone/)
    assert.doesNotMatch(Object.values(ui).join(' '),/Resolve|Reinforcements|Bow|Swing to|lifeboat|Recall/)
    ctx.raiders=0;hero.weapon={name:'Bayonet',style:'bayonet',capacity:1};hero.musket=true
    const bayonet=verify(ctx,'Last stand',{3:['brace','Block',true],5:['bayonet','Thrust',true],
      7:['attack','Fire',true],10:['shift','Sprint',true],12:['k','Lookout'],13:['q','Rally']})
    assert.ok(!bayonet.some(a=>['b','c','t','n','g','o'].includes(a.key)))
    hero.climb={p:1}
    assert.equal(verify(ctx,'Lookout',{3:['k','Descend']})[1],undefined)
  }
})

test('Davits offer a main deck launch, a jump beside the boat and a timed reset',()=>{
  const ctx=crew(voyage()),{s,hero,g}=ctx
  Object.assign(hero,{x:0,z:0,hp:100})
  verify(ctx,'Main deck',{0:[' ','Jump'],5:['h','Lifeboat'],15:['y','Gunners']})
  assert.match(hud(ctx)['#combat'],/2 lifeboats/)
  const seat=launchSeat(s)
  hero.x=seat.x+1.5;hero.z=seat.z
  verify(ctx,'Main deck',{0:[' ','Launch']})
  hero.musket=true;hero.weapon={style:'bayonet'}
  verify(ctx,'On deck',{0:[' ','Launch'],5:['bayonet','Thrust',true],15:['h','Lifeboat']})
  s.boatDrop={at:g.t-2}
  const reset=verify(ctx,'On deck',{0:[' ','Jump']})
  assert.equal(reset[15].cool,3)
  s.emptyDavits=3
  assert.ok(!commands(ctx).actions.some(a=>a.key==='h'))
  s.length=30;s.emptyDavits=0
  assert.ok(!commands(ctx).actions.some(a=>a.key==='h'))
})

test('A sinking ship offers H only during the escape window at helm and in the water',()=>{
  const ctx=voyage()
  ctx.s.sinking=1;ctx.canEscape=true
  ctx.g.bindings={h:'k'}
  verify(ctx,'Sinking',{3:['h','Escape']})
  assert.match(hud(ctx)['#combat'],/K .* Escape by lifeboat/)
  assert.match(controlsPanel(ctx.g),/Press K on the main deck/)
  ctx.hero={swimming:{air:21},host:ctx.s}
  verify(ctx,'Overboard',{3:['h','Escape']})
  ctx.canEscape=false
  assert.equal(commands(ctx).map.length,0)
  assert.match(hud(ctx)['#combat'],/21 s/)
})

test('A lifeboat keeps independent controls, hull, compass and firearms after its flagship sinks',()=>{
  const ctx=crew(voyage()),{s,hero}=ctx
  s.sinking=3
  hero.hp=73;hero.launch={a:-Math.PI/2,speed:24,hp:13,max:65,lowering:1}
  ctx.boatTarget=s
  const lowering=verify(ctx,'Lifeboat',{0:[' ','Bail'],8:['i','Inventory'],10:['shift','Boost',true],14:['x','Swap']})
  assert.equal(lowering[3],undefined)
  assert.equal(lowering[7],undefined)
  assert.match(hud(ctx)['#combat'],/Lowering/)
  hero.launch.lowering=0
  verify(ctx,'Lifeboat',{3:['e','Board']})
  ctx.boatTarget={...ctx.b,faction:ctx.g.war[0]}
  hero.weapon={style:'bayonet',name:'Musket',capacity:1};hero.musket=true
  verify(ctx,'Lifeboat',{2:['r','Reload'],3:['e','Raid'],6:['guard','Aim',true],7:['attack','Fire',true]})
  const ui=hud(ctx)
  assert.match(ui['#bars'],/Lifeboat hull 20%/)
  assert.match(ui['#bars'],/Captain 73%/)
  assert.match(ui['#motion'],/Steer/)
  assert.match(ui['#compass'],/90° .* 46.7 kn/)
  assert.match(ui['#combat'],/Raid/)
  assert.doesNotMatch(ui['#combat'],/Guard/)
  ctx.boatTarget.moored=true
  assert.equal(commands(ctx).map[3],undefined)
  assert.match(hud(ctx)['#combat'],/Boarding in progress/)
  ctx.boatTarget={...ctx.b,faction:99}
  assert.equal(commands(ctx).map[3],undefined)
  assert.match(hud(ctx)['#combat'],/Neutral vessel/)
  ctx.boatTarget=null
  assert.equal(commands(ctx).map[3],undefined)
})

test('Solo raids retain combat and a swim escape without a crew or grapple line',()=>{
  const ctx=melee(voyage())
  ctx.g.launchRaid=ctx.b.id;ctx.s.sinking=2;ctx.l=ctx.b;ctx.hero.host=ctx.b
  const map=verify(ctx,'Solo raid',{
    0:[' ','Jump'],4:['alt','Dodge'],6:['guard','Block',true],7:['attack','Strike',true],
    10:['shift','Sprint',true],14:['x','Swap'],15:['n','Swim away']
  })
  assert.ok(!map.some(a=>['q','b','c','g','h','o'].includes(a.key)))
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
  assert.deepEqual(input.read(pad(0,7,6,5),map),[5,6,7])
  assert.deepEqual(input.held,new Set(['attack','guard']))
  assert.deepEqual(input.read(pad(0,7,6,5),map),[])
  assert.deepEqual(input.read(pad(0,6),map),[])
  assert.deepEqual(input.held,new Set(['guard']))
  assert.deepEqual(input.read(pad(0,6,7),map),[7])
  assert.deepEqual(input.read(pad(1,4),map),[4])
  assert.deepEqual(input.read(null,map),[])
  assert.equal(input.held.size,0)
  assert.deepEqual(input.read(pad(1,4),map),[4])
  input.reset()
  assert.equal(input.held.size,0)
})

test('Holding a shared keyboard equivalent across a station change cannot start a new action',()=>{
  const ctx=voyage()
  for(const [from,to,button] of [[ctx,melee(ctx),7],[crew(ctx,1),melee(ctx),6],
    [ctx,melee(ctx),6],[ctx,crew(ctx,1),7],[ctx,crew(ctx),10]]){
    const state=new PadState(),key=pad(0,button),dest=commands(to).map
    state.read(key,commands(from).map)
    assert.deepEqual(state.read(key,dest),[])
    assert.equal(state.held.size,0,'unexpected hold on button '+button)
    state.read(pad(0),dest)
    assert.deepEqual(state.read(key,dest),[button])
    assert.deepEqual(state.held,new Set([dest[button].key]))
  }
})

test('At-sea help points to live dispatches and follows the player’s chart, aim and boarding bindings',()=>{
 const text=controlsPanel({bindings:{m:'l',tab:'r',guard:'x',attack:'z',b:'v'}})
 assert.match(text,/Press L at the helm and choose Battles/)
 assert.match(text,/Watch for battles/)
 assert.match(text,/Sail to battle/)
 assert.match(text,/map with L or R/)
 assert.match(text,/open Ship orders and choose Fit fleet/)
 assert.match(text,/Hold X or the left trigger/)
 assert.match(text,/Press Z or pull the right trigger/)
 assert.match(text,/V crosses and L sends them/)
})

test('A paused battle takes one helm slot on touch, keyboard and the left stick. Crew on foot keep their own controls',()=>{
 const ctx=voyage(),{g}=ctx
 g.pausedBattle={key:'e55',name:'Siege of Sugar Bay',flag:g.flag}
 const map=verify(ctx,'Helm',{10:['6','Resume']})
 assert.equal(commands(crew(ctx)).actions.some(a=>a.key==='6'),false)
 const output={}
 renderHUD((key,value)=>{output[key]=value},ctx,commands(ctx),null)
 assert.match(output['#controls'],/key:6/)
 assert.match(output['#controls'],/Resume/)
 assert.match(output['#compass'],/Paused.*Sugar Bay/)
 const padInput=new PadState()
 padInput.read(pad(0),map)
 const press=padInput.read(pad(0,10),map)
 assert.equal(press.length,1)
 g.course={conflict:55,departing:true}
 const next=verify(ctx,'Helm',{10:['6','Stay slow']})
 assert.equal(padInput.read(pad(0,10),next).length,0)
})
