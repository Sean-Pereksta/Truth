// Coordinates here are CSS pixels, just like the canvas hit list. At
// world scale a single marker may represent several complete squadrons.
export function markedShips(hit){
 if(hit.rows)return hit.rows.flatMap(r=>r.ships)
 if(hit.group)return hit.row.ships
 return hit.s?[hit.s]:[]
}
export function inBox(marks,a,b){
 const left=Math.min(a.x,b.x),right=Math.max(a.x,b.x)
 const top=Math.min(a.y,b.y),bottom=Math.max(a.y,b.y)
 const ids=new Set()
 for(const m of marks){
  if(m.x<left||m.x>right||m.y<top||m.y>bottom)continue
  for(const s of markedShips(m))ids.add(s.id)
 }
 return ids
}
export function combineSelection(before,ids,mode){
 const result=new Set(mode==='replace'?[]:before)
 for(const id of ids){
  if(mode==='toggle'&&result.has(id))result.delete(id)
  else result.add(id)
 }
 return result
}
const keys=new Map([
 ['a',[-1,0]],['arrowleft',[-1,0]],['d',[1,0]],['arrowright',[1,0]],
 ['w',[0,-1]],['arrowup',[0,-1]],['s',[0,1]],['arrowdown',[0,1]]
])
// Pan even immediately after opening the chart, while the heading or
// document still owns focus. Keep typing and list/slider navigation local.
export function chartKeys(host,pan){
 const held=new Set()
 let frame=0,last=0
 function tick(time){
  let x=0,z=0
  for(const k of held){
   const [dx,dz]=keys.get(k)
   x+=dx;z+=dz
  }
  const step=Math.min(50,time-last)*.64/Math.max(1,Math.hypot(x,z))
  last=time
  if(x||z)pan(x*step,z*step)
  frame=requestAnimationFrame(tick)
 }
 function reset(){
  cancelAnimationFrame(frame);frame=0;held.clear()
 }
 function down(e){
  const k=e.key.toLowerCase()
  if(!keys.has(k)||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||
     e.target.closest?.('input,textarea,select,[contenteditable]')||
     k.startsWith('arrow')&&e.target.id==='fleet-list')return
  e.preventDefault()
  if(held.has(k))return
  held.add(k)
  const [x,z]=keys.get(k)
  pan(12*x,12*z)
  if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
 }
 function up(e){
  if(held.delete(e.key.toLowerCase())&&!held.size)reset()
 }
 const listeners={keydown:down,keyup:up,blur:reset,focusin:reset}
 const options={capture:true}
 for(const [name,fn] of Object.entries(listeners))host.addEventListener(name,fn,options)
 return ()=>{
  reset()
  for(const [name,fn] of Object.entries(listeners))host.removeEventListener(name,fn,options)
 }
}
