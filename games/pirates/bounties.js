import {active,classes,shipRank,dist,flagship,hostile,houses,visitingPort} from './voyage.js'
import {acquire,catalog,giveLoot,initArmory} from './armory.js'

const names=['Elena Marín','Jules Picard','Isaac Shaw','Thérèse Vale','Solomon Gray','Maura Pike','Rafael Costa','Jonah Flint','Bess North','Lucien March','Inez Ward','Owen Reed']
const rare=['dueling','bayonet','twins','officerSabre','heavyMusket','hammer','bayonetBlunder']
const epic=['doubleMusket','blackwater','rifle','executioner','wallGun']
const named=['widow','reaper','judgment']
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const button=(label,act,id)=>'<button data-do="bounty:'+act+':'+id+'">'+label+'</button>'
const claim=id=>'bounty:'+id
const distance=(g,s)=>Math.round(dist(flagship(g),s))+' m'
const row=(line,detail,action)=>'<div class="row"><span>'+line+'<small>'+detail+'</small></span>'+action+'</div>'

// Offers are tied to existing hostile hulls. Visiting a second tavern cannot
// reroll a captain's weapon or create a duplicate encounter in the world.
function listing(s){
 const set=shipRank(s)>=17?named:shipRank(s)>=11?epic:rare
 const captain=s.name==='Red Jack'?'Jack Redway':s.kind===19?'Admiral Vale':names[(s.kind+7*s.id)%names.length]
 const weapon=s.name==='Red Jack'?'dueling':set[(s.kind+s.id)%set.length]
 return {id:s.id,captain,weapon,faction:s.faction,coins:100+25*shipRank(s)}
}
function offers(g,p){
 const candidates=g.ships.filter(s=>s.faction&&active(s)&&hostile(g,s)&&!s.prize&&!s.merchant&&s.role!=='citadel'&&!s.major&&
  !Object.hasOwn(g.armory?.claims||{},claim(s.id))).sort((a,b)=>dist(p,a)-dist(p,b)||a.id-b.id)
 // Always show a nearby hunt first, with a heavier prize and a legendary hunt
 // if those ship types are still at sea and at war with the captain.
 const results=[]
 for(const minimum of [0,11,17,0,0]){
  const admiral=minimum===17&&candidates.find(s=>s.kind===19&&!results.includes(s))
  const target=admiral||candidates.find(s=>shipRank(s)>=minimum&&!results.includes(s))
  if(target)results.push(target)
  if(results.length===3)break
 }
 return results
}
function details(g,s,b){
 return row('<b>'+esc(b.captain)+'</b> · '+esc(s.name),
  classes[s.kind].name+' · '+houses[b.faction]+' · '+distance(g,s)+'<br>'+
  '<strong>'+catalog[b.weapon].name+'</strong> + '+b.coins+' g',
  g.bounty?button('Track','track',s.id):button('Accept hunt','accept',s.id))
}
export function bountyPanel(g,p){
 if(g.bounty){
  const s=g.ships.find(s=>s.id===g.bounty.id)
  if(!s||!active(s)||!hostile(g,s))return ''
  const actions=p?button('Abandon hunt','abandon',s.id):''
  return '<h3>Active bounty</h3>'+details(g,s,g.bounty)+
   row('Capture or sink the marked ship','Your fleet must earn the kill. Defeat the officer for an extra find.',actions)
 }
 if(!p||visitingPort(g)?.id!==p.id)return ''
 const targets=offers(g,p)
 return '<h3>Wanted captains</h3>'+(g.lastBounty?'<small>Last payment · '+esc(g.lastBounty)+'</small>':'')+(targets.length?
  '<small>Capture or sink one marked ship. Its weapon and gold go straight to you. Return to the helm to follow the course.</small>'+
  targets.map(s=>details(g,s,listing(s))).join(''):'<small>No hostile captains are wanted at present.</small>')
}
function release(g,b){
 if(g.target===b.id)g.target=null
 if(g.course?.bounty===b.id){g.course=null;g.fast=false;flagship(g).sail=0}
 delete g.bounty
}
function track(g,s,b){
 g.target=s.id
 g.fast=false
 g.course={bounty:s.id,name:b.captain,x:s.x,z:s.z}
 return 'Tracking '+b.captain+' aboard '+s.name+' · '+distance(g,s)
}
export function bountyAction(g,action,id){
 const p=visitingPort(g),b=g.bounty
 if(!Number.isInteger(id))return 'Invalid mark.'
 if(action==='track'&&b?.id===id){
  const s=g.ships.find(s=>s.id===id)
  if(!s||!active(s)||!hostile(g,s)||g.link)return 'Tracking unavailable.'
  return track(g,s,b)
 }
 if(!p||hostile(g,p)||g.link)return 'Visit a friendly tavern first.'
 if(action==='abandon'&&b?.id===id){
  release(g,b)
  return 'Hunt abandoned.'
 }
 if(action!=='accept'||b)return 'Only one hunt may be active.'
 const s=offers(g,p).find(s=>s.id===id)
 if(!s)return 'That captain is no longer wanted.'
 g.bounty={...listing(s),accepted:g.t}
 return track(g,s,g.bounty)
}

export function bountyTick(g,note=()=>{}){
 const b=g.bounty
 if(!b)return
 const s=g.ships.find(s=>s.id===b.id)
 const captured=s?.faction===0&&s.prize
 const sinking=s?.sinking&&s.faction===b.faction&&hostile(g,s)
 // Use the campaign wreck credit window. A battle fought entirely by other
 // factions must not pay out just because the player was tracking a hull.
 const credited=sinking&&s.lastHit!=null&&s.lastHit>=b.accepted&&g.t-s.lastHit<100
 if(captured||credited){
  release(g,b)
  const claims=initArmory(g).claims,key=claim(b.id)
  if(Object.hasOwn(claims,key))return
  claims[key]=true
  acquire(g,b.weapon);g.gold+=b.coins
  const reward=b.captain+' '+(captured?'captured':'sunk')+' · '+catalog[b.weapon].name+' + '+b.coins+' g'
  g.lastBounty=reward
  note(reward)
  return reward
 }
 if(!s||s.sinking||s.faction!==b.faction||!hostile(g,s)){
  release(g,b)
  note('Hunt ended · '+b.captain+' is no longer a hostile target.')
  return
 }
 // Respect manual steering, new chart orders and boarding. Only move the
 // waypoint that belongs to this contract and stop short of a collision.
 if(g.course?.bounty===s.id){
  if(g.link||dist(flagship(g),s)<110){
   g.course=null;g.fast=false;flagship(g).sail=0
   if(!g.link)note(b.captain+' in range · Take the helm')
  }else{g.course.x=s.x;g.course.z=s.z}
 }
}
export function bountyOfficer(g,u){
 if(!u?.officer||!u.foe||u.hp!==0)return ''
 // Invaders can be standing on the player's deck when they fall. Use the
 // ship that sent them, and a distinct namespace for a fort with the same ID.
 const owner=u.origin||(u.host?.r||u.host?.faction?u.host:g.ships.find(s=>s.id===g.link))
 if(!owner||!hostile(g,owner))return ''
 const ship=!owner.r
 const marked=ship&&g.bounty?.id===owner.id
 const item=giveLoot(g,marked||shipRank(owner)>=12?'elite':'captain','officer:'+(ship?'ship:':'port:')+owner.id)
 if(!item)return ''
 return (marked?g.bounty.captain+'’s officer':'Fallen officer')+' · '+item
}
