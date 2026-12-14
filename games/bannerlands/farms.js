// Farms use public positions, but their control state respects the viewer's fog.
// The simulation samples the spatial hash at the same cadence as tile capture.
export const FARM_RADIUS=2.75;
export const FARM_SECONDS=6;
export const FARM_YIELD=.18;
export const FARM_BONUS=.24;
export const KEEP_YIELD=.22;
export const CITY_YIELD=.05;
// Storage is in addition to the army's supply limit. Only a change of
// ownership can remove a village's storage. A contest pauses its yield.
export const MANPOWER_RESERVE=Object.freeze({base:40,castle:40,level:20,village:60});
export function manpowerLimit(s){
  const r=MANPOWER_RESERVE;
  return s.cap+r.base+s.keeps*r.castle+s.castleUpgrades*r.level+s.heldVillages*r.village;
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
    if((requireSecure&&f.contested)||f.ownerAlliance==null||owner!=null&&f.ownerAlliance!==owner)return null;
    owner=f.ownerAlliance;
  }
  return owner;
}

// An immutable footprint index keeps construction checks local even when the
// AI scans every buildable tile of the largest map.
export function farmFootprint(g,x,y){
  const key=g.farms?.[0];
  if(!key)return false;
  let index=reserved.get(key);
  if(!index){
    index=new Map();
    for(const p of [...g.farms,...farmVillages(g)]){
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const cell=(Math.floor(p.y)+j)*g.W+Math.floor(p.x)+i;
        if(!index.has(cell))index.set(cell,[]);
        index.get(cell).push(p);
      }
    }
    reserved.set(key,index);
  }
  const plots=index.get(Math.floor(y)*g.W+Math.floor(x));
  if(plots)for(const p of plots)if((p.x-x)**2+(p.y-y)**2<4)return true;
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
    p.bias=(t.terrain==='grass'?0:2)+t.variation;
    p.gap=Infinity;
    grid[t.y*g.W+t.x]=p;
    candidates.push(p);
  }
  let singles=0;
  function place(p,group,index){
    const id=farms.length;
    const suffix=singles<names.length?'':' '+(1+Math.floor(singles/names.length));
    const name=group?group.name+' '+['Mill','Croft','Fields'][index]:names[singles++%names.length]+suffix;
    const f={id,name,x:p.x,y:p.y,radius:FARM_RADIUS,ownerAlliance:null,claimant:null,capture:0,contested:false};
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
      const d=Math.sqrt(distance(p,h)),v=Math.abs(d-12)+p.bias+Math.hypot(p.x-g.W/2,p.y-g.H/2)*.07;
      if(v<cost){cost=v;best=p;}
    }
    if(best)place(best);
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
      triplets.push({p,points});
      break;
    }
  }
  for(let i=0;i<clusters&&farms.length+3<=desired;i++){
    let selected,best=-Infinity;
    for(const t of triplets){
      const {p,points}=t;
      if(p.gap<100||points.some(q=>q.gap<49))continue;
      const edge=Math.min(p.x,p.y,g.W-p.x,g.H-p.y);
      const v=Math.min(p.gap,edge*edge*1.6,350)-p.bias*12;
      if(v>best){best=v;selected=t;}
    }
    if(!selected)break;
    const village={id:i+1,name:villages[i],x:selected.p.x,y:selected.p.y};
    selected.points.forEach((p,j)=>place(p,village,j));
  }
  for(let i=farms.length;i<desired;i++){
    let best,score=-Infinity;
    for(const p of candidates){
      if(p.gap<64)continue;
      const edge=Math.min(p.x,p.y,g.W-p.x,g.H-p.y);
      const v=Math.min(p.gap,edge*edge*2,360)-p.bias*12;
      if(v>score){score=v;best=p;}
    }
    if(!best)break;
    place(best);
  }
  return farms;
}

export function farmView(g,f,t){
  if(!g.config?.fogOfWar||g.remote||f.ownerAlliance===g.teams[t].alliance||g.isVisibleTo(t,f))return f;
  return {id:f.id,name:f.name,x:f.x,y:f.y,radius:FARM_RADIUS,unseen:true,
    village:f.village,cx:f.cx,cy:f.cy,villageName:f.villageName};
}

export function trainingFactor(team){
  return BASE_TRAINING+Math.min(5,team.farmCount||0)*.07;
}

export function recountManpower(g){
  const held=new Uint16Array(16),secured=new Uint16Array(16),owned=new Uint16Array(16);
  for(const f of g.farms||[])if(!f.contested&&f.ownerAlliance!=null)held[f.ownerAlliance]++;
  for(const v of farmVillages(g)){
    const owner=villageOwner(g,v,undefined,false);
    if(owner==null)continue;
    owned[owner]++;
    if(!v.farms.some(f=>f.contested))secured[owner]++;
  }
  for(const s of g.teams){
    s.farmCount=held[s.alliance];
    s.villageCount=secured[s.alliance];
    s.heldVillages=owned[s.alliance];
    s.manpowerCap=s.alive?manpowerLimit(s):0;
    // A lost castle or field reduces storage immediately, even between ticks.
    s.manpower=Math.min(s.manpower??30,s.manpowerCap);
    s.manpowerRate=s.alive?Math.round(100*(s.keeps*KEEP_YIELD+s.citySupply/15*CITY_YIELD+s.farmCount*FARM_YIELD+s.villageCount*FARM_BONUS))/100:0;
  }
}

export function updateFarms(g,dt){
  let changed=false,alive=0;
  for(const s of g.teams)if(s.alive)alive|=1<<s.alliance;
  let side,mixed,current;
  function enter(u){
    if(mixed||u.hp<=0||u.onWall||u.type==='dragon'||!g.teams[u.team].alive||distance(u,current)>FARM_RADIUS*FARM_RADIUS)return;
    const id=g.teams[u.team].alliance;
    if(side!=null&&side!==id)mixed=true;
    side=id;
  }
  for(const f of g.farms){
    const old=f.ownerAlliance,was=f.contested;
    if(old!=null&&!(alive&(1<<old)))f.ownerAlliance=null;
    side=null;mixed=false;current=f;
    g.hash.visit(f.x,f.y,f.radius,enter);
    f.contested=mixed||side!=null&&f.ownerAlliance!=null&&side!==f.ownerAlliance;
    if(!mixed){
      if(side==null||side===f.ownerAlliance){
        f.capture=Math.max(0,f.capture-dt/FARM_SECONDS*(side==null?1:2));
        if(f.capture===0)f.claimant=null;
      }else{
        if(f.claimant!==side){f.claimant=side;f.capture=0;}
        f.capture+=dt/FARM_SECONDS;
        if(f.capture>=1-1e-7){
          f.ownerAlliance=side;f.claimant=null;f.capture=0;f.contested=false;
          const owner=g.teams.find(s=>s.alive&&s.alliance===side);
          const village=f.village&&farmVillages(g)[f.village-1];
          const complete=village&&villageOwner(g,village)===side;
          g.event(owner.teamName+' secured '+(complete?village.name+' village':f.name)+' · +'+(FARM_YIELD+(complete?FARM_BONUS:0)).toFixed(2)+' Manpower/s.',owner.id,f);
          if(old!=null){
            const loser=g.teams.find(s=>s.alive&&s.alliance===old);
            if(loser)g.event(f.name+' has fallen. Reclaim it to restore Manpower.',loser.id,f);
          }
        }
      }
    }
    if(old!==f.ownerAlliance||was!==f.contested)changed=true;
  }
  if(changed)recountManpower(g);
}

// Score sites when assigning an expedition. More capable rivals finish a
// district before starting another and can deny a rival its combined yield.
function harvestTarget(g,s,plan,from,range,advanced,partySize){
  let best=null,score=Infinity;
  const villages=farmVillages(g);
  for(const site of g.farms){
    const d=distance(from,site);
    if(d>range*range)continue;
    const f=farmView(g,site,s.id);
    if(f.ownerAlliance===s.alliance&&!f.contested)continue;
    let cost=d+(f.id===plan.lastForage?300:0)+(f.unseen?50:0);
    if(f.ownerAlliance===s.alliance)cost-=advanced?950:440;
    if(f.village){
      const v=villages[f.village-1];
      let ours=0;
      for(const p of v.farms)if(p.ownerAlliance===s.alliance&&!p.contested)ours++;
      cost-=advanced?105+ours*ours*170:ours*75;
      if(advanced&&f.ownerAlliance!=null&&villageOwner(g,v,s.id)!=null)cost-=320;
    }
    if(cost>=score)continue;
    if(advanced&&!f.unseen){
      let strength=0;
      g.hash.visit(f.x,f.y,6,u=>{
        if(u.hp>0&&g.hostile(s.id,u.team)&&distance(u,f)<=36&&g.isVisibleTo(s.id,u))
          strength+=u.type==='dragon'||u.type==='giant'?6:1;
      });
      if(strength>=partySize)continue;
      cost+=strength*55;
    }
    if(cost<score){score=cost;best=site;}
  }
  return best;
}

// Small independent foraging parties. Never redirect an assault, scouts or
// a defensive reserve, even if the house has run out of recruits.
export function sendForagers(g,s,plan,army,committed,garrison,emergency){
  const mission=plan.foraging;
  const hard=g.config.difficulty==='veteran'||g.config.difficulty==='warlord';
  const expert=g.config.difficulty==='warlord';
  if(mission){
    const site=g.farms[mission.id],party=mission.ids.map(id=>g.byId.get(id)).filter(u=>u?.hp>0&&!committed.has(u.id)&&g.aiTaskOf(u)==='forage');
    const taken=site&&site.ownerAlliance===s.alliance&&!site.contested;
    if(taken&&!emergency&&party.length>=3&&g.time<mission.until&&mission.stops<(expert?4:hard?3:site.village?2:0)){
      const next=harvestTarget(g,s,plan,site,hard?16:9,hard,party.length);
      if(next){
        mission.id=next.id;mission.stops++;mission.retry=g.time+5;mission.until=g.time+42;
        plan.lastForage=next.id;
        g.aiIssue(party,next,'attack','forage');
        for(const u of party)committed.add(u.id);
        return;
      }
    }
    if(!site||emergency||party.length<2||g.time>=mission.until||taken){
      if(party.length)g.aiIssue(party,s.home,'move','muster');
      plan.foraging=null;plan.nextForage=g.time+(hard?4:10);
    }else{
      for(const u of party)committed.add(u.id);
      if(g.time>mission.retry){
        const drifted=party.filter(u=>!u.target&&distance(u,site)>6&&['idle','hold'].includes(u.order?.mode));
        if(drifted.length)g.aiIssue(drifted,site,'attack','forage');
        mission.retry=g.time+4;
      }
    }
    return;
  }
  if(emergency||army.length<32||g.time<(plan.nextForage||0)||!g.farms?.length)return;
  plan.nextForage=g.time+8;
  const size=Math.min(expert?11:hard?9:7,Math.floor(army.length*(hard?.115:.09)));
  const site=harvestTarget(g,s,plan,s.home,s.farmCount<1||hard?65:42,hard,size);
  if(!site)return;
  const party=army.filter(u=>!committed.has(u.id)&&!garrison.includes(u)&&!u.target&&!u.standardAction&&!u.onWall&&
    u.hp>=u.maxHp*.65&&['infantry','archer','cavalry'].includes(g.unitClass(u))&&
    [undefined,'muster','forage'].includes(g.aiTaskOf(u))&&distance(u,s.home)<225)
    .sort((a,b)=>distance(a,site)-distance(b,site)).slice(0,size);
  if(party.length<3)return;
  g.aiIssue(party,site,'attack','forage');
  for(const u of party)committed.add(u.id);
  plan.foraging={id:site.id,stops:0,ids:party.map(u=>u.id),until:g.time+25+Math.sqrt(distance(site,s.home))*2,retry:g.time+5};
  plan.lastForage=site.id;
}
