import {active,flagship,hostile} from './voyage.js'
import {assaultLimit,musketLimit} from './stations.js'
import {roleAt} from './soldiers.js'

// Grade 1 is the existing paid specialist. Missing training data in old
// voyages and newly bought berths always means the regular grade.
const fighters=[null,{hp:94,cut:17},{hp:112,cut:21},{hp:132,cut:25}]
const marksmen=[null,
 {range:96,ports:80,spread:.019,lead:0},
 {range:128,ports:104,spread:.011,lead:.72},
 {range:156,ports:126,spread:.0065,lead:.94}]
export const fighterSkill=grade=>fighters[grade]||fighters[1]
export const marksmanSkill=grade=>marksmen[grade]||marksmen[1]
export const gradeAt=(s,role,i)=>s.training?.[role]?.[i]||1
const grades=(s,role)=>Array.from({length:s[role]||0},(_,i)=>gradeAt(s,role,i))
// Compute the bonus at the firing station. Transferring a veteran or
// boarding another ship must never permanently change their weapon.
export function marksProfile(s,u){
 const skill=marksmanSkill(u.grade),r=u.role,k=1+(s.rangeBonus||0)
 return {range:(r?.range??skill.range)*k,ports:(r?r.range*.81:skill.ports)*k,
  spread:skill.spread*(r?.drift??1)*(1-(s.accuracyBonus||0)),
  lead:r?.sniper?.95:r?.volley?.67:skill.lead}
}
export function bestRange(s){
 let best=0
 for(let i=0;i<s.musketeers;i++)
  best=Math.max(best,roleAt(s,'musketeers',i)?.range||marksmanSkill(gradeAt(s,'musketeers',i)).range)
 return Math.round((best||marksmanSkill(1).range)*(1+(s.rangeBonus||0)))
}

// Half the taverns have a school. Offset the pattern between regions so
// crossing a border changes which towns have a sword master or a rifle line.
const schools=[
 ['assault',2],['musketeers',2],null,['assault',3],null,null,
 ['musketeers',2],null,null,['assault',2],null,['musketeers',3]
]
const refill=600
export function volunteerOffer(g,p){
 if(!p||hostile(g,p))return null
 const school=schools[(p.id+5*(p.region||0))%schools.length]
 if(!school)return null
 const [role,level]=school,capacity=level===3?1:2
 const camp=p.volunteers,refillIn=Math.max(0,Math.ceil((camp?.until||0)-g.t))
 const available=refillIn?Math.max(0,capacity-camp.taken):capacity
 const title=(level===3?'Elite ':'Veteran ')+(role==='assault'?'fighters':'marksmen')
 const {hp,cut}=fighterSkill(level)
 const benefit=role==='assault'?hp+' HP · '+cut+' sword damage':
  marksmanSkill(level).range+' m range · Leads moving targets'
 return {role,level,capacity,available,refillIn,title,benefit}
}

// If full, offer to replace only the least experienced specialist. Never
// turn away an existing veteran to accept an equal or weaker volunteer.
export function replacementLevel(s,{role,level}){
 const limit=role==='assault'?assaultLimit(s):musketLimit(s)
 if((s[role]||0)<limit)return null
 const lowest=Math.min(...grades(s,role))
 return lowest<level?lowest:0
}
export function recruitVolunteer(g,p,s){
 const offer=volunteerOffer(g,p)
 if(!offer||!g.ports.includes(p)||!s||s!==flagship(g)||!active(s))return 'No volunteers here.'
 if(!offer.available)return 'The next volunteers are still training.'
 const replace=replacementLevel(s,offer)
 if(replace===0)return 'No lower-level berth available.'
 const {role,level}=offer,team=grades(s,role)
 const index=replace?team.indexOf(replace):team.length
 if(s.squads?.[role])s.squads[role][index]=null
 if(replace)team[index]=level
 else team.push(level)
 s.training??={}
 s.training[role]=team
 s[role]=team.length
 if(!offer.refillIn)p.volunteers={taken:0,until:g.t+refill}
 p.volunteers.taken++
 return (level===3?'Elite ':'Veteran ')+(role==='assault'?'fighter':'marksman')+' joined '+s.name+'.'
}

export function veteranSummary(s,role){
 const team=grades(s,role)
 const parts=[]
 for(const n of [2,3]){
  const count=team.filter(v=>v===n).length
  if(count)parts.push(count+(n===2?' veteran':' elite'))
 }
 if(parts.length&&role==='musketeers')parts.push('up to '+bestRange(s)+' m')
 return parts.join(' · ')
}

// A casualty takes their own training with them. Other berths, including
// regular hires made after the last volunteer, retain their level.
export function loseSpecialist(s,role,grade=1,berth=-1,specialty){
 if(!s[role])return
 const team=grades(s,role),ids=s.squads?.[role]
 // Boarding casualties arrive out of order. The first loss can shift the
 // berth of every subsequent casualty, so match both rank and specialty.
 const match=i=>team[i]===grade&&(ids?.[i]||null)===(specialty||null)
 let i=team[berth]===grade?berth:team.findIndex((_,i)=>match(i))
 if(i<0)i=team.indexOf(grade)
 if(i<0)i=team.length-1
 if(ids)ids.splice(i,1)
 if(s.training?.[role]){
  team.splice(i,1)
  s.training[role]=team
 }
 s[role]--
}
