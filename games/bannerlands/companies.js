// Banner commands run on the simulation owner. Records contain IDs and
// points only, never live entity references, for saves and reconnects.
import {chooseDrill,DRILLS,BATTLE_FORMS} from './company-geometry.js';
import {placeFormation,formationRole,formationCenter} from './formation-placement.js';
import {trebuchetOrderLocked} from './regiments.js';

export const BANNER_MARKS=['✦','♜','♞','✠','✶','◆','♛','☀'];
export const BANNER_DYES=['House','Gilt','Crimson','Azure','Jade','Violet','Ivory'];
export const VETERANCY=['Recruit','Trained','Experienced','Veteran','Elite','Royal Guard'];
export const moraleName=m=>m>=90?'Inspired':m>=70?'Confident':m>=50?'Steady':m>=30?'Shaken':m>=15?'Wavering':'Routing';
export const integrityName=i=>i>=90?'Disciplined':i>=70?'Organized':i>=45?'Disrupted':i>=20?'Breaking':'Scattered';
const LIMIT=32,ORDERS=['hold','advance','charge','regroup'];
const clamp=(n,a=0,b=100)=>Math.max(a,Math.min(n,b));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const pos=p=>({x:p.x,y:p.y});
const average=troops=>troops.reduce((a,u)=>({x:a.x+u.x/troops.length,y:a.y+u.y/troops.length}),{x:0,y:0});
const nearest=(point,options)=>options.reduce((a,b)=>!a||distance(point,b)<distance(point,a)?b:a,null);
const invalid=message=>({ok:false,message});
const success=(message,count)=>({ok:true,message,count});
const at=(g,p)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<g.W&&p.y<g.H&&g.isWalkable(p.x,p.y);
const eligible=(u,team)=>u?.hp>0&&u.team===team;
const grade=x=>x>=120?5:x>=70?4:x>=35?3:x>=15?2:x>=5?1:0;
const getCompany=(s,id)=>s?.companies?.find(c=>c.id===id);
const members=(g,s,c)=>g.units.filter(u=>eligible(u,s.id)&&u.companyId===c.id);
const troopIds=troops=>troops.map(u=>u.id);
function tactics(raw={}){
  const integer=(v,limit)=>Number.isInteger(v)?clamp(v,0,limit):0;
  return {
    drill:Object.hasOwn(DRILLS,raw.drill)?raw.drill:'auto',
    files:integer(raw.files,64),depth:integer(raw.depth,32),
    spacing:Number.isFinite(raw.spacing)?clamp(raw.spacing,.85,1.6):1,
    angle:Number.isFinite(raw.angle)?clamp(raw.angle,-Math.PI*2,Math.PI*2):0,
    lockFacing:raw.lockFacing===true,
    priority:['infantry','archer','siege','cavalry','hero'].includes(raw.priority)?raw.priority:'near',
    pursuit:Number.isFinite(raw.pursuit)?clamp(raw.pursuit,1,15):6,
    discipline:['tight','free'].includes(raw.discipline)?raw.discipline:'normal',
    reserve:raw.reserve===true
  };
}
function configure(g,s,c,raw){
  if(typeof raw.name==='string')c.name=raw.name.replace(/[<>\x00-\x1f]/g,'').trim().slice(0,28)||c.name;
  if(Number.isInteger(raw.color))c.color=clamp(raw.color,0,BANNER_DYES.length-1);
  if(Number.isInteger(raw.symbol))c.symbol=clamp(raw.symbol,0,BANNER_MARKS.length-1);
  if(typeof raw.auto==='boolean')c.auto=raw.auto;
  if(['keep','hold','regroup','charge'].includes(raw.behavior))c.behavior=raw.behavior;
  if(['any','original','infantry','cavalry','archer','siege'].includes(raw.reinforce))c.reinforce=raw.reinforce;
  const keep=g.byId.get(raw.home),commander=g.byId.get(raw.commander);
  if(raw.home===0||eligible(keep,s.id)&&keep.type==='keep')c.home=raw.home;
  if(raw.commander===0||eligible(commander,s.id)&&commander.type==='hero')c.commander=raw.commander;
  if(raw.rally===null)c.rally=null;
  else if(at(g,raw.rally))c.rally=pos(raw.rally);
  if(raw.tactics&&typeof raw.tactics==='object')c.tactics=tactics(raw.tactics);
}
function enlist(g,s,c,troops){
  for(const u of troops){
    if(u.companyId===c.id)continue;
    finishRecovery(u);
    const previous=getCompany(s,u.companyId);
    if(previous){
      if(u.id===previous.bearer){u.pennant=undefined;previous.bearer=null;}
      previous.living=Math.max(0,previous.living-1);
    }
    u.companyId=c.id;
    c.living++;
    c.composition[g.unitClass(u)]=(c.composition[g.unitClass(u)]||0)+1;
    c.max=Math.max(c.max,c.living);
  }
}
function raise(g,s,troops,options={}){
  const serial=s.nextCompany=(s.nextCompany||0)+1;
  const c={id:serial,name:'Company '+serial,symbol:(serial-1)%BANNER_MARKS.length,color:0,
    tactics:tactics(),behavior:'keep',auto:false,reinforce:'original',home:0,rally:null,
    commander:troops.find(u=>u.type==='hero')?.id||0,living:0,max:0,composition:{},
    morale:80,stamina:100,integrity:75,health:100,experience:0,x:0,y:0,wear:0,losses:0};
  (s.companies??=[]).push(c);
  configure(g,s,c,options);
  enlist(g,s,c,troops);
  Object.assign(c,average(troops));
  setBearer(c,troops);
  return c;
}
function setBearer(c,troops){
  const foot=troops.filter(u=>u.type!=='hero'&&u.type!=='dragon'&&!trebuchetOrderLocked(u));
  const bearer=nearest(c.dropped||c,foot.length?foot:troops);
  if(!bearer)return;
  c.bearer=bearer.id;
  bearer.pennant={symbol:c.symbol,color:c.color,damage:Math.floor(c.wear/25)};
  c.dropped=null;
}
function situation(g,team,center){
  let nearest=null,best=14,nearby=0,sectors=0,hero=false;
  g.hash.visit(center.x,center.y,14,u=>{
    if(u.hp<=0)return;
    const d=distance(u,center);
    if(g.allied(u.team,team)){if(u.type==='hero'&&d<=5)hero=true;return;}
    if(d>14||!g.hostile(team,u.team)||!g.isVisibleTo(team,u))return;
    if(d<best){best=d;nearest=u;}
    if(d>5.5)return;
    nearby++;
    sectors|=1<<(Math.floor((Math.atan2(u.y-center.y,u.x-center.x)+Math.PI)*4/Math.PI)&7);
  });
  const opposed=((sectors&15)&(sectors>>4))!==0;
  return {nearest,nearby,hero,surrounded:nearby>=4&&opposed};
}
function fallback(g,s,c,center){
  if(at(g,c?.rally))return c.rally;
  const nominated=g.byId.get(c?.home),keep=eligible(nominated,s.id)&&nominated.type==='keep'?nominated:
    nearest(center,g.buildings.filter(b=>eligible(b,s.id)&&b.type==='keep'))||s.home;
  const theta=Math.atan2(center.y-keep.y,center.x-keep.x),radius=2.8;
  return g.navigation.nearestPassable(g.bound({x:keep.x+radius*Math.cos(theta),y:keep.y+radius*Math.sin(theta)}))||center;
}
function issue(g,s,c,troops,action,data,defs){
  if(!troops.length)return invalid("No mobile soldiers.");
  const ids=troopIds(troops),center=average(troops);
  const settings=c?.tactics||tactics(data.tactics||{}),threat=situation(g,s.id,center);
  const deployed=troops[0].order?.formationPreset;
  const formed=BATTLE_FORMS.includes(deployed)&&troops.every(u=>u.order?.formationPreset===deployed);
  const tactic=formed&&action==='charge'?deployed:chooseDrill(g,troops,defs,threat,settings.drill);
  const cohesion=action==='charge'&&tactic==='wedge'?new Map(troops.map(u=>[u.id,formationStrength(g,u)])):null;
  const preset=['shield','pike','wedge','loose','column','dense'].includes(tactic)?tactic:'line';
  const atPoint=data.point,aim=atPoint||center;
  let result;
  if(action==='charge'){
    if(data.target){
      const foe=g.byId.get(data.target);
      if(!foe||!g.hostile(s.id,foe.team)||!g.isVisibleTo(s.id,foe))return invalid('Choose a visible enemy.');
      result=g.attackTarget(ids,foe.id,'spread');
    }else if(atPoint){
      result=g.command(ids,aim.x,aim.y,'attack','spread');
    }else{
      const enemy=threat.nearest||nearest(center,[...g.knownUnits(s.id),...g.knownBuildings(s.id)].filter(u=>u.hp>0&&g.hostile(s.id,u.team)));
      if(!enemy)return invalid('No known enemies. Hold Charge to choose a destination.');
      result=g.command(ids,enemy.x,enemy.y,'attack','spread');
    }
  }else if(action==='advance'){
    if(!atPoint)return invalid('Choose a destination.');
    result=g.advance(ids,preset,{...settings,drill:tactic},pos(aim));
  }else{
    const point=atPoint||(action==='regroup'?fallback(g,s,c,center):center);
    const safe=g.navigation.nearestPassable(pos(point));
    if(!safe)return invalid('Choose reachable ground.');
    const face=threat.nearest;
    const heading=face?Math.atan2(face.y-point.y,face.x-point.x):distance(point,center)>.25?
      Math.atan2(point.y-center.y,point.x-center.x):Math.atan2(troops[0].facingY,troops[0].facingX);
    const angle=settings.lockFacing?settings.angle:heading;
    result=placeFormation(g,ids,{...safe,...settings,drill:tactic,preset,angle,lockFacing:true},defs);
    if(!result.ok&&action==='hold'&&!atPoint){g.hold(ids);result=success('Holding in place.',troops.length);}
    else if(!result.ok&&action==='regroup'){result=g.command(ids,safe.x,safe.y,'move','spread');}
  }
  if(result?.ok===false)return result;
  for(const u of troops){
    const o=u.order;if(!o)continue;
    if(u.type==='hero')u.heroCommandAt=g.time;
    Object.assign(o,{bannerOrder:action,tactic,priority:settings.priority,discipline:settings.discipline,
      pursuit:settings.pursuit,started:g.time});
    if(action==='charge'){
      if(cohesion)o.launchCohesion=cohesion.get(u.id);
      o.initialX=u.x;o.initialY=u.y;o.chargeOrigin={x:o.groupX,y:o.groupY};
      o.expires=g.time+Math.max(9,distance(u,o)/Math.max(.5,defs[u.type].speed)+7);
      u.stamina=clamp((u.stamina??100)-3);
    }
    if(action==='regroup'){o.retreat=true;u.target=null;}
    if(tactic==='square'&&o.placementId!=null){
      const dx=o.x-o.groupX,dy=o.y-o.groupY,len=Math.hypot(dx,dy);
      if(len>.15){o.facingX=dx/len;o.facingY=dy/len;}
    }
    if(action==='regroup'&&o.mode==='move'){
      o.arrivalFacing={x:o.facingX,y:o.facingY};
      delete o.facingX;delete o.facingY;
    }
  }
  if(c){c.order=action;c.tactic=tactic;}
  return success(DRILLS[tactic],troops.length);
}
export function command(g,ids,action,data,team,defs){
  const s=g.teams[team];
  if(!s?.alive||!data||typeof data!=='object'||Array.isArray(data))return invalid('Invalid banner order.');
  const troops=[...new Set(ids||[])].map(id=>g.byId.get(id));
  if(!troops.every(u=>eligible(u,team)&&Object.hasOwn(defs,u.type)))return invalid('Choose living soldiers of your house.');
  if(data.point!=null&&!at(g,data.point))return invalid('Choose passable ground.');
  if(action==='create'){
    if(!troops.length)return invalid('Select soldiers to form a company.');
    if(s.companies?.length>=LIMIT)return invalid('Disband a company before raising another.');
    const c=raise(g,s,troops,data);
    if(c.behavior!=='keep')issue(g,s,c,troops.filter(u=>!trebuchetOrderLocked(u)),c.behavior,{},defs);
    return success(c.name+' raised.',troops.length);
  }
  if(!ORDERS.includes(action)){
    const c=getCompany(s,data.id);
    if(!c)return invalid('Choose one of your companies.');
    if(action==='disband'){
      for(const u of members(g,s,c)){finishRecovery(u);u.companyId=undefined;u.pennant=undefined;u.spirit=undefined;u.integrity=undefined;}
      s.companies.splice(s.companies.indexOf(c),1);
      return success('Company released. Troops remain under your command.');
    }
    if(action==='assign'){
      if(!troops.length)return invalid('Select reinforcements first.');
      enlist(g,s,c,troops);
      return success('Troops assigned to '+c.name+'.',troops.length);
    }
    if(action==='edit'){
      configure(g,s,c,data);
      return success('Company orders saved.');
    }
    return invalid('Unknown company action.');
  }
  // A forward order applies to the selected front as a whole, even when
  // its soldiers belong to several companies. Keep permanent tactics intact.
  if(action==='advance'&&data.point==null){
    const mobile=troops.filter(u=>!trebuchetOrderLocked(u));
    if(!mobile.length)return invalid('Select mobile soldiers. Pack deployed engines first.');
    const deployed=mobile[0].order?.formationPreset,preferred=data.tactics?.drill;
    const preset=BATTLE_FORMS.includes(deployed)&&mobile.every(u=>u.order?.formationPreset===deployed)?deployed:
      BATTLE_FORMS.includes(preferred)?preferred:'column';
    const result=g.advance(troopIds(mobile),preset,{lockFacing:false});
    if(!result.ok)return result;
    for(const u of mobile){
      if(u.type==='hero')u.heroCommandAt=g.time;
      u.order.bannerOrder='advance';
      const c=getCompany(s,u.companyId);
      if(c){c.order=action;c.tactic=preset;}
    }
    return success('Advancing · '+DRILLS[preset],mobile.length);
  }
  // Each company's identity, footprint and advanced preferences survive
  // multi-selection. Arrange parallel fronts instead of stacking destinations.
  const groups=new Map();
  for(const u of troops){
    if(trebuchetOrderLocked(u))continue;
    const c=getCompany(s,u.companyId)||null;
    if(!groups.has(c))groups.set(c,[]);
    groups.get(c).push(u);
  }
  if(!groups.size)return invalid('Select mobile soldiers. Pack deployed engines first.');
  let i=0,total=0,first=null,error=null;
  const center=average(troops),p=data.point;
  const theta=p?Math.atan2(p.y-center.y,p.x-center.x):0;
  const stride=Math.sqrt(troops.length/groups.size)*.85+1;
  for(const [c,group] of groups){
    const offset=(i++-(groups.size-1)*.5)*stride;
    const point=p&&groups.size>1&&action!=='charge'?g.navigation.nearestPassable(g.bound({x:p.x-Math.sin(theta)*offset,y:p.y+Math.cos(theta)*offset}))||p:p;
    const result=issue(g,s,c,group,action,{...data,point},defs);
    if(result.ok){total+=result.count;first??=result.message;}else error=result;
  }
  if(!total)return error;
  return success(({hold:'Holding',advance:'Advancing',charge:'Charging',regroup:'Regrouping'})[action]+' · '+(groups.size===1?first:groups.size+' groups')+' · '+total,total);
}

// Replenishment redirects newly produced soldiers only. Recruitment costs,
// timing, unique troops and capacity stay with the normal muster routine.
export function reinforce(g,s,spawned,origin){
  if(!s.companies?.some(c=>c.auto&&c.living<c.max))return;
  const available=new Set(spawned);
  for(const c of s.companies){
    if(!c.auto||c.living>=c.max||!available.size)continue;
    const home=g.byId.get(c.home);
    if(eligible(home,s.id)&&distance(origin,home)>12)continue;
    const current=members(g,s,c),kinds={};
    for(const u of current)kinds[g.unitClass(u)]=(kinds[g.unitClass(u)]||0)+1;
    const added=[];
    for(const id of available){
      const u=g.byId.get(id),kind=g.unitClass(u);
      if(!u||u.type==='hero'||u.type==='dragon'||kind==='siege'&&u.trebuchetState==='deployed')continue;
      if(c.reinforce==='original'?(kinds[kind]||0)>=(c.composition[kind]||0):c.reinforce!=='any'&&c.reinforce!==kind)continue;
      available.delete(id);added.push(u);u.companyId=c.id;c.living++;kinds[kind]=(kinds[kind]||0)+1;
      if(c.living>=c.max)break;
    }
    if(!added.length)continue;
    const dest=g.byId.get(c.bearer)||c.rally||home||s.home;
    g.command(troopIds(added),dest.x,dest.y,'move','line');
    for(const u of added)u.order.joinBanner=c.id;
    c.morale=clamp(c.morale+Math.min(6,added.length));c.recruits=(c.recruits||0)+added.length;
  }
}

// Preserve the campaign's chosen objective. Organize the approach and let
// the existing individual assault behavior take over near the destination.
export function deployRival(g,troops,point,mode,task,defs){
  if(troops.length<8||mode!=='attack'||g.isHuman(troops[0].team)||!['assault','defend'].includes(task))return false;
  const center=formationCenter(g,troops),team=troops[0].team;
  if(task==='defend'){
    let horse=null,best=12;
    g.hash.visit(center.x,center.y,best,foe=>{
      if(foe.hp<=0||!g.hostile(team,foe.team)||g.unitClass(foe)!=='cavalry'||!g.isVisibleTo(team,foe))return;
      const d=distance(center,foe);
      if(d<best){horse=foe;best=d;}
    },team);
    if(!horse||!troops.some(u=>defs[u.type].shieldType||defs[u.type].spearBrace))return false;
    const angle=Math.atan2(horse.y-center.y,horse.x-center.x);
    return placeFormation(g,troopIds(troops),{...center,preset:'shield',angle,lockFacing:true,faceInPlace:true},defs).ok;
  }
  if(distance(center,point)<14)return false;
  const riders=troops.filter(u=>g.unitClass(u)==='cavalry'&&!g.isRanged(u)).length;
  const shape=riders>troops.length*.5?'wedge':'column';
  const result=g.advance(troopIds(troops),shape,{drill:shape,rival:true},pos(point));
  return result.ok;
}

// Existing AI strategy chooses an objective and issues orders. Wrap sizable
// missions in persistent companies without revealing unobserved opponents or
// replacing the strategy's task identifiers, target selection or economy.
export function rivalOrders(g,troops,task,defs){
  if(troops.length<5||!['castleGuard','assault','raid','team','defend','pressure','objective','royalGuard','kingGuard'].includes(task))return;
  const s=g.teams[troops[0].team];
  if(!s||g.isHuman(s.id))return;
  const free=troops.filter(u=>u.hp>0&&!u.companyId);
  if(free.length>=5&&(s.companies?.length||0)<LIMIT){
    const c=raise(g,s,free);
    c.name=s.name.replace(/^House /,'')+' '+c.id;
  }
  const tactic=chooseDrill(g,troops,defs,situation(g,s.id,average(troops)));
  for(const u of troops)if(u.order&&u.companyId){
    u.order.tactic=u.order.formationPreset||tactic;
    u.order.priority=['raid','kingGuard'].includes(task)?'archer':task==='defend'?'siege':'near';
    if(task==='raid')u.order.bannerOrder='charge';
  }
}

const PACE={shield:.86,pike:.9,square:.77,dense:.9,combined:.94,column:1,wedge:1.13,reserve:1.09};
export function movement(u){
  const o=u.order,stamina=u.stamina??100;
  return (stamina>=40?1:.76+stamina*.006)*(o?.bannerOrder==='charge'?1.19:1)*(PACE[o?.tactic]||1)*
    (o?.discipline==='tight'?.94:o?.discipline==='free'?1.04:1);
}
// Temporary groups need the same checks as named companies. Bonuses fade
// with gaps, facing error and distance from the assigned file.
function formationStrength(g,u){
  const o=u.order;
  if(!o||u.knockT>0||u.shockUntil>g.time||o.slotBlocked)return 0;
  let support=0;
  g.hash.visit(u.x,u.y,1.2,ally=>{
    if(ally===u||ally.hp<=0||ally.team!==u.team||support>=2)return;
    if(ally.order?.tactic===o.tactic&&distance(u,ally)<=1.2)support++;
  });
  const heading=Number.isFinite(o.facingX)?clamp(u.facingX*o.facingX+u.facingY*o.facingY,0,1):1;
  const position=o.placementId||o.advanceId||o.mode==='hold'?clamp(1-distance(u,o)/1.2,0,1):1;
  return heading*position*Math.min(1,support*.65);
}
export function damageFactor(g,target,source){
  const u=g.sourceUnit(source),tactic=target.order?.tactic;
  let factor=1;
  if(u){
    const o=u.order,attacking=clamp(((u.integrity??75)-20)/70,0,1);
    factor*=1+(u.grade||0)*.018-clamp((40-(u.stamina??100))*.004,0,.16)-clamp((50-(u.spirit??80))*.004,0,.2);
    if(source.impactKind==='charge'&&o?.tactic==='wedge')factor*=1+.2*attacking*Math.min(o.launchCohesion??1,formationStrength(g,u));
    if(source.impactKind==='weapon'&&o?.tactic==='column')factor*=1+.08*attacking*formationStrength(g,u);
    if(source.impactKind==='brace'&&['spear','pike'].includes(o?.tactic))factor*=1+.12*attacking;
    if(o?.tactic==='reserve')factor*=.94;
    if(['line','infantry','stagger','firing'].includes(o?.tactic)&&u.order.mode!=='move')factor*=1+.045*attacking;
  }
  if(!tactic)return factor;
  const cohesion=clamp(((target.integrity??75)-20)/70,0,1);
  const front=(source.originX-target.x)*target.facingX+(source.originY-target.y)*target.facingY>0;
  if(tactic==='shield'&&front&&source.impactKind!=='charge')factor*=1-.17*cohesion*formationStrength(g,target);
  if(tactic==='column'&&front)factor*=1-.075*cohesion*formationStrength(g,target);
  if(tactic==='square')factor*=1-.12*cohesion;
  if(tactic==='dense'||tactic==='combined'||tactic==='escort')factor*=1-.07*cohesion;
  if(tactic==='loose'&&source.projectileType)factor*=1-.1*cohesion;
  if((tactic==='column'||tactic==='wedge')&&!front)factor*=1.06;
  if(target.order?.bannerOrder==='charge')factor*=1.06;
  return factor;
}

export function onHit(g,target,source,dealt,defs){
  const u=g.sourceUnit(source),s=g.teams[target.team],dead=target.hp<=0;
  if(u?.hp>0){
    u.lastCombat=g.time;
    u.experience=Math.min(400,(u.experience||0)+dealt*.017+(dead?2:0));
    u.grade=grade(u.experience);
    if(dead){
      const winners=g.teams[u.team]?.companies;
      if(winners)for(const c of winners)if(c.id===u.companyId||distance(c,target)<6){
        c.morale=clamp(c.morale+(c.id===u.companyId?2:.65));c.wins=(c.wins||0)+1;
      }
    }
  }
  if(defs[target.type])target.lastCombat=g.time;
  if(!dead||!s?.companies?.length)return;
  for(const c of s.companies){
    if(c.id===target.companyId){
      c.losses++;c.living=Math.max(0,c.living-1);
      if(c.bearer===target.id){
        c.bearer=null;c.dropped={...pos(target),at:g.time};c.morale=clamp(c.morale-9);
      }
    }
    if(c.commander===target.id)c.morale=clamp(c.morale-14);
    if(!defs[target.type]&&distance(c,target)<9)c.morale=clamp(c.morale-(target.type==='keep'?20:6));
  }
}

function finishRecovery(u){
  if(!u?.previousBannerOrder)return;
  if(u.order?.recoverBanner)u.order=u.previousBannerOrder;
  u.previousBannerOrder=undefined;
}
function updateStandard(g,c,troops){
  const bearer=g.byId.get(c.bearer);
  if(!bearer||bearer.hp<=0||bearer.companyId!==c.id){
    if(!c.dropped){setBearer(c,troops);return;}
    if(g.time-c.dropped.at<1.4)return;
    const candidate=nearest(c.dropped,troops.filter(u=>!trebuchetOrderLocked(u)&&!u.order?.postId&&!u.onWall));
    if(!candidate)return;
    const elapsed=g.time-c.dropped.at;
    if(distance(candidate,c.dropped)<1||elapsed>10){
      setBearer(c,[candidate]);
      finishRecovery(g.byId.get(c.recoverer));
      c.recoverer=0;
      c.morale=clamp(c.morale+3);return;
    }
    if(c.recoverer&&!eligible(g.byId.get(c.recoverer),candidate.team))c.recoverer=0;
    if(!c.recoverer&&distance(candidate,c.dropped)<5&&candidate.order&&!candidate.standardAction){
      c.recoverer=candidate.id;
      candidate.previousBannerOrder={...candidate.order};
      const goal=g.navigation.nearestPassable(c.dropped);
      if(goal){
        // Keep advance membership while the bearer steps out of file.
        Object.assign(candidate.order,{...pos(goal),mode:candidate.order.advanceId?'advance':'move',recoverBanner:true});
        candidate.target=null;
      }
    }
    return;
  }
  c.recoverer=0;
  const damage=Math.min(3,Math.floor(c.wear/25));
  if(!bearer.pennant||bearer.pennant.color!==c.color||bearer.pennant.symbol!==c.symbol||bearer.pennant.damage!==damage){
    bearer.pennant={color:c.color,symbol:c.symbol,damage};
  }
}
function updateSoldier(g,u,dt,defs){
  const o=u.order,tile=g.tileAt(u.x,u.y),moving=Math.hypot(u.vx||0,u.vy||0)>.22;
  const combat=g.time-(u.lastCombat??-100)<2;
  const sprint=moving&&(o?.bannerOrder==='charge'||u.charging);
  const load=(defs[u.type].hp>=180?1.15:1)*(tile?.terrain==='forest'||tile?.terrain==='hill'?1.22:1);
  const fatigue=(sprint?5:moving?.58:0)+(combat?1.95:0);
  const rest=tile?.owner===u.team?5.8:3.4;
  u.stamina=clamp((u.stamina??100)+(fatigue?-fatigue*load:rest)*dt);
  if(combat){u.experience=Math.min(400,(u.experience||0)+dt*.2);u.grade=grade(u.experience);}
  if(!o)return;
  if(o.arrivalFacing&&o.mode==='hold'){
    o.facingX=o.arrivalFacing.x;o.facingY=o.arrivalFacing.y;delete o.arrivalFacing;
  }
  if(o.bannerOrder==='charge'&&o.chargeOrigin){
    const overrun=distance(u,o.chargeOrigin)>o.pursuit&&g.time-o.started>1&&
      ((u.x-o.chargeOrigin.x)*(o.chargeOrigin.x-o.initialX)+(u.y-o.chargeOrigin.y)*(o.chargeOrigin.y-o.initialY))>0;
    if(g.time>o.expires||overrun){
      g.hold([u.id]);u.order.bannerOrder='hold';delete u.order.chargeOrigin;
    }
  }
}

// Place a replacement into an actual vacancy rather than reissuing the
// company's command. This preserves a moving front's current pace and heading.
function joinRanks(g,u,banner,defs){
  const lead=banner.order;
  if(!lead||lead.recoverBanner)return;
  const marching=lead.mode==='advance';
  const cohort=marching?g.formationAdvances?.get(lead.advanceId):g.placedFormations?.get(lead.placementId);
  if(!cohort)return;
  const role=formationRole(g,u,defs);
  const slot=cohort.slots.find(s=>s.role===role&&s.unitId==null&&!s.blocked);
  if(!slot)return;
  cohort.members.push(u.id);
  slot.unitId=u.id;
  if(cohort.gaps)cohort.gaps=cohort.gaps.filter(gap=>gap.slot!==slot);
  const fx=Math.cos(cohort.angle),fy=Math.sin(cohort.angle);
  u.order={
    mode:marching?'advance':'move',groupX:cohort.x,groupY:cohort.y,
    x:cohort.x-fy*slot.side-fx*slot.back,y:cohort.y+fx*slot.side-fy*slot.back,
    slotSide:slot.side,slotBack:slot.back,facingX:fx,facingY:fy,
    bannerOrder:lead.bannerOrder,tactic:lead.tactic,priority:lead.priority,
    formation:lead.formation,formationPreset:lead.formationPreset,lockFacing:lead.lockFacing,
    ...(marching?{advanceId:cohort.id,advanceIndex:slot.index,marchSide:slot.side,marchBack:slot.back}:
      {placementId:cohort.id,slotIndex:slot.index})
  };
  u.target=null;u.seek=0;
}
function updateCompany(g,s,c,troops,dt,defs){
  if(!troops.length){c.health=0;c.living=0;c.engaged=false;return;}
  Object.assign(c,average(troops));
  c.living=troops.length;
  updateStandard(g,c,troops);
  const threats=situation(g,s.id,c),keep=s.home;
  const commander=g.byId.get(c.commander);
  const led=threats.hero||eligible(commander,s.id)&&distance(commander,c)<6;
  const onHome=g.tileAt(c.x,c.y)?.owner===s.id;
  const sheltered=distance(c,keep)<6||g.buildings.some(b=>eligible(b,s.id)&&b.type==='keep'&&distance(c,b)<6);
  const broken=s.companies.some(k=>k!==c&&k.routing&&distance(c,k)<7);
  let endurance=0,health=0,maximum=0,support=0,alignment=0,position=0,xp=0,combat=0,disruption=0,crossing=0,sprinting=0;
  const banner=g.byId.get(c.bearer),n=troops.length,orders=new Map();
  const advancing=troops.find(u=>u.order?.advanceId);
  for(const u of troops){
    let o=u.order;
    if(o?.joinBanner&&banner&&o.mode!=='advance'){
      if(distance(u,banner)<1.5){delete o.joinBanner;joinRanks(g,u,banner,defs);o=u.order;}
      else if(distance(o,banner)>2){g.command([u.id],banner.x,banner.y,'move','line');u.order.joinBanner=c.id;o=u.order;}
    }
    endurance+=u.stamina;health+=u.hp;maximum+=u.maxHp;xp+=u.experience||0;
    if(g.time-(u.lastCombat??-100)<2)combat++;
    if(u.knockT>0||u.shockUntil>g.time||u.spearState==='disrupted')disruption++;
    if(o?.bannerOrder==='charge')sprinting++;
    if(o?.advanceStatus==='Crossing')crossing++;
    if(o){
      const key=o.bannerOrder||o.mode;
      orders.set(key,(orders.get(key)||0)+1);
    }
    const facing=g.hasFacingOrder(u)?Math.max(0,u.facingX*o.facingX+u.facingY*o.facingY):.65;
    alignment+=facing;
    const assigned=o&&(o.placementId!=null||o.advanceId!=null||o.mode==='hold');
    position+=assigned?clamp(1-distance(u,o)/1.75,0,1):clamp(1-distance(u,c)/Math.max(3,Math.sqrt(n)),0,1);
    let neighbors=0;
    g.hash.visit(u.x,u.y,1.25,a=>{
      if(neighbors<2&&a!==u&&a.hp>0&&a.team===s.id&&a.companyId===c.id&&distance(u,a)<1.25)neighbors++;
    });
    support+=n===1?1:Math.min(1,neighbors/Math.min(2,n-1));
  }
  c.order=[...orders].sort((a,b)=>b[1]-a[1])[0]?.[0]||'idle';
  c.tactic=crossing>n/3?'column':(advancing||troops[0]).order?.tactic||'auto';
  c.engaged=combat>0;
  c.stamina=Math.round(endurance/n);c.health=Math.round(health/maximum*100);
  c.experience=xp/n;c.grade=grade(c.experience);
  const loss=c.losses/(n+c.losses);
  c.shock=clamp((c.shock||0)-dt*4+loss*75,0,35);
  const target=(support*24+alignment*16+position*30-disruption*36-crossing*10-sprinting*25)/n+
    (banner?10:0)+(led?6:0)+c.morale*.1+c.stamina*.1+c.grade*1.2-c.shock;
  c.integrity=clamp(c.integrity+clamp(target-c.integrity,-dt*38,dt*16));
  const pressure=(threats.surrounded?3:0)+(broken?1.5:0)+(c.integrity<35?1.7:0)+(c.stamina<20?2:0)+
    (combat&&threats.nearby>n?2:0)+(c.dropped?1.5:0);
  const recovery=(led?.8:0)+(banner?.3:0)+(onHome?.45:0)+(c.integrity>=85?.4:0)+
    (!combat?1:0)+(sheltered&&!combat?1:0)+(c.order==='regroup'?1.4:0);
  c.morale=clamp(c.morale+(recovery-pressure)*dt-loss*(115-c.grade*7));
  c.wear=clamp(c.wear+loss*70+(combat?.65:sheltered?-2:0)*dt);
  c.losses=0;
  if(!c.routing&&c.morale<15){
    c.routing=true;c.routedAt=g.time;
    const mobile=troops.filter(u=>!trebuchetOrderLocked(u)&&!u.order?.postId&&!u.onWall);
    if(mobile.length){
      issue(g,s,c,mobile,'regroup',{},defs);
      for(const u of mobile)if(!g.isHuman(s.id)&&u.order)u.order.aiTask='retreat';
    }
  }
  if(c.routing&&c.morale>=35)c.routing=false;
  for(const u of troops){
    u.spirit=Math.round(c.morale);u.integrity=Math.round(c.integrity);
    if(sheltered&&!combat)u.stamina=clamp(u.stamina+dt*2);
  }
}
export function update(g,delta,defs){
  g.companyTime=(g.companyTime||0)+delta;
  if(g.companyTime<.4)return;
  const dt=g.companyTime;g.companyTime=0;
  const byCompany=new Map();
  for(const u of g.units)if(u.hp>0){
    updateSoldier(g,u,dt,defs);
    if(!u.companyId)continue;
    const key=u.team*1e7+u.companyId;
    if(!byCompany.has(key))byCompany.set(key,[]);
    byCompany.get(key).push(u);
  }
  for(const s of g.teams)if(s.alive&&s.companies?.length){
    for(const c of s.companies)updateCompany(g,s,c,byCompany.get(s.id*1e7+c.id)||[],dt,defs);
    if(!g.isHuman(s.id))s.companies=s.companies.filter(c=>c.living);
  }
}
