import {firstPad,padNames} from './controls.js'
import {houses} from './voyage.js'

export const devices=()=>Array.from(navigator.getGamepads?.()||[]).filter(p=>p?.connected!==false&&p?.buttons?.length>=10)
export const helmFrame=globalThis.frameElement?.dataset?.helm!=null?globalThis.frameElement:null
const fixed=helmFrame?Number(helmFrame.dataset.device):null
const key='pirates.controls.'+(helmFrame?.dataset.helm??0)
const defaults=()=>({buttons:Array.from({length:16},(_,i)=>i),swap:false})
let mapping=defaults()
try{
 const saved=JSON.parse(localStorage.getItem(key))
 if(saved?.buttons?.length===16&&mapping.buttons.every(i=>saved.buttons.includes(i)))mapping=saved
}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(mapping))}catch{}}
export function swapBinding(layout,slot,button){
 const from=layout.buttons.indexOf(button)
 if(from<0||!Number.isInteger(slot)||slot<0||slot>=16)return false
 layout.buttons[from]=layout.buttons[slot];layout.buttons[slot]=button
 return true
}
export function mappedPad(p,layout){
 if(!p)return null
 const axes=Array.from(p.axes)
 return {index:p.index,id:p.id,connected:p.connected,axes:layout.swap?[axes[2],axes[3],axes[0],axes[1]]:axes,
  buttons:layout.buttons.map(i=>p.buttons[i]||{pressed:false})}
}
export const assignedPad=()=>fixed==null?firstPad(devices()):devices().find(p=>p.index===fixed)
export const readPad=()=>mappedPad(assignedPad(),mapping)
let labels,profile
export function prompts(id){
 const base=padNames(id)
 if(profile!==base){profile=base;labels=mapping.buttons.map(i=>base[i])}
 return labels
}
const jobs=['Select · Jump · Volley','Back · Deck / use','Send · Reload · Grapple · Board','Menus · Dock · Cross',
 'Port battery · Dodge · Previous tab','Starboard battery · Send · Next tab','Aim · Block · Pattern','Fire · Strike · Sail',
 'Chart · Inventory','Voyage menu','Sprint · Resume · Battles','Change view · Flagship','Orders · Raise gun · General attack','Fleet · Lower gun',
 'Change ammo / weapon','Recover · Recall']
export function padPanel(){
 const pad=assignedPad(),names=prompts(pad?.id||'')
 return '<h3>Controller · '+(pad?'Pad '+(1+pad.index):fixed===-1?'Keyboard seat':'Press a button to connect')+'</h3>'+
  '<p>Choose a control and press its new button to swap. At the helm, hold '+names[6]+' and tilt the '+(mapping.swap?'left':'right')+' stick up or down to set both broadsides in 25 m steps. Use the D-pad to fine-tune one battery.</p>'+
  '<p>Hold '+names[8]+' and use '+names[12]+' / '+names[13]+' for gun range, '+names[14]+' / '+names[15]+' for targets or weapons, '+names[0]+' for quick actions, '+names[2]+' for loot boats, '+names[3]+' for island travel at the helm or crouch on foot, '+names[1]+' for active siege orders, or '+names[5]+' for landing boats.</p>'+
  '<p>In menus use '+names[4]+' / '+names[5]+' for tabs, '+names[6]+' / '+names[7]+' to reach each control, '+names[3]+' for the menu bar and '+names[1]+' to go back. Use left and right on sliders and island lists. '+names[0]+' in a search field opens the keyboard.</p>'+
  '<h3>Map shortcuts</h3><p>Click '+names[10]+' for battles or '+names[11]+' for your flagship. Press '+names[12]+' for General attack. Pan with the '+(mapping.swap?'right':'left')+' stick and fine-tune with the other. Tap '+names[0]+' to select or hold it and pan to select a box. '+names[6]+' toggles multiple selection.</p>'+
  '<p>Hold '+names[2]+' for the command wheel, then press the button under your order. Tap '+names[2]+' for a quick order. With your flagship selected and out of combat, press '+names[7]+' for fast travel. '+names[14]+' opens fleets, '+names[13]+' opens signals and '+names[15]+' opens selected orders. Use '+names[8]+' to return to the map.</p>'+
  '<div class="pad-grid">'+jobs.map((job,i)=>'<button data-do="remap:'+i+'"><b>'+names[i]+'</b>'+job+'</button>').join('')+
  '</div><button data-do="remap:sticks">Move / look sticks · '+(mapping.swap?'Swapped':'Normal')+'</button> <button data-do="remap:reset">Restore defaults</button>'
}
export function remapPad(which,button){
 if(which==='reset')mapping=defaults()
 else if(which==='sticks')mapping.swap=!mapping.swap
 else if(!swapBinding(mapping,+which,mapping.buttons[button]))return false
 profile=null;save()
 return true
}

// Device IDs are browser indexes, never positions in a filtered list.
// A disconnect must not move another controller into the missing seat.
export function seating(start){
 let seats=[-1,0],flags=[1,2],stack=innerWidth<innerHeight,open=false
 const choices=()=>[-1,...devices().map(p=>p.index)]
 function draw(){
  const all=choices(),ready=seats.every(id=>all.includes(id))&&seats[0]!==seats[1]
  const row=(label,action,id,active=false)=>'<button class="'+(active?'on':'')+'" data-do="setup:'+action+':'+id+'">'+label+'</button>'
  document.querySelector('#welcome').innerHTML='<div class="seats"><h3>Two captains</h3><small>Press a button on each pad to connect. Share the sea and gold. Each captain commands a fleet. Local sessions do not overwrite solo saves.</small>'+
   seats.map((id,i)=>'<fieldset><legend>Player '+(i+1)+'</legend>'+all.map(v=>row(v<0?'Keyboard + mouse':'Pad '+(v+1),'seat'+i,v,v===id)).join('')+
    row('⚑ '+houses[flags[i]]+' ›','flag',i)+'</fieldset>').join('')+
   row(stack?'Top / bottom':'Side by side','axis',0)+
   (ready?row('Set sail','play',0):'<small>Assign a different input to each captain.</small>')+row('Back','cancel',0)+'</div>'
 }
 function change(action,id){
  if(action==='open'){open=true;seats=[-1,devices()[0]?.index??0]}
  if(action==='cancel'){open=false;return false}
  if(action==='play'&&seats[0]!==seats[1]&&seats.every(v=>choices().includes(v))){
   open=false;start(seats,flags,stack?'stack':'side');return true
  }
  if(action.startsWith('seat')){
   const i=+action.at(-1)
   if(seats[1-i]===id)seats[1-i]=seats[i]
   seats[i]=id
  }
  if(action==='flag')flags[id]=(flags[id]+1)%5
  if(action==='axis')stack=!stack
  draw();return true
 }
 for(const event of ['gamepadconnected','gamepaddisconnected'])addEventListener(event,()=>{if(open)draw()})
 return {change,get open(){return open}}
}
