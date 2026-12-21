import {begin,deploy} from './brawl.js'
import {dist,clamp,bearing,active,flagship,hostile} from './voyage.js'
import {boardingWatch,returnWatch,loseWatch,defendingMarks,restoreMarks} from './crew.js'
import {reserveHands} from './reserve.js'
import {pathTo,landing,swingRoute,swingSample,crossingTime,freePoint} from './traversal.js'

// Each member belongs to a particular ship and berth throughout the action.
// The detachment borrows the actor's position until that sailor returns.
export function muster(flag,opponent,side,defending=false){
 const host=defending?flag:opponent
 const f=begin(host,flag,{x:0,y:host.deck,z:0},false,opponent)
 f.defending=defending
 f.members=f.units
 f.units=[]
 f.elapsed=0
 f.released=false
 f.nextLeap=0
 for(const s of [flag,opponent]){
  const attackers=s!==host
  const watch=boardingWatch(s)
  const below=reserveHands(s).slice().reverse()
  const reserves=below.filter(v=>!v.assault).concat(watch.filter(v=>v.level))
  // The watch on deck fights first. Call the closest relief, not an
  // arbitrary berth five decks down at the other end of the flagship.
  if(s===opponent&&!defending){
   const stair=landing(s,-1)
   const travel=v=>v.level*7+dist(v,stair)
   reserves.sort((a,b)=>travel(a)-travel(b))
  }
  const regulars=watch.filter(v=>!v.level).concat(reserves)
  const assault=below.filter(v=>v.assault)
  Object.defineProperties(s,{
   detached:{value:new Set(),configurable:true},
   detachedGuns:{value:new Set(),configurable:true}
  })
  const own=f.members.filter(u=>u.foe===(s===opponent))
  // Space the launch lanes down the rail. Each lane uses a clear exit
  // and a separate landing on the actual receiving hull.
  const scale=Math.min(flag.length,opponent.length)
  for(const [i,u] of own.entries()){
   const berth=(u.assault?assault:regulars).shift()
   if(!berth)throw Error('Missing boarding station')
   s.detached.add(berth.id)
   if(berth.gun)s.detachedGuns.add(berth.gun.id)
   Object.assign(u,{station:berth,host:s,x:berth.x,y:berth.y,z:berth.z,
    a:berth.a,level:berth.level,entering:true,delay:i*.075,action:'idle'})
   if(attackers){
    const z=scale*(.24-.49*(i+.5)/own.length)
    u.lane=swingRoute(s,host,defending?-side:side,z)
    u.lane.style=i%3
   }
  }
 }
 if(!defending){
  const marks=defendingMarks(opponent)
  Object.defineProperty(opponent,'detachedMarks',{value:true,configurable:true})
  for(const v of marks){
   f.members.push({station:v,...v,host:opponent,foe:true,tier:f.tier,specialist:true,entering:true,delay:0,
    variant:v.index%4,color:opponent.color,side:v.index%2?1:-1,hp:68,max:68,move:0,turn:0,brace:0,
    action:'musket',marksman:true,musket:true,ready:.4,pitch:0,reload:0,recoil:0,aimTime:0,
    phase:0,stun:0,next:.4,pistol:Infinity})
   f.foes++
  }
  f.starting=f.foes
 }
 return f
}

export function releaseParty(f){f.released=true}

// The captain in begin() is a placeholder until the real swing finishes.
// Launching the assault party alone must never establish a foothold.
export function landCaptain(f,h){
 const sw=h?.swing
 if(!f?.released||f.defending||f.landed||f.result||h?.host!==f.flag||
    !sw||sw.target!==f.opponent||sw.p!==1||!active(f.opponent))return false
 const b=f.opponent
 Object.assign(h,{host:b,x:sw.to.x,y:b.deck,z:sw.to.z,swing:null,action:'idle',phase:0,foe:false})
 f.hero=h;f.dodge=1.2;f.landed=true
 return true
}

function reach(u,p,dt){
 if(!u.route){
  const s=u.host
  const from=freePoint(s,u.level,u.x,u.z)
  u.route=from&&pathTo(s,u.level,from,p)
  if(!u.route){
   // An order change can catch someone inside a blocked gun alcove.
   // Rejoin at this deck's landing instead of retrying forever below.
   const exit=landing(s,u.level?-1:1)
   Object.assign(u,exit)
   u.route=pathTo(s,u.level,exit,p)||[p]
  }
 }
 const v=u.route[0],d=dist(u,v),k=Math.min(1,dt*(u.assault?5.7:4.8)/(d||.001))
 u.a=bearing(u,v);u.x+=(v.x-u.x)*k;u.z+=(v.z-u.z)*k
 u.move=1
 if(k===1){
  u.route.shift()
  if(!u.route.length){u.route=null;u.move=0;return true}
 }
 return false
}

function arrive(f,u){
 u.entering=false;u.move=0;u.action=u.marksman?'musket':'idle'
 f.units.push(u)
}

function formRanks(f,u,dt){
 if(!u.post){
  // An order change may catch the watch mid-stair or inside a fitting.
  // Ground everyone on the connected deck and clear the stair mouth
  // as they emerge, even while waiting for the captain to cross.
  const s=u.host,exit=landing(s,1),p=freePoint(s,0,u.x,u.z)
  Object.assign(u,p&&pathTo(s,0,p,exit)?p:exit)
  u.y=s.deck
  const taken=f.members.filter(v=>v!==u&&v.hp&&!v.level&&!v.lane)
   .map(v=>v.entering&&v.post||v)
  u.post=deploy(f,u.x,u.z,[exit,...taken])
  u.inPlace=dist(u,u.post)<.01
 }
 if(!u.inPlace)u.inPlace=reach(u,u.post,dt)
 if(f.released&&u.inPlace)arrive(f,u)
}

export function advanceParty(f,dt){
 f.elapsed+=dt
 for(const u of f.members){
  if(!u.hp||!u.entering||f.elapsed<u.delay)continue
  const s=u.host
  if(u.level){
   if(!u.step){
    if(!reach(u,landing(s,-1),dt)||f.elapsed<(s.nextClimb||0))continue
    // Keep a small interval between sailors on the same flight of steps.
    Object.defineProperty(s,'nextClimb',{value:f.elapsed+.31,configurable:true})
    u.step=.001
   }
   u.step=clamp(u.step+dt*1.32)
   u.z=s.length*.22+(1-2*u.step)*1.43
   u.y=s.deck-2.65*(u.level-clamp((u.step-.14)/.72))
   u.a=0;u.move=1
   if(u.step>=1){u.level--;u.step=0;u.move=0}
   continue
  }
  if(!u.lane){
   formRanks(f,u,dt)
   continue
  }
  const {from,to,target,style}=u.lane
  if(!u.readyToJump){
   if(!reach(u,from,dt))continue
   u.readyToJump=true;u.a=-Math.sign(from.x)*Math.PI/2
  }
  if(!f.released)continue
  if(!u.flight){
   if(f.elapsed<f.nextLeap)continue
   f.nextLeap=f.elapsed+.105
   u.flight=0;u.action='jump'
  }
  u.phase=u.flight=clamp(u.flight+dt/crossingTime(s,target,style))
  Object.assign(u,swingSample(s,target,from,to,u.flight,style))
  if(u.flight===1){
   Object.assign(u,{host:target,x:to.x,y:target.deck,z:to.z,phase:0})
   arrive(f,u)
  }
 }
}

export function readyCount(f){
 const line=f.members.filter(u=>u.lane&&u.hp)
 return line.filter(u=>u.readyToJump).length+' / '+line.length
}

export function standDown(f){
 if(!f?.members)return
 f.landed=false;f.released=false
 if(f.opponent.detachedMarks)restoreMarks(f.opponent,f.members)
 for(const u of f.members){
  const origin=u.foe?f.opponent:f.flag
  if(!u.hp)loseWatch(origin,u.station)
  else returnWatch(origin,{...u.station,x:u.x,y:u.y,z:u.z,a:u.a,level:u.level,
   below:u.host!==origin||!!u.flight||!!u.step})
 }
 for(const s of [f.flag,f.opponent]){
  delete s.detached;delete s.detachedGuns;delete s.nextClimb
 }
}

export const crewLeft=s=>Math.max(0,s.crew)+(s.assault||0)+(s.musketeers||0)

// Defeating the armed party brings the remaining watch to surrender. If
// nobody survives, draw a prize crew from the flagship's actual roster.
export function awardPrize(g,f){
 if(!f?.landed||!f.released||f.defending||f.result!=='win')return false
 const {flag,opponent:b}=f
 if(g.link!==b.id||!g.ships.includes(b)||flagship(g)!==flag||f.host!==b||f.hero.host!==b||
    f.hero.swing||!active(flag)||!active(b)||!b.faction||!hostile(g,b))return false
 if(f.members.some(u=>u.foe&&u.hp>0)&&
    !(f.surrendered&&f.resolve===0&&f.zones.filter(z=>z.progress===1).length>=2))return false
 delete b.guard;delete b.raid
 if(b.kind===19)g.bossDead=true
 b.faction=0;b.color=flag.color;b.mission='Follow';b.order='Repair'
 delete b.training
 b.assault=0;b.musketeers=0;b.watchSide=0;b.musketOrder='Deck'
 b.hp=Math.max(b.hp,b.max*.22);b.fire=0
 const transfer=Math.min(Math.max(0,4-b.crew),Math.max(0,flag.crew-4))
 b.crew+=transfer;flag.crew-=transfer
 g.prizes++;g.gold+=240;flag.xp++
 if(g.target===b.id)g.target=null
 return true
}
