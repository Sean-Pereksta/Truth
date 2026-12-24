/* Keep immutable designs separate from individually loaded, tradable pieces.
   Only item IDs and mutable state go into voyage saves. */
export const rarities=['Common','Uncommon','Rare','Epic','Legendary','Mythic']
export const tints=['#c5c8c9','#84deb0','#87bdff','#d3a4ff','#ffcf63','#ff647b']
export const slots=['Primary blade','Second blade','Primary gun','Second gun','Headwear','Coat or armor','Boots','Accessory']
export const catalog={}
// Only handheld firearms use this tuning. Recoil and time between shots
// in the same magazine are separate from reloading.
export const firearmReload=seconds=>seconds*.5
export const watchReload=firearmReload(3.9)
export const infantryReload=firearmReload(4.05)
function design(id,name,type,style,rarity,price,weight,trait,stats){
 catalog[id]=Object.freeze({id,name,type,style,rarity,price,weight,trait,
  damage:0,speed:.42,recovery:.29,heavy:2.25,reach:1.6,knock:1,pierce:0,guardBreak:1,
  parry:.2,counter:1.55,accuracy:0,reload:0,velocity:0,pellets:1,capacity:0,sway:1,barrel:0,
  ...stats})
}
function blade(id,name,style,rarity,price,weight,damage,reach,speed,recovery,trait,extra={}){
 design(id,name,'melee',style,rarity,price,weight,trait,{damage,reach,speed,recovery,...extra})
}
blade('rustyCutlass','Rusty Cutlass','sword',0,42,2,27,1.54,.37,.26,'A short, forgiving sweep.')
blade('navalCutlass','Naval Cutlass','sword',1,135,2,35,1.61,.32,.21,'Fast recovery after a missed swing.')
blade('officerSabre',"Officer’s Sabre",'sword',2,325,2,34,1.68,.29,.2,'Ripostes deal double damage.',{counter:2})
blade('rapier','Rapier','thrust',1,210,1,29,1.83,.25,.19,'A narrow point for slipping past armor.',{pierce:.34,knock:.64})
blade('axe','Boarding Axe','axe',1,180,3,46,1.58,.44,.35,'Hook a guard and break it open.',{guardBreak:1.6,knock:1.27})
blade('heavyAxe','Heavy Boarding Axe','axe',2,375,5,60,1.82,.58,.48,'Devastating windup. Slow to recover.',{guardBreak:1.8,knock:1.55,heavy:2.45})
blade('cavalry','Cavalry Sabre','sword',2,340,3,44,1.92,.39,.32,'Long cutting edge for crowded decks.')
blade('pike','Boarding Pike','thrust',1,215,4,45,2.96,.46,.33,'Extreme reach. Keep the enemy at the point.',{knock:1.45})
blade('spear','Naval Spear','thrust',1,185,3,36,2.48,.33,.25,'Drive attackers away from the rail.',{knock:1.55})
blade('dagger','Dagger','dagger',0,54,1,21,1.04,.18,.13,'Quick draw for narrow passages.',{heavy:2,knock:.55})
blade('twins','Dual Daggers','dual',2,290,1,24,1.12,.15,.12,'Fast pairs of close cuts.',{heavy:1.98,knock:.54})
blade('hammer','War Hammer','hammer',2,380,5,57,1.7,.55,.43,'Crush plate and stagger its wearer.',{pierce:.78,knock:1.75,guardBreak:1.65})
blade('broad',"Captain’s Broadsword",'sword',2,420,3,47,1.83,.39,.31,'Wide sweep with a heavy spine.',{knock:1.16})
blade('executioner',"Executioner’s Blade",'great',3,820,5,69,2.06,.65,.54,'A punishing finisher with long recovery.',{heavy:2.38,pierce:.28,guardBreak:1.6})
blade('reaper','The Sea Reaper','axe',4,2350,5,63,1.96,.55,.51,'Carved bone and brass. Splits guards and throws crews back.',{heavy:2.6,knock:2.02,guardBreak:2.45})
blade('judgment',"Admiral’s Judgment",'sword',4,2680,2,41,1.79,.24,.17,'A gilded guard grants a longer parry and a deadly return.',{parry:.29,counter:2.35})
blade('king',"The King’s Executioner",'great',5,6200,5,77,2.29,.63,.53,'The Dread Flagship’s ceremonial steel shears through plate.',{heavy:2.65,pierce:.85,guardBreak:2,knock:1.84})

blade('wraps','Dockside Knuckles','fist',1,155,1,25,.94,.21,.13,'Jab, cross and hook. Hold guard and strike to shove.',{parry:.23,knock:.58,heavy:2.2})
blade('gauntlets','Lion Gauntlets','fist',3,2690,2,43,1.02,.258,.14,'Riveted fists. A hard third punch breaks a defensive stance.',{parry:.25,guardBreak:1.47,knock:.82,heavy:2.4})
blade('messer','Black Reef Messer','sword',2,670,2,42,1.73,.255,.19,'Light cuts build a quick three-hit sequence.',{parry:.24})
blade('morning','Harbor Maul','hammer',3,1470,5,73,1.81,.49,.42,'A short iron fist for breaking a braced line.',{knock:2.15,pierce:.78,guardBreak:2.3})
blade('cantons','Blade of the Cantons','great',4,7850,5,85,2.18,.49,.35,'A flamberge with a long guard and a sweeping third strike.',{heavy:2.52,guardBreak:1.9,knock:1.6,parry:.26})
blade('viper','Viper Fangs','dual',4,4200,1,36,1.26,.164,.11,'Paired blades for chaining cuts and countering a parry.',{counter:2.55,parry:.24,heavy:2})
function gun(id,name,type,rarity,price,weight,damage,reload,accuracy,velocity,barrel,trait,extra={}){
 // Keep shop statistics and the projectile simulation on one velocity.
 const [speed,gravity]=rarity>=4&&extra.scope?[2.2,.15]:extra.scope>=6?[2,.2]:
  extra.scope?[1.85,.3]:type==='pistol'?[1.25,.85]:
  id==='rifle'||id==='longMusket'||id==='blackwater'||barrel>=1.4?[1.65,.45]:
  rarity>0?[1.5,.65]:[1.4,.75]
 design(id,name,type,'gun',rarity,price,weight,trait,{capacity:1,damage,reload:firearmReload(reload),accuracy,
  velocity:Math.round(velocity*speed),gravity:9.81*gravity,barrel,...extra})
}
gun('wornFlintlock','Worn Flintlock','pistol',0,68,1,40,5,.78,111,.28,'A compact sidearm for close work.')
gun('navalFlintlock','Naval Flintlock','pistol',1,142,1,55,4.5,.84,132,.31,'Quick to load between exchanges.')
gun('officerPistol',"Officer’s Pistol",'pistol',2,340,1,65,4,.93,156,.35,'An accurate barrel with a quick lock.')
gun('heavyPistol','Heavy Pistol','pistol',1,225,2,85,6,.8,135,.36,'A hard shove at close range.',{knock:1.85})
gun('doublePistol','Double-Barrel Pistol','pistol',2,450,2,50,8,.82,135,.32,'Two shots before reloading.',{capacity:2})
gun('dueling','Dueling Pistol','pistol',2,400,1,75,5,.97,186,.42,'A long sight line for precision.')
gun('shortBlunder','Short Blunderbuss','pistol',1,205,2,15,6,.63,98,.32,'Seven pellets fired in a broad cone.',{style:'scatter',pellets:7,knock:1.3})
gun('militiaMusket','Militia Musket','musket',0,160,3,70,7,.88,164,1.04,'A dependable first long gun.')
gun('navalMusket','Naval Musket','musket',1,275,3,90,6.5,.925,180,1.13,'Steady aim and a balanced stock.')
gun('longMusket','Long Musket','musket',2,390,4,105,8,.968,217,1.36,'A fast ball for distant decks.')
gun('rifle',"Marksman’s Rifle",'musket',3,890,4,120,9,.992,252,1.32,'Rifled barrel and reduced sway.',{sway:.55})
gun('heavyMusket','Heavy Musket','musket',2,545,5,145,10,.92,210,1.24,'Heavy lead punches through armor.',{pierce:.72,knock:1.6})
gun('carbine','Carbine','musket',1,235,2,65,4.5,.87,147,.78,'Light and fast to reload on the move.')
gun('blunder','Blunderbuss','musket',1,260,3,18,6,.68,112,.75,'Nine pellets at boarding range.',{style:'scatter',pellets:9,knock:1.23})
gun('doubleMusket','Double-Barrel Musket','musket',3,920,4,80,11,.92,191,1.02,'Two independent barrels.',{capacity:2})
gun('wallGun','Wall Gun','musket',3,995,5,180,13,.95,237,1.53,'A massive bore with exceptional stopping power.',{pierce:.75,knock:2.35})
gun('bayonet','Bayonet Musket','musket',2,485,4,85,7,.91,175,1.09,'Switch to a long bayonet thrust without changing arms.',{style:'bayonet',reach:2.31,meleeDamage:40,knock:1.22})
gun('bayonetBlunder','Blunderbuss Bayonet','musket',2,480,4,16,6,.65,116,.85,'A spread of pellets and a socket blade.',{style:'bayonet',pellets:8,reach:2.11,meleeDamage:36})
gun('widow','The Widowmaker','pistol',4,2220,2,102,7,.995,212,.39,'Silver inlaid lock. Exceptional precision and stopping power.',{knock:2.23,sway:.45})
gun('blackwater','Blackwater','musket',3,1220,3,116,8.5,.997,303,1.37,'Blackened rifling. Minimal sway and very fast shot.',{sway:.26})
gun('kraken','The Kraken','musket',5,5250,5,21,12,.61,138,.86,'A brass sea beast spits fifteen pellets.',{style:'scatter',pellets:15,knock:2.2})
gun('lastWord','The Last Word','pistol',5,5800,2,95,8,.965,182,.35,'Twin silver barrels. Two rapid shots.',{capacity:2,knock:1.4})

// Field glasses are rated relative to the normal 56 degree view.
gun('lookout','Lookout Carbine','musket',1,245,2,61,5,.947,173,.82,'Light stock and a wide field of view.',{scope:3,sway:.8})
gun('chartmaker','Chartmaker','pistol',2,465,2,66,5.5,.967,181,.46,'A small brass glass for picking off helmsmen.',{scope:2.5})
gun('gannet','Gannet Rifle','musket',2,595,4,96,7.5,.982,225,1.28,'Balanced for shooting across a broadside.',{scope:4,sway:.52})
gun('twinStar','Twin Star','musket',3,1160,4,76,11.5,.971,209,1.1,'A second shot before the smoke clears.',{scope:3.5,capacity:2,sway:.68})
gun('meridian','Meridian','musket',3,1430,5,134,12,.995,283,1.49,'A penetrating ball and a long brass telescope.',{scope:6,pierce:.72,sway:.33})
gun('northStar','The North Star','musket',4,3100,4,125,9.5,.999,315,1.44,'Nearly motionless at full aim.',{scope:8,sway:.15})

gun('dockRat','Dock Rat','pistol',0,84,1,31,3.2,.69,94,.21,'A short lock for a scramble below decks.')
gun('reef','Reef Runner','pistol',1,235,1,34,6,.79,121,.25,'Twin pocket barrels.',{capacity:2})
gun('bell','Diving Bell','pistol',2,410,2,19,6.8,.72,116,.38,'Six heavy pellets and a sharp kick.',{style:'scatter',pellets:6,knock:1.6})
gun('nail','Iron Nail','pistol',2,510,2,79,7.5,.88,179,.41,'Punches through a second rank.',{pierce:.71})
gun('ember','Emberlock','pistol',3,960,1,62,3.4,.91,168,.33,'A fast lock for a running duel.')
gun('widowsPair','Red Sisters','pistol',3,1140,2,71,9,.92,169,.37,'Matched dueling barrels.',{capacity:2})
gun('coaster','Coast Guard','musket',1,295,3,62,5.7,.85,155,.9,'Short deck gun with a socket blade.',{style:'bayonet',reach:2.05,meleeDamage:32})
gun('breaker','Reef Breaker','musket',2,530,4,22,8,.72,121,.93,'Eight heavy pellets drive boarders back.',{style:'scatter',pellets:8,knock:1.68})
gun('courier','Packet Courier','musket',2,480,2,54,3.6,.91,198,.81,'Light courier gun for rapid reloads.')
gun('harpoon','Harpoon Guard','musket',3,1030,5,114,9.5,.94,223,1.32,'Long socket spear and heavy lead.',{style:'bayonet',reach:2.63,meleeDamage:51,knock:1.5})
gun('maelstrom','Maelstrom','musket',4,2590,5,16,13,.67,124,.88,'Two barrels of buckshot, fired separately.',{style:'scatter',pellets:8,capacity:2,knock:1.35})
gun('leviathan','Leviathan','musket',5,5950,5,203,14,.976,272,1.56,'A slow, crushing shot through two ranks.',{pierce:.85,knock:2.6,sway:.7})

// Late armory. Clip-fed guns retain their own remaining rounds across switches.
gun('honeycomb','Honeycomb','pistol',2,850,2,23,4.9,.74,146,.39,'A ten-pellet fan clears a crowded stair.',{style:'scatter',pellets:10,cone:.22})
gun('brazier','Brazier','pistol',3,1820,2,53,4.3,.89,198,.43,'A burning slug leaves three seconds of flame.',{burn:13})
gun('furnace','Furnace Bell','musket',4,5650,5,20,8,.74,175,.94,'Twelve burning pellets. Repeated hits refresh the burn.',{style:'scatter',pellets:12,cone:.17,burn:9})
gun('sunlance','Sunlance','musket',4,6800,5,131,7,.995,312,1.42,'Flame-tipped shot ignites exposed timber.',{scope:7,burn:18,sway:.22})
gun('tempest','Tempest Broadmouth','musket',4,7400,5,30,8.7,.82,192,1.06,'A tight cluster of eighteen pellets drives a line back.',{style:'scatter',pellets:18,cone:.123,knock:1.58})
gun('osprey','Osprey Long Rifle','musket',3,3610,4,168,7,.998,370,1.51,'Long glass and a fast, flat shot for officers and gunners.',{scope:10,sway:.11,range:490,pierce:.76})
gun('eclipse','Eclipse','musket',4,11600,5,265,9.5,.9997,515,1.64,'An engraved telescope and a heavy penetrator for two ranks.',{scope:16,sway:.065,range:560,pierce:.91,knock:1.65})
gun('kestrel','Kestrel Six','pistol',4,6300,2,66,3.7,.94,233,.41,'Six-shot clip. Fast follow-up at the rail.',{clip:true,capacity:6,cycle:.15})
gun('magpie','Magpie','musket',4,8450,3,85,4.5,.965,244,1.03,'Eight-shot clip and a compact sight for moving fights.',{clip:true,capacity:8,scope:4,sway:.39,cycle:.17})
gun('firebird','Firebird','musket',4,12500,4,71,5.6,.96,238,1.19,'Five incendiary shots per clip. Lights wood and cloth.',{clip:true,capacity:5,burn:14,cycle:.24})
gun('riot','Storm Choir','musket',4,14850,5,21,6.5,.84,195,1.05,'Four charges of nine pellets in a single clip.',{clip:true,capacity:4,style:'scatter',pellets:9,cone:.145,cycle:.36})
gun('zenith','Zenith Twelve','musket',4,19600,5,149,6.2,.998,418,1.48,'Twelve-shot clip, variable 12× glass and a steady rest.',{clip:true,capacity:12,scope:12,range:530,sway:.1,pierce:.72,cycle:.26})

design('plume','Corsair Plume','clothing','head',1,110,0,'A flash of crimson. +5% guard.',{slot:4,guard:.05})
design('cockade','Admiralty Cockade','clothing','head',2,235,0,'Gold braid. +9% guard.',{slot:4,guard:.09})
design('mantle','Brethren Mantle','clothing','coat',1,175,1,'Reinforced shoulders. Absorbs 6% of damage.',{slot:5,armor:.06})
design('cuirass','Royal Cuirass','armor','coat',2,560,3,'Steel plate. Absorbs 21% of damage. Slower footwork.',{slot:5,armor:.21,movement:-.08})
design('boots','Sea Boots','clothing','boots',0,96,0,'Soft soles. +5% movement.',{slot:6,movement:.05})
design('greaves','Guard Greaves','armor','boots',1,195,1,'Reinforced shins. Absorbs 6% of damage.',{slot:6,armor:.06})
design('medal','Mariner’s Medal','clothing','accessory',2,325,0,'A veteran’s insignia. +12% guard.',{slot:7,guard:.12})
design('charm','Tempest Amulet','clothing','accessory',3,840,0,'Absorbs 5% of damage. +5% movement.',{slot:7,armor:.05,movement:.05})
// Each harness has four separately wearable pieces. Armor trades mobility for protection.
export const harnesses=[
 ['tide','Tidewatch',1,780,0x3f766c,0xdcae58,0x173638,.20,.035,'Sallet','Scale Vest'],
 ['red','Red Corsair',2,1790,0x772b31,0xe7bd75,0x342430,.27,.06,'Morion','Brigandine'],
 ['ashen','Ashen Guard',3,3550,0x354251,0xa3bdd2,0x22252b,.34,.095,'Visor','Black Plate'],
 ['regent','Sea Regent',4,7900,0x184878,0xffc35c,0x4f95b6,.41,.13,'Crown Helm','Gilt Cuirass'],
 ['swiss','Swiss Knight',4,12800,0xadbcca,0xe7ad53,0xb5202c,.49,.18,'Armet','Fluted Plate']
]
for(const [set,name,tier,cost,steel,edge,sash,protection,slow,helm,coat] of harnesses){
 for(const [i,title] of [helm,coat,'Greaves','Gorget'].entries()){
  const armor=Math.round(protection*[.2,.54,.18,.08][i]*100)/100
  const movement=i===1?-slow:i===2?-.02:0,guard=i===3?.04*tier:i===0?.05:0
  const part=['head','coat','boots','accessory'][i]
  design(set+i,name+' '+title,'armor',part,tier,Math.round(cost*[.42,1,.35,.29][i]),[1,2+tier,1,1][i],
   name+' harness · '+Math.round(armor*100)+'% protection.'+(guard?' Reinforces your guard.':'')+(movement?' Slower footwork.':''),
   {slot:i+4,set,steel,edge,sash,armor,movement,guard})
 }
}
Object.freeze(catalog)
const designs=Object.values(catalog)
const byTier=rarities.map((_,i)=>designs.filter(w=>w.rarity===i&&(w.slot==null||w.set)))
export const slotChoices=w=>w.slot!=null?[w.slot]:w.type==='melee'?[0,1]:[2,3]
export function initArmory(g){
 if(g.armory?.version===1){
  // Keep the fraction already loaded on saves from before the speed change.
  for(const item of g.armory.items)if(item.reloadLeft>0)item.reloadLeft=firearmReload(item.reloadLeft)
  g.armory.version=2
 }
 if(g.armory?.version===2)return g.armory
 const oldMusket=g.hasMusket
 const a=g.armory={version:2,serial:0,items:[],slots:Array(8).fill(null),active:0,shops:{},claims:{}}
 acquire(g,'rustyCutlass')
 acquire(g,'wornFlintlock')
 if(oldMusket)acquire(g,'militiaMusket')
 return a
}
export function acquire(g,id){
 const a=initArmory(g),w=catalog[id]
 if(!w)return null
 const item={uid:++a.serial,id,rounds:w.capacity,reloadLeft:0,favorite:false}
 a.items.push(item)
 const free=slotChoices(w).find(i=>a.slots[i]==null)
 if(free!=null)a.slots[free]=item.uid
 if(w.type==='musket')g.hasMusket=true
 return item
}
export function itemAt(g,index){
 const a=initArmory(g)
 return a.items.find(e=>e.uid===a.slots[index])
}
export function currentItem(g){return itemAt(g,initArmory(g).active)}
export function currentWeapon(g){return catalog[currentItem(g).id]}
export function selectSlot(g,number){
 const a=initArmory(g)
 if(!Number.isInteger(number)||number<1||number>4||!a.slots[number-1])return false
 a.active=number-1
 return true
}
export function cycleSlot(g,direction=1){
 const a=initArmory(g)
 for(let i=1;i<=4;i++)if(selectSlot(g,1+(a.active+(direction<0?-i:i)+4)%4))return true
 return false
}
export function equip(g,uid,index){
 const a=initArmory(g),item=a.items.find(e=>e.uid===uid)
 if(!item||!slotChoices(catalog[item.id]).includes(index))return false
 const old=a.slots.indexOf(uid)
 if(old>=0)a.slots[old]=a.slots[index]
 a.slots[index]=uid
 if(index<4)a.active=index
 return true
}
export function unequip(g,uid){
 const a=initArmory(g),idx=a.slots.indexOf(uid)
 if(idx<0||!uid)return false
 if(idx===a.active){
  cycleSlot(g)
  if(idx===a.active)return false
 }
 a.slots[idx]=null
 return true
}
export function gearStats(g){
 const a=initArmory(g)
 let weight=0,speed=1,guard=1,armor=0
 for(let i=0;i<8;i++){
  if(!a.slots[i])continue
  const w=catalog[itemAt(g,i).id]
  weight+=w.weight*(i===a.active||i>=4?1:.12)
  speed+=w.movement||0;guard+=w.guard||0;armor+=w.armor||0
 }
 return {weight,speed:speed-.025*Math.max(0,currentWeapon(g).weight-2),guard,armor}
}

export function lootTier(elite,roll){
 const cut=elite?[.1,.35,.70,.93,.995]:[.65,.9,.98,.998,.9999]
 const tier=cut.findIndex(bound=>roll<bound)
 return tier<0?5:tier
}
export function giveLoot(g,source,key,rng=Math.random){
 const a=initArmory(g)
 if(key!=null&&Object.hasOwn(a.claims,key))return ''
 const named=source==='legend'?'king':key==='fort:31'?'judgment':key==='island:29'?'reaper':null
 const pool=byTier[lootTier(['elite','fort','bounty'].includes(source),rng())]
 const w=named?catalog[named]:pool[Math.floor(rng()*pool.length)]
 acquire(g,w.id)
 if(key!=null)a.claims[key]=true
 return w.name
}

export const merchant=p=>p.id===0||p.id===29?'Pirate':p.id===7||p.id===18?'Black market':
 p.level===5?'Capital':p.level>=3?'Military':p.id%5===0?'Traveling':'Fishing'
export const refreshTime=420
const additions={
 Pirate:['wraps','honeycomb','messer','brazier','tide0','tide1','tide2','tide3'],
 Military:['gauntlets','osprey','morning','tempest','ashen0','ashen1','ashen2','ashen3'],
 Capital:['eclipse','sunlance','magpie','zenith','cantons','swiss0','swiss1','swiss2','swiss3','regent0','regent1','regent2','regent3'],
 'Black market':['kestrel','riot','firebird','furnace','viper','red0','red1','red2','red3'],
 Traveling:['honeycomb','red1','tide2']
}
export function shop(g,p){
 const a=initArmory(g),epoch=Math.floor((g.t||0)/refreshTime)
 const kind=merchant(p),current=a.shops[p.id]
 if(current?.epoch===epoch){
  // Add new wares once to an existing voyage without replenishing sold stock.
  if(!current.revision){
   for(const id of additions[kind]||[])if(!current.ids.includes(id))current.ids.push(id)
   current.revision=1
  }
  return current
 }
 const basics={
  Pirate:['lookout','reef','navalCutlass','axe','navalFlintlock','shortBlunder','militiaMusket','boots','plume'],
  Military:['gannet','coaster','pike','navalMusket','bayonet','cuirass','greaves','medal'],
  Capital:['chartmaker','twinStar','officerSabre','officerPistol','dueling','cockade','broad','cuirass','longMusket'],
  Fishing:['dagger','militiaMusket','wornFlintlock','boots'],
  Traveling:['rapier','carbine','plume','mantle'],
  'Black market':['meridian','twins','heavyPistol','bayonetBlunder','blackwater']
 }
 // Stock is deterministic for a port and trading period, even across reloads.
 let seed=(p.id+113)*8191+epoch
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const ids=[...basics[kind]]
 ids.push(...additions[kind]||[])
 const ceiling=kind==='Fishing'?1:kind==='Black market'?3:2
 const pool=designs.filter(w=>w.rarity<=ceiling&&!ids.includes(w.id))
 for(let n=kind==='Fishing'?2:5;n>0&&pool.length;n--)ids.push(pool.splice(Math.floor(rand()*pool.length),1)[0].id)
 if(kind==='Black market'||kind==='Traveling'||kind==='Capital'){
  const roll=rand(),tier=roll<(kind==='Black market'?.075:.012)?4:roll<.45?3:2
  const choices=byTier[tier].filter(w=>!ids.includes(w.id))
  if(choices.length)ids.push(choices[Math.floor(rand()*choices.length)].id)
 }
 return a.shops[p.id]={epoch,ids,revision:1}
}
export function resale(w,p){
 const rate={Pirate:.52,Military:.55,Capital:.60,Fishing:.4,Traveling:.47,'Black market':.65}
 return Math.round(w.price*(p?rate[merchant(p)]:.5))
}
export function buy(g,p,id){
 if(!p||g.dock!==p.id&&g.shoreVisit!==p.id)return false
 const store=shop(g,p),index=store.ids.indexOf(id)
 if(index<0||g.gold<catalog[id].price)return false
 g.gold-=catalog[id].price
 store.ids.splice(index,1)
 return acquire(g,id)
}
export function sell(g,p,uid){
 if(!p||g.dock!==p.id&&g.shoreVisit!==p.id)return false
 const a=initArmory(g),index=a.items.findIndex(i=>i.uid===uid),item=a.items[index]
 if(!item||item.favorite||a.slots.includes(uid))return false
 g.gold+=resale(catalog[item.id],p)
 a.items.splice(index,1)
 g.hasMusket=a.items.some(i=>catalog[i.id].type==='musket')
 return true
}
