import {farmFootprint,MANPOWER_RESERVE} from './farms.js';
import {isPassableTile} from './lands.js';

// Forts are normal damageable world entities. Planning is pure so a guest can
// inspect a quote, but the authority always revalidates and prices the order.
const def=(label,cost,hp,seconds,role,extra={})=>({label,cost,hp,seconds,role,radius:.46,fortification:true,...extra});
export const FORTS={
 palisade:def('Wooden palisade',6,280,9,'Timber curtain with a sentry walk.',{slots:1,next:'reinforced_palisade'}),
 reinforced_palisade:def('Reinforced palisade',11,470,12,'Double timber, two guards.',{slots:2,next:'stone_wall'}),
 stone_wall:def('Stone wall',17,780,16,'Stone battlements and cover.',{slots:2,next:'reinforced_wall'}),
 reinforced_wall:def('Reinforced stone wall',26,1180,21,'Deep stone curtain.',{slots:2}),
 inner_wall:def('Inner wall',19,880,17,'Second line for a fallback.',{slots:2,inner:true,next:'reinforced_wall'}),
 fort_watchtower:def('Watchtower',31,470,12,'Extends sight to twelve cells.',{slots:2,tower:true,next:'archer_tower'}),
 archer_tower:def('Archer tower',54,700,16,'Fires extra volleys when manned.',{slots:3,tower:true,range:5.3,damage:20,rate:1.35,next:'guard_tower'}),
 guard_tower:def('Guard tower',78,960,19,'Rapid supporting fire and protected posts.',{slots:3,tower:true,range:5.7,damage:24,rate:1.1}),
 gatehouse:def('Gatehouse',18,400,10,'Open or bar this entrance.',{slots:2,gate:true,next:'great_gatehouse'}),
 great_gatehouse:def('Great gatehouse',48,940,17,'Fortified entrance with murder holes.',{slots:3,gate:true,range:3.1,damage:23,rate:1.4}),
 drawbridge:def('Drawbridge',23,370,11,'A controlled path through a moat.',{gate:true}),
 moat:def('Moat',9,220,8,'Blocks passage until filled.',{}),
 barricade:def('Barricade',4,150,4,'Field cover for 90 seconds.',{temporary:90}),
 inner_keep:def('Inner keep',140,1650,24,'Guards the central keep and shelters four guards.',{inner:true,slots:4,range:4.2,damage:25,rate:1.45}),
 guardhouse:def('Guardhouse',56,620,14,'Houses four reserves with faster recovery.',{slots:4,inner:true}),
 signal_tower:def('Signal tower',64,570,14,'Long sight and automatic alarms.',{tower:true,slots:2}),
 repair_yard:def('Repair yard',85,650,14,'Doubles local repair speed.',{}),
 storehouse:def('Supply storehouse',90,610,15,'Builds reserves against a blockade.',{})
};
export const STAGES=['','Military Outpost','Fortified Town','Castle City','Royal Capital'];
export const PRESETS=['Manual','Balanced','Defensive','Aggressive','Conservative','Inner Keep','Economic'];
const nextScore=[0,3,7,12];
const near2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const radius=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));
const cell=(g,p)=>Math.floor(p.y)*g.W+Math.floor(p.x);
const center=n=>Math.floor(n)+.5;
const axes=[[1,0],[-1,0],[0,1],[0,-1]];
const ownedParts=(g,k)=>g.buildings.filter(b=>b.fort===k.id&&b.hp>0);
const ownType=t=>typeof t==='string'&&Object.hasOwn(FORTS,t);
const done=b=>b?.hp>0&&b.progress>=1;
const result=(ok,message)=>({ok,message});
const fail=message=>result(false,message);
const ok=message=>result(true,message);
const opened=b=>FORTS[b.type]?.gate&&b.open;
const wallKinds=['palisade','reinforced_palisade','stone_wall','reinforced_wall','inner_wall','moat','barricade'];

// Development belongs to the selected castle. The older Hall level, district
// score and custom wall editor still work, including on existing campaigns.
const cityNames=['','Village','Township','Borough','City','Capital'];
const defenseNames=['','Wooden Fortifications','Reinforced Walls','Stone Battlements','Fortress','Citadel'];
const cityPrices=[0,0,185,320,525,825],defensePrices=[0,0,360,480,675,945];
const revenue=[0,0,1,2.25,3.75,5.5];
export function cityIncome(k){return revenue[k.cityLevel||1];}
export function citySupply(k){return 15*((k.cityLevel||1)-1);}
const armorFactor=level=>1+.16*(level-1);
export function defensiveHP(b,hp){return Math.round(hp*armorFactor(b?.defenseLevel||1));}
export function defensiveDamage(b,damage){return Math.round(damage*(1+.11*((b?.defenseLevel||1)-1)));}
export function defensiveRange(b,range){return range+.25*((b?.defenseLevel||1)-1);}
function setStrength(b,level,base){
 const fraction=b.hp/b.maxHp;
 b.defenseLevel=level;
 b.maxHp=defensiveHP(b,base);
 b.hp=b.maxHp*fraction;
}

// Nearby production posts and independent watchtowers benefit from the best
// standing keep in range. Never multiply bonuses from overlapping districts.
export function localBenefits(b,keeps,baseHP){
 if(b.type==='keep'||b.fort)return;
 let city=1,defense=1;
 for(const k of keeps)if(k.team===b.team&&near2(k,b)<=49){
  city=Math.max(city,k.cityLevel||1);
  defense=Math.max(defense,k.defenseLevel||1);
 }
 b.districtLevel=city;
 if(b.type==='tower'&&(b.defenseLevel||1)!==defense)setStrength(b,defense,baseHP);
}

const walls=['palisade','reinforced_palisade','stone_wall','reinforced_wall'];
const towers=['fort_watchtower','archer_tower','guard_tower'];
function reinforce(k,b){
 const level=k.defenseLevel||1;
 if(!b.upgrading){
  // Preserve gates, manual improvements, and active construction contracts.
  const wall=walls.indexOf(b.type),tower=towers.indexOf(b.type);
  if(wall>=0)b.type=walls[Math.max(wall,Math.min(3,level-1))];
  if(tower>=0)b.type=towers[Math.max(tower,Math.min(2,level-1))];
  if(b.type==='gatehouse'&&level>=3)b.type='great_gatehouse';
 }
 setStrength(b,level,FORTS[b.type].hp);
}

function upgradeQuote(s,k,city){
 const level=(city?k.cityLevel:k.defenseLevel)||1,maxed=level>=5;
 const names=city?cityNames:defenseNames,cost=(city?cityPrices:defensePrices)[level+1]||0;
 const extra=level===3?' · House troops':level===4?' · Elite garrison':'';
 const description=maxed?'Fully developed':city?
  '+'+(revenue[level+1]-revenue[level])+' gold/s · +15 supply · +'+(15+MANPOWER_RESERVE.level)+' Manpower capacity · +1/min · +3 farm slots · +10% local training'+extra:
  (level===1?'Build a ring on clear land · ':'')+'Stronger walls, gates and towers · +16% health · +'+MANPOWER_RESERVE.level+' Manpower capacity';
 return {label:names[level],next:names[level+1]||null,cost,level,maxed,description,available:!maxed&&s.gold>=cost};
}

function repairQuote(g,k){
 const parts=ownedParts(g,k);
 const hasDamage=k.breaches?.length||parts.some(p=>done(p)&&p.hp<p.maxHp&&!p.repairing);
 const works=hasDamage?fortPlan(g,k,{action:'repair'}):null;
 const hall=k.repairing?0:Math.ceil(Math.max(0,k.maxHp-k.hp)/14);
 const cost=hall+(works?.ok?works.cost:0);
 return {cost,hall,works};
}
export function castleDetails(g,id,team){
 const k=g.byId.get(id),s=g.teams[team];
 if(!s?.alive||k?.team!==team||k.type!=='keep'||k.hp<=0)return null;
 const {cost,works}=repairQuote(g,k);
 return {city:upgradeQuote(s,k,true),defenses:upgradeQuote(s,k,false),
  repair:{label:'Repair',cost,level:0,maxed:!cost,available:cost>0&&s.gold>=cost,
   description:cost?'Restore the keep and damaged defenses':works?.message||'No repairs needed'}};
}

function restoreCastle(g,k){
 const s=g.teams[k.team],{cost,hall,works}=repairQuote(g,k);
 if(!cost)return fail(works?.message||'No repairs needed.');
 if(s.gold<cost)return fail('You need '+cost+' gold.');
 s.gold-=cost;
 if(works?.ok)startWorks(g,k,{action:'repair'},works);
 if(hall){
  k.repairing=true;
  k.repairUntil=g.time+15+(k.maxHp-k.hp)/9;
 }
 return ok('Repairs ordered · '+cost+' gold.');
}

function developCastle(g,k,city){
 const s=g.teams[k.team],quote=upgradeQuote(s,k,city);
 if(quote.maxed)return fail(quote.label+' is fully developed.');
 if(!quote.available)return fail('You need '+quote.cost+' gold.');
 const level=quote.level+1;
 s.gold-=quote.cost;
 if(city){
  k.cityLevel=level;
  k.stage=Math.max(k.stage||1,Math.min(4,level));
 }else{
  const parts=ownedParts(g,k);
  // Rescale the current Hall independently of its legacy upgrades.
  setStrength(k,level,Math.round(k.maxHp/armorFactor(quote.level)));
  for(const b of parts)reinforce(k,b);
  if(level===2&&!parts.length&&!k.breaches?.length){
   const ring=fortPlan(g,k,{action:'perimeter'});
   if(ring.ok)startWorks(g,k,{action:'perimeter'},ring);
  }
 }
 g.recountCastles();
 g.event(s.name+' completed '+quote.next+'.',k.team,k);
 return ok(quote.next+' · '+quote.cost+' gold.');
}

export function settlementInfo(g,k,parts=ownedParts(g,k)){
 const s=g.teams[k.team],stage=k.stage||1;
 let buildings=0;
 for(const b of g.buildings)if(b.team===k.team&&!b.fort&&b!==k&&b.hp>0&&near2(k,b)<49)buildings++;
 const works=parts.filter(done).length;
 const score=(k.investment||0)+Math.max(0,buildings-2)+2*((k.level||1)-1)+Math.min(3,s.upgrades?.economy||0)
   +Math.min(3,Math.floor((s.tiles||0)/80))+Math.min(4,Math.floor(works/10));
 return {stage,score,goal:nextScore[stage]||0,cost:stage===4?0:120+stage*50};
}
function develop(g,k,parts){
 let stage=k.stage||1;
 const {score}=settlementInfo(g,k,parts);
 while(stage<4&&score>=nextScore[stage])stage++;
 if(stage>(k.stage||1))g.event(g.teams[k.team].castleName+' has grown into a '+STAGES[stage]+'.',k.team,k);
 k.stage=stage;
}

// The ring follows the developed footprint where the player owns enough ground.
// Try nearby footprints before showing a partial plan with red exclusions.
function perimeter(g,k,parts,action,kind){
 const old=parts.reduce((n,p)=>Math.max(n,radius(k,p)),0);
 const minimum=action==='expand'?Math.max(4,Math.ceil(old)+2):3;
 let desired=minimum;
 for(const b of g.buildings)if(!b.fort&&b.hp>0&&b.team===k.team&&radius(k,b)<6)desired=Math.max(desired,Math.ceil(radius(k,b)+1.15));
 const radii=[];
 const maxRadius=9;
 for(let r=minimum;r<=maxRadius;r++)radii.push(r);
 // Each candidate ring is centered on the same keep. Cull once across
 // the largest possible ring, including the half-tile centering offset.
 // Validate exact distance, ownership and sight for each candidate below.
 const near=(b,r)=>Math.abs(b.x-k.x)<=maxRadius+.5+r&&Math.abs(b.y-k.y)<=maxRadius+.5+r;
 const nearby={
  buildings:g.buildings.filter(b=>b.hp>0&&near(b,g.buildingRadius(b)+.49)),
  units:g.units.filter(u=>u.hp>0&&near(u,1)&&g.hostile(k.team,u.team))
 };
 radii.sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired));
 let best=null;
 for(const r of radii){
  const list=[];
  for(const sign of [-1,1])for(let i=-r;i<=r;i++){
   for(const axis of ['x','y']){
    if(axis==='y'&&Math.abs(i)===r)continue;
    const x=k.x+(axis==='x'?i:sign*r),y=k.y+(axis==='y'?i:sign*r);
    const road=g.tileAt(x,y)?.feature==='road',gate=road||i===0;
    const type=gate?(kind==='moat'?'drawbridge':(k.stage>=3?'great_gatehouse':'gatehouse')):Math.abs(i)===r?(k.stage>=3?'archer_tower':'fort_watchtower'):kind;
    list.push({x:center(x),y:center(y),axis,type});
   }
  }
  const plan=checkPlan(g,k,parts,list,nearby);
  if(!best||plan.invalid<best.invalid||plan.invalid===best.invalid&&plan.sites.length>best.sites.length)best=plan;
  if(!plan.invalid&&plan.sites.length)break;
 }
 return best||{sites:[],invalid:0};
}
function polyline(points,kind){
 const out=new Map();
 let prev;
 for(const p of points){
  const x=center(p.x),y=center(p.y);
  let ax=prev?.x??x,ay=prev?.y??y;
  const dx=x-ax,dy=y-ay;
  const put=axis=>out.set(ax+','+ay,{x:ax,y:ay,axis,type:kind});
  if(!prev)put('x');
  // Supercover staircase, so a diagonal drag cannot leave a walkable slit.
  while(ax!==x||ay!==y){
   const axis=ax!==x&&(ay===y||Math.abs((x-ax)*dy)>=Math.abs((y-ay)*dx))?'x':'y';
   if(axis==='x')ax+=Math.sign(dx);else ay+=Math.sign(dy);
   if(out.size===1)out.values().next().value.axis=axis;
   put(axis);
  }
  prev={x,y};
 }
 return Array.from(out.values());
}
function checkPlan(g,k,parts,list,nearby=g){
 const sites=[],byCell=new Map(parts.map(b=>[cell(g,b),b]));
 let invalid=0;
 for(const p of list){
  const t=g.tileAt(p.x,p.y),existing=byCell.get(cell(g,p));
  if(existing&&existing.type===p.type)continue;
  if(existing&&p.replace!==existing.id)continue;
  if(!t||!isPassableTile(t)||['bridge','ford','pass'].includes(t.feature)||t.feature==='road'&&!FORTS[p.type].gate)p.reason='Keep terrain and crossings clear';
  else if(t.owner!==k.team)p.reason='Claim this territory first';
  else if(farmFootprint(g,p.x,p.y)||g.castles.some(c=>c.ruined&&near2(c,p)<3)||g.objectives.some(o=>near2(o,p)<1.5))p.reason='Leave objectives clear';
  else if(nearby.buildings.some(b=>b.hp>0&&b.id!==p.replace&&near2(p,b)<(g.buildingRadius(b)+.49)**2))p.reason='Obstructed building';
  else if(nearby.units.some(u=>u.hp>0&&g.hostile(k.team,u.team)&&near2(u,p)<1&&g.isVisibleTo(k.team,u)))p.reason='Enemy present';
  if(p.reason)invalid++;
  sites.push(p);
 }
 return {sites,invalid};
}

// Any passable cell next to a proposed barrier must still be reachable with
// the gates OPEN. Testing both banks also protects troops in an empty courtyard.
function preservesAccess(g,k,sites){
 const nav=g.navigation,blocked=new Set(),need=new Set();
 for(const b of g.buildings)if(b.fort&&b.hp>0&&!FORTS[b.type].gate)blocked.add(cell(g,b));
 for(const p of sites)if(!p.reason){
  const i=cell(g,p);
  if(FORTS[p.type].gate)blocked.delete(i);else blocked.add(i);
 }
 const offsets=[-1,1,-g.W,g.W];
 for(const p of sites)if(!p.reason){
  const i=cell(g,p);
  for(const d of offsets)if(!blocked.has(i+d)&&isPassableTile(g.tiles[i+d]))need.add(i+d);
 }
 const start=nav.index(k),queue=[start],seen=new Set([start]);
 for(let h=0;h<queue.length&&need.size;h++){
  const i=queue[h];need.delete(i);
  for(const d of offsets){
   const j=i+d;
   if(seen.has(j)||blocked.has(j)||!isPassableTile(g.tiles[j]))continue;
   seen.add(j);queue.push(j);
  }
 }
 return !need.size;
}
export function fortPlan(g,k,order={}){
 const parts=ownedParts(g,k),{action,kind='palisade',points=[]}=order;
 const no=message=>({...fail(message),sites:[],invalid:0,cost:0,seconds:0});
 if(!ownType(kind))return no('Choose a known structure.');
 let plan;
 if(action==='perimeter'||action==='expand'){
  if(!wallKinds.includes(kind))return no('Choose a wall material.');
  plan=perimeter(g,k,parts,action,kind);
 }else if(action==='place'||action==='custom'){
  if(action==='custom'&&!wallKinds.includes(kind))return no('Choose a wall material.');
  if(!Array.isArray(points)||!points.length||points.length>(action==='place'?1:9)||points.some(p=>!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||radius(p,k)>10.5))return no('Tap owned ground within ten cells of the keep.');
  const list=polyline(points,kind);
  if(action==='place'){
   const p=list[0],old=parts.find(b=>cell(g,b)===cell(g,p));
   p.axis=old?.axis||(Math.abs(p.y-k.y)>=Math.abs(p.x-k.x)?'x':'y');
   if(old&&old.type!==p.type&&(FORTS[kind].gate||FORTS[kind].tower)&&done(old))p.replace=old.id;
   else if(old)return no('Section occupied. Select another location.');
  }
  plan=checkPlan(g,k,parts,list);
 }else if(action==='upgrade'){
  const sites=parts.filter(b=>done(b)&&!b.upgrading&&FORTS[b.type].next&&(!order.sectionId||order.sectionId===b.id))
   .map(b=>({x:b.x,y:b.y,axis:b.axis,type:FORTS[b.type].next,replace:b.id}));
  plan={sites,invalid:0};
 }else if(action==='repair'||action==='emergency'){
  const sites=parts.filter(b=>done(b)&&b.hp<b.maxHp&&!b.repairing&&(!order.sectionId||b.id===order.sectionId))
   .map(b=>({x:b.x,y:b.y,type:b.type,repair:b.id,cost:Math.ceil(FORTS[b.type].cost*.55*(1-b.hp/b.maxHp))}));
  const rebuild=order.sectionId?[]:(k.breaches||[]).filter(p=>!parts.some(b=>near2(b,p)<.5))
    .map(p=>({x:p.x,y:p.y,type:p.type,axis:p.axis,cost:Math.ceil(FORTS[p.type].cost*.65)}));
  plan=checkPlan(g,k,parts,rebuild);plan.sites.push(...sites);
 }else return no('Choose a construction project.');
 const valid=plan.sites.filter(p=>!p.reason);
 if(!valid.length)return {...no(plan.sites[0]?.reason||'No eligible sections.'),...plan};
 if(valid.length+parts.length-valid.filter(p=>p.replace||p.repair).length>128)return {...no('Limit of 128 defenses per settlement.'),...plan};
 if(action!=='upgrade'&&!preservesAccess(g,k,valid.filter(p=>!p.repair)))
  return {...no('This would seal a passage. Add a gate or leave an opening.'),...plan};
 const cost=valid.reduce((sum,p)=>sum+(p.cost??Math.max(3,FORTS[p.type].cost-(p.replace?Math.floor(FORTS[g.byId.get(p.replace).type].cost*.7):0))),0);
 const seconds=Math.max(...valid.map(p=>p.repair?Math.ceil((g.byId.get(p.repair).maxHp-g.byId.get(p.repair).hp)/36):FORTS[p.type].seconds));
 return {...ok('Ready'),...plan,cost:action==='emergency'?Math.ceil(1.5*cost):cost,seconds:action==='emergency'?Math.ceil(seconds/2):seconds};
}

// Reverse fields are shared by cohorts. Changes to solid tiles invalidate
// those fields together once per tick, including several simultaneous breaches.
const worlds=new WeakMap();
function world(g){
 let w=worlds.get(g);
 if(!w){w={solid:new Map(),posts:new Map(),rubble:new Map(),dirty:true};worlds.set(g,w);}
 return w;
}
// Field works have no parent keep. Entity IDs are positive.
const FIELD=-1;
export function fieldBarricade(g,team,x,y,commit){
 const s=g.teams[team],d=FORTS.barricade,p={x,y};
 if(!s?.alive||!['beacon','bridge'].includes(s.sigil))return fail('Only Hightower and Frey field engineers build barricades.');
 if(s.gold<d.cost)return fail('Each barricade costs '+d.cost+' gold.');
 if(!g.units.some(u=>u.team===team&&u.hp>0&&!u.onWall&&(u.type==='engineers'||u.type==='beacon_engineer')&&near2(u,p)<=16))
   return fail('Move a field engineer within 4 tiles.');
 if(g.buildings.some(b=>b.hp>0&&near2(b,p)<(b.type==='barricade'?.99:g.buildingRadius(b)+.55)**2)||
    g.castles.some(c=>c.ruined&&near2(c,p)<4)||g.units.some(u=>u.hp>0&&u.type!=='dragon'&&Math.abs(u.x-x)<.51&&Math.abs(u.y-y)<.51))
   return fail('Choose an empty tile.');
 if(!commit)return ok('Clear site.');
 const b=g.addBuilding(team,'barricade',x,y);
 Object.assign(b,{fort:FIELD,progress:1,axis:g.buildings.some(other=>other!==b&&other.type==='barricade'&&other.x===x&&Math.abs(other.y-y)===1)?'y':'x'});
 s.gold-=d.cost;
 refresh(g,world(g));
 return ok('Barricade built for '+d.cost+' gold.');
}
function refresh(g,w){
 w.dirty=false;w.posts.clear();w.rubble.clear();
 const solid=new Map();
 for(const b of g.buildings){
  if(b.hp<=0)continue;
  if(b.type==='keep')for(const r of b.breaches||[])w.rubble.set(cell(g,r),r.at+12);
  if(!b.fort||!done(b))continue;
  const i=cell(g,b);w.posts.set(i,b);
  if(!opened(b)&&!(b.ladderUntil>g.time))solid.set(i,b);
 }
 if(solid.size!==w.solid.size||[...solid.keys()].some(i=>!w.solid.has(i))){
  g.fortObstacles=solid.size?solid:null;
  g.navigation.invalidate();
 }
 w.solid=solid;
}
export function destroyFort(g,b){
 const w=world(g);w.dirty=true;
 if(b.fort===FIELD){refresh(g,w);return;}
 if(b.type==='keep'){
  for(const part of ownedParts(g,b))part.hp=0;
  return;
 }
 const k=g.byId.get(b.fort);
 if(k?.hp>0){
  k.breaches??=[];
  k.breaches=k.breaches.filter(p=>near2(p,b)>.5).slice(-127);
  k.breaches.push({x:b.x,y:b.y,type:b.type,axis:b.axis,at:g.time});
 }
}
export function fortSpeed(g,u){
 const w=worlds.get(g);
 if(!w||!w.rubble.size&&!w.posts.size)return 1;
 const i=cell(g,u);
 if(w.rubble.get(i)>g.time)return .64;
 const b=w.posts.get(i);
 return b?.ladderUntil>g.time?.48:1;
}
export function rangedCover(g,b,source){
 if(b.onWall){
  const rank=(g.byId.get(b.onWall)?.defenseLevel||1)-1;
  return (source.projectileType==='rock'?.95:.65)*(1-.065*rank);
 }
 if(b.type!=='keep'||!g.fortObstacles)return 1;
 const attacker=g.byId.get(source.sourceId);
 if(!attacker)return 1;
 const inside=g.navigation.regions[cell(g,attacker)]===g.navigation.regions[cell(g,b)];
 if(!inside)return source.projectileType==='rock'?.45:.25;
 return b.innerGuard?.7:1;
}
export function interceptWall(g,u,target){
 if(!g.fortObstacles||u.onWall||u.type==='dragon'||g.unitClass(u)==='siege'||u.order?.mode==='move'||u.order?.mode==='expand')return target;
 const goal=target||u.order;
 if(!goal||!target&&u.order?.mode!=='attack'||target?.fort)return target;
 const nav=g.navigation,start=nav.index(u),end=nav.index(goal);
 if(end<0||start<0||nav.regions[start]===nav.regions[end]&&!target?.onWall)return target;
 const dx=goal.x-u.x,dy=goal.y-u.y,dist=Math.hypot(dx,dy),steps=Math.ceil(dist*3);
 for(let i=1;i<=Math.min(steps,24);i++){
  const b=g.fortObstacles.get(Math.floor(u.y+dy*i/steps)*g.W+Math.floor(u.x+dx*i/steps));
  if(!b||b.hp<=0)continue;
  if(g.hostile(u.team,b.team)&&g.isVisibleTo(u.team,b))return b;
  break;
 }
 return target;
}
// Pick the attacker's bank of a blocked tile. Reachable breaches and open
// entrances always use the normal flow field; only a sealed route comes here.
export function nearBank(g,u,goal){
 const n=g.navigation.forTeam(u.team),from=n.index(u),to=n.index(goal);
 if(!g.fortObstacles||from<0||to<0||n.regions[from]===n.regions[to])return goal;
 const region=n.regions[from],dx=u.x-goal.x,dy=u.y-goal.y,steps=Math.min(25,Math.ceil(Math.hypot(dx,dy)*2));
 if(region<0)return goal;
 const length=Math.hypot(dx,dy)||1;
 for(let i=0;i<steps;i++){
  const x=center(goal.x+dx/length*i*.5),y=center(goal.y+dy/length*i*.5);
  if(n.regions[Math.floor(y)*g.W+Math.floor(x)]===region)return {x,y};
 }
 return goal;
}

function entry(g,u,post){
 const n=g.navigation,origin=n.index(u),region=n.regions[origin];
 let best=null,score=Infinity;
 for(const [dx,dy]of axes){
  const p={x:post.x+dx,y:post.y+dy},i=n.index(p);
  if(i<0||region<0||n.regions[i]!==region)continue;
  const cost=near2(p,u);
  if(cost<score){score=cost;best=p;}
 }
 return best;
}
// Find a stair at a reachable tower or gate first. Short disconnected works
// without a formal entrance have a ladder on the accessible side.
function walkRoute(g,u,post){
 const w=world(g),queue=[post],toward=new Map([[post.id,null]]);
 let nearest=null,rank=Infinity;
 for(let head=0;head<queue.length;head++){
  const b=queue[head];
  if(b.id===u.onWall){nearest={b};break;}
  const step=entry(g,u,b);
  if(step){
   const {gate,tower}=FORTS[b.type],cost=near2(step,u)*.5+near2(b,post)+(gate||tower?0:500);
   if(cost<rank){rank=cost;nearest={b,step};}
  }
  for(const [dx,dy]of axes){
   const next=w.posts.get(cell(g,b)+dx+dy*g.W);
   if(next&&next.fort===post.fort&&FORTS[next.type].slots&&!toward.has(next.id)){
    toward.set(next.id,b);queue.push(next);
   }
  }
 }
 if(!nearest)return null;
 const path=[];
 for(let b=nearest.b;b;b=toward.get(b.id))path.push(b.id);
 return {path,step:nearest.step};
}
function descend(g,u,goal){
 let best=null,d=Infinity;
 const b=g.byId.get(u.onWall)||u;
 for(const [dx,dy]of axes){
  const x=b.x+dx,y=b.y+dy;
  if(!g.navigation.isClearPoint(x,y,u.radius))continue;
  const dist=near2({x,y},goal);
  if(dist<d){d=dist;best={x,y};}
 }
 const p=best||g.navigation.nearestPassable(u);
 if(p){u.x=p.x;u.y=p.y;}
 u.onWall=undefined;
}
function assignPost(g,u,b,slot){
 let route=walkRoute(g,u,b);
 if(!route&&u.onWall){descend(g,u,g.byId.get(b.fort));route=walkRoute(g,u,b);}
 if(!route)return false;
 g.interruptAction(u);u.target=null;u.seek=0;u.aggroAnchor=null;
 const away=(slot-(FORTS[b.type].slots-1)/2)*.25;
 const start=route.step||u;
 u.order={x:start.x,y:start.y,mode:'move',formation:'line',aiTask:'garrison',defendId:b.fort,postId:b.id,
  walk:route.path,postX:b.x+(b.axis==='x'?away:0),postY:b.y+(b.axis==='y'?away:0)};
 return true;
}
export function advanceGuard(g,u,dt){
 const o=u.order,post=g.byId.get(o?.postId);
 if(!done(post)||!post?.fort||post.team!==u.team||!Array.isArray(o.walk)){
  if(u.onWall){
   const home=g.byId.get(g.byId.get(u.onWall)?.fort);
   if(home&&g.isHuman(u.team)&&!o?.defendId)home.overrideUntil=g.time+15;
   descend(g,u,o||u);
  }
  if(o?.postId)g.idle([u.id]);
  return;
 }
 if(!u.onWall){
  if(near2(u,o)>.36)return;
  u.onWall=o.walk[0];
 }
 if(!o.walk.length)return;
 const next=g.byId.get(o.walk[0]);
 if(!done(next)){
  descend(g,u,g.byId.get(o.defendId)||u);g.idle([u.id]);return;
 }
 const dest=next===post?{x:o.postX,y:o.postY}:next,dx=dest.x-u.x,dy=dest.y-u.y,d=Math.hypot(dx,dy),speed=Math.min(1.25,d/dt);
 u.vx=dx/(d||1)*speed;u.vy=dy/(d||1)*speed;
 u.x+=u.vx*dt;u.y+=u.vy*dt;u.phase+=speed*dt*9;
 if(d<=speed*dt+.001){
  u.onWall=next.id;o.walk.shift();
  if(!o.walk.length){o.mode='hold';o.x=u.x;o.y=u.y;u.seek=0;u.vx=0;u.vy=0;}
 }
}
function sentries(g,k,parts,troops,priority){
 if(!troops.length)return fail('No available defenders.');
 const usage=new Map(),moving=new Set(troops);
 for(const u of g.units)if(u.hp>0&&u.order?.postId&&!moving.has(u))usage.set(u.order.postId,(usage.get(u.order.postId)||0)+1);
 const posts=parts.filter(b=>done(b)&&FORTS[b.type].slots);
 // Prefer posts on the threatened face. Staff ranged towers before an
 // equivalent stretch of wall and leave existing guards in position.
 const score=b=>b===priority?-1e3:(priority?near2(priority,b):near2(k,b)*.01)
  -(FORTS[b.type].tower?5:FORTS[b.type].gate?3:0);
 posts.sort((a,b)=>score(a)-score(b)||a.id-b.id);
 troops.sort((a,b)=>Number(g.isRanged(b))-Number(g.isRanged(a))||near2(a,k)-near2(b,k));
 let count=0;
 for(const u of troops){
  for(const b of posts){
   const slot=usage.get(b.id)||0;
   if(slot>=FORTS[b.type].slots||!assignPost(g,u,b,slot))continue;
   usage.set(b.id,slot+1);count++;break;
  }
 }
 return count?ok(count+' defenders assigned to the battlements.'):fail('No free reachable posts for these soldiers.');
}
function reinforcements(g,k,point,units,mode='move'){
 if(!units.length)return fail('No available defenders.');
 g.command(units.map(u=>u.id),point.x,point.y,mode,'line');
 for(const u of units)if(u.order)u.order.defendId=k.id;
 return ok(units.length+' defenders mobilized.');
}
function gateOrder(g,parts,open){
 let changed=0;
 const gates=parts.filter(b=>done(b)&&FORTS[b.type].gate);
 for(const b of gates){
  if(b.open===open)continue;
  b.open=open;changed++;
 }
 if(changed)world(g).dirty=true;
 return gates.length?ok(open?'Entrances open.':'Entrances secured.'):fail('No completed gatehouse or drawbridge.');
}
function alarm(g,k){
 if(k.alarmAt>g.time)return fail('Alarm already sounded.');
 k.alarmAt=g.time+30;
 g.event(g.teams[k.team].castleName+' calls for reinforcements.',k.team,k);
 if(g.mode.teams)g.callTeamOrder('defend',k.x,k.y,k.team);
 return ok('Alarm sounded. Nearby allies alerted.');
}
function availableGuard(u,k,action){
 const o=u.order;
 if(!o||o.siegeKeep||o.retreat||u.standardAction)return false;
 if(o.defendId)return o.defendId===k.id&&(!o.postId||action==='fallback'||action==='sally');
 if(o.advanceId||o.placementId||!['idle','hold'].includes(o.mode))return false;
 return !['assault','raid','pressure','objective','team','retreat'].includes(o.aiTask);
}
function defense(g,k,parts,order,auto){
 const {action,ids=[],sectionId}=order,section=parts.find(p=>p.id===sectionId);
 if(sectionId&&!section)return fail('Choose one of this settlement’s defenses.');
 if(action==='open'||action==='close')return gateOrder(g,section?[section]:parts,action==='open');
 if(action==='alarm')return alarm(g,k);
 if(action==='remove'){
  if(!section)return fail('Select a section to dismantle.');
  section.hp=0;world(g).dirty=true;return ok('Section dismantled.');
 }
 if(action==='clear'){
  k.breaches=[];world(g).dirty=true;return ok('Rubble cleared.');
 }
 const selected=new Set(ids);
 const troops=g.units.filter(u=>u.hp>0&&u.team===k.team&&!g.unitDefinition(u)?.train&&(['infantry','archer'].includes(g.unitClass(u))||action==='sally'&&g.unitClass(u)==='cavalry')
  &&(ids.length?selected.has(u.id):near2(k,u)<(action==='reserves'?324:121))
  &&(!auto||availableGuard(u,k,action)));
 const stationed=troops.filter(u=>u.order?.defendId===k.id);
 const reserve=troops.filter(u=>!u.order?.postId);
 switch(action){
  case 'man':{
   if(auto)reserve.sort((a,b)=>Number(g.isRanged(b))-Number(g.isRanged(a))||near2(a,k)-near2(b,k));
   return sentries(g,k,parts,ids.length?troops:reserve.slice(0,auto?12:64),auto?order.focus:section);
  }
  case 'reserves':return reinforcements(g,k,k,reserve.sort((a,b)=>near2(k,b)-near2(k,a)).slice(0,18));
  case 'breach':{
   const breach=k.breaches?.at(-1);
   return breach?reinforcements(g,k,breach,reserve.slice(0,16),'attack'):fail('No current breach.');
  }
  case 'withdraw':return reinforcements(g,k,k,stationed.filter(u=>u.order?.postId&&(!section||u.order.postId===section.id)));
  case 'fallback':{
   const inner=parts.filter(b=>done(b)&&(FORTS[b.type].inner||radius(b,k)<3));
   if(!troops.length)return fail('No defenders within reach.');
   if(inner.length)sentries(g,k,inner,troops);
   const rest=troops.filter(u=>!inner.some(b=>u.order?.postId===b.id));
   if(rest.length)reinforcements(g,k,k,rest);
   return ok('Defenders falling back to the inner court.');
  }
  case 'sally':{
   const gate=parts.find(b=>done(b)&&FORTS[b.type].gate);
   const enemy=g.knownUnits(k.team).filter(u=>g.hostile(k.team,u.team)&&near2(k,u)<225).sort((a,b)=>near2(k,a)-near2(k,b))[0];
   if(!gate&&!enemy)return fail('Build a gate or choose a visible threat.');
   const sortie=ids.length?troops:troops.slice(0,12);
   if(!sortie.length)return fail('No eligible soldiers for a sortie.');
   gateOrder(g,parts,true);k.sallyUntil=g.time+8;
   return reinforcements(g,k,enemy||{x:gate.x+Math.sign(gate.x-k.x)*2,y:gate.y+Math.sign(gate.y-k.y)*2},sortie,'attack');
  }
  default:return fail('Unknown defensive command.');
 }
}

function build(g,k,order,auto){
 const s=g.teams[k.team],plan=fortPlan(g,k,order);
 if(!plan.ok)return plan;
 if(s.gold<plan.cost)return fail('You need '+plan.cost+' gold.');
 // The first defensible ring is itself a capital investment. Reserving the
 // full cost of another project here starved even wealthy rivals of gates.
 const firstRing=order.action==='perimeter'&&!ownedParts(g,k).length;
 const reserve=firstRing?100:Math.max(100,s.aiPlan?.economyReserve||0);
 if(auto&&s.gold-plan.cost<reserve)return fail('Reserved for recruitment.');
 s.gold-=plan.cost;
 return startWorks(g,k,order,plan);
}
function startWorks(g,k,order,plan){
 const emergency=order.action==='emergency';
 for(const p of plan.sites){
  if(p.reason)continue;
  const d=FORTS[p.type],old=g.byId.get(p.replace||p.repair);
  if(p.repair){
   old.repairing=true;old.repairUntil=g.time+(old.maxHp-old.hp)/9+15;
   old.emergency=emergency;continue;
  }
  if(p.replace){
   old.upgrading=p.type;old.upgradeLeft=d.seconds;
   continue;
  }
  const b=g.addBuilding(k.team,p.type,p.x,p.y);
  Object.assign(b,{fort:k.id,axis:p.axis,open:!!d.gate,progress:0,hp:d.hp*.22,emergency,repairing:order.action==='repair'||emergency});
  if(k.defenseLevel>1)reinforce(k,b);
  if(k.breaches)k.breaches=k.breaches.filter(r=>near2(r,b)>.5);
 }
 world(g).dirty=true;
 return ok('Work ordered · '+plan.cost+' gold · '+plan.seconds+'s'+(plan.invalid?' · '+plan.invalid+' excluded':''));
}
export function fortify(g,order,team=0){
 const s=g.teams[team],k=g.byId.get(order?.keepId);
 if(!s?.alive||k?.team!==team||k.type!=='keep'||k.hp<=0||g.winner!==null)return fail('Select your own standing keep.');
 if(order.ids!=null&&(!Array.isArray(order.ids)||order.ids.length>1024||order.ids.some(id=>{
  const u=g.byId.get(id);return !u||!Number.isSafeInteger(id)||u.team!==team||u.hp<=0||!g.unitDefinition(u);
 })))return fail('Select living soldiers of your own house.');
 if(order.sectionId!=null&&(!Number.isSafeInteger(order.sectionId)||g.byId.get(order.sectionId)?.fort!==k.id))return fail('Select a section of this keep.');
 if(order.action==='developCity'||order.action==='developDefenses')return developCastle(g,k,order.action==='developCity');
 if(order.action==='restoreCastle')return restoreCastle(g,k);
 if(order.action==='invest'){
  const {cost}=settlementInfo(g,k);
  if(!cost)return fail('This settlement is already a royal capital.');
  if(s.gold<cost)return fail('You need '+cost+' gold.');
  s.gold-=cost;k.investment=(k.investment||0)+3;
  develop(g,k,ownedParts(g,k));
  return ok('District improvements funded · '+cost+' gold.');
 }
 if(order.action==='appoint'){
  if(!PRESETS.includes(order.preset))return fail('Choose a Castellan policy.');
  k.castellan=order.preset;k.overrideUntil=0;k.nextDefense=0;
  return ok(order.preset==='Manual'?'Manual command restored.':order.preset+' Castellan appointed.');
 }
 let response;
 if(['perimeter','expand','place','custom','upgrade','repair','emergency'].includes(order.action))response=build(g,k,order,false);
 else response=defense(g,k,ownedParts(g,k),order,false);
 if(response.ok){
  k.overrideUntil=g.time+15;
  if(world(g).dirty)refresh(g,world(g));
 }
 return response;
}
function aiBuild(g,k,parts){
 const s=g.teams[k.team],style=s.aiPlan?.style;
 if(!k.castellan)k.castellan=style==='defensive'?'Defensive':style==='raider'?'Aggressive':
  style==='objective'?'Economic':style==='siege'?'Conservative':'Balanced';
 // Fortify captured outposts and threatened towns first. A quiet home
 // develops the economy first, keeping the production planner's gold intact.
 if((k.nextInvestment||0)<=g.time){
  const frontier=k.restoredCastle||near2(k,s.home)>64;
  const cityFirst=!k.threatened&&(k.cityLevel||1)<(k.defenseLevel||1)+(frontier||style==='defensive'?0:1);
  const reserve=Math.max(120,s.aiPlan?.economyReserve||0);
  k.nextInvestment=g.time+7;
  for(const city of [cityFirst,!cityFirst]){
   if(city&&k.threatened)continue;
   const quote=upgradeQuote(s,k,city);
   if(quote.maxed||s.gold-quote.cost<reserve)continue;
   if(developCastle(g,k,city).ok){
    k.nextInvestment=g.time+32+k.id%8;
    return;
   }
  }
 }
 if((k.nextWorks||0)>g.time||k.threatened)return;
 k.nextWorks=g.time+17+(k.id%7);
 if(!parts.length){
  if(s.gold<225||!build(g,k,{action:'perimeter'},true).ok)k.nextWorks=g.time+3;
  return;
 }
 // Recover lost ground before making expensive upgrades. Never choose
 // improvements that would spend the strategic production reserve.
 if(k.breaches?.length){
  if(s.gold>110)build(g,k,{action:'repair'},true);
  return;
 }
 if(s.gold<225)return;
 if(parts.some(b=>!done(b)||b.upgrading))return;
 if(k.stage>=3&&s.gold>780&&!parts.some(b=>radius(b,k)>4)&&build(g,k,{action:'expand',kind:'stone_wall'},true).ok)return;
 if(k.stage>=2&&s.gold>480&&parts.some(b=>FORTS[b.type].next)){
  if(build(g,k,{action:'upgrade'},true).ok)return;
  // A large ring may cost more than the treasury can hold in reserve.
  const section=parts.find(b=>FORTS[b.type].gate&&FORTS[b.type].next)||parts.find(b=>FORTS[b.type].next);
  build(g,k,{action:'upgrade',sectionId:section.id},true);
 }
}
// Combat and purchases still affect stats immediately. Architecture changes
// only after a quiet spell, folding several upgrades into one building phase.
export function settleAppearance(g,k){
 const a=k.appearance??={stage:1,city:1,defense:1,at:g.time};
 if(k.threatened||k.siegeStage||k.hit>0)k.quietAfter=g.time+18;
 const city=k.cityLevel||1,defense=k.defenseLevel||1,stage=k.stage||1;
 if(a.stage===stage&&a.city===city&&a.defense===defense)return;
 k.growAfter??=g.time+7;
 if(g.time<Math.max(k.growAfter,a.at+42,k.quietAfter||0))return;
 k.appearance={stage,city,defense,at:g.time};
 k.growAfter=null;
}
function response(g,k,parts){
 develop(g,k,parts);
 const s=g.teams[k.team];
 let enemy=null,distance=100,number=0;
 g.hash.visit(k.x,k.y,10,u=>{
  if(u.hp<=0||!g.hostile(k.team,u.team)||!g.isVisibleTo(k.team,u))return;
  const d=near2(u,k);if(d<100)number++;
  if(d<distance){distance=d;enemy=u;}
 },k.team);
 k.threatened=!!enemy;
 if(!g.isHuman(k.team)&&g.time>28+k.team*.75)aiBuild(g,k,parts);
 settleAppearance(g,k);
 if(enemy&&parts.some(b=>done(b)&&b.type==='signal_tower'))alarm(g,k);
 const preset=k.castellan;
 if(!preset||preset==='Manual'||k.overrideUntil>g.time||k.nextDefense>g.time)return;
 k.nextDefense=g.time+4;
 const send=action=>defense(g,k,parts,{action,focus:enemy},true);
 if(!(k.sallyUntil>g.time))gateOrder(g,parts,!enemy);
 const conservative=preset==='Conservative',defensive=preset==='Defensive';
 if(s.gold>(defensive?120:220)&&(parts.some(b=>done(b)&&b.hp<b.maxHp&&!b.repairing)||!enemy&&k.breaches?.length))
  build(g,k,{action:enemy&&defensive?'emergency':'repair'},true);
 if(!enemy){
  if(defensive&&k.manned<6)send('man');
  for(const u of g.units)if(u.order?.defendId===k.id&&!u.order.postId&&u.order.mode==='idle')delete u.order.defendId;
  return;
 }
 if(number>=6)alarm(g,k);
 if(preset==='Inner Keep'||conservative&&(number>12||k.hp<k.maxHp*.5)){send('fallback');return;}
 if(preset==='Aggressive'&&number<9&&!(k.sallyUntil>g.time)){send('sally');return;}
 if(preset==='Economic'){
  const target=g.buildings.filter(b=>b.team===k.team&&!b.fort&&b!==k&&b.hp>0&&near2(k,b)<49).sort((a,b)=>near2(a,enemy)-near2(b,enemy))[0];
  if(target)reinforcements(g,k,target,g.units.filter(u=>u.team===k.team&&u.hp>0&&u.order?.mode==='idle'&&availableGuard(u,k,'reserves')&&near2(k,u)<81&&!u.onWall&&!g.unitDefinition(u)?.train&&g.unitClass(u)==='infantry').slice(0,6),'attack');
 }
 // Staff first. Previously the next order could pull the same relief
 // company straight back off the breach or away from its reserve station.
 if(enemy&&near2(k,enemy)<9&&parts.some(b=>done(b)&&FORTS[b.type].inner)){send('fallback');return;}
 send('man');
 if(k.breaches?.length&&!conservative)send('breach');
 else if(!conservative&&number>8&&k.manned<4)send('reserves');
}

export function updateForts(g,dt){
 const w=world(g),keeps=[],parts=new Map();
 for(const b of g.buildings){
  if(b.hp<=0)continue;
  if(b.type==='keep'){keeps.push(b);b.manned=0;b.innerGuard=false;b.hasRepairYard=false;continue;}
  if(!b.fort||b.fort===FIELD)continue;
  const k=g.byId.get(b.fort);
  if(!k||k.hp<=0){b.hp=0;w.dirty=true;continue;}
  let set=parts.get(k.id);if(!set){set=[];parts.set(k.id,set);}set.push(b);
  b.manned=0;
  if(b.type==='repair_yard'&&done(b))k.hasRepairYard=true;
  if(b.type==='inner_keep'&&done(b))k.innerGuard=true;
 }
 for(const k of keeps){
  if(k.repairing){
   const speed=(k.supply<35?.45:1)*(k.hasRepairYard?2:1);
   k.hp=Math.min(k.maxHp,k.hp+36*dt*speed);
   if(k.hp>=k.maxHp||k.repairUntil<=g.time)k.repairing=false;
  }
  const structures=parts.get(k.id)||[];
  for(const b of structures){
   const d=FORTS[b.type];
   if(b.expiresAt<=g.time){b.hp=0;w.dirty=true;continue;}
   const rate=(k.supply<35?.45:1)*(b.emergency?2:1);
   if(b.progress<1){
    const old=b.progress;
    b.progress=Math.min(1,b.progress+dt*rate/d.seconds);
    b.hp=Math.min(b.maxHp,b.hp+.78*b.maxHp*(b.progress-old));
    if(b.progress===1){
     if(b.maxHp-b.hp<1e-5)b.hp=b.maxHp;
     b.repairing=false;b.emergency=false;w.dirty=true;
     if(d.temporary)b.expiresAt=g.time+d.temporary;
    }
   }else if(b.upgrading){
    b.upgradeLeft-=dt*rate;
    if(b.upgradeLeft<=0){
     const next=FORTS[b.upgrading];
     b.hp*=next.hp/b.maxHp;b.maxHp=next.hp;b.type=b.upgrading;
     if(next.gate&&!d.gate)b.open=true;
     delete b.upgrading;delete b.upgradeLeft;
     if(k.defenseLevel>1)reinforce(k,b);
     w.dirty=true;
    }
   }else if(b.repairing){
    b.hp=Math.min(b.maxHp,b.hp+36*dt*rate*(k.hasRepairYard?2:1));
    if(b.hp>=b.maxHp||b.repairUntil<=g.time){b.repairing=false;b.emergency=false;}
   }
   if(!!b.boarded!==(b.ladderUntil>g.time)){b.boarded=b.ladderUntil>g.time;w.dirty=true;}
  }
 }
 if(w.dirty)refresh(g,w);
 if(w.posts.size)for(const u of g.units)if(u.hp>0&&u.onWall&&u.order?.postId){
  const b=g.byId.get(u.onWall);
  if(done(b)&&b.hp>0){b.manned++;const k=g.byId.get(b.fort);if(k)k.manned++;}
 }
 for(const k of keeps)if(!(k.nextWatch>g.time)){
  k.nextWatch=g.time+1+(k.id%9)*.025;
  response(g,k,parts.get(k.id)||[]);
 }
 if(w.dirty)refresh(g,w);
}
