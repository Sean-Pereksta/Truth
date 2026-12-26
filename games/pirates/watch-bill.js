// A numbered vacancy lives on the ship, independently of either camera's
// models. Times are in simulation seconds. No actor goes into a save.
export const watchSize=s=>Math.min(20,Math.ceil(s.length*.38),s.guns+4)
export const unmannedHelm=s=>s.watchLost?.[2]?.post==='helm'
export const gunName=v=>(v.side<0?'Port':'Starboard')+' gun '+(v.index+1)
export function roleName(u){
 if(u.relieving)return 'Relief gunner'
 if(u.gun)return 'Gunner · '+gunName(u.gun)
 if(u.mount)return 'Deck gunner'
 if(u.post==='helm')return 'Helmsman'
 if(u.post==='officer'||u.officer)return 'Officer'
 if(u.duty==='repair')return 'Carpenter'
 if(u.duty==='pumps')return 'Pump hand'
 if(u.specialist||u.musket)return 'Musketeer'
 return 'Sailor'
}
export function stationMessage(u,s,time){
 if(u.relieving)return 'Relief gunner down'
 if(u.gun)return gunName(u.gun)+' unmanned'
 if(u.mount)return (u.mount.x<0?'Port':'Starboard')+' deck gun unmanned'
 if(u.post==='helm')return 'Helm unmanned · slow turn'
 if(u.post==='officer')return s.commandAt===time?'Officer down · orders delayed':'Officer relieved'
 if(u.duty==='repair')return 'Repair hand down'
 if(u.duty==='pumps')return 'Pump hand down'
 if(u.specialist||u.musket)return 'Musketeer down'
}
export function loseStation(s,u,time){
 const n=u.index,table=s.watchLost??={}
 const before=table[n]
 // A replacement can also be hit on the stairs. The vacancy has not
 // been filled yet, so this cannot impose another coordination penalty.
 if(before&&before.sent==null)return
 const post=before?.post||u.post,duty=before?.duty||u.duty
 if(post==='officer'&&!before&&!(time<s.successionUntil)){
  s.commandAt=time;s.successionUntil=time+28
  s.disruptedUntil=Math.max(time+3.6,s.disruptedUntil||0)
 }
 table[n]={post,duty,ready:time+(post==='helm'?4.4:post==='officer'?6.2:duty?7:22)}
}
// Keep the lower watch on the stairs until a living hand is available.
// A normal ship already has a reserve. A stripped cutter cannot turn its
// last working sailor into two crew by waiting or reopening a viewport.
export function relieveWatch(s,time){
 const table=s.watchLost
 if(!table||s.sinking||s.detached?.size||s.split)return
 if(s.crew<watchSize(s)){
  for(const loss of Object.values(table)){delete loss.sent;delete loss.due}
  return
 }
 for(const id in table){
  const loss=table[id]
  if(loss.sent==null){
   if(time<loss.ready||time<s.nextWatch)continue
   loss.sent=time
   const span=loss.post==='helm'?.09:loss.post==='officer'?.18:.3
   loss.due=time+1.28+(s.length*span+2.4)/3.5+(loss.duty?s.rows*.86:0)
   s.nextWatch=time+1.1
  }
  if(time>=loss.due)delete table[id]
 }
 if(!Object.keys(table).length){delete s.watchLost;delete s.nextWatch}
}
export function clearPosts(s,time){
 delete s.watchLost;delete s.nextWatch;delete s.nextRelief;delete s.vacancies
 if(s.disruptedUntil===s.commandAt+3.6)delete s.disruptedUntil
 delete s.commandAt;delete s.successionUntil
 for(const gun of [...Object.values(s.batteries||{}),...(s.topGuns||[])]){
  if(gun.unloadedAt!=null)gun.ready=time+Math.max(0,(gun.ready||0)-gun.unloadedAt)
  delete gun.unloadedAt;delete gun.relief
 }
}
