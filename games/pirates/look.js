const ranges={walk:['On foot',70],ship:['At the helm',55],aim:['Aiming',45],scope:['Scope',30],gun:['Deck gun',45],pad:['Controller',60],smooth:['Mouse smoothing',5,0,85],fov:['Field of view',56,45,90]}
const switches={bob:'Walking motion',flash:'Bright combat flashes',invert:'Invert vertical look',shake:'Camera shake',capture:'Capture mouse on foot'}
const alerts={damageNumbers:'Damage numbers',hitMarkers:'Hit markers',battleReports:'Broadside reports'}
export function initLook(g){
 g.view={...Object.fromEntries(Object.entries(ranges).map(([k,v])=>[k,v[1]])),shake:true,bob:true,flash:true,capture:true,invert:false,...g.view}
}
export function lookPanel(g){
 let html='<h3>Look & aim</h3><p>Drag at the helm or in a lifeboat. On foot, move the mouse freely. Press Esc to release the cursor, click the scene to recapture it. Hold Shift to steady your scope and scroll to zoom.</p>'
 for(const [k,[label,,min=5,max=120]] of Object.entries(ranges)){
  html+='<label class="row"><span>'+label+'</span><input type="range" aria-label="'+label+'" data-look="'+k+'" min="'+min+'" max="'+max+'" step="1" value="'+g.view[k]+'"><output>'+g.view[k]+'</output></label>'
 }
 for(const [k,label] of Object.entries({...switches,...alerts})){
  const on=(k in alerts?g:g.view)[k]!==false
  html+='<div class="row"><span>'+label+'</span><button class="'+(on?'on':'')+'" data-do="vision:'+k+'">'+(on?'On':'Off')+'</button></div>'
 }
 return html
}
export function toggleView(g,k){
 const target=Object.hasOwn(alerts,k)?g:Object.hasOwn(switches,k)?g.view:null
 if(target)target[k]=target[k]===false
}
export const freeLook=h=>!!h&&!h.launch
export function sensitivity(v,h,pad=false){
 const key=h?.mount?'gun':h?.aiming?h.weapon?.scope?'scope':'aim':freeLook(h)?'walk':'ship'
 const zoom=key==='scope'?Math.max(1,h.scopeZoom||h.weapon.scope):1
 const base={gun:1,ship:1,walk:1.32,scope:.72/zoom,aim:.45}[key]
 return base*(pad?v.pad/60:v[key]/ranges[key][1])
}
// Filter relative deltas without tying look speed to the display frame rate.
export function mouseFilter(){
 let prevX=0,prevY=0,last=-Infinity
 return (x,y,t,v)=>{
  const mix=t-last>55?0:v.smooth/100
  last=t
  prevX=x*(1-mix)+prevX*mix
  prevY=y*(1-mix)+prevY*mix
  return [prevX,prevY]
 }
}
