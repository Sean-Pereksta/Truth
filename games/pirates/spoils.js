// Recovered freight is recorded separately from goods bought at market.
// Shore crews tow rubble to the nearest roadstead, reachable by small boats.
export const prices={stone:3,bricks:4,marble:11,iron:9,bronze:13,carriages:16,powder:10,shot:7,canvas:6,rope:5,tar:4,hardwood:8,arms:18,medicine:15,silk:21,spices:18,rum:11,charts:60,pearls:75,plans:120}
export const priorities=['Nearest','Valuables','Military','Construction']
export function salvageScore(g,v,c,d){
 const order=v?.lootPreference??g.lootPreference
 if(!order)return d
 let amount=order===1?c.coins:order===3?c.wood:0
 for(const [k,n] of Object.entries(c.materials||{})){
  if(order===1)amount+=n*prices[k]
  else if(order===2&&['arms','shot','powder','carriages','medicine','bronze'].includes(k))amount+=n
  else if(order===3&&['iron','stone','bricks','marble','tar','rope','hardwood'].includes(k))amount+=n
 }
 return order===1?d-amount*2:amount?d-500-amount:d
}
const sources={
 stone:['stone','bricks','marble'],gun:['iron','bronze','carriages','shot','powder'],
 warehouse:['spices','silk','rum','medicine','pearls'],timber:['rope','hardwood','tar','canvas'],
 fort:['marble','iron','arms','charts','plans'],barracks:['arms','medicine','powder','shot'],
 wreck:['iron','rope','canvas','tar','powder','hardwood','bronze','shot']
}
export function manifest(kind,scale=1){
 const stock=sources[kind]||sources.wreck,load={}
 for(let i=0;i<Math.min(4,scale+1);i++){
  const item=stock[Math.floor(Math.random()*stock.length)]
  if(prices[item]>=60&&Math.random()>.2)continue
  load[item]=(load[item]||0)+1+Math.floor(Math.random()*scale)
 }
 if(!Object.keys(load).length)load[stock[0]]=1
 return load
}
export function scatter(g,at,kind){
 const sites=g.ports||[]
 let nearest,range=Infinity
 for(const p of sites){
  const d=Math.hypot(p.x-at.x,p.z-at.z)
  if(d<range){range=d;nearest=p}
 }
 const p=nearest,dx=at.x-(p?.x||0),dz=at.z-(p?.z||0)
 const a=range>1?Math.atan2(dx,dz):0,r=(p?.r||0)*1.32+24
 const x=p&&range<r?p.x+Math.sin(a)*r:at.x,z=p&&range<r?p.z+Math.cos(a)*r:at.z
 const cargo=manifest(kind,kind==='stone'?1:2)
 g.loot??=[]
 let c=g.loot.find(v=>v.shore&&v.collected==null&&v.age<90&&Math.hypot(x-v.x,z-v.z)<34)
 if(!c){
  g.salvageSerial=(g.salvageSerial||0)+1
  c={x,z,id:-g.salvageSerial,coins:0,wood:0,shore:true,materials:{},age:0,collected:null}
  g.loot.push(c)
 }
 c.coins+=kind==='stone'?2:17
 if(kind==='timber')c.wood+=3
 for(const [item,n] of Object.entries(cargo))c.materials[item]=(c.materials[item]||0)+n
}
export function unpack(g,chest){
 if(!chest.materials)return ''
 g.stores??={}
 const names=[]
 for(const [item,n] of Object.entries(chest.materials)){
  if(!Object.hasOwn(prices,item))continue
  g.stores[item]=(g.stores[item]||0)+n
  names.push(n+' '+item)
 }
 return ' · '+names.join(', ')
}
export function storesPanel(g){
 const items=Object.keys(prices).filter(k=>g.stores?.[k]>0)
 return '<details class="stores"><summary>Salvage hold · '+items.reduce((t,k)=>t+g.stores[k],0)+' recovered items</summary><p>Salvage floats offshore after a breach. Recover it with a ship or lifeboat. Sell stores at a friendly port.</p>'+items.map(k=>'<button data-do="sellStore:'+k+'">'+g.stores[k]+' '+k+' · '+prices[k]*g.stores[k]+' g</button>').join('')+'</details>'
}
export function sellStore(g,item){
 const n=g.stores?.[item]
 if(!Object.hasOwn(prices,item)||!n)return
 g.gold+=prices[item]*n
 delete g.stores[item]
 return 'Sold '+n+' '+item+' for '+n*prices[item]+' g'
}
