import {active,flagship,hostile,local} from './voyage.js'
import {alongside,recoverBoat} from './launch.js'
import {muster,releaseParty} from './boarding.js'
import {freePoint,landing,pathTo} from './traversal.js'
import {hullHalf} from './ship.js'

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

export function startRaid(g,h,target){
 const s=raidTarget(g,h),flag=flagship(g)
 if(!s||!flag||target&&target!==s)return null
 const {x,z}=local(s,h),side=x<0?-1:1
 const at=foothold(s,side,z)
 if(!at||recoverBoat(g,h,s))return null
 const f=muster(flag,s,-side,false,true)
 Object.assign(h,at,{host:s,y:s.deck,level:0,hero:true,foe:false,a:side*Math.PI/2,
  action:'idle',phase:0,move:0,stun:0,attack:null,evade:null,charging:false,
  guarding:false,aiming:false,sprinting:false,pull:0})
 f.hero=h;f.landed=true;f.dodge=1.2
 releaseParty(f)
 // Keep the encounter ID for victory, retreat and save restrictions. There
 // is no line to the flagship and neither ship should winch toward the other.
 g.link=g.launchRaid=s.id;g.side=-side;g.winched=g.t
 g.course=null;g.dock=null;g.fast=false;g.incoming=false
 return f
}
