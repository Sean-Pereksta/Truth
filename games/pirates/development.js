// Permanent, numbered waterfront sites. The campaign and the 3D town
// share these addresses so a shell hit can disable an economic benefit.
export const projects=[
 {id:'exchange',name:'Customs house',icon:'coins',price:950,seconds:65,hp:720,height:7.6,
  effect:'+25% local revenue and +20% export earnings.'},
 {id:'watch',name:'Signal tower',icon:'fort',price:700,seconds:48,hp:940,height:14,
  effect:'Warns of raiders, strengthens the fort and covers departing traders.'},
 {id:'convoy',name:'Escort wharf',icon:'anchor',price:1250,seconds:82,hp:810,height:6.1,
  effect:'A guard sloop sails with every shipment from here.'},
 {id:'granary',name:'Provision store',icon:'chest',price:560,seconds:40,hp:620,height:5.5,
  effect:'Supplies 6 food per minute and loads 4 extra crates per voyage.'}
]
export const lotKey=i=>5000+i
export const standing=(p,i)=>!!p.estates?.[i]&&(p.buildingDamage?.[lotKey(i)]||0)<projects[i].hp
export const phase=p=>p.project?Math.min(2,Math.floor(3*p.project.progress/p.project.total)):3
export const progress=p=>p.project?Math.round(p.project.progress*100/p.project.total):100
export const projectPhase=p=>['Foundations','Framing','Roofing','Complete'][phase(p)]
const redraw=p=>{p.townRevision=(p.townRevision||0)+1}
export function startBuilding(g,p,i){
 const spec=projects[i]
 if(!spec||!Number.isInteger(i)||!p.owned||g.ports[p.id]!==p)return 'Choose one of your harbors'
 if(p.estates?.[i])return 'This building is already here'
 if(p.project)return 'The builders are at work'
 if(g.gold<spec.price)return 'Construction needs '+spec.price+' g'
 g.gold-=spec.price
 p.project={index:i,total:spec.seconds,progress:0}
 redraw(p)
 return spec.name+' started · '+p.name
}
export function buildingStep(p,elapsed){
 const job=p.project
 if(!job||!p.owned)return
 const before=phase(p)
 job.progress+=elapsed*(p.province?.governor==='Shipwright'?1.25:1)
 if(job.progress>=job.total){
  ;(p.estates??={})[job.index]=true
  delete p.project;redraw(p)
  return projects[job.index].name
 }
 if(phase(p)!==before)redraw(p)
}
export const duties=[
 ['repairs','Repairs','Maintain fortifications and damaged buildings.'],
 ['guards','Garrison','Recruit reserves up to your target.'],
 ['construction','Construction','Build harbor facilities, then raise the island tier.'],
 ['shipping','Shipments','Dispatch surplus cargo along your trade route.'],
 ['fleet','Fleet building','Commission one crewed ship at a time up to your fleet target.']
]
// Explicit duty choices override the preset but never the gold limit.
export function delegated(v,name){
 if(!v.governor||v.autonomy==='Manual')return false
 if(v.duties?.[name]!=null)return !!v.duties[name]
 // Existing Full presets must never start buying ships on load.
 return name!=='fleet'&&(name==='guards'||name==='repairs'||v.autonomy==='Full')
}
export function nextProject(p,cash){
 if(p.project)return -1
 const priority=({Marshal:[1,2,3,0],Merchant:[0,2,1,3],Steward:[3,1,0,2]})[p.province.governor]||[2,0,1,3]
 return priority.find(i=>!p.estates?.[i]&&projects[i].price<=cash)??-1
}
