import {forestDepth} from './lands.js';
import {campaignRoute,observedStrength,terrainSurvey} from './rival-intelligence.js';

const square=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;

// The same units, vision and movement rules apply to all five commanders.
// Higher levels assign more scouts and consider more alternatives per raid.
const recon={
  relaxed:  {extra:-1,revisit:0, sides:0},
  standard: {extra: 0,revisit:0, sides:0},
  veteran:  {extra: 1,revisit:24,sides:1},
  warlord:  {extra: 2,revisit:16,sides:1},
  conqueror:{extra: 3,revisit:10,sides:2}
};
export function scoutingRules(g){return recon[g.config.difficulty]||recon.standard;}

// Public landmarks and last reports are leads. Never look up a hostile
// team's home, rally point, actual army or the live owner of a hidden site.
export function scoutLeads(g,s,plan,sites,index){
  const {revisit}=scoutingRules(g);
  if(!revisit)return [];
  const probes=[];
  // A sighted enemy holding gives a direction for a follow-up sweep.
  // Trace the far edge of the district from two angles. A hidden owner
  // changing hands must not update or redirect the probes.
  if(g.config.difficulty==='conqueror'&&index%2===0){
    const explore=g.vision.exploredFor(s.id);
    const follow=(p,interest)=>{
      const dx=p.x-s.home.x,dy=p.y-s.home.y,d=Math.hypot(dx,dy);
      if(d<10)return;
      for(const side of [-1,1]){
        const x=Math.max(2.5,Math.min(g.W-2.5,p.x+(dx*10-side*dy*8)/d));
        const y=Math.max(2.5,Math.min(g.H-2.5,p.y+(dy*10+side*dx*8)/d));
        if(!explore[Math.floor(y)*g.W+Math.floor(x)])probes.push({x,y,interest,inspect:true});
      }
    };
    for(const f of sites.values())if(f.ownerAlliance!=null&&f.ownerAlliance!==s.alliance&&g.time-f.at<28){
      follow(f.village?{x:f.cx,y:f.cy}:f,57);
    }
    for(const b of g.knownBuildings(s.id))if(b.type==='tower'&&g.hostile(s.id,b.team)&&(!b.remembered||g.time-b.lastSeen<28))follow(b,69);
  }
  const report=g.aiCampaignAssessment(s,plan);
  for(const t of report.scoutTargets){
    if(t.confidence===1)continue;
    probes.push({x:t.x,y:t.y,interest:63+Math.min(25,t.priority*.3),inspect:true});
  }
  for(const f of g.farms){
    if(f.village&&g.farms[f.id-1]?.village===f.village)continue;
    const old=sites.get(f.id);
    if(old&&(old.ownerAlliance===s.alliance||g.time-old.at<revisit))continue;
    const enemy=old?.ownerAlliance!=null;
    if(!f.village&&!enemy)continue;
    const value=enemy?58+Math.min(23,old.value):old?10:34;
    probes.push({x:f.village?f.cx:f.x,y:f.village?f.cy:f.y,interest:value,inspect:true});
  }
  // One long reconnaissance sweep visits the far side of open maps.
  // The other scouts spread through the nearer districts and crossings.
  if(g.aiRules.fronts>1&&index===1){
    for(const x of [8.5,g.W-8.5])for(const y of [8.5,g.H-8.5]){
      const distance=Math.sqrt(square({x,y},s.home));
      if(distance>g.W*.55)probes.push({x,y,interest:54+distance*.5,inspect:true,deep:true});
    }
  }
  return probes;
}

// Watch the site from its near side. The sight penalty applies to the
// observed tile, so an open tower can be surveyed from inside a treeline.
export function scoutVantage(g,unit,p){
  if(!p.inspect)return p;
  const nav=terrainSurvey(g),goal=nav.point(nav.index(p));
  const canopy=forestDepth(g,g.tileAt(goal.x,goal.y));
  const reach=Math.max(2,g.vision.sightRadius(unit)*(canopy===2?.35:canopy?.6:1));
  const angle=Math.atan2(unit.y-goal.y,unit.x-goal.x);
  let best=null,score=Infinity;
  for(const turn of [0,-.55,.55,-1.1,1.1]){
    const a=angle+turn,d=reach-.85;
    const spot={x:goal.x+Math.cos(a)*d,y:goal.y+Math.sin(a)*d};
    if(!nav.isOpen(spot.x,spot.y)||nav.regions[nav.index(spot)]!==nav.regions[nav.index(unit)])continue;
    const cost=Math.sqrt(square(unit,spot))-forestDepth(g,g.tileAt(spot.x,spot.y))*1.8;
    if(cost<score){best=spot;score=cost;}
  }
  return best||p;
}

// Avoid looking up every enemy at every waypoint. Aggregate only observed
// contacts in four-tile cells once per sortie. Old reports lose weight.
function sentries(g,s){
  const cells=new Map(),stride=Math.ceil(g.W/4);
  function mark(p,power){
    const i=Math.floor(p.y/4)*stride+Math.floor(p.x/4);
    const v=cells.get(i)||{x:0,y:0,weight:0};
    v.x+=p.x*power;v.y+=p.y*power;v.weight+=power;cells.set(i,v);
  }
  const visible=g.config.fogOfWar?g.vision.campaignUnits(s.id):g.knownUnits(s.id);
  for(const u of visible){
    if(!g.hostile(s.id,u.team)||u.hp<=0)continue;
    const age=u.remembered?g.time-u.lastSeen:0;
    if(age<18)mark(u,(1-age/18)*(g.unitClass(u)==='archer'?1.4:1));
  }
  for(const b of g.knownBuildings(s.id)){
    if(!g.hostile(s.id,b.team)||b.hp<=0)continue;
    const weight=b.type==='keep'?14:b.type.includes('tower')?9:b.fort?2:0;
    if(weight)mark(b,weight*(b.remembered?.7:1));
  }
  for(const cell of cells.values()){
    cell.x/=cell.weight;cell.y/=cell.weight;
  }
  return p=>{
    let risk=0;
    const x=Math.floor(p.x/4),y=Math.floor(p.y/4);
    for(let row=Math.max(0,y-2);row<=y+2;row++)for(let col=Math.max(0,x-2);col<=Math.min(stride-1,x+2);col++){
      const q=cells.get(row*stride+col);
      if(q)risk+=Math.max(0,1-square(p,q)/64)*q.weight;
    }
    return Math.min(12,risk);
  };
}

// Clearing a frontier watch opens a lane for the next assault. Only rate
// isolated posts, using one bounded shortlist and the existing home field.
export function isolatedWatch(g,s,plan,power){
  if(power<10)return null;
  const enemy=g.knownBuildings(s.id).filter(b=>b.hp>0&&g.hostile(s.id,b.team)&&
    (b.type==='keep'||b.type.includes('tower')));
  const candidates=enemy.filter(b=>b.type==='tower'&&(!b.remembered||g.time-b.lastSeen<=15)&&
    !(plan.avoidPost?.id===b.id&&plan.avoidPost.until>g.time)&&
    !enemy.some(k=>k!==b&&g.allied(k.team,b.team)&&square(k,b)<(k.type==='keep'?13:9)**2))
    .sort((a,b)=>square(a,s.home)-square(b,s.home)||a.id-b.id).slice(0,4);
  if(!candidates.length)return null;
  const seen=g.config.fogOfWar?g.vision.campaignUnits(s.id):g.knownUnits(s.id);
  let best=null,value=-Infinity;
  for(const b of candidates){
    let opposition=6*b.hp/b.maxHp+3*(b.level||1)+(b.remembered?3:0);
    for(const u of seen){
      if(!g.hostile(s.id,u.team)||u.hp<=0||u.remembered&&g.time-u.lastSeen>16)continue;
      const d=square(u,b);
      if(d<12**2)opposition+=observedStrength(g,u)*(d<8**2?1:.45);
      if(opposition>power)break;
    }
    if(opposition>power)continue;
    const route=campaignRoute(g,s.home,b,'cavalry');
    if(!route.reachable||route.cost>100)continue;
    const support=b.team===plan.targetTeam&&plan.phase==='advance';
    const score=(support?16:0)-route.cost*.3-opposition;
    if(score>value){value=score;best={target:b,route};}
  }
  return best;
}

// Compare the real paths, including any bridge or pass the terrain forces
// on both flanks. No more than four bends, each with two bounded searches.
export function raidApproach(g,s,from,target,kind='cavalry',direct=null){
  const nav=terrainSurvey(g),{sides}=scoutingRules(g);
  const dx=target.x-from.x,dy=target.y-from.y,d=Math.hypot(dx,dy);
  const route=(a,b)=>nav.route(a,b,kind,{maxVisited:3600});
  direct??=route(from,target);
  if(!direct?.reachable)return null;
  let best={cost:direct.cost,waypoint:null,flankTimeout:0};
  if(!sides||d<12)return best;
  const danger=sentries(g,s),hide=g.config.fogOfWar&&g.aiRules.fronts>1;
  function penalty(path){
    let risk=0;
    for(let i=1;i<path.points.length;i+=2){
      const p=path.points[i];
      if(square(p,target)<16)continue;
      const t=g.tileAt(p.x,p.y),cover=hide?forestDepth(g,t):0;
      const exposure=danger(p);
      risk+=exposure*(cover===2?.5:cover?.72:1)*(t.feature==='bridge'||t.feature==='ford'||t.feature==='pass'?1.6:1)-cover*.34;
    }
    return risk;
  }
  let score=direct.cost+penalty(direct);
  if(!hide&&score<=direct.cost)return best;
  for(let width=1;width<=sides;width++)for(const sign of [-1,1]){
    const side=sign*Math.min(width===1?13:22,d*(width===1?.22:.36))/d;
    const step=width===1?.6:.48;
    const p=nav.nearestPassable({x:from.x+dx*step-dy*side,y:from.y+dy*step+dx*side});
    if(!p||square(p,from)<25||square(p,target)<25)continue;
    const first=route(from,p);
    if(!first.reachable||first.cost>direct.cost*1.2)continue;
    const last=route(p,target),cost=first.cost+last.cost;
    if(!last.reachable||cost>direct.cost*1.45+3)continue;
    const value=cost+penalty(first)+penalty(last)+1;
    if(value<score){score=value;best={cost,waypoint:p,flankTimeout:10+first.cost*1.65};}
  }
  return best;
}

export function dispatchRaid(g,force,target,task,mission,approach){
  const via=approach?.waypoint;
  Object.assign(mission,{waypoint:via||null,stage:via?'flank':'strike',stageAt:g.time,
    flankTimeout:approach?.flankTimeout||0,checkAt:g.time+1});
  const movement=via&&scoutingRules(g).sides?'move':'attack';
  g.aiIssue(force,via||target,movement,task,task==='forage'?{}:{aiTarget:target.id});
}

export function advanceRaid(g,force,target,task,mission){
  if(!force.length)return;
  if(mission.stage==='flank'){
    const near=force.filter(u=>square(u,mission.waypoint)<25).length;
    if(near<force.length*.5&&g.time-mission.stageAt<mission.flankTimeout)return;
    g.aiIssue(force,target,'attack',task,task==='forage'?{}:{aiTarget:target.id});
    mission.stage='strike';mission.stageAt=g.time;
  }
  // The vanguard screens the backs of the riders striking the building.
  // A target lost to the fog is handled by normal combat acquisition.
  if(task==='forage'||!g.aiRules||g.aiRules.fronts<2||target.remembered||!g.isVisibleTo(force[0].team,target))return;
  for(let i=0;i<force.length;i++){
    const u=force[i];
    if(i%3&&u.order?.mode==='attack'&&square(u,target)<9**2)u.order.targetId=target.id;
  }
}

// Revisit the estimate at most every few seconds. Count visible responders
// near the company OR at its objective once, even as the two circles meet.
export function raidOvermatched(g,s,force,target,mission){
  if(!force.length||!scoutingRules(g).sides||g.time<(mission.checkAt||0))return false;
  mission.checkAt=g.time+(g.aiRules.fronts>1?1.8:3.5);
  let x=0,y=0,power=0,opposition=0;
  for(const u of force){x+=u.x;y+=u.y;power+=observedStrength(g,u);}
  const center={x:x/force.length,y:y/force.length};
  for(const point of [center,target])g.hash.visit(point.x,point.y,8,u=>{
    if(u.hp<=0||!g.hostile(s.id,u.team)||square(u,point)>64||
       point===target&&square(u,center)<=64||!g.isVisibleTo(s.id,u))return;
    opposition+=observedStrength(g,u);
  },s.id);
  return opposition>Math.max(3,power*(g.aiRules.fronts>1?1.15:1.5));
}
