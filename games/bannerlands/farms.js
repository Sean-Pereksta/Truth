import {settlementTier,settlementQuote,PROSPERITY_SECONDS,REBUILD_SECONDS,LEVY_COOLDOWN} from './settlement.js';
// Farm locations are public. Ownership, improvements and raids respect fog.
// All economic constants are per minute. Game.update consumes manpowerRate/s.
export const FARM_RADIUS=2.75;
export const RAID_SECONDS=12;
export const SALTWIND_RAID_BONUS=.15;
// Settlement production is shared by alliance. Apply this once at the
// governing castle, never to the recipient's castle income or instant levies.
export const settlementMultiplier=owner=>owner?.sigil==='bone'?1.25:1;
export const RECOVERY_SECONDS=REBUILD_SECONDS;
export const RAID_GOLD=50;
export const SUPPLY_GRACE_SECONDS=20;
export const FARM_YIELD=2;
export const FARM_BONUS=4;
export const KEEP_YIELD=4;
export const CITY_YIELD=1;
export const FARM_UPGRADES=Object.freeze({
  fields:{label:'Farmland',cost:260,short:'+4/min',singleShort:'+1/min',description:'Adds 4 Manpower per minute to a village or 1 to a single farm before supply penalties.'},
  market:{label:'Market',cost:220,short:'+1.5g/s',singleShort:'+0.5g/s',description:'Earns 1.5 gold per second in villages or 0.5 at a farm, scaled by supply.'},
  watch:{label:'Watchtower',cost:240,short:'Guard',description:'Reveals nearby enemies and fires arrows while the settlement stands.'},
  palisade:{label:'Palisade',cost:160,short:'+6s raid',description:'Raiders must hold this place for six extra seconds at any level.'},
  hall:{label:'Muster Hall',cost:300,short:'+20%',description:'Supplied halls speed up local automatic training by 20%. One bonus per castle.'}
});
// Settlement storage already accounts for its local troops. Count castle
// supply only here so a Level 5 village adds exactly 140 to the stockpile.
export const MANPOWER_RESERVE=Object.freeze({base:40,castle:40,level:20,village:60});
export function manpowerLimit(s){
  const r=MANPOWER_RESERVE;
  return s.cap-s.farmSupply+r.base+s.keeps*r.castle+s.castleUpgrades*r.level+s.farmStorage;
}
export const BASE_TRAINING=.70;
const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const names=['Amberfield','Honeybrook','Fox Hollow','Wheatcross','Red Orchard','High Pasture','Briar Mill','Hayford','Mossbank','Bellacre','Golden Vale','Shepherd’s Rest','Oakridge','Bracken Hill','Clover Bend','Southwind','Thistlewood','Appleby','Rye Meadow','Old Hops','Cornhill','Ashford','Windmill Hill','Greenbank'];
const villages=['Orchard End','Stonewell','Brookmill','Meadbury','Northwold','Whitefield','Wrenford','Lowmere','Thornwick','Oatbridge','Alder Row','Summerby','Goodbarley','Fairmead','Goldbrook','Coppermill','Kingsfold','Waterford','Greenhill','Willowbrook','Hearthvale','Pinewell','Briarwood','Ashdale','Woodshire','Silverford','Sheafbridge','Highmoor','Elderwick','Elmstead'];
const layouts=[[[4,0],[-2,4],[-2,-4]],[[-4,0],[2,-4],[2,4]],[[0,4],[-4,-2],[4,-2]],[[0,-4],[4,2],[-4,2]]];
const groups=new WeakMap(),reserved=new WeakMap();
export function farmVillages(g){
  const key=g.farms?.[0];
  if(!key)return [];
  if(groups.has(key))return groups.get(key);
  const all=[];
  for(const f of g.farms)if(f.village){
    const v=all[f.village-1]??={id:f.village,name:f.villageName,x:f.cx,y:f.cy,farms:[]};
    v.farms.push(f);
  }
  groups.set(key,all);
  return all;
}
export function villageOwner(g,v,team,requireSecure=true){
  if(!v||v.farms.length!==3)return null;
  let owner=null;
  for(const site of v.farms){
    const f=team==null?site:farmView(g,site,team);
    if((requireSecure&&(f.contested||f.recoveryUntil>g.time))||f.ownerAlliance==null||owner!=null&&f.ownerAlliance!==owner)return null;
    owner=f.ownerAlliance;
  }
  return owner;
}

// An immutable footprint index keeps construction checks local even when the
// AI scans every buildable tile of the largest map.
export function farmFootprint(g,x,y,scenery=false){
  const key=g.farms?.[0];
  if(!key)return false;
  let index=reserved.get(key);
  if(!index){
    index=new Map();
    for(const p of [...g.farms,...farmVillages(g)]){
      for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){
        const cell=(Math.floor(p.y)+j)*g.W+Math.floor(p.x)+i;
        if(!index.has(cell))index.set(cell,[]);
        index.get(cell).push(p);
      }
    }
    reserved.set(key,index);
  }
  const plots=index.get(Math.floor(y)*g.W+Math.floor(x));
  if(plots)for(const p of plots){
    const dx=x-p.x,dy=y-p.y;
    if(!scenery){if(dx*dx+dy*dy<4)return true;}
    // Include the fence corners and allow for crowns projecting back
    // over the near side of the field. Construction rules remain unchanged.
    else if(Math.abs(dx-dy)<4.15&&dx+dy> -3.8&&dx+dy<5.1&&Math.max(Math.abs(dx),Math.abs(dy))<3.25)return true;
  }
  return false;
}

export function placeFarms(g){
  const farms=[],homes=g.teams.map(t=>t.home).sort((a,b)=>a.y-b.y||a.x-b.x);
  const candidates=[],grid=new Array(g.W*g.H);
  for(const t of g.tiles){
    if(t.x<3||t.y<3||t.x>=g.W-3||t.y>=g.H-3||t.feature||!g.isWalkable(t.x+.5,t.y+.5))continue;
    const p={x:t.x+.5,y:t.y+.5};
    if(g.castles.some(k=>distance(k,p)<100)||g.objectives.some(o=>distance(o,p)<64))continue;
    if(!g.buildingGround('keep',p.x,p.y))continue;
    // Rank the whole fenced field, not just the mill's center tile.
    // Retain fallback sites on narrow maps so each capital gets its farms.
    let rough=0;
    for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
      const ground=g.tiles[(t.y+j)*g.W+t.x+i];
      if(ground.terrain==='forest'||ground.terrain==='water'||ground.terrain==='mountain')
        rough+=Math.abs(i)<2&&Math.abs(j)<2?1:.3;
    }
    p.rough=rough;
    p.bias=(t.terrain==='grass'?0:2)+t.variation+rough*2;
    p.gap=Infinity;
    grid[t.y*g.W+t.x]=p;
    candidates.push(p);
  }
  let singles=0;
  function place(p,group,index){
    const id=farms.length;
    const suffix=singles<names.length?'':' '+(1+Math.floor(singles/names.length));
    const name=group?group.name+' '+['Mill','Croft','Fields'][index]:names[singles++%names.length]+suffix;
    const f={id,name,x:p.x,y:p.y,radius:FARM_RADIUS,ownerTeam:null,ownerAlliance:null,claimant:null,capture:0,contested:false,
      upgrades:[],level:1,prosperous:false,prosperitySince:null,recoveryUntil:0,recoveryBoosted:false,
      cut:false,cutAt:null,excess:false,yieldRate:0};
    if(group)Object.assign(f,{village:group.id,cx:group.x,cy:group.y,villageName:group.name});
    farms.push(f);
    // Only candidates near the new site need a spacing update.
    const x=Math.floor(p.x),y=Math.floor(p.y);
    for(let j=Math.max(0,y-18);j<=Math.min(g.H-1,y+18);j++)for(let i=Math.max(0,x-18);i<=Math.min(g.W-1,x+18);i++){
      const q=grid[j*g.W+i];
      if(q)q.gap=Math.min(q.gap,distance(p,q));
    }
  }
  // Seat order is private online. Public landmarks depend on the terrain.
  for(const h of homes){
    let best,cost=Infinity;
    for(const p of candidates){
      if(p.gap<100)continue;
      const d=Math.sqrt(distance(p,h)),v=(d>=19?100:0)+Math.abs(d-12)+p.bias+Math.hypot(p.x-g.W/2,p.y-g.H/2)*.07;
      if(v<cost){cost=v;best=p;}
    }
    if(best){
      place(best);
      farms[farms.length-1].castleId=g.castles.find(c=>distance(c,h)<.01)?.id;
    }
  }
  const [desired,clusters]={standard:[40,9],epic:[72,16],continent:[126,29]}[g.config.scale];
  const triplets=[];
  for(const p of candidates){
    const x=Math.floor(p.x),y=Math.floor(p.y);
    if(x%2||y%2||x<7||x>g.W-8||p.gap<100)continue;
    const key=y*g.W+x;
    for(let k=0;k<4;k++){
      const offsets=layouts[(x+y+k)%4];
      const points=offsets.map(([dx,dy])=>grid[key+dy*g.W+dx]);
      if(points.some(q=>!q||q.gap<49))continue;
      if(offsets.some(([dx,dy])=>!g.isWalkable(p.x+dx/2,p.y+dy/2)))continue;
      triplets.push({p,points,rough:points.reduce((total,q)=>total+q.rough,0)});
      break;
    }
  }
  // Draw sites in geographic order so a private seat shuffle leaves the map
  // untouched. Give capitals equal rounds of villages. Surplus villages make
  // restoring neutral ruins worthwhile, especially on crowded maps.
  const sites=g.castles.slice().sort((a,b)=>a.y-b.y||a.x-b.x);
  const live=sites.filter(c=>!c.ruined),ruins=sites.filter(c=>c.ruined);
  const groups=Math.min(clusters,Math.floor((desired-farms.length)/3));
  const rounds=Math.min(2,Math.floor(groups/sites.length)||
    (groups>=live.length&&desired-farms.length-3*live.length>=ruins.length?1:0));
  const patrons=ruins.length?ruins:live;
  const count=new Map(sites.map(c=>[c.id,c.ruined?0:1]));
  for(let i=0;i<groups;i++){
    const patron=i<rounds*live.length?live[i%live.length]:patrons[(i-rounds*live.length)%patrons.length];
    let selected,best=-Infinity;
    for(const t of triplets){
      const {p,points}=t;
      if(p.gap<100||points.some(q=>q.gap<49))continue;
      const edge=Math.min(p.x,p.y,g.W-p.x,g.H-p.y);
      const v=Math.min(p.gap,edge*edge*1.6,350)-p.bias*12-distance(p,patron)*.42-t.rough*22;
      if(v>best){best=v;selected=t;}
    }
    if(!selected)break;
    const village={id:i+1,name:villages[i],x:selected.p.x,y:selected.p.y};
    selected.points.forEach((p,j)=>{
      place(p,village,j);
      farms[farms.length-1].castleId=patron.id;
    });
    count.set(patron.id,count.get(patron.id)+3);
  }
  for(let i=farms.length;i<desired;i++){
    const patron=sites.reduce((a,b)=>count.get(a.id)<=count.get(b.id)?a:b);
    let best,score=-Infinity;
    for(const p of candidates){
      if(p.gap<64)continue;
      const edge=Math.min(p.x,p.y,g.W-p.x,g.H-p.y);
      const v=Math.min(p.gap,edge*edge*2,360)-p.bias*12-distance(p,patron)*.18;
      if(v>score){score=v;best=p;}
    }
    if(!best)break;
    place(best);
    farms[farms.length-1].castleId=patron.id;
    count.set(patron.id,count.get(patron.id)+1);
  }
  return farms;
}

export function farmView(g,f,t){
  if(!g.config?.fogOfWar||g.remote||f.ownerAlliance===g.teams[t].alliance||g.isVisibleTo(t,f))return f;
  return {id:f.id,name:f.name,x:f.x,y:f.y,radius:FARM_RADIUS,unseen:true,
    village:f.village,cx:f.cx,cy:f.cy,villageName:f.villageName};
}

export function trainingFactor(team){
  return BASE_TRAINING+Math.min(5,team.connectedFarms||0)*.07;
}

// Bind whole settlements to persistent castle sites, including ruins. A keep
// can be replaced many times without changing the boundaries of its estate.
const estates=new WeakMap();
function farmMap(g){
  const first=g.farms?.[0];
  let map=estates.get(g);
  if(map&&map.first===first&&map.castles===g.castles)return map;
  const districts=(g.castles||[]).map(site=>({site,plots:[],keep:null}));
  const plots=[],villages=farmVillages(g);
  for(const f of g.farms||[]){
    const v=f.village&&villages[f.village-1];
    if(v&&v.farms[0]!==f)continue;
    const fields=v?v.farms:[f],center=v||f;
    let district,best=Infinity;
    for(const d of districts){
      const gap=distance(d.site,center);
      if(d.site.id===f.castleId){district=d;best=gap;break;}
      if(gap<best){best=gap;district=d;}
    }
    if(!district)continue;
    const cells=new Set();
    const points=v?[center,...fields]:fields;
    for(const p of points)for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++)
      if(i*i+j*j<=FARM_RADIUS**2)cells.add((Math.floor(p.y)+j)*g.W+Math.floor(p.x)+i);
    const plot={f,fields,points,x:center.x,y:center.y,name:center.name,dist:best,cells:[...cells],district,linked:false,
      watch:{x:center.x,y:center.y,type:'village_watch',perk:'watch',cooldown:0}};
    for(const field of fields){
      field.castleId=district.site.id;
      field.upgrades=f.upgrades;
      field.level=f.level||1;
    }
    plots.push(plot);
    district.plots.push(plot);
  }
  map={first,castles:g.castles,districts,plots,revision:-1,
    linked:new Uint8Array(g.tiles.length),queue:new Int32Array(g.tiles.length)};
  estates.set(g,map);
  return map;
}

// Territory is already scanned by Game.recount. Flood all alliances in a
// single pass only after a change. Each owned tile enters the queue once.
function supplyGraph(g,map){
  const {linked,queue}=map,W=g.W,tiles=g.tiles;
  linked.fill(0);
  let head=0,end=0;
  function visit(i,side){
    if(!linked[i]&&g.teams[tiles[i].owner]?.alliance===side){
      linked[i]=side+1;queue[end++]=i;
    }
  }
  for(const {keep} of map.districts)if(keep){
    const i=Math.floor(keep.y)*W+Math.floor(keep.x);
    visit(i,g.teams[keep.team].alliance);
  }
  while(head<end){
    const i=queue[head++],side=linked[i]-1;
    if(i%W)visit(i-1,side);
    if(i%W!==W-1)visit(i+1,side);
    if(i>=W)visit(i-W,side);
    if(i+W<tiles.length)visit(i+W,side);
  }
  for(const p of map.plots){
    const side=p.f.ownerAlliance;
    p.linked=side!=null&&p.cells.some(i=>linked[i]===side+1);
  }
  map.revision=g.supplyRevision||0;
}

function mirrorRaid(p){
  const f=p.f;
  for(let i=1;i<p.fields.length;i++){
    const other=p.fields[i];
    other.contested=f.contested;other.capture=f.capture;other.claimant=f.claimant;
    other.recoveryUntil=f.recoveryUntil;other.recoveryBoosted=f.recoveryBoosted;
  }
}

function settleOwnership(g,map){
  let dirty=map.revision!==(g.supplyRevision||0);
  for(const d of map.districts){
    const b=g.byId.get(d.site.buildingId);
    const keep=b?.hp>0&&g.teams[b.team].alive&&!d.site.ruined?b:null;
    if(keep===d.keep)continue;
    d.keep=keep;
    dirty=true;
    for(const p of d.plots){
      for(const field of p.fields){
        field.ownerTeam=keep?.team??null;
        field.ownerAlliance=keep?g.teams[keep.team].alliance:null;
        field.contested=false;field.capture=0;field.claimant=null;
        // Upgrades and damage persist when the castle changes hands.
        field.cutAt=null;field.cut=!!keep;
        field.prosperitySince=null;field.prosperous=false;
      }
      p.watch.cooldown=0;p.warnAt=0;
    }
  }
  if(dirty)supplyGraph(g,map);
  for(const p of map.plots){
    const f=p.f;
    if(f.ownerTeam==null||p.linked){f.cutAt=null;f.cut=false;}
    else{
      // A new disconnected holding earns a quarter immediately. Existing
      // routes have twenty seconds to reconnect before output falls.
      if(f.cutAt==null)f.cutAt=g.time;
      if(g.time-f.cutAt>=SUPPLY_GRACE_SECONDS)f.cut=true;
    }
  }
}

export function stockEfficiency(s){
  const base=s.manpower<40?1:s.manpower<80?.65:s.manpower<150?.35:.15;
  const bonus=Math.min(.10,.02*Math.max(0,s.keeps-1)+.005*(s.citySupply||0)/15);
  return Math.min(1,base+bonus);
}

export function refreshManpowerRate(s){
  s.manpowerEfficiency=stockEfficiency(s);
  s.manpowerRate=s.alive&&s.manpower<s.manpowerCap?s.manpowerGross*s.manpowerEfficiency/60:0;
}

function supplyPriority(a,b){
  return Number(!!a.f.recoveryUntil)-Number(!!b.f.recoveryUntil)||
    Number(a.f.cut)-Number(b.f.cut)||b.fields.length-a.fields.length||b.f.level-a.f.level||
    Number(b.f.upgrades.includes('fields'))-Number(a.f.upgrades.includes('fields'))||a.dist-b.dist||a.f.id-b.f.id;
}

export function recountManpower(g){
  const map=farmMap(g);
  settleOwnership(g,map);
  const totals=g.teams.map(()=>({income:0,fields:0,connected:0,held:0,villages:0,capacity:0,storage:0}));
  for(const s of g.teams){s.marketIncome=0;s.farmSupply=0;s.levyReadyAt??=0;}
  for(const d of map.districts){
    const keep=d.keep;
    if(!keep){
      for(const p of d.plots)for(const f of p.fields){f.yieldRate=0;f.excess=false;}
      continue;
    }
    const s=g.teams[keep.team],t=totals[s.alliance];
    let slots=6+3*((keep.cityLevel||1)-1);
    t.capacity+=slots;
    keep.hallBonus=false;
    d.plots.sort(supplyPriority);
    for(const p of d.plots){
      const {f,fields}=p,n=fields.length,village=n===3;
      if(village)t.held++;
      const tier=settlementTier(f),burnt=f.recoveryUntil>g.time;
      const excess=!burnt&&slots<n;
      if(!burnt){
        if(!excess)slots-=n;
        s.farmSupply+=tier.supply;
        t.storage+=tier.storage;
      }
      if(!p.linked||burnt)f.prosperitySince=null;
      else f.prosperitySince??=g.time;
      f.prosperous=f.prosperitySince!=null&&g.time-f.prosperitySince>=PROSPERITY_SECONDS;
      const active=!f.contested&&!burnt;
      const factor=active?(excess?.25:1)*(f.cut?.25:1):0;
      const rate=(tier.rate+(f.upgrades.includes('fields')?(village?4:1):0))*settlementMultiplier(s)*factor*(f.prosperous?1.15:1);
      if(active){
        t.income+=rate;t.fields+=n;
        if(p.linked)t.connected+=n;
        if(village)t.villages++;
        if(f.upgrades.includes('market'))s.marketIncome+=(village?1.5:.5)*factor*(f.prosperous?1.1:1);
        if(factor===1&&f.upgrades.includes('hall'))keep.hallBonus=true;
      }
      for(const field of fields){
        field.yieldRate=rate;field.excess=excess;
        field.cut=f.cut;field.cutAt=f.cutAt;
        field.prosperitySince=f.prosperitySince;field.prosperous=f.prosperous;
      }
    }
  }
  for(const b of g.buildings)if(b.recruitKeep!=null&&b.type!=='keep')b.hallBonus=!!g.byId.get(b.recruitKeep)?.hallBonus;
  for(const s of g.teams){
    const t=totals[s.alliance];
    s.farmCount=t.fields;s.villageCount=t.villages;s.heldVillages=t.held;
    s.farmCapacity=t.capacity;s.connectedFarms=t.connected;
    s.farmStorage=t.storage;
    s.cap=280+Math.max(0,s.keeps-1)*60+s.citySupply+s.farmSupply;
    s.manpowerCap=s.alive?manpowerLimit(s):0;
    s.manpower=Math.min(s.manpower??20,s.manpowerCap);
    s.manpowerReserve=Math.min(s.manpowerReserve||0,s.manpowerCap);
    s.manpowerGross=s.alive?((s.keeps?KEEP_YIELD+(s.keeps-1)*3:0)+s.citySupply/15*CITY_YIELD+t.income):0;
    refreshManpowerRate(s);
    s.income=s.alive?g.incomeFor(s.id):0;
  }
}

export function improveFarm(g,id,kind,team){
  const f=Number.isInteger(id)&&g.farms[id],s=g.teams[team];
  if(kind==='level'||kind==='levies'||kind==='rebuild'){
    const quote=settlementQuote(g,f,team,kind);
    if(!quote.available)return {ok:false,message:quote.message};
    const name=f.villageName||f.name;
    s.gold-=quote.cost;
    if(kind==='levies'){
      const amount=Math.min(settlementTier(f).levy,s.manpowerCap-s.manpower);
      s.manpower+=amount;s.levyReadyAt=g.time+LEVY_COOLDOWN;
      refreshManpowerRate(s);
      return {ok:true,message:name+' · +'+Number(amount.toFixed(1))+' Manpower.'};
    }
    const fields=f.village?farmVillages(g)[f.village-1].farms:[f];
    if(kind==='rebuild'){
      const left=(f.recoveryUntil-g.time)/2;
      for(const field of fields){field.recoveryBoosted=true;field.recoveryUntil=g.time+left;}
      return {ok:true,message:name+' · Double speed · '+Math.ceil(left)+'s remaining.'};
    }
    const level=f.level+1;
    for(const field of fields)field.level=level;
    g.recountCastles();
    const tier=settlementTier(f);
    return {ok:true,message:name+' · Level '+level+' '+tier.label+' · +'+tier.supply+' supply total.'};
  }
  const option=typeof kind==='string'&&Object.hasOwn(FARM_UPGRADES,kind)&&FARM_UPGRADES[kind];
  if(!option||!s?.alive||g.winner!=null||f?.ownerTeam!==team||!f)return {ok:false,message:'Choose a farm governed by your castle.'};
  if(f.contested||f.recoveryUntil>g.time)return {ok:false,message:'Wait for the settlement to recover.'};
  if(f.upgrades.includes(kind)||f.upgrades.length>=2)return {ok:false,message:'Choose up to two different improvements.'};
  if(s.gold<option.cost)return {ok:false,message:'You need '+option.cost+' gold.'};
  s.gold-=option.cost;
  const built=[...f.upgrades,kind];
  if(f.village)for(const field of farmVillages(g)[f.village-1].farms)field.upgrades=built;
  else f.upgrades=built;
  g.recountCastles();
  return {ok:true,message:(f.villageName||f.name)+' · '+option.label+' complete.'};
}

const WATCH={range:7,damage:16,rate:1.7};
export function markFarmWatches(g,vision){
  for(const {watch,f} of farmMap(g).plots){
    if(f.ownerTeam==null||f.recoveryUntil>g.time||!f.upgrades.includes('watch'))continue;
    watch.ownerAlliance=f.ownerAlliance;
    vision.mark(vision.dataFor(f.ownerTeam),watch,1<<f.ownerAlliance);
  }
}

export function updateFarms(g,dt){
  let changed=false,current,side,raider,mixed,throwers;
  function enter(u){
    if(mixed||u.hp<=0||u.onWall||u.type==='dragon'||!g.teams[u.team].alive||g.unitClass(u)==='siege')return;
    let near=false;
    for(const point of current.points)if(distance(point,u)<=FARM_RADIUS**2){near=true;break;}
    if(!near)return;
    // The center and three fields overlap. Each occupant is visited once.
    if(current.f.village&&u.type==='saltwind_axethrower')throwers++;
    const alliance=g.teams[u.team].alliance;
    if(side!=null&&side!==alliance)mixed=true;
    if(side==null||u.team<raider)raider=u.team;
    side=alliance;
  }
  for(const p of farmMap(g).plots){
    const {f,watch}=p;
    if(f.recoveryUntil){
      if(f.recoveryUntil>g.time)continue;
      f.recoveryUntil=0;f.recoveryBoosted=false;mirrorRaid(p);changed=true;
      // Require a fresh raid, even when raiders stay on the site.
      continue;
    }
    if(f.ownerTeam==null)continue;
    if(f.upgrades.includes('watch')){
      watch.team=f.ownerTeam;watch.cooldown-=dt;
      if(watch.cooldown<=0)g.fireTower(watch,WATCH,g.teams[watch.team],false);
    }
    side=raider=null;mixed=false;current=p;throwers=0;
    g.hash.visit(p.x,p.y,f.village?7.25:FARM_RADIUS,enter);
    const was=f.contested,hostile=side!=null&&side!==f.ownerAlliance;
    f.contested=mixed||hostile;
    if(!was&&f.contested&&g.time>=(p.warnAt||0)){
      g.event('Raid at '+p.name+'! Send defenders to break the attack.',f.ownerTeam,p);
      p.warnAt=g.time+15;
    }
    if(!mixed&&hostile){
      if(f.claimant!==side){f.claimant=side;f.capture=0;}
      f.capture+=dt*(1+throwers*SALTWIND_RAID_BONUS)/(settlementTier(f).raid+(f.upgrades.includes('palisade')?6:0));
      if(f.capture>=1-1e-7){
        const owner=g.teams[f.ownerTeam];
        const gold=f.village?Math.min(RAID_GOLD,Math.max(0,Math.floor(owner.gold))):0;
        owner.gold-=gold;g.teams[raider].gold+=gold;
        const cleared=[];
        for(const field of p.fields){
          field.level=1;field.upgrades=cleared;
          field.prosperous=false;field.prosperitySince=null;
        }
        f.recoveryUntil=g.time+RECOVERY_SECONDS;f.recoveryBoosted=false;
        f.contested=false;f.capture=0;f.claimant=null;
        const msg=p.name+' burned. Production stops for 3 min. Level reset to 1.';
        g.event(msg+(gold?' Lost '+gold+' gold.':''),f.ownerTeam,p);
        g.event(msg+(gold?' Took '+gold+' gold.':''),raider,p);
        changed=true;
      }
    }else if(f.capture){
      f.capture=0;f.claimant=null;
    }
    if(was!==f.contested)changed=true;
    mirrorRaid(p);
  }
  if(changed)recountManpower(g);
}
