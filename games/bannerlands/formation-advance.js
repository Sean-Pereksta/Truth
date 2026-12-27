// Cohorts share a destination, front and pace. Individual soldiers retain their
// slot and may strike nearby enemies, but never choose where the cohort turns.
import {accessibleSlot,formationCenter,formationNavigation,formationObstacles,assignFormationSlots,formationPreview,formationRole,sortFormationTroops,marchSlot,marchSpacing,releaseFormationSlots,fillFormationGaps,updatePlacedFormations} from './formation-placement.js';
import {BATTLE_FORMS} from './company-geometry.js';
import {trebuchetOrderLocked} from './regiments.js';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function enemyForces(g,team,front){
  const buckets=new Map(),cellSize=front?2:4;
  let candidates;
  if(front){
    candidates=[];
    const reach=front.halfDepth+18,fx=Math.cos(front.angle),fy=Math.sin(front.angle);
    g.hash.visit(front.x,front.y,reach,u=>{
      const dx=u.x-front.x,dy=u.y-front.y,d2=dx*dx+dy*dy,along=dx*fx+dy*fy;
      if(along<=0||along*along<.75*d2||d2>reach*reach||!g.hostile(team,u.team)||!g.isVisibleTo(team,u))return;
      candidates.push(u);
    },team);
  }else candidates=g.knownUnits(team);
  for(const u of candidates){
    if(u.hp<=0||!g.hostile(team,u.team)||!g.teams[u.team]?.alive)continue;
    const x=Math.floor(u.x/cellSize),y=Math.floor(u.y/cellSize),key=`${u.team}:${x}:${y}`;
    if(!buckets.has(key))buckets.set(key,{team:u.team,x,y,units:[]});
    buckets.get(key).units.push(u);
  }
  const forces=[],seen=new Set();
  for(const [key,bucket]of buckets){
    if(seen.has(key))continue;
    const queue=[bucket],units=[];seen.add(key);
    for(let i=0;i<queue.length;i++){
      const cell=queue[i];units.push(...cell.units);
      for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
        const nextKey=`${cell.team}:${cell.x+dx}:${cell.y+dy}`,next=buckets.get(nextKey);
        if(next&&!seen.has(nextKey)){seen.add(nextKey);queue.push(next);}
      }
    }
    const center=units.reduce((p,u)=>({x:p.x+u.x/units.length,y:p.y+u.y/units.length}),{x:0,y:0});
    forces.push({...center,units,count:units.length,key:Math.min(...units.map(u=>u.id))});
  }
  if(front)return forces.filter(f=>f.count>1||front.members.length===1);
  // Structures become the objective once no visible enemy troops remain.
  if(!forces.length)for(const b of g.knownBuildings(team))if(b.hp>0&&g.hostile(team,b.team))forces.push({...b,units:[b],count:1,key:b.id});
  return forces;
}

function chooseForce(cohort,forces){
  if(!forces.length)return null;
  const largest=Math.max(...forces.map(f=>f.count)),minimum=Math.min(3,largest);
  const eligible=forces.filter(f=>f.count>=minimum).sort((a,b)=>distance(cohort,a)-distance(cohort,b)||a.key-b.key);
  const previous=eligible.find(f=>f.units.some(u=>u.id===cohort.enemyId));
  return previous&&distance(cohort,previous)<=distance(cohort,eligible[0])*1.2+1?previous:eligible[0];
}

function approachPoint(c,members,live,center){
  if(members.length===c.count)return center;
  let left=Infinity,right=-Infinity,front=Infinity,rear=-Infinity,nearestSlot=null,nearestSlotSquared=Infinity;
  for(const {order} of members){
    left=Math.min(left,order.marchSide);right=Math.max(right,order.marchSide);
    front=Math.min(front,order.marchBack);rear=Math.max(rear,order.marchBack);
    const squared=order.marchSide**2+order.marchBack**2;
    if(squared<nearestSlotSquared){nearestSlot=order;nearestSlotSquared=squared;}
  }
  // Aim the surviving wing rather than its empty center at an enemy. The
  // logical anchor and all slot offsets remain continuous during the approach.
  let side=clamp(0,left,right),back=clamp(0,front,rear);
  // If both outside files survive, their bounds can still enclose a large
  // empty center. Follow the nearest occupied file across that gap.
  if(!side&&!back&&nearestSlotSquared>.8**2){side=nearestSlot.marchSide;back=nearestSlot.marchBack;}
  if(!side&&!back)return center;
  const fx=Math.cos(c.angle),fy=Math.sin(c.angle);
  const offsetX=-fy*side-fx*back,offsetY=fx*side-fy*back;
  const occupied={x:c.x+offsetX,y:c.y+offsetY};
  let enemy=null,nearest=Infinity;
  for(const u of live){
    const d=distance(occupied,u);
    if(d<nearest){nearest=d;enemy=u;}
  }
  return {x:enemy.x-offsetX,y:enemy.y-offsetY,enemy};
}

function fitPassage(g,c,members){
  if((c.passageAt||0)>g.time)return;
  c.passageAt=g.time+.3;
  const fx=Math.cos(c.angle),fy=Math.sin(c.angle),half=c.halfWidth;
  const nav=formationNavigation(g,c.team);
  // Look at the intended footprint. Feeding the compressed depth back into
  // this test could keep a wall behind 250 troops in range for 50+ tiles.
  const depth=c.halfDepth;
  const normalColumns=Math.min(c.columns,c.count);
  let columns=normalColumns;
  // Look ahead before the first rank reaches a choke, and retain the narrow
  // column until the rear clears it. Soldiers then regain their original slots.
  for(let along=-depth-.4;along<=depth+4;along+=.75){
    const point={x:c.x+fx*along,y:c.y+fy*along};
    if(!nav.isClearPoint(point.x,point.y,.19))continue;
    let left=0,right=0;
    for(let side=.215;side<=half+.22;side+=.215){if(!nav.isClearPoint(point.x-fy*side,point.y+fx*side,.19))break;left=side;}
    for(let side=.215;side<=half+.22;side+=.215){if(!nav.isClearPoint(point.x+fy*side,point.y-fx*side,.19))break;right=side;}
    columns=Math.min(columns,Math.max(1,Math.floor((left+right)/.43)+1));
  }
  // Let local routing funnel troops through a gate. Recasting an entire
  // army as one long file sends the rear ranks backwards through the town.
  const maxRows=Math.ceil(c.count/normalColumns)+6;
  columns=Math.max(columns,Math.ceil(c.count/maxRows));
  const rows=Math.ceil(c.count/columns);
  c.passageColumns=columns;
  c.crossing=columns<normalColumns;
  for(const u of members){const o=u.order,i=o.advanceIndex;
    const width=Math.min(columns,c.count-Math.floor(i/columns)*columns);
    o.marchSide=c.crossing?(i%columns-(width-1)/2)*.43:o.slotSide;
    o.marchBack=c.crossing?(Math.floor(i/columns)-(rows-1)/2)*.43:o.slotBack;
  }
}

function advancePace(g,members,defs,c){
  if(c?.paceAt>g.time&&c.paceCount===members.length)return c.pace;
  // Directed orders only need the slowest file, recalculated whenever
  // they move. Reserve the speed array for percentile-based drills.
  if(!c){
    let slowest=Infinity;
    for(const u of members)slowest=Math.min(slowest,defs[u.type].speed*g.movementMultiplier(u)*g.specialistSpeed(u));
    return slowest*.7;
  }
  const speeds=members.map(u=>defs[u.type].speed*g.movementMultiplier(u)*g.specialistSpeed(u));
  // An isolated snared soldier or a single siege engine can catch up to
  // the main body. A predominantly slow formation still marches together.
  speeds.sort((a,b)=>a-b);
  c.paceCount=members.length;c.paceAt=g.time+.25;
  return c.pace=speeds[Math.floor(members.length*.12)]*.7;
}

function waitForRanks(g,c,members){
  if(!c.formingUntil)return false;
  let nearby=0,furthest=0;
  for(const u of members){const error=distance(u,u.order);if(error<.5)nearby++;furthest=Math.max(furthest,error);}
  if(g.time>=c.formingUntil||nearby>=Math.ceil(members.length*.8)&&furthest<1)c.formingUntil=0;
  return !!c.formingUntil;
}

function marchToward(g,c,aim,pace,dt){
  const nav=formationNavigation(g,c.team);
  const clear=c.destination&&nav.openRectangle(Math.min(c.x,aim.x)-c.radius,Math.min(c.y,aim.y)-c.radius,Math.max(c.x,aim.x)+c.radius,Math.max(c.y,aim.y)+c.radius);
  const waypoint=clear?aim:nav.steer(c,aim,'infantry'),dx=waypoint.x-c.x,dy=waypoint.y-c.y,len=Math.hypot(dx,dy);
  if(waypoint.blocked||len<=.01)return {speed:0,status:'Blocked'};
  if(c.forward){
    // A detour at a crossing also costs speed. Retain the commanded
    // heading so a path around a rock cannot permanently redirect the army.
    const turn=Math.acos(clamp((Math.cos(c.angle)*dx+Math.sin(c.angle)*dy)/len,-1,1));
    pace*=turnPace(turn);
    c.speed=Math.min((c.speed||0)+dt*pace*3,pace);
    pace=c.speed;
  }
  const tile=g.tileAt(c.x,c.y),step=Math.min(len,pace*dt/(tile?.terrain==='forest'?1.4:tile?.terrain==='hill'?1.2:1));
  c.x+=dx/len*step;c.y+=dy/len*step;
  return {speed:dt?step/dt:0,status:c.crossing||['bridge','ford','pass'].includes(tile?.feature)?'Crossing':'Advancing'};
}

function frontMeleeContact(g,c,members,defs){
  // Only melee troops in the first occupied melee rank can stop the march.
  // Crossing columns have their own temporary ranks until the rear clears.
  const melee=members.filter(u=>!g.isRanged(u)&&g.unitClass(u)!=='siege');
  const rank=u=>c.crossing?Math.floor(u.order.advanceIndex/c.passageColumns):c.slots[u.order.advanceIndex].rank;
  const front=Math.min(...melee.map(rank)),fx=Math.cos(c.angle),fy=Math.sin(c.angle);
  for(const u of melee){
    if(rank(u)!==front||distance(u,u.order)>.6)continue;
    const range=g.unitRange(u)+.07;
    let contact=false;
    g.hash.visit(u.x,u.y,range,enemy=>{
      if(contact||enemy.hp<=0||!g.hostile(c.team,enemy.team)||!g.teams[enemy.team]?.alive)return;
      const dx=enemy.x-u.x,dy=enemy.y-u.y,along=dx*fx+dy*fy,lateral=-dx*fy+dy*fx;
      if(along<=Math.abs(lateral)*.4||dx*dx+dy*dy>range*range||!g.isVisibleTo(c.team,enemy))return;
      if((defs[u.type].lanceChampion||u.type==='beacon_engineer')&&!g.combatTerrain.canShoot(u,enemy))return;
      contact=formationNavigation(g,c.team).clearSegment(u,enemy,.05);
    },c.team);
    if(contact)return true;
  }
  return false;
}

function updateDirectedAdvance(g,c,members,defs,dt){
  // The new Advance command pauses for a fight and resumes when clear.
  // Legacy/manual advances keep their original halt-on-contact behavior.
  if(c.drill&&c.stopped==='Engaged'&&!frontMeleeContact(g,c,members,defs))c.stopped=null;
  if(c.stopped)return {speed:0,status:c.stopped};
  const pace=advancePace(g,members,defs),radius=Math.max(.6,c.halfWidth,c.halfDepth);
  const delta=Math.atan2(Math.sin(c.marchAngle-c.angle),Math.cos(c.marchAngle-c.angle));
  const turn=clamp(pace/radius,.4,.65)*dt*(c.drill==='pike'?.72:1);
  if(Math.abs(delta)>.002){
    c.angle+=clamp(delta,-turn,turn);
    c.formingUntil=g.time+1.2;
    return {speed:0,status:'Turning'};
  }
  c.angle=c.marchAngle;
  if(dt&&frontMeleeContact(g,c,members,defs))c.stopped='Engaged';
  else if(distance(c,c.destination)<=.01)c.stopped='Holding';
  if(c.stopped)return {speed:0,status:c.stopped};
  if(waitForRanks(g,c,members))return {speed:0,status:'Forming'};
  if(c.drill&&c.discipline==='tight'&&!c.crossing){
    const lagging=members.filter(u=>distance(u,u.order)>1.5).length;
    if(lagging>members.length*.25&&(c.pauseUntil||0)+3<g.time)c.pauseUntil=g.time+1;
    if(c.pauseUntil>g.time)return {speed:0,status:'Forming'};
  }
  return marchToward(g,c,c.destination,pace,dt);
}

export function startFormationAdvance(g,ids,formation,defs,options={},point){
  const troops=[...new Set(ids||[])].map(id=>g.byId.get(id)).filter(u=>u?.hp>0&&defs[u.type]&&g.teams[u.team]?.alive&&!trebuchetOrderLocked(u));
  if(!troops.length)return {ok:false,message:'Select soldiers first.',count:0};
  const unreachable={ok:false,message:'Choose reachable ground for the advance.',count:0};
  const nav=formationNavigation(g,troops[0].team);
  let destination;
  if(point!==undefined){
    if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||point.x<0||point.y<0||point.x>=g.W||point.y>=g.H)return unreachable;
    destination=nav.nearestPassable(g.bound({...point}));
    if(!destination)return unreachable;
    if(!nav.isClearPoint(destination.x,destination.y,.2))destination=nav.point(nav.index(destination));
  }
  const teams=new Map();for(const u of troops){if(!teams.has(u.team))teams.set(u.team,[]);teams.get(u.team).push(u);}
  const groups=[...teams].map(([team,members])=>{
    const average=members.reduce((p,u)=>({x:p.x+u.x/members.length,y:p.y+u.y/members.length}),{x:0,y:0}),center=formationCenter(g,members);
    return {team,members,average,center};
  });
  const regions=nav.regions;
  if(destination&&groups.some(({center})=>regions[nav.index(center)]!==regions[nav.index(destination)]))return unreachable;
  g.formationAdvances??=new Map();
  for(const {team,members,average,center} of groups){
    const id=g.nextFormationAdvanceId=(g.nextFormationAdvanceId||0)+1;
    // Preserve an existing ordered front; regrouping must not snap every soldier
    // through a new heading merely because W was pressed.
    const fx=members.reduce((n,u)=>n+(u.order?.facingX??u.facingX??1),0),fy=members.reduce((n,u)=>n+(u.order?.facingY??u.facingY??0),0);
    const angle=Math.hypot(fx,fy)>.01?Math.atan2(fy,fx):0;
    const useSettings=Object.keys(options).length>0||BATTLE_FORMS.includes(formation)||formation==='dense',previous=members.every(u=>u.order?.placementId===members[0].order?.placementId&&Number.isFinite(u.order?.slotIndex));
    const cohort={...center,id,team,angle,radius:.2,members:members.map(u=>u.id),seekAt:0,target:null,count:members.length,columns:Math.max(3,Math.ceil(Math.sqrt(members.length)*1.45)),lockFacing:options.lockFacing===true};
    if(options.drill){
      cohort.drill=options.drill;
      cohort.discipline=options.discipline;
    }
    if(destination){
      cohort.destination=destination;
      cohort.rival=options.rival===true;
      cohort.marchAngle=distance(average,point)>.01?Math.atan2(point.y-average.y,point.x-average.x):angle;
    }
    if(cohort.drill&&cohort.lockFacing)cohort.marchAngle=options.angle;
    let placed=previous&&!options.drill?g.placedFormations?.get(members[0].order.placementId):null;
    if(!destination&&BATTLE_FORMS.includes(formation)&&placed?.preset!==formation)placed=null;
    sortFormationTroops(g,members,defs,{...options,preset:formation},!!placed);
    const assigned=useSettings&&!placed?formationPreview(g,members,{...options,...center,angle,preset:formation},defs):null;
    const layout=placed||assigned;
    if(layout){cohort.columns=layout.columns;cohort.ranks=layout.ranks;cohort.width=layout.width;cohort.preset=layout.preset;}
    cohort.forward=!destination&&BATTLE_FORMS.includes(layout?.preset||formation);
    if(cohort.forward){
      cohort.drill=layout?.preset||formation;
      cohort.checkBearingUntil=g.time+2.5;
      // Preserve the intended anchor when Advance follows a facing tap,
      // even if the soldiers have not reached their new files yet.
      if(placed?.faceInPlace&&placed.slots.length===members.length){
        cohort.x=placed.x;cohort.y=placed.y;
      }
    }
    const spacing=layout?.spacing??marchSpacing(formation,members);
    const slots=placed?members.map(u=>placed.slots[u.order.slotIndex]):assigned?.slots||members.map((_,i)=>marchSlot(i,cohort.count,cohort.columns,formation,spacing));
    const ordered=!placed&&(destination||!useSettings||cohort.forward)?assignFormationSlots(g,members,slots,center,angle,defs,formation):members;
    g.command(cohort.members,center.x,center.y,'advance',formation,{x:Math.cos(angle),y:Math.sin(angle)});
    cohort.slots=ordered.map((u,i)=>{
      const {side,back,rank}=slots[i],order=u.order;
      Object.assign(order,{advanceId:id,advanceIndex:i,lockFacing:cohort.lockFacing,slotSide:side,slotBack:back,formationPreset:layout?.preset||formation});
      if(cohort.forward){order.tactic=cohort.drill;order.forward=true;}
      return {index:i,side,back,rank,unitId:u.id,role:formationRole(g,u,defs)};
    });
    // Passage width belongs to the commanded footprint. Losing its outside
    // files must never make open ground look like a choke to the survivors.
    cohort.halfWidth=Math.max(.215,(Math.min(cohort.count,cohort.columns)-1)*.215,...cohort.slots.map(s=>Math.abs(s.side)));
    cohort.halfDepth=Math.max(.215,...cohort.slots.map(s=>Math.abs(s.back)));
    // On the initial order only, give soldiers crossing over into their new
    // files a short head start. Later losses never restart this interval.
    cohort.formingUntil=g.time+(cohort.forward?.28:1.2);
    g.formationAdvances.set(id,cohort);
  }
  updateFormationAdvances(g,0,defs);
  return {ok:true,message:destination?'Advance toward the chosen point.':'Advance together, keep formation and engage the nearest enemy force.',count:troops.length};
}

function updateSeekingAdvance(g,c,members,defs,dt,forcesByTeam){
  if(c.seekAt<=g.time){
    if(!forcesByTeam.has(c.team))forcesByTeam.set(c.team,enemyForces(g,c.team));
    c.target=chooseForce(c,forcesByTeam.get(c.team));c.enemyId=c.target?.key;c.seekAt=g.time+.45;
  }
  const live=c.target?.units.filter(u=>u.hp>0&&(u.remembered||g.isVisibleTo(c.team,u)))||[];
  if(!live.length){
    if(c.target){c.target=null;c.seekAt=0;}
    return {speed:0,status:'Seeking'};
  }
  const center=live.reduce((p,u)=>({x:p.x+u.x/live.length,y:p.y+u.y/live.length}),{x:0,y:0});
  const aim=approachPoint(c,members,live,center);
  const desired=Math.atan2(aim.y-c.y,aim.x-c.x),delta=Math.atan2(Math.sin(desired-c.angle),Math.cos(desired-c.angle));
  // A broad formation wheels more slowly so its outer ranks can keep up.
  const radius=Math.max(.6,...members.map(u=>Math.hypot(u.order.marchSide,u.order.marchBack)));
  const pace=advancePace(g,members,defs);
  if(!c.lockFacing)c.angle+=clamp(delta,-Math.min(.65,pace/radius)*dt,Math.min(.65,pace/radius)*dt);
  // Contact is judged along the approach. A locked front can travel sideways
  // or backwards; a distant enemy behind it is not already in weapon range.
  const dx=Math.cos(desired),dy=Math.sin(desired),sideProjection=Math.sin(desired-c.angle),backProjection=-Math.cos(desired-c.angle);
  const along=u=>u.order.marchSide*sideProjection+u.order.marchBack*backProjection;
  const front=Math.max(...members.map(along)),range=Math.min(...members.filter(u=>along(u)>front-.3).map(u=>g.unitRange(u)));
  const edge=Math.min(...live.map(u=>(u.x-c.x)*dx+(u.y-c.y)*dy-(u.radius||.2)));
  const forming=waitForRanks(g,c,members);
  // A casualty may move the approach to an outside file. Continue its
  // existing march through this corrective wheel. Fresh turns still form.
  const wingTurn=aim.enemy&&c.wingTurnTarget===c.enemyId&&Math.abs(delta)>=.45;
  if(!wingTurn)c.wingTurnTarget=null;
  if(!c.lockFacing&&!wingTurn&&Math.abs(delta)>=.45)return {speed:0,status:'Turning'};
  if(edge<=front+range*.85&&(!aim.enemy||members.some(u=>distance(u,aim.enemy)<=g.unitRange(u)+(defs[aim.enemy.type] ? .07 : g.buildingRadius(aim.enemy)))))return {speed:0,status:'Engaged'};
  if(forming)return {speed:0,status:'Forming'};
  // On a corrective wheel, the outside file needs speed for both rotating
  // around the anchor and following it. Leave it room to keep up.
  return marchToward(g,c,aim,aim.enemy&&!c.lockFacing&&Math.abs(delta)>.05?pace*.5:pace,dt);
}

function turnPace(angle){
  const degrees=Math.abs(angle)*180/Math.PI;
  return degrees<=5?1:degrees<=15?.95:degrees<=30?.85:degrees<=60?.7:.5;
}

function canFire(g,u,defs){
  const target=u.target;
  if(!target||target.hp<=0||!g.isVisibleTo(u.team,target)||!g.canAttackFacing(u,target))return false;
  const reach=g.unitRange(u)+(defs[target.type] ? .07 : g.buildingRadius(target));
  return distance(u,target)<=reach&&g.combatTerrain.canShoot(u,target);
}

// One scan per company every ~0.4s. No enemy in the cone means continue
// straight ahead, even if another army is visible at the rear.
function updateForwardAdvance(g,c,members,defs,dt){
  if(c.seekAt<=g.time&&dt){
    const force=chooseForce(c,enemyForces(g,c.team,c));
    c.target=force&&{x:force.x,y:force.y};
    c.enemyId=force?.key;
    c.seekAt=g.time+.36+(c.id%7)*.017;
  }
  if(frontMeleeContact(g,c,members,defs)||
     members.every(u=>g.isRanged(u)||g.unitClass(u)==='siege')&&members.some(u=>canFire(g,u,defs))){
    c.speed=0;
    return {speed:0,status:'Engaged'};
  }
  // Stop on a building or a staggered second rank only for actual contact.
  for(const u of members){
    const v=u.target;
    if(!v||v.hp<=0||g.isRanged(u)||g.unitClass(u)==='siege'||distance(u,u.order)>.65)continue;
    if(distance(u,v)<=g.unitRange(u)+(defs[v.type] ? .07 : g.buildingRadius(v))&&g.canAttackFacing(u,v)&&g.isVisibleTo(u.team,v)){
      c.speed=0;return {speed:0,status:'Engaged'};
    }
  }
  // A direction tap sets the next bearing immediately. Measure the actual
  // soldiers before stepping off so reversing never becomes a backward run.
  let alignment=0;
  if(g.time<c.checkBearingUntil){
    const fx=Math.cos(c.angle),fy=Math.sin(c.angle);
    let facing=0;
    for(const u of members)facing+=u.facingX*fx+u.facingY*fy;
    alignment=Math.acos(clamp(facing/members.length,-1,1));
    if(alignment>Math.PI/2)return {speed:0,status:'Turning'};
    if(alignment<.09)c.checkBearingUntil=0;
  }
  if(waitForRanks(g,c,members))return {speed:0,status:'Forming'};
  const pace=advancePace(g,members,defs,c);
  if(c.target&&!c.lockFacing){
    const desired=Math.atan2(c.target.y-c.y,c.target.x-c.x);
    const delta=Math.atan2(Math.sin(desired-c.angle),Math.cos(desired-c.angle));
    // Targets that cross the line during a scan cannot turn us around.
    if(Math.abs(delta)<=Math.PI/6+.015){
      const radius=Math.max(.6,Math.hypot(c.halfWidth,c.halfDepth));
      const wheel=Math.min(c.drill==='shield'?.42:c.drill==='wedge'?.9:.65,pace*.65/radius);
      c.angle+=clamp(delta,-wheel*dt,wheel*dt);
      c.turn=Math.abs(delta);
    }else c.target=null;
  }
  if(!c.target)c.turn=0;
  const fx=Math.cos(c.angle),fy=Math.sin(c.angle);
  const edge=g.bound({x:c.x+fx*.4,y:c.y+fy*.4});
  if((edge.x-c.x)*fx+(edge.y-c.y)*fy<.1)return {speed:0,status:'Holding'};
  const nav=formationNavigation(g,c.team),area=nav.regions[nav.index(c)];
  // Do not point the flow field at an isolated island or the far side of
  // an impassable bank. Approach the reachable part of the bearing instead.
  let aim=null;
  for(let step=7;step>.1;step-=.5){
    const p=g.bound({x:c.x+fx*step,y:c.y+fy*step});
    if(nav.regions[nav.index(p)]===area&&nav.isClearPoint(p.x,p.y,.2)){aim=p;break;}
  }
  if(!aim)return {speed:0,status:'Blocked'};
  return marchToward(g,c,aim,pace*turnPace(Math.max(c.turn||0,alignment)),dt);
}

export function updateFormationAdvances(g,dt,defs){
  updatePlacedFormations(g,dt,defs);
  if(!g.formationAdvances?.size)return;
  const forcesByTeam=new Map();
  for(const [id,c]of g.formationAdvances){
    const members=c.members.map(id=>g.byId.get(id)).filter(u=>u?.hp>0&&u.order?.advanceId===c.id&&u.order.mode==='advance');
    if(!members.length){g.formationAdvances.delete(id);continue;}
    if(!c.destination&&members.length<c.members.length&&(c.status==='Advancing'||c.status==='Crossing'))c.wingTurnTarget=c.enemyId;
    if(dt&&c.rival&&(distance(c,c.destination)<c.halfDepth+6||c.status==='Blocked'||c.status==='Engaged')){
      const task=members[0].order.aiTask,aiTarget=members[0].order.aiTarget;
      g.command(members.map(u=>u.id),c.destination.x,c.destination.y,'attack',c.preset);
      for(const u of members)Object.assign(u.order,{aiTask:task,aiTarget,tactic:c.preset});
      g.formationAdvances.delete(id);
      continue;
    }
    releaseFormationSlots(g,c,members);
    fitPassage(g,c,members);
    const {speed,status}=c.forward?updateForwardAdvance(g,c,members,defs,dt):c.destination?updateDirectedAdvance(g,c,members,defs,dt):updateSeekingAdvance(g,c,members,defs,dt,forcesByTeam);
    if(!c.crossing&&(status==='Advancing'||c.drill&&['Engaged','Holding'].includes(status)))fillFormationGaps(g,c,members,'advanceIndex');
    c.status=status;
    const nav=formationNavigation(g,c.team);
    if(!c.obstacleAt||c.obstacleAt<=g.time||c.navigationVersion!==nav.version){
      const reach=c.halfWidth+c.halfDepth+6;
      c.obstacles=formationObstacles(g,c.team,nav).filter(b=>Math.abs(b.x-c.x)<reach&&Math.abs(b.y-c.y)<reach);
      c.obstacleAt=g.time+.5;c.navigationVersion=nav.version;
    }
    const fx=Math.cos(c.angle),fy=Math.sin(c.angle),marchPace=Math.min(...members.map(v=>defs[v.type].speed))*.9;
    for(const u of members){
      const o=u.order,goal=g.bound({x:c.x-fy*o.marchSide-fx*o.marchBack,y:c.y+fx*o.marchSide-fy*o.marchBack});
      const safe=accessibleSlot(nav,u,goal,c.obstacles,c);
      if(o.recoverBanner)continue;
      // Ranged files may stop to aim and reload while their escort closes.
      // Rejoin immediately once the shot is lost, or the front pulls away.
      const firing=c.forward&&(g.isRanged(u)||g.unitClass(u)==='siege')&&distance(u,safe)<g.unitRange(u)&&canFire(g,u,defs);
      o.x=firing?u.x:safe.x;o.y=firing?u.y:safe.y;o.groupX=c.x;o.groupY=c.y;o.facingX=fx;o.facingY=fy;o.advanceSpeed=speed;o.advancePace=marchPace;o.advanceStatus=status;
    }
  }
}
