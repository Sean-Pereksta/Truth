import {Vector3} from '../stonefall/three.module.js'
import {active,clamp,flagship,hostile,local,point} from './voyage.js'
import {alongside,recoverBoat} from './launch.js'
import {muster,releaseParty} from './boarding.js'
import {freePoint,landing,pathTo} from './traversal.js'
import {hullHalf,ladders} from './ship.js'

export function raidTarget(g,h){
 if(!h?.launch||!h.hp||g.link!=null||g.launchRaid!=null)return null
 const s=alongside(g,h)
 if(!s||!active(s)||!s.faction||!hostile(g,s)||s.moored||s.detached)return null
 return s
}

// A narrow bow or a deck gun can cut off the first clear plank from the
// fighting deck. Try a little nearer the waist before consuming the boat.
function foothold(s,side,z){
 const stairs=landing(s,1)
 for(const offset of [0,1.5,3]){
  const at=z-Math.sign(z)*offset
  const p=freePoint(s,0,side*Math.max(.7,hullHalf(s,at)-.89),at)
  if(p&&pathTo(s,0,p,stairs))return p
 }
 return null
}

// Board in the moving ship's reference frame. The captain remains a
// world-space target until both feet are over the rail.
export function catchLadder(g,h){
 const s=alongside(g,h),b=h.launch
 if(!s||!h.hp||s.moored||s.detached||h.boardClimb||s.faction&&!raidTarget(g,h))return null
 const {x,z:fromZ}=local(s,b),side=Math.sign(x)||1
 const fixed=ladders(s).find(f=>Math.abs(f*s.length-fromZ)<1.5)
 const z=fixed===undefined?fromZ:s.length*fixed
 const deck=foothold(s,side,z)
 if(!deck)return null
 b.speed=0;b.steer=0
 Object.assign(h,{aiming:false,pull:0,action:'climb',move:1,phase:0})
 return h.boardClimb={target:s,side,x,z,fromZ,fixed:fixed!==undefined,deck,t:0,p:0,duration:1.03+s.deck*.23,angle:b.a-s.a}
}
const smooth=t=>t*t*(3-2*t)
export function scaleLadder(g,h,dt,height){
 const v=h.boardClimb,b=h.launch,s=v.target
 if(!b.hp||!active(s)||!g.ships.includes(s)||s.moored||s.detached||s.faction&&!hostile(g,s)){
  delete h.boardClimb
  Object.assign(h,{x:b.x,y:b.y+.38,z:b.z,a:b.a,action:'idle',move:0})
  return 'lost'
 }
 v.t+=dt
 v.p=clamp(v.t/v.duration)
 const reach=smooth(clamp(v.t/.36))
 const climb=clamp((v.t-.36)/(v.duration-.9))
 const over=clamp(1-(v.duration-v.t)/.54)
 const cross=smooth(clamp((over-.12)/.78))
 const rail=hullHalf(s,v.z),rung=v.side*(rail+(v.fixed?.83:.92))
 // Haul the launch tight and swing it parallel to the planking.
 const angle=Math.atan2(Math.sin(v.angle),Math.cos(v.angle))
 const forward=Math.cos(angle)>=0?0:Math.sign(angle)*Math.PI
 Object.assign(b,point(s,v.x+(v.side*(rail+1.73)-v.x)*reach,v.fromZ+(v.z-v.fromZ)*reach))
 b.y=height(b.x,b.z);b.a=s.a+angle+(forward-angle)*reach
 const y=.48+climb*(s.deck+.64)+.45*Math.sin(Math.PI*over)-1.12*smooth(clamp((over-.58)/.42))
 const x=rung+(v.deck.x-rung)*cross,z=v.z+(v.deck.z-v.z)*cross
 const at=new Vector3(x,y,z)
 if(s.view)s.view.localToWorld(at)
 else Object.assign(at,point(s,x,z))
 const tread=climb*(s.deck+.64)
 Object.assign(h,{x:b.x+(at.x-b.x)*reach,y:b.y+.38+(at.y-b.y-.38)*reach+.38*Math.sin(Math.PI*reach),
  z:b.z+(at.z-b.z)*reach,a:s.a+v.side*Math.PI/2,move:1,action:'climb',phase:tread/1.28})
 return v.p===1?'landed':''
}

export function startRaid(g,h,target){
 const s=raidTarget(g,h),flag=flagship(g)
 if(!s||!flag||target&&target!==s)return null
 const {x,z}=local(s,h.launch),side=x<0?-1:1
 const at=h.boardClimb?.deck||foothold(s,side,z)
 if(!at||recoverBoat(g,h,s))return null
 delete h.boardClimb
 const f=muster(flag,s,-side,false,true)
 Object.assign(h,at,{host:s,y:s.deck,level:0,hero:true,foe:false,a:side*Math.PI/2,
  action:'idle',phase:0,move:0,stun:0,attack:null,evade:null,charging:false,
  guarding:false,aiming:false,sprinting:false,pull:0})
 f.hero=h;f.landed=true;f.bracedUntil=f.t+3
 releaseParty(f)
 // Keep the encounter ID for victory, retreat and save restrictions. There
 // is no line to the flagship and neither ship should winch toward the other.
 g.link=g.launchRaid=s.id;g.side=-side;g.winched=g.t
 g.course=null;g.dock=null;g.fast=false;g.incoming=false
 return f
}
