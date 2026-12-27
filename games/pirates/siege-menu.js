import {strategies} from './fleet-call.js'
import {switchSiege,termsPrice} from './operations.js'
import {badge} from './ship-plate.js'
import {safe} from './chart-cards.js'

const commands=[...strategies,['Recall','Recall fleet','anchor','Withdraw ships and stop sending boats.']]
// This menu owns navigation while visible. No selection can fall through
// to a chart shortcut, the helm or the guns in the same input frame.
export function siegeMenu(node,g,note,prepare){
 let opened=false,index=0,serial,layout,rendered='',terms=false,last=0
 const current=()=>g.operations?.find(o=>o.id===serial)||g.operations?.[0]
 function render(names=layout){
  layout=names
  const op=current(),p=g.ports[op?.port]
  node.hidden=!p
  if(!p){opened=false;serial=null;return}
  serial=op.id
  const mode=commands.find(v=>v[0]===op.kind)
  const summary=op.kind==='Blockade'?'Stores '+Math.max(0,Math.ceil(op.supply))+'%':op.kind==='Bombard'?'Fort '+Math.ceil(p.fort)+'%':mode[1]
  let html='<button data-siege="toggle" aria-expanded="'+opened+'">'+badge('flags')+'<span><b>'+safe(p.name)+'</b><small>'+
   summary+'</small></span><kbd>'+(names?safe(names[8]+' + '+names[1]):'F2')+'</kbd></button>'
  if(opened){
   if(g.operations.length>1)html+='<button data-siege="next">‹ &nbsp; Siege '+(g.operations.indexOf(op)+1)+' / '+g.operations.length+' &nbsp; ›</button>'
   html+=commands.map(([kind,title,icon],i)=>'<button data-siege="'+i+'" class="'+(i===index?'selected':'')+'" aria-pressed="'+(op.kind===kind)+'">'+
    badge(icon)+'<span>'+(kind==='Terms'&&terms?'Confirm payment':title)+(kind==='Terms'?' · '+termsPrice(p)+' g':'')+'</span>'+
    (op.kind===kind?'✓':'')+'</button>').join('')+
    '<p>'+commands[index][3]+'</p><small>'+(names?'↑↓ Choose · '+safe(names[0])+' Order · '+safe(names[1])+' Back':'↑↓ Choose · Enter Order · Esc Back')+'</small>'
  }
  if(rendered!==html){node.innerHTML=rendered=html;node.classList.toggle('open',opened)}
 }
 function close(){opened=false;terms=false;render()}
 function toggle(){
  if(opened)return close()
  const op=current()
  if(!op)return
  prepare()
  opened=true;terms=false;index=commands.findIndex(v=>v[0]===op.kind)
  render()
 }
 function cycle(delta){
  const n=g.operations
  if(!n?.length)return close()
  serial=n[(n.indexOf(current())+n.length+delta)%n.length].id
  index=commands.findIndex(v=>v[0]===current().kind);terms=false;render()
 }
 function choose(i){
  if(!opened||!commands[i])return
  const kind=commands[i][0]
  if(kind==='Terms'&&!terms){index=i;terms=true;render();return}
  const result=switchSiege(g,current(),kind,note)
  if(result.error){note(result.error);return}
  serial=null;close();note(result.message)
 }
 function move(n){index=(index+n+commands.length)%commands.length;terms=false;render()}
 function key(k){
  if(k==='f2'&&current()){toggle();return true}
  if(!opened)return false
  if(k==='escape')close()
  if(k==='w'||k==='s')move(k==='w'?-1:1)
  if(k==='a'||k==='d')cycle(k==='a'?-1:1)
  if(k==='enter'||k===' ')choose(index)
  return true
 }
 function pad(pressed,axis){
  if(!opened)return false
  const id=pressed[0]
  if([1,8,9].includes(id))close()
  else if(id===0)choose(index)
  else if([4,5,14,15].includes(id))cycle(id===4||id===14?-1:1)
  else if(id===12||id===13)move(id===12?-1:1)
  else if(Math.abs(axis(1))>.58&&performance.now()-last>205){last=performance.now();move(Math.sign(axis(1)))}
  return true
 }
 node.onclick=e=>{
  const code=e.target.closest('button')?.dataset.siege
  if(code==='toggle')toggle()
  else if(code==='next')cycle(1)
  else choose(+code)
 }
 return {render,toggle,close,key,pad,get open(){return opened}}
}
