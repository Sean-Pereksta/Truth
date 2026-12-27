import {farmView,farmVillages,FARM_UPGRADES,RECOVERY_SECONDS,settlementMultiplier} from './farms.js';
import {settlementQuote,settlementTier} from './settlement.js';
import {terrainSurvey} from './rival-intelligence.js';
import {raidApproach,dispatchRaid,advanceRaid,raidOvermatched} from './raid-planning.js';

const dist=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const expert=g=>g.aiRules.fronts>1;
const advanced=g=>expert(g)||g.config.difficulty==='veteran';
const center=f=>f.village?{x:f.cx,y:f.cy}:f;
const known=new WeakMap();

// Index one record per village. Only scouts and allied holdings can refresh
// a report. Never retain a live farm object after losing sight of a district.
function survey(g,s){
  let intel=known.get(s);
  if(intel&&intel.at===g.time)return intel;
  if(!intel){intel={sites:new Map(),castles:new Map()};known.set(s,intel);}
  intel.at=g.time;
  intel.castles.clear();
  const villages=farmVillages(g),sight=g.vision?.gridFor(s.id);
  const seen=p=>sight[Math.floor(p.y)*g.W+Math.floor(p.x)];
  for(const site of g.farms){
    const v=site.village&&villages[site.village-1];
    if(v&&site!==v.farms[0])continue;
    // Skip allocating unseen farm views across the entire continent. A
    // visible plot still goes through the same filter as the player's map.
    const plot=!sight||site.ownerAlliance===s.alliance||seen(site)?site:v&&v.farms.find(seen);
    let f=plot&&farmView(g,plot,s.id);
    if(!f||f.unseen){
      const previous=intel.sites.get(site.id);
      if(!previous)continue;
      if(previous.ownerAlliance===s.alliance||g.time-previous.at>45){
        intel.sites.delete(site.id);continue;
      }
      f=previous;
    }else{
      const report=intel.sites.get(site.id)||{id:site.id,x:site.x,y:site.y,cx:site.cx,cy:site.cy,village:site.village};
      if(f.recoveryUntil>g.time)report.burnedAt=g.time;
      report.at=g.time;report.castleId=f.castleId;
      report.ownerTeam=f.ownerTeam;report.ownerAlliance=f.ownerAlliance;
      report.contested=f.contested;report.capture=f.capture||0;report.recoveryUntil=f.recoveryUntil;
      report.level=f.level||1;report.prosperous=!!f.prosperous;
      // A scouted village reveals its buildings, not its owner's supply graph.
      const local=!sight||f.ownerAlliance===s.alliance;
      report.cut=local&&f.cut;report.cutAt=local?f.cutAt:null;report.excess=local&&f.excess;
      report.fields=f.upgrades?.includes('fields');report.watch=f.upgrades?.includes('watch');
      report.palisade=f.upgrades?.includes('palisade');report.improvements=f.upgrades?.length||0;
      const tier=settlementTier(report);
      // Use productive potential, since actual output is zero during a raid.
      const harvest=(tier.rate+(report.fields?(v?4:1):0))*settlementMultiplier(g.teams[report.ownerTeam])*(report.prosperous?1.15:1);
      report.value=harvest+tier.supply*.45+report.improvements*2;
      intel.sites.set(site.id,report);
      f=report;
    }
    if(f.castleId!=null){
      intel.castles.set(f.castleId,(intel.castles.get(f.castleId)||0)+f.value);
    }
  }
  return intel;
}

export function scoutedDistricts(g,s){return survey(g,s).sites;}

// Small enough that a distant rich province cannot outweigh an undefended
// keep on our doorstep. Applies equally to ruins and enemy strongholds.
export function castleHarvest(g,s,id){
  if(id==null||!g.farms?.length||g.config.difficulty==='relaxed')return 0;
  const value=survey(g,s).castles.get(id)||0;
  return 14*value/(value+19)*(advanced(g)?1:.6)*(s.manpower<12?1:.75);
}

// One levy clock is shared across the kingdom. Choose the largest useful
// draft, and keep the budget already committed to a barracks or town hall.
function emergencyLevies(g,s,budget){
  if(s.levyReadyAt>g.time||s.manpower>=10||s.count>=s.cap||s.gold<=budget)return;
  let best,score=0;
  for(const f of survey(g,s).sites.values()){
    if(f.ownerTeam!==s.id||!f.village||f.level<3)continue;
    const site=g.farms[f.id],offer=settlementQuote(g,site,s.id,'levies');
    if(!offer.available||s.gold-offer.cost<budget)continue;
    const need=Math.min(s.cap-s.count,s.manpowerCap-s.manpower,settlementTier(site).levy);
    const value=need-offer.cost/40;
    if(value>score){best=site;score=value;}
  }
  if(best)g.upgradeFarm(best.id,'levies',s.id);
}

// Keep a small reserve when the field army is intact. Release it as soon as
// the capital needs relief or the main column takes heavy losses.
export function manageDistricts(g,s,plan,owned,army,threatened,budget){
  if(!g.farms?.length)return;
  const hard=advanced(g),keeps=owned.filter(b=>b.type==='keep'&&b.hp>0);
  const danger=threatened||keeps.some(k=>k.threatened);
  const reserve=hard&&!danger&&army.length>=65&&plan.role!=='rebuild'&&g.time>=30?
    Math.min(expert(g)?16:10,Math.floor(s.manpowerRate*30)):0;
  if((s.manpowerReserve||0)!==reserve)g.setReserve(reserve,s.id);
  if(hard){
    // Rotate priority off a relieved front. Other districts return to normal
    // once the crisis has passed instead of starving older training grounds.
    for(const k of keeps){
      const priority=k.threatened||threatened&&dist(k,s.home)<4;
      const policy=priority?'priority':'normal';
      if((k.recruitPolicy||'normal')!==policy)g.setRecruitment(k.id,policy,s.id);
    }
  }
  if(danger||hard&&army.length<40&&plan.role==='rebuild'){
    emergencyLevies(g,s,budget);
    return;
  }
  if(g.config.difficulty==='relaxed'||g.time<(plan.investAt??(hard?30:75)))return;
  const spare=s.gold-budget-180;
  if(spare<=0)return;
  const intel=survey(g,s),scarce=s.manpower<18||s.manpowerDemand>s.manpowerRate*60;
  const tight=s.cap-s.count<Math.max(18,s.cap*.1);
  const savings=hard&&!budget?Math.min(500,s.income*60):0;
  let best,score=-Infinity;
  const cityCosts=new Map();
  for(const f of intel.sites.values()){
    if(f.ownerTeam!==s.id||f.contested||f.cut||f.cutAt!=null)continue;
    const site=g.farms[f.id],upgrades=site.upgrades;
    if(f.recoveryUntil>g.time){
      // Rebuild while there is enough time left to repay the investment.
      // Let remote and almost-repaired sites finish for free.
      const remaining=(f.recoveryUntil-g.time)/RECOVERY_SECONDS;
      if(!f.excess&&!site.recoveryBoosted&&remaining>.25&&(scarce||tight||spare>500)){
        const offer=settlementQuote(g,site,s.id,'rebuild');
        const value=(f.village?16:6)+remaining*8;
        if(offer.available&&offer.cost<=spare&&value>score){best={id:f.id,kind:'rebuild'};score=value;}
      }
      continue;
    }
    const k=keeps.find(k=>k.castleId===f.castleId);
    if(f.excess){
      if(k&&(k.cityLevel||1)<5){
        if(!cityCosts.has(k.id))cityCosts.set(k.id,g.castleDetails(k.id,s.id)?.city.cost??Infinity);
        const value=f.village?16:7;
        if(value>score&&cityCosts.get(k.id)<=spare){best={keep:k.id};score=value;}
      }
      continue;
    }
    const raided=g.time-f.burnedAt<120;
    const exposed=raided||dist(k||s.home,center(f))>26**2;
    const defense=plan.style==='defensive'||raided;
    // Settlement levels are independent of the two improvement slots.
    // Prefer unlocking levies and protecting valuable border towns.
    const tier=settlementTier(f),next=settlementTier(f,f.level+1);
    if(next&&next.cost<=spare+savings){
      const levyBonus=next.levy&&!tier.levy?4:0;
      const value=6+(f.village?4:0)+(next.rate-tier.rate)*settlementMultiplier(s)*(scarce?1.5:1)+
        (next.supply-tier.supply)*(tight?2:.25)+levyBonus+(f.prosperous?2:0);
      if(value>score){best={id:f.id,kind:'level',cost:next.cost};score=value;}
    }
    if(upgrades.length>=2)continue;
    const protect=raided||exposed&&f.level>=3;
    const values={fields:(f.village?(scarce?10:6):4)*settlementMultiplier(s),market:spare<400?7:4,
      watch:protect?14:exposed||defense?8:3,palisade:protect?12:exposed&&defense?7:2,hall:!scarce&&s.manpower>35?9:1};
    for(const kind of Object.keys(values)){
      if(upgrades.includes(kind)||spare<FARM_UPGRADES[kind].cost||kind==='hall'&&k?.hallBonus)continue;
      const value=values[kind]+(f.village?5:0);
      if(value>score){best={id:f.id,kind};score=value;}
    }
  }
  if(!best)return;
  // The caller protects this sum from discretionary purchases. Reassess it
  // next council tick so a raid, emergency or better project can release it.
  if(best.cost>spare)return budget+best.cost+180;
  const result=best.keep!=null?g.fortify({action:'developCity',keepId:best.keep},s.id):
    g.upgradeFarm(best.id,best.kind,s.id);
  if(result.ok)plan.investAt=g.time+(expert(g)?20:hard?30:50);
}

function chooseTroops(g,army,committed,where,size,riders){
  const rank=u=>dist(u,where)*(riders&&g.unitClass(u)==='cavalry'?.4:1);
  return army.filter(u=>!committed.has(u.id)&&!u.target&&!u.onWall&&!u.standardAction&&!u.isKing&&
      !u.championRegroup&&u.hp>=u.maxHp*.65&&['cavalry','infantry','archer'].includes(g.unitClass(u))&&
      [undefined,'muster','royalReserve'].includes(g.aiTaskOf(u)))
    .sort((a,b)=>rank(a)-rank(b)||a.id-b.id).slice(0,size);
}
function assigned(g,mission,committed){
  const troops=[];
  for(const id of mission.ids){
    const u=g.byId.get(id);
    if(!committed.has(id)&&u?.hp>0&&g.aiTaskOf(u)==='forage'){
      committed.add(id);troops.push(u);
    }
  }
  return troops;
}

// Shift a small part of the expansion budget onto one contiguous lane. Fill
// orthogonal gaps in diagonal routes so every step can actually be claimed.
function openLane(g,s,sites,plan){
  let best=null,score=Infinity;
  const keeps=g.knownCastleSites(s.id).filter(k=>!k.ruined&&g.allied(k.team,s.id));
  for(const f of sites.values()){
    if(f.ownerTeam!==s.id||(!f.cut&&f.cutAt==null)||f.contested)continue;
    const fields=f.village?farmVillages(g)[f.village-1].farms:[f];
    for(const k of keeps)for(const field of fields){
      const downtime=Math.max(0,f.recoveryUntil-g.time);
      const cost=Math.sqrt(dist(field,k))-Math.min(28,f.value)+(f.excess?18:0)+
        (f.id===plan.lastLane?20:0)+downtime*.15;
      if(cost<score){best={k,f,field};score=cost;}
    }
  }
  if(!best)return;
  const {k,f,field}=best;
  plan.lastLane=f.id;
  const route=g.navigation.route(k,field,'infantry',{maxVisited:2200});
  if(!route.reachable)return;
  const path=[];
  for(const p of route.points){
    const x=Math.floor(p.x),y=Math.floor(p.y),index=y*g.W+x,last=path.at(-1);
    if(index===last)continue;
    if(last!=null&&Math.abs(index-last)>1&&Math.abs(index-last)!==g.W)
      path.push(x+Math.floor(last/g.W)*g.W);
    path.push(index);
  }
  return {id:f.id,path,until:g.time+40+path.length*5};
}

function connectFields(g,s,plan,army,committed,sites,emergency){
  let job=plan.lane;
  if(!job){
    if(emergency||army.length<(g.mode.kingSurvival?60:32)||g.time<(plan.nextLane||0))return;
    plan.nextLane=g.time+8;
    job=openLane(g,s,sites,plan);
    if(!job)return;
    const party=chooseTroops(g,army,committed,g.tiles[job.path[0]],advanced(g)?4:3,false);
    if(party.length<2)return;
    job.ids=party.map(u=>u.id);
    plan.lane=job;
  }
  const party=job.step==null?job.ids.map(id=>g.byId.get(id)):assigned(g,job,committed);
  const f=sites.get(job.id),owners=g.planningOwners(s.id);
  const next=job.path.find(i=>!g.allied(s.id,owners?owners[i]:g.tiles[i].owner));
  if(emergency||!party.length||g.time>job.until||f?.ownerTeam!==s.id||
      !f.cut&&f.cutAt==null||next==null){
    g.aiIssue(party,s.home,'move','muster');
    plan.lane=null;plan.nextLane=g.time+3;return;
  }
  if(job.step!==next||g.time>job.retry){
    const tile=g.tiles[next];
    g.aiIssue(party,{x:tile.x+.5,y:tile.y+.5},'attack','forage');
    job.step=next;job.retry=g.time+10;
  }
  for(const u of party)committed.add(u.id);
}

// When a strike has broken through, spare the farms the army can inherit.
// Test only the active target, using a sight report in fog. A marching force
// far from a damaged keep is not enough evidence to abandon the raid.
function preserveEstate(g,s,plan){
  if(plan.phase==='objective'&&plan.objectiveKind==='castle')return plan.objectiveId;
  if(plan.phase!=='advance'||plan.targetCastleId==null||plan.cohort.length<4)return;
  const k=g.config.fogOfWar?g.vision.dataFor(s.id).buildings.get(plan.targetId):g.byId.get(plan.targetId);
  if(!k||k.castleId!==plan.targetCastleId||k.hp<=0||!g.isVisibleTo(s.id,k))return;
  if(k.hp/k.maxHp>(expert(g)?.7:advanced(g)?.5:.25))return;
  const force=[];
  for(const id of plan.cohort){
    const u=g.byId.get(id);
    if(u?.hp>0&&u.team===s.id)force.push(u);
  }
  if(g.aiFieldAdvantage(s,force,k))return k.castleId;
}

function selectRaid(g,s,plan,sites,from,size,defense,preserve){
  const hard=advanced(g),top=g.config.difficulty==='conqueror';
  const watches=hard&&!defense?g.knownBuildings(s.id).filter(b=>b.hp>0&&g.hostile(s.id,b.team)&&
    (b.type==='keep'||b.type.includes('tower'))):[];
  let best=null,score=-Infinity;
  for(const f of sites.values()){
    const own=f.ownerAlliance===s.alliance;
    if(own!==defense||f.ownerAlliance==null||f.recoveryUntil>g.time)continue;
    if(!own&&preserve!=null&&preserve===f.castleId)continue;
    if(own?!f.contested:f.contested||plan.lastForage===f.id&&plan.retryFarmAt>g.time)continue;
    const p=center(f),d=Math.sqrt(dist(p,from));
    if(!own&&d>(top?135:expert(g)?95:hard?72:g.config.difficulty==='relaxed'?25:36))continue;
    // A successful raid destroys all levels and local improvements. Losing
    // a built-up estate is now more costly than losing an untouched hamlet.
    let value=(f.village?14:4)+f.value*(hard?1.8:1.2)-d;
    if(own)value+=f.capture*12;
    if(hard&&!own){
      if(plan.phase==='advance'&&plan.targetTeam===f.ownerTeam)value+=30;
      if(f.palisade)value-=6;
      if(f.watch)value-=12;
      if(f.cut||f.excess)value-=9;
      for(const b of watches)if(dist(b,p)<81)value-=b.remembered?9:18;
      if(top){
        // Draw defenders off the main axis. Never raid an estate whose
        // owner or value has yet to be observed.
        if(plan.secondary&&plan.phase!=='advance')value+=f.village?10:0;
        if(!f.watch&&!f.palisade)value+=10;
        value-=Math.min(18,(g.time-f.at)*.5);
      }
    }
    if(value<=score)continue;
    let enemies=0,threat;
    g.hash.visit(p.x,p.y,8,u=>{
      if(u.hp<=0||!g.hostile(s.id,u.team)||dist(p,u)>64||!g.isVisibleTo(s.id,u))return;
      enemies+=u.type==='dragon'||u.type==='giant'?6:1;
      if(!threat||dist(p,u)<dist(p,threat))threat=u;
    },s.id);
    if(hard&&enemies>size*(own?1.3:.7))continue;
    value-=enemies*(own?1:4);
    if(value>score){
      const point=own&&threat?{x:threat.x,y:threat.y}:p;
      best={id:f.id,defense,x:point.x,y:point.y,hold:settlementTier(f).raid+(f.palisade?6:0)};score=value;
    }
  }
  return best;
}

// A local alarm can still be answered when the raiders are across the map.
// The reserve at the threatened castle remains available to defend the keep.
function answerAlarm(g,s,plan,army,committed,sites,emergency,size){
  const job=plan.relief;
  if(job){
    const party=assigned(g,job,committed),f=sites.get(job.id);
    if(emergency||!party.length||!f?.contested||f.ownerAlliance!==s.alliance||g.time>=job.until){
      g.aiIssue(party,s.home,'move','muster');
      plan.relief=null;
    }
    return;
  }
  if(emergency||army.length<30||g.time<(plan.reliefAt||0))return;
  plan.reliefAt=g.time+3;
  const goal=selectRaid(g,s,plan,sites,s.home,size,true);
  if(!goal)return;
  const party=chooseTroops(g,army,committed,goal,size,true).filter(u=>dist(u,goal)<32**2);
  if(party.length<3)return;
  g.aiIssue(party,goal,'attack','forage');
  for(const u of party)committed.add(u.id);
  plan.relief={...goal,ids:party.map(u=>u.id),until:g.time+35};
}

// Independent parties cannot divert a standing guard, the assault column
// or a capture party. At most one route search per new farm assignment.
export function sendForagers(g,s,plan,army,committed,garrison,emergency){
  if(!g.farms?.length)return;
  const sites=survey(g,s).sites,hard=advanced(g);
  for(const u of garrison)committed.add(u.id);
  const mission=plan.foraging;
  const preserve=mission&&!emergency?preserveEstate(g,s,plan):null;
  if(mission){
    const troops=assigned(g,mission,committed),f=sites.get(mission.id);
    // An expired report tells us nothing about a hidden change of hands.
    const done=f&&(f.recoveryUntil>g.time||f.ownerAlliance==null||f.ownerAlliance===s.alliance||
      preserve!=null&&preserve===f.castleId);
    const repelled=!done&&raidOvermatched(g,s,troops,mission,mission);
    if(emergency||done||repelled||troops.length<2||g.time>=mission.until){
      plan.lastForage=mission.id;plan.retryFarmAt=g.time+22;
      const next=!emergency&&done&&hard&&troops.length>=4&&
        mission.stops<(expert(g)?2:1)&&selectRaid(g,s,plan,sites,mission,troops.length,false,preserve);
      const route=next&&dist(mission,next)<26**2&&raidApproach(g,s,troops[0],next,g.unitClass(troops[0]));
      if(route){
        Object.assign(mission,next,{stops:mission.stops+1,until:g.time+58+next.hold,retry:g.time+6});
        dispatchRaid(g,troops,next,'forage',mission,route);
      }else{
        g.aiIssue(troops,s.home,'move','muster');
        plan.foraging=null;plan.nextForage=g.time+(hard?6:15);
      }
    }else if(mission.stage==='flank'){
      advanceRaid(g,troops,mission,'forage',mission);
    }else if(g.time>mission.retry){
      const strays=troops.filter(u=>!u.target&&dist(u,mission)>6&&['idle','hold'].includes(u.order?.mode));
      if(strays.length)g.aiIssue(strays,mission,'attack','forage');
      mission.retry=g.time+5;
    }
  }
  // Preserve the force needed to launch the next planned assault.
  const top=g.config.difficulty==='conqueror';
  const size=Math.min(top?14:expert(g)?12:hard?10:7,Math.floor(army.length*(hard?.13:.1)));
  answerAlarm(g,s,plan,army,committed,sites,emergency,size);
  connectFields(g,s,plan,army,committed,sites,emergency||!!plan.relief);
  if(mission||emergency||plan.relief||army.length<45||g.time<(plan.rebuildUntil||0))return;
  if(g.time<(plan.nextForage??g.aiRules.firstAssault))return;
  const ready=army.reduce((n,u)=>n+(!committed.has(u.id)&&!u.target&&dist(u,s.home)<225?1:0),0);
  const deployed=plan.phase==='advance'||top&&plan.phase==='objective';
  if(!deployed&&ready-size<Math.max(plan.min||0,g.aiRules.minArmy*.55))return;
  plan.nextForage=g.time+(top?3:hard?6:14);
  const goal=selectRaid(g,s,plan,sites,s.home,size,false,preserveEstate(g,s,plan));
  if(!goal)return;
  const party=chooseTroops(g,army,committed,goal,size,true);
  if(party.length<3)return;
  const from=party[0],kind=g.unitClass(from);
  const direct=terrainSurvey(g).route(from,goal,kind,{maxVisited:top?8500:3600});
  if(!direct.reachable)return;
  const route=raidApproach(g,s,from,goal,kind,direct);
  for(const u of party)committed.add(u.id);
  plan.foraging={...goal,ids:party.map(u=>u.id),stops:0,until:g.time+23+goal.hold+route.cost*2,retry:g.time+5};
  dispatchRaid(g,party,goal,'forage',plan.foraging,route);
}
