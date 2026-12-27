// A single captured input layer for ship names, chart searches and the index.
export function padWriting(){
 let state,next=0
 const letters='ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890-.'
 const keys=[...letters,'Space','Erase']
 const box=document.createElement('div')
 box.id='pad-writing';box.hidden=true
 box.setAttribute('role','dialog');box.setAttribute('aria-modal','true')
 box.innerHTML='<b></b><output></output><div>'+keys.map((k,i)=>'<button data-type="'+i+'">'+k+'</button>').join('')+
  '</div><small></small><button data-type="cancel">Cancel</button><button data-type="done">Done</button>'
 document.body.append(box)
 function render(){
  box.querySelector('output').textContent=state.value||'…'
  box.querySelector('.pad-focus')?.classList.remove('pad-focus')
  box.querySelector('[data-type="'+state.i+'"]').classList.add('pad-focus')
 }
 function open(field,names,done){
  if(!field||state)return
  state={field,done,i:0,value:field.value}
  box.querySelector('b').textContent=field.getAttribute('aria-label')||'Enter text'
  box.querySelector('small').textContent=names[0]+' Type · '+names[2]+' Erase · '+names[3]+' Space · '+names[1]+' Cancel · '+names[9]+' Done'
  box.hidden=false;render()
 }
 function close(save){
  if(!state)return
  const {field,value,done}=state
  box.hidden=true;state=null
  if(save&&field.isConnected){
   field.value=value;field.dispatchEvent(new Event('input',{bubbles:true}))
  }
  done?.(save&&field.isConnected)
 }
 function hit(key){
  if(!state)return
  const v=keys[key]||key
  if(v==='done'||v==='cancel')return close(v==='done')
  if(v==='Erase')state.value=state.value.slice(0,-1)
  else if(state.value.length<(state.field.maxLength>0?state.field.maxLength:48))state.value+=v==='Space'?' ':v
  render()
 }
 box.onclick=e=>hit(e.target.closest('button')?.dataset.type||'cancel')
 box.onpointerdown=e=>e.stopPropagation()
 function input(pressed,axis){
  if(!state)return false
  const now=performance.now()
  let id=pressed[0]
  if(id==null&&now>=next){
   const x=axis(0),z=axis(1)
   if(Math.max(Math.abs(x),Math.abs(z))>.6)id=Math.abs(x)>Math.abs(z)?x>0?15:14:z>0?13:12
  }
  if(id==null)return true
  next=now+155
  if(id===0)hit(state.i)
  else if(id===9||id===1||id===8)close(id===9)
  else if(id===2||id===3)hit(id===2?'Erase':'Space')
  else if(id>=12&&id<=15){
   state.i=(state.i+keys.length+[-10,10,-1,1][id-12])%keys.length;render()
  }
  return true
 }
 window.addEventListener('keydown',e=>{
  if(!state)return
  e.preventDefault();e.stopPropagation()
  if(e.key==='Enter'||e.key==='Escape')return close(e.key==='Enter')
  if(e.key==='Backspace')hit('Erase')
  else if(e.key.length===1&&!e.ctrlKey&&!e.metaKey)hit(e.key)
 },true)
 return {open,close,input,get active(){return !!state}}
}
