import {active,classes,dist,flagship,hostile,local} from './voyage.js'
import {defensePower} from './defenses.js'
import {boardingHands,boardingAssault} from './brawl.js'

export const hookRange=(s,manual=false)=>s.role==='galley'?(manual?85:68.75):manual?68:55
export const haulTime=s=>s.role==='galley'?1.18:1.65
export const capital=s=>s.kind>=19&&s.kind<=22||s.role==='citadel'||!!s.major

// Compare the force actually able to cross in the first wave, not the number
// of gun crews below. Count guards, ready marksmen, and the captain at home.
export function clearAdvantage(g,s,f){
 if(!s||!f||!active(s)||!active(f)||!hostile(g,s)||s.merchant||s.kind===8||
    s.role==='gunship'||capital(s)||s.crew<10||s.hp<=s.max*.55||s.rig<.5||
    s.fire>.2||s.flood>.24||s.parts?.ropes>=1||s.parts?.rudder>.55||
    s.moored||s.detached||s.castOffUntil>g.t||s.raiding||f.moored||f.detached||
    g.t<(g.repelled||0)||g.dock!=null||g.link!=null||g.shoreVisit!=null||g.launchAfloat||
    g.captains?.some(v=>v.link===s.id)||g.t<35)return false
 if(f.rig>.55&&f.hp>f.max*.48&&f.crew>classes[f.kind].crew*.4&&Math.abs(f.speed)>2.5)return false
 const d=dist(s,f),p=local(f,s)
 if(d>hookRange(s)+28||Math.abs(p.z)>.5*f.length+39||Math.abs(f.speed)>Math.max(6,Math.abs(s.speed)+3))return false
 const assault=boardingAssault(s),wave=Math.min(s.crew,14,Math.ceil(2+Math.sqrt(s.crew)*.61))
 if(wave+assault<10)return false
 const attack=wave+assault*1.45
 const guards=4+(Math.max(boardingHands(f),Math.min(24,Math.floor(f.crew/3)))+1.4*(f.assault||0)+.95*(f.musketeers||0))*defensePower(f)
 const ratio=s.personality==='Coward'||s.personality==='Defensive'?2.5:
  s.role==='raider'||s.role==='galley'?1.75:s.personality==='Raider'||s.personality==='Boarder'?1.85:2.25
 if(attack<guards*ratio)return false
 for(const b of g.ships){
  if(b===f||b===s||!active(b)||b.faction&&b.faction!==g.league)continue
  if(dist(b,f)<155&&(b.crew>=10||b.musketeers>=4))return false
 }
 return true
}

// One telegraphed approach per captain. An interrupted attempt never banks
// time toward a later cast, even if the same ship returns.
export function watchGrapples(g,near,note){
 const f=flagship(g),pending=g.hookWarning
 g.invasion=null
 if(!pending){
  if(g.scanHooks>g.t||g.repelled>g.t||g.link||g.dock!=null)return
  g.scanHooks=g.t+.48
  const s=near.find(s=>s.faction&&dist(s,f)<=hookRange(s)+20&&clearAdvantage(g,s,f))
  if(!s)return
  g.hookWarning={id:s.id,flag:f.id,cast:g.t+6}
  g.course=null;g.fast=false
  note(s.name+' preparing grapples · Break away or bring up guards')
  return
 }
 const s=near.find(s=>s.id===pending.id)
 if(pending.flag!==f.id||!clearAdvantage(g,s,f)||g.t>pending.cast+3){
  delete g.hookWarning
  g.repelled=Math.max(g.repelled||0,g.t+90)
  return
 }
 if(g.t>=pending.cast&&dist(s,f)<=hookRange(s)){
  g.invasion=s.id
  delete g.hookWarning
 }
}
