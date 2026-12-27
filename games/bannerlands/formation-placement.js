import {companyGeometry,compactFiles,MAX_RANKS,battleRanks,BATTLE_FORMS} from './company-geometry.js';
// Formation geometry belongs to the simulation. Nothing here selects a new
// character-facing image; the renderer continues to use its existing two views.
import {trebuchetOrderLocked} from './regiments.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const formationNavigation=(g,team)=>g.navigation.forTeam?.(team)??g.navigation;

// A terrain tile can be passable while the exact slot overlaps a wall,
// building or bank. Pick the closest clear point on the soldier's side.
// The slot offsets stay unchanged so the file reforms beyond the obstacle.
export function accessibleSlot(nav,u,goal,buildings,anchor){
  const area=nav.regions?.[nav.index(u)],radius=u.radius||.2;
  function clear(p){
    if(area>=0&&nav.regions[nav.index(p)]!==area||!nav.isClearPoint(p.x,p.y,Math.min(.44,radius)))return false;
    for(const b of buildings){
      const r=b.radius+radius;
      if(Math.abs(p.x-b.x)<r&&Math.abs(p.y-b.y)<r&&(p.x-b.x)**2+(p.y-b.y)**2<r*r)return false;
    }
    return true;
  }
  if(clear(goal))return goal;
  let best=null,score=Infinity;
  const x=Math.floor(goal.x)+.5,y=Math.floor(goal.y)+.5;
  for(let r=0;r<=2&&r*r<=score;r++){
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
      if(Math.max(Math.abs(i),Math.abs(j))!==r)continue;
      const p={x:x+i,y:y+j},d=(p.x-goal.x)**2+(p.y-goal.y)**2;
      if(d<score&&clear(p)){best=p;score=d;}
    }
  }
  if(best)return best;
  if(anchor&&clear(anchor))return anchor;
  return u;
}

// Passable gate mouths must remain available for the company to file out.
export function formationObstacles(g,team,nav){
  const visible=g.config?.fogOfWar&&g.knownBuildings?g.knownBuildings(team):g.buildings||[];
  return visible.filter(b=>b.hp>0&&(!b.fort||!nav.walkable[nav.index(b)]))
    .map(b=>({x:b.x,y:b.y,radius:g.buildingRadius?.(b)??b.radius??.6}));
}
export const FORMATION_PRESETS=Object.freeze({line:'Line',pike:'Pike Block',shield:'Shield Wall',wedge:'Wedge',loose:'Loose',dense:'Block',column:'Assault Column'});
export const FORMATION_SPACING=Object.freeze({line:.62,pike:.52,shield:.48,wedge:.64,loose:.88,dense:.48,column:.52});
export const marchColumns=(count,formation)=>formation==='column'||formation==='dense'
  ?compactFiles(count,formation):Math.max(3,Math.ceil(Math.sqrt(count)*1.45));
// Leave space for wheels, crews and the arm of the next engine when a
// battery is ordered together. An infantry escort keeps its own close files.
function batteryGap(troops,preset){
  if(!(troops?.length>1&&troops.every(u=>u.type==='siege'||u.type==='trebuchet')))return 0;
  return preset==='loose'||preset==='spread'?1.9:preset==='column'||preset==='dense'?1.16:1.5;
}
export function marchSpacing(formation,troops){
  const preset=formation==='spread'?'loose':formation;
  return batteryGap(troops,preset)||(Object.hasOwn(FORMATION_SPACING,preset)?FORMATION_SPACING[preset]:FORMATION_SPACING.line);
}
export function marchSlot(index,count,columns,formation,spacing=marchSpacing(formation)){
  const rank=Math.floor(index/columns),rows=Math.ceil(count/columns);
  if(formation==='wedge'&&count>1){
    const side=(index%columns-(columns-1)/2)*spacing;
    return {rank,side,back:Math.abs(side)*.7+rank*spacing-rows*spacing*.45};
  }
  const inRank=Math.min(columns,count-rank*columns);
  return {rank,side:(index%columns-(inRank-1)/2)*spacing,back:(rank-(rows-1)/2)*spacing};
}
export function formationSettings(count,options={},minSpacing=0){
  const preset=Object.hasOwn(FORMATION_PRESETS,options.preset)?options.preset:options.preset==='spread'?'loose':'line';
  const spacing=Math.max(minSpacing,FORMATION_SPACING[preset]),n=Math.max(1,count|0);
  const rowWidths=!Number.isFinite(options.width)&&!options.ranks&&!options.files&&!options.depth&&!options.standardAnchor&&
    (!options.drill||options.drill===preset)&&battleRanks(n,preset);
  if(rowWidths){
    const columns=Math.max(...rowWidths),ranks=rowWidths.length;
    return {preset,spacing,columns,ranks,rowWidths,width:(columns-1)*spacing,depth:(ranks-1)*spacing,lockFacing:options.lockFacing!==false};
  }
  const requestedRanks=clamp(Math.round(options.ranks||(preset==='pike'?4:2)),1,Math.min(MAX_RANKS,n));
  const automatic=!options.ranks&&(preset==='column'||preset==='dense');
  const columns=Number.isFinite(options.width)?clamp(Math.round(options.width/spacing)+1,Math.ceil(n/MAX_RANKS),n):
    automatic?compactFiles(n,preset):Math.ceil(n/requestedRanks);
  const ranks=Math.ceil(n/columns),width=(Math.min(n,columns)-1)*spacing;
  return {preset,spacing,columns,ranks,width,depth:(ranks-1)*spacing,lockFacing:options.lockFacing!==false};
}
export function formationRole(g,u,defs){
  const d=defs[u.type]||{},kind=g.unitClass(u);
  return kind==='siege'?5:kind==='archer'||d.crossbow||d.ranged?4:kind==='cavalry'?3:d.spearBrace||d.spearWeapon?0:d.shieldBearer||d.shieldType?1:2;
}
// Use the same role order for previews, first placement and a fresh advance.
// A shield front keeps cavalry on its wings. A wedge leads with the riders.
export function sortFormationTroops(g,troops,defs,options,same=false){
  const shape=options.preset;
  const priority=u=>{
    const role=formationRole(g,u,defs);
    if(!BATTLE_FORMS.includes(shape))return role;
    if(shape==='wedge'&&role===3)return -1;
    if(role===1){
      if(defs[u.type].shieldType==='heavy')return -.5;
      return shape==='shield'||defs[u.type].hp>=190?0:1.5;
    }
    if(role===2&&defs[u.type].hp>=190)return shape==='shield'?1.5:.5;
    return role===0?1:role;
  };
  troops.sort((a,b)=>same?a.order.slotIndex-b.order.slotIndex:priority(a)-priority(b)||a.id-b.id);
  if(same||shape!=='shield')return;
  const rows=formationSettings(troops.length,options).rowWidths;
  if(!rows)return;
  const riders=troops.filter(u=>formationRole(g,u,defs)===3);
  if(!riders.length)return;
  const seats=[];
  for(const width of rows)for(let i=0;i<width;i++)seats.push({index:seats.length,edge:Math.min(i,width-i-1)});
  seats.sort((a,b)=>a.edge-b.edge||a.index-b.index);
  const wing=new Set(seats.slice(0,riders.length).map(s=>s.index));
  const foot=troops.filter(u=>formationRole(g,u,defs)!==3);
  let horse=0,soldier=0;
  for(let i=0;i<troops.length;i++)troops[i]=wing.has(i)?riders[horse++]:foot[soldier++];
}
// Each slot keeps its assigned role. Find a nearby soldier of that role so a
// new order does not send the whole front through neighboring occupied files.
export function assignFormationSlots(g,troops,slots,center,angle,defs,preset){
  const fx=Math.cos(angle),fy=Math.sin(angle),byRole=new Map(),roles=[];
  for(const u of troops){
    let role=formationRole(g,u,defs);
    if(BATTLE_FORMS.includes(preset)){
      if(role===2&&defs[u.type].hp>=190)role=6;
      if(role===1&&defs[u.type].shieldType==='heavy')role=7;
      if(role===1&&defs[u.type].hp>=190)role=8;
    }
    if(!byRole.has(role))byRole.set(role,[]);
    byRole.get(role).push(u);roles.push(role);
  }
  if(troops.length>=300){
    // Match depth bands within each role, then assign left to right within
    // each rank. Both sorts have deterministic ties, including piled spawns.
    const seats=new Map(),assigned=new Array(troops.length);
    for(let i=0;i<slots.length;i++){
      const role=roles[i];
      if(!seats.has(role))seats.set(role,[]);
      seats.get(role).push(i);
    }
    const bySide=(a,b)=>a.side-b.side||a.u.id-b.u.id;
    for(const [role,group] of byRole){
      const files=seats.get(role).sort((a,b)=>slots[a].rank-slots[b].rank||slots[a].side-slots[b].side||a-b);
      const people=group.map(u=>{
        const dx=u.x-center.x,dy=u.y-center.y;
        return {u,side:dy*fx-dx*fy,back:-dx*fx-dy*fy};
      }).sort((a,b)=>a.back-b.back||bySide(a,b));
      for(let i=0;i<files.length;){
        let end=i+1;
        while(end<files.length&&slots[files[end]].rank===slots[files[i]].rank)end++;
        const band=people.slice(i,end).sort(bySide);
        for(let j=i;j<end;j++)assigned[files[j]]=band[j-i].u;
        i=end;
      }
    }
    return assigned;
  }
  return slots.map(({side,back},i)=>{
    const x=center.x-fy*side-fx*back,y=center.y+fx*side-fy*back;
    const candidates=byRole.get(roles[i]);
    let nearest=0,best=Infinity;
    for(let j=0;j<candidates.length;j++){
      const u=candidates[j],error=(u.x-x)**2+(u.y-y)**2;
      if(error<best||error===best&&u.id<candidates[nearest].id){nearest=j;best=error;}
    }
    const u=candidates[nearest];candidates[nearest]=candidates.at(-1);candidates.pop();
    return u;
  });
}
// Slot indices and roles belong to the original footprint. A casualty only
// frees that slot. A replacement order also releases the departing soldier.
export function releaseFormationSlots(g,c,living){
  if(living.length===c.members.length)return;
  const present=new Set(living.map(u=>u.id));
  c.members=[...present];
  c.gaps??=[];
  for(const slot of c.slots){
    if(slot.unitId!=null&&!present.has(slot.unitId)){
      slot.unitId=null;
      c.gaps.push({slot,after:g.time+.25});
    }
  }
}

// Examine at most two holes per pass. A donor's old slot becomes a later
// vacancy, so a single loss cannot make a whole file change goals at once.
export function fillFormationGaps(g,c,members,slotKey){
  if(!c.gaps?.length||g.time<(c.refillAt||0))return;
  c.refillAt=g.time+.25;
  const pending=c.gaps.splice(0,2);
  const promoted=new Set();
  for(const gap of pending){
    const slot=gap.slot;
    if(g.time<gap.after){c.gaps.push(gap);continue;}
    if(slot.blocked)continue;
    const fx=Math.cos(c.angle),fy=Math.sin(c.angle);
    const goal=slotKey==='advanceIndex'?{x:c.x-fy*slot.side-fx*slot.back,y:c.y+fx*slot.side-fy*slot.back}:slot;
    let next=null,best=Infinity,waiting=false;
    for(const u of members){
      const other=c.slots[u.order[slotKey]];
      if(other.role!==slot.role||other.rank<=slot.rank)continue;
      // A soldier out of position, fighting, or recovering from knockback
      // keeps following its own orders; it can be considered on a later pass.
      if(promoted.has(u.id)||distance(u,u.order)>.7||u.knockT>0||u.target&&distance(u,u.target)<=g.unitRange(u)+(u.target.radius||.2)){
        waiting=true;continue;
      }
      const cost=(u.x-goal.x)**2+(u.y-goal.y)**2;
      if(cost<best||cost===best&&u.id<next.id){
        if(formationNavigation(g,u.team).clearSegment(u,goal,u.radius)){next=u;best=cost;}
        else waiting=true;
      }
    }
    if(!next){if(waiting)c.gaps.push(gap);continue;}
    promoted.add(next.id);
    const order=next.order,previous=c.slots[order[slotKey]];
    previous.unitId=null;slot.unitId=next.id;
    c.gaps.push({slot:previous,after:g.time+.25});
    order[slotKey]=slot.index;order.slotSide=slot.side;order.slotBack=slot.back;
    if(slotKey==='advanceIndex'){
      order.marchSide=slot.side;order.marchBack=slot.back;
    }else{
      Object.assign(order,{x:slot.x,y:slot.y,mode:'move',slotBlocked:slot.blocked});
    }
    next.braceTime=0;next.braceDir=null;
  }
}
// Only consider structures visible to the ordering house. A center over
// water should land on the bank reachable by most of the selected soldiers.
export function formationCenter(g,troops){
  if(!troops.length)return null;
  const center={x:0,y:0},counts=new Map(),nav=formationNavigation(g,troops[0].team);
  let region,most=0;
  for(const u of troops){
    center.x+=u.x/troops.length;center.y+=u.y/troops.length;
    const area=nav.regions?.[nav.index(u)];
    if(area==null||area<0)continue;
    const n=(counts.get(area)||0)+1;
    counts.set(area,n);
    if(n>most){region=area;most=n;}
  }
  const buildings=formationObstacles(g,troops[0].team,nav);
  const clear=p=>(region===undefined||nav.regions[nav.index(p)]===region)&&nav.isClearPoint(p.x,p.y,.22)&&
    !buildings.some(b=>(b.x-p.x)**2+(b.y-p.y)**2<(b.radius+.35)**2);
  if(clear(center))return center;
  let best=null,cost=Infinity;
  const check=p=>{
    const d=(center.x-p.x)**2+(center.y-p.y)**2;
    if(d<cost&&clear(p)){cost=d;best=p;}
  };
  const x=Math.floor(center.x)+.5,y=Math.floor(center.y)+.5;
  for(let r=0;r<=Math.max(g.W,g.H)&&r*r<=cost;r++){
    for(let i=-r;i<=r;i++){
      check({x:x+i,y:y+r});check({x:x+i,y:y-r});
      check({x:x+r,y:y+i});check({x:x-r,y:y+i});
    }
  }
  return best||nav.nearestPassable(center)||center;
}
export function formationPreview(g,troops,options={},defs={}){
  const minSpacing=batteryGap(troops,options.preset);
  const settings=formationSettings(troops.length,options,minSpacing),angle=Number.isFinite(options.angle)?options.angle:0,fx=Math.cos(angle),fy=Math.sin(angle);
  const center={x:options.x??0,y:options.y??0},slots=[];
  const bannerSlots=companyGeometry(g,troops,options,settings,minSpacing);
  const planningTeam=troops[0]?.team??g.playerTeam??0;
  // A footprint may avoid observed and remembered structures, but cannot use
  // a hidden enemy post as a placement oracle. Physical collision still uses
  // the complete authoritative building list when troops reach that ground.
  const nav=formationNavigation(g,planningTeam),buildings=formationObstacles(g,planningTeam,nav);
  for(let i=0;i<troops.length;i++){
    let rank=Math.floor(i/settings.columns),inRank=Math.min(settings.columns,troops.length-rank*settings.columns);
    let side=(i%settings.columns-(inRank-1)/2)*settings.spacing,back=(rank-(settings.ranks-1)/2)*settings.spacing;
    if(bannerSlots)({side,back,rank}=bannerSlots[i]);
    else if(settings.preset==='wedge')back+=Math.abs(side)*.7;
    // A hero standard is an order anchor, never a front-rank soldier. Preserve
    // the chosen columns/ranks and open a real central lane around its pole.
    const anchor=options.standardAnchor;
    if(anchor&&Number.isFinite(anchor.x)&&Number.isFinite(anchor.y)){
      const clearance=Math.max(.7,anchor.clearance||1)+(troops[i]?.radius||.2);
      if(Math.abs(back)<clearance){
        const gap=Math.sqrt(clearance*clearance-back*back),column=i%settings.columns,left=Math.floor(inRank/2);
        side=column<left?-(gap+(left-1-column)*settings.spacing):gap+(column-left)*settings.spacing;
      }
    }
    const x=center.x-fy*side-fx*back,y=center.y+fx*side-fy*back;
    const radius=troops[i]?.radius||.2,buildingBlocked=buildings.some(b=>{const dx=x-b.x,dy=y-b.y,r=b.radius+radius;return Math.abs(dx)<r&&Math.abs(dy)<r&&dx*dx+dy*dy<r*r;});
    const walkable=!buildingBlocked&&g.isWalkable(x,y)&&nav.isClearPoint(x,y,Math.min(.44,radius));
    // A passable island across water is still unreachable from the soldier.
    const regions=nav.regions,origin=nav.index(troops[i]),destination=nav.index({x,y});
    const reachable=walkable&&(!regions||origin>=0&&destination>=0&&regions[origin]===regions[destination]);
    slots.push({index:i,x,y,side,back,rank,blocked:!reachable});
  }
  return {...settings,...center,angle,faceX:fx,faceY:fy,standardAnchor:options.standardAnchor||null,slots,blocked:slots.filter(s=>s.blocked).length};
}
// A quick order can trade width for depth around a shoreline or structure.
// Try a fixed number of alternatives, leave the center and bearing untouched,
// and commit the resulting width so the server receives the identical shape.
export function fitQuickFormation(g,troops,options,defs){
  let best=formationPreview(g,troops,options,defs);
  if(!best.blocked||options.ranks||Number.isFinite(options.width)||!['column','dense'].includes(best.preset))return best;
  const base=best.columns,seen=new Set([base]);
  for(const factor of [.8,1.2,.6,1.4]){
    const files=clamp(Math.round(base*factor),Math.ceil(troops.length/MAX_RANKS),troops.length);
    if(seen.has(files))continue;
    seen.add(files);
    const candidate=formationPreview(g,troops,{...options,width:(files-1)*best.spacing},defs);
    if(candidate.blocked<best.blocked)best=candidate;
    if(!best.blocked)break;
  }
  return best;
}
export function placeFormation(g,ids,options,defs){
  const troops=[...new Set(ids||[])].map(id=>g.byId.get(id)).filter(u=>u?.hp>0&&defs[u.type]&&g.teams[u.team]?.alive&&!trebuchetOrderLocked(u));
  if(!troops.length)return {ok:false,message:'Select soldiers first.'};
  if(!Number.isFinite(options.x)||!Number.isFinite(options.y)||!g.isWalkable(options.x,options.y))return {ok:false,message:'Choose reachable ground for the formation center.'};
  // Keep a surviving soldier's lane when a group is rotated or repositioned.
  const previous=g.placedFormations?.get(troops[0].order?.placementId);
  const same=previous&&previous.preset===options.preset&&previous.slots.length===troops.length&&troops.every(u=>u.order?.placementId===previous.id&&Number.isFinite(u.order.slotIndex));
  sortFormationTroops(g,troops,defs,options,same);
  const preview=formationPreview(g,troops,options,defs);
  if(preview.slots.every(s=>s.blocked))return {ok:false,message:'Forming: blocked or unreachable ground. Move or narrow the footprint.'};
  if(!same&&(!options.drill||BATTLE_FORMS.includes(options.drill))&&['dense',...BATTLE_FORMS].includes(preview.preset)){
    const center=troops.reduce((p,u)=>({x:p.x+u.x/troops.length,y:p.y+u.y/troops.length}),{x:0,y:0});
    const ordered=assignFormationSlots(g,troops,preview.slots,center,preview.angle,defs,preview.preset);
    troops.splice(0,troops.length,...ordered);
  }
  const id=g.nextPlacementId=(g.nextPlacementId||0)+1;
  g.placedFormations??=new Map();
  const formation=preview.preset==='loose'?'spread':preview.preset==='wedge'?'wedge':'line';
  g.command(troops.map(u=>u.id),preview.x,preview.y,'move',formation,{x:preview.faceX,y:preview.faceY});
  const cohort={...preview,id,members:troops.map(u=>u.id),slots:preview.slots.map(s=>({...s,unitId:troops[s.index].id,role:formationRole(g,troops[s.index],defs)})),checkAt:0,faceInPlace:!!options.faceInPlace};
  const nav=formationNavigation(g,troops[0].team),obstacles=formationObstacles(g,troops[0].team,nav);
  troops.forEach((u,i)=>{
    const s=cohort.slots[i],safe=accessibleSlot(nav,u,s,obstacles,cohort);
    Object.assign(u.order,{x:safe.x,y:safe.y,groupX:preview.x,groupY:preview.y,placementId:id,formationPreset:preview.preset,lockFacing:preview.lockFacing,slotIndex:i,slotSide:s.side,slotBack:s.back,slotBlocked:s.blocked});
    if(BATTLE_FORMS.includes(preview.preset))u.order.tactic=preview.preset;
    u.braceTime=0;u.braceDir=null;
  });
  g.placedFormations.set(id,cohort);
  return {ok:true,count:troops.length,formation:cohort,message:preview.blocked?'Forming: blocked ground; clear slots will form while others find a route.':options.faceInPlace?'Face in place. The line turns together.':'Form up. Each soldier will settle into position before defending.'};
}
export function updatePlacedFormations(g,dt,defs){
  if(!g.placedFormations?.size)return;
  for(const [id,c]of g.placedFormations){
    const living=c.members.map(id=>g.byId.get(id)).filter(u=>u?.hp>0&&u.order?.placementId===id&&['move','hold','idle'].includes(u.order.mode));
    if(!living.length){g.placedFormations.delete(id);continue;}
    releaseFormationSlots(g,c,living);
    if(c.checkAt>g.time)continue;c.checkAt=g.time+.2;
    fillFormationGaps(g,c,living,'slotIndex');
    for(const u of living){
      const o=u.order;
      if(o.recoverBanner)continue;
      if(o.mode==='idle')o.mode='hold';
      if(o.mode==='hold'&&!c.lockFacing){delete o.facingX;delete o.facingY;}
      if(o.mode==='hold'&&!o.slotBlocked&&!(u.knockT>0)&&distance(u,o)>.25){o.mode='move';u.target=null;u.aggroAnchor=null;}
    }
  }
}
export function formationStatus(troops,defs){
  if(!troops.length)return '';
  const spears=troops.filter(u=>defs[u.type]?.spearBrace||defs[u.type]?.spearWeapon);
  const braced=spears.filter(u=>u.spearState?u.spearState==='braced':u.spearReadiness==='braced'||(u.braceTime||0)>=.5&&Math.hypot(u.vx||0,u.vy||0)<.18&&!(u.knockT>0)).length;
  let primary;
  const advancing=troops.find(u=>u.order?.mode==='advance'&&u.order.advanceStatus);
  if(advancing)primary=advancing.order.advanceStatus;
  else if(spears.length&&braced)primary=`Braced: ${braced}/${spears.length}`;
  else if(troops.some(u=>u.knockT>0||u.spearState==='disrupted'))primary='Disrupted';
  else if(troops.some(u=>Number.isFinite(u.order?.facingX)&&(u.facingX*u.order.facingX+u.facingY*u.order.facingY)<.985))primary='Turning';
  else if(troops.some(u=>u.order?.slotBlocked))primary='Forming: blocked ground';
  else if(troops.some(u=>u.order?.placementId&&distance(u,u.order)>.35))primary='Forming';
  else if(troops.some(u=>['move','advance','retreat'].includes(u.order?.mode)))primary='Marching';
  else primary=troops.some(u=>u.order?.mode==='hold')?'Holding':'Ready';
  const labels={loaded:'Loaded',aiming:'Aiming',fire:'Firing',lower:'Lowering',span:'Spanning',retrieve:'Loading Bolt',seat:'Loading Bolt',raise:'Ready',unloaded:'Unloaded'},counts=new Map();
  for(const u of troops){
    if(!defs[u.type]?.crossbow)continue;
    const state=u.crossbowAim?'aiming':u.reload?(u.reloading?u.reload.stage:'unloaded'):u.crossbowState||'loaded',label=labels[state]||'Loaded';
    counts.set(label,(counts.get(label)||0)+1);
  }
  if(!counts.size)return primary;
  const summary=[...new Set(Object.values(labels))].filter(label=>counts.has(label)).map(label=>`${label}: ${counts.get(label)}`).join(' · ');
  return primary==='Ready'?summary:`${primary} · ${summary}`;
}
// Only ground indicators are drawn here. All soldiers and equipment remain
// authored raster artwork handled by the existing troop renderer.
export function drawFormationGround(c,preview,project,{slots=true,handles=true}={}){
  if(!preview)return;
  const p=(side,back)=>project(preview.x-preview.faceY*side-preview.faceX*back,preview.y+preview.faceX*side-preview.faceY*back);
  c.save();c.strokeStyle='#f1d592';c.fillStyle='#f1d592';c.lineWidth=1.8;
  if(!handles&&BATTLE_FORMS.includes(preview.preset)){
    // Keep the quick preview legible over moving troops at both zoom limits.
    // Draw the footprint and a single arrow, leaving room for the tap cue.
    const edge=.24,front=-(preview.frontDepth??preview.depth/2)-edge,back=front+preview.depth+edge*2;
    const half=preview.width/2+edge,middle=p(0,front),tip=p(0,front-1.35);
    const points=preview.preset==='wedge'?[middle,p(half,back),p(-half,back)]:
      [p(-half,front),p(half,front),p(half,back),p(-half,back)];
    c.lineJoin='round';c.lineCap='round';
    c.beginPath();c.moveTo(points[0].x,points[0].y);
    for(const q of points.slice(1))c.lineTo(q.x,q.y);
    c.closePath();c.fillStyle='rgba(95,213,191,.12)';c.fill();
    c.lineWidth=1.3;c.strokeStyle='rgba(158,238,220,.8)';c.stroke();
    if(slots){
      const size=preview.slots.length>200?2:3;
      for(const slot of preview.slots){
        const q=project(slot.x,slot.y);
        c.beginPath();c.ellipse(q.x,q.y,size,size*.61,0,0,Math.PI*2);
        c.fillStyle=slot.blocked?'#ff9075':'rgba(200,255,235,.65)';c.fill();
      }
    }
    const angle=Math.atan2(tip.y-middle.y,tip.x-middle.x);
    c.beginPath();c.moveTo(middle.x,middle.y);c.lineTo(tip.x,tip.y);
    for(const side of [-.55,.55]){
      c.moveTo(tip.x,tip.y);c.lineTo(tip.x-Math.cos(angle+side)*9,tip.y-Math.sin(angle+side)*9);
    }
    c.lineWidth=5;c.strokeStyle='rgba(20,33,38,.8)';c.stroke();
    c.lineWidth=2.5;c.strokeStyle='#ffdf91';c.stroke();
    c.restore();return;
  }
  if(slots)for(const slot of preview.slots){const q=project(slot.x,slot.y);c.beginPath();c.ellipse(q.x,q.y,4,2.2,0,0,Math.PI*2);c.fillStyle=slot.blocked?'#ee8a79':'#b6ddc3';c.fill();if(slot.blocked){c.moveTo(q.x-4,q.y-4);c.lineTo(q.x+4,q.y+4);c.moveTo(q.x+4,q.y-4);c.lineTo(q.x-4,q.y+4);c.stroke();}}
  const front=-((preview.frontDepth??preview.depth/2)+.35),half=Math.max(.3,preview.width/2),a=p(-half,front),b=p(half,front),middle=p(0,front),arrow=p(0,front-1.1);
  c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.moveTo(middle.x,middle.y);c.lineTo(arrow.x,arrow.y);c.stroke();
  const angle=Math.atan2(arrow.y-middle.y,arrow.x-middle.x);c.beginPath();c.moveTo(arrow.x,arrow.y);c.lineTo(arrow.x-Math.cos(angle-.5)*10,arrow.y-Math.sin(angle-.5)*10);c.moveTo(arrow.x,arrow.y);c.lineTo(arrow.x-Math.cos(angle+.5)*10,arrow.y-Math.sin(angle+.5)*10);c.stroke();
  if(handles){for(const q of [p(-half,0),p(half,0)]){c.fillStyle='#12292b';c.fillRect(q.x-6,q.y-6,12,12);c.strokeRect(q.x-6,q.y-6,12,12);}c.beginPath();c.arc(arrow.x,arrow.y,8,0,Math.PI*2);c.stroke();}
  c.font='600 11px Segoe UI';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#10282d';c.fillStyle='#f7e4bc';const text=`${FORMATION_PRESETS[preview.preset]||'Formation'} · ${preview.columns} × ${preview.ranks}${preview.blocked?' · blocked '+preview.blocked:''}`;c.strokeText(text,middle.x,middle.y-14);c.fillText(text,middle.x,middle.y-14);c.restore();
}
