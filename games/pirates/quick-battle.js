import {active,bearing,flagship,hostile} from './voyage.js'
import {stageBattle} from './conflicts.js'
import {battleCourse} from './battle-reports.js'
import {acquire} from './armory.js'

export const actions=[
 {id:'clash',label:'Fleet clash',ships:18,icon:'sails'},
 {id:'siege',label:'Siege of Sugar Bay',ships:36,icon:'fort',island:23},
 {id:'grand',label:'Grand battle',ships:60,icon:'swords'}
]

// A short approach to the same persistent fleets that the chart follows.
// Only this fresh, unsaved sea can start here. Leave the campaign, earnings,
// bindings and saved equipment alone and run the usual helm and AI from here.
export function quickBattle(g,id){
 const choice=actions.find(c=>c.id===id)
 if(!choice||g.t||g.captains||g.quickBattle)return false
 const f=flagship(g),p=g.ports[choice.island]
 g.ships=[f]
 g.t=13;g.day=.39;g.weather=.14;g.wind=.6;g.engaged=true
 g.nextEncounter=Infinity
 const event=stageBattle(g,choice.ships,p?undefined:{x:2000,z:0},p)
 const goal=battleCourse(g,'e'+event.id)
 if(!goal)throw Error('Missing battle')
 // Start to one side of the centreline, so both battle lines can be seen
 // clear of the masts. Choose deep water behind the last rank of sails.
 const back=Math.max(...g.ships.filter(s=>s!==f&&active(s)&&hostile(g,s)).map(s=>s.z-event.z))
 const start={x:event.x-86,z:event.z+back+115}
 Object.assign(f,start,{speed:9,sail:1,a:bearing(start,event),assault:24})
 acquire(g,'osprey')
 g.quickBattle={id,title:choice.label,ships:event.count,event:event.id}
 g.course=goal;g.fast=false
 return true
}
