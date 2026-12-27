import {chestHeight,headHeight,lowered} from './stance.js'
import {raiseColors,wallAt} from './fort.js'
import {firearmReload,infantryReload as loadSeconds} from './armory.js'
import {assaultGoal,frontStep} from './fronts.js'
import {organize,volleyReady} from './drill.js'
import {dutyCounts,fallenHand} from './duties.js'
// Self-contained boarding and shore-party simulation. All positions are local
// to the prize or island, so maneuvers and waves cannot displace a fighter.
import { bearing, clamp, dist } from './voyage.js';
import { ground, floor as terrain, buildingAt } from './islands.js';
import { freePoint,walkDeck,clearLine,pathTo,knockedOverboard } from './traversal.js';
import { gradeAt,fighterSkill,loseSpecialist } from './volunteers.js';
import { decorateSoldier } from './soldiers.js';
import { assaultLimit } from './stations.js';
import { deckObstacles } from './ship.js';
import { cut, bladePose } from './fencing.js';

const {sin,cos,min,max,ceil,floor,abs,hypot,PI} = Math;
const drift=amount=>(Math.random()*2-1)*amount;
const silent=()=>{};
const cooldowns={slash:.51,shoot:4.5,guard:.52,dash:2.6,rally:16};
const attackTime=(u,shot)=>u.hero?(shot?.37:.49):u.assault?.65:(shot?.89:.82);
const available=(n,limit)=>max(0,min(limit,floor(n)));

// Send a first wave suited to the size of the crew. Reserve the helm and
// three deck hands, and leave assigned repair and pump watches at work.
export const boardingHands=flag=>available(dutyCounts(flag).free-4,
  min(24,ceil(Math.sqrt(flag.crew)*1.6)+(flag.order==='Board'?4:0)));
export const boardingAssault=flag=>available(flag.assault||0,min(16,assaultLimit(flag)));

// A full assault party on a captured cutter can crowd the hatch. Reserve
// the captain's landing spot and spread each rank onto open planks.
export function deploy(f,x,z,occupied=f.units){
  const open=p=>dist(p,f.hero)>.75&&occupied.every(u=>dist(p,u)>.75);
  const start=freePoint(f.host,0,x,z);
  if(!start||open(start))return start;
  for(let ring=1;ring<=7;ring++){
    for(let i=0;i<ring*8;i++){
      const a=i*PI/(ring*4);
      const p={x:start.x+.82*ring*cos(a),z:start.z+.82*ring*sin(a)};
      if(open(p)&&clearLine(f.host,0,f.members?start:p,p))return p;
    }
  }
  // A packed cutter's stern may be full while its bow is still free.
  // Only initial placement can use a distant plank. An actor physically
  // walking to a post still needs an unobstructed route.
  if(!f.members){
    const s=f.host;
    for(let z=-s.length*.435;z<s.length*.44;z+=.8)
      for(let x=-s.beam*.5+.48;x<s.beam*.5;x+=.8){
        const p={x,z};
        if(open(p)&&clearLine(s,0,p,p))return p;
      }
  }
  return start;
}

export function begin(host,flag,hero,island=false,opponent=host,staging=false){
  const span=island?host.r:host.length;
  // Keep the arrival clear of the stair lip so both sides can reach the captain.
  if(island)hero.y=ground(host,hero.x,hero.z)??hero.y;
  else{
    Object.assign(hero,freePoint(host,0,hero.x,hero.z));
    hero.y??=host.deck;
  }
  // The assault detachment has its own berths. The deck marksmen stay aboard.
  const solo=island&&hero.ashore;
  const regulars=solo?0:island?min(10,boardingHands(flag)):boardingHands(flag);
  const defenders=island?min(13,4+host.level+ceil(host.fort*.036))
    :available(opponent.crew,min(opponent.role==='citadel'?20:14,ceil(2+Math.sqrt(opponent.crew)*.61)));
  const allies=regulars+(solo?0:island?min(8,boardingAssault(flag)):boardingAssault(flag));
  const foes=defenders+(island?0:boardingAssault(opponent));
  const zones=(island?['Quay','Market','Fort']:['Helm','Guns','Bow']).map((name,i)=>({
    name,x:0,z:(island?[.72,.53,.315]:[.25,0,-.265])[i]*span,
    progress:0,radius:clamp(span*(island?.075:.1),2.4,5.8)
  }));
  const fight={host,opponent,flag,hero,island,units:[],allies,foes,zones,resolve:100,
    starting:foes,t:0,result:'',cd:{slash:0,shoot:0,guard:0,dash:0,rally:0},
    chain:0,lastCut:-2,guard:0,perfect:0,dodge:0,rallied:0};
  Object.assign(hero,{host,hero:true,foe:false,hp:hero.hp??100,action:'idle',phase:0,stun:0,attack:null});
  for(const foe of [true,false]){
    const count=foe?foes:allies,base=foe?defenders:regulars;
    for(let i=0;i<count;i++){
      const assault=i>=base,slot=assault?i-base:i;
      const rank=floor(slot/2),side=slot%2?1:-1;
      const gap=foe?min(2.3,span*(island?.28:.395)/max(1,ceil(base/2))):.91;
      let z=foe?zones[0].z-min(span*.125,6)-rank*gap:hero.z+rank*gap;
      let x=side*(1.05+(rank%2)*.85);
      if(assault){
        z=foe?zones[0].z-min(span*.125,6)-rank:hero.z-1+(island?-rank:rank);
        x=side*min(island?2.1:host.beam*.29,2.9);
      }
      if(island){
        if(ground(host,x,z)==null)x=side*.85;
      }else if(!staging){
        z=clamp(z,-span*.4,span*.388);
        const spawn=deploy(fight,x,z);
        if(spawn){x=spawn.x;z=spawn.z;}
      }
      const officer=foe&&i===base-1&&base>3;
      // Space the gun crews through the rear ranks, even in a small party.
      const marksman=!assault&&(base===1||i%3===1);
      const grade=assault?gradeAt(foe?opponent:flag,'assault',slot):1;
      const hp=assault?fighterSkill(grade).hp:officer?115:foe?66+min(16,host.kind??host.level):65+min(12,flag.xp||0);
      fight.units.push(decorateSoldier({
        host,foe,x,z,y:island?ground(host,x,z):host.deck,a:foe?PI:0,move:0,
        hp,max:hp,grade,assault,variant:assault?1+slot%3*2:i+(foe?2:0),color:foe?opponent.color:flag.color,
        marksman,musket:marksman,pitch:0,ready:.24+.08*(i%4),
        reload:0,recoil:0,aimTime:0,aimAt:null,
        officer,action:marksman?'musket':'idle',phase:0,stun:0,attack:null,next:.32+.17*(i%4),
        pistol:officer&&!marksman?1.25:Infinity,side,turn:0,brace:0
      },foe?opponent:flag,assault?'assault':'crew',slot));
    }
  }
  return fight;
}

function sameDeck(u,v){
  return v?.hp>0&&!v.swimming&&!v.swing&&!v.entering&&u.host===v.host&&(v.level||0)===(u.level||0);
}
// Lists live for one simulation step. Keep actor order for target ties
// and reuse the same neighborhood for crowd avoidance and area weapons.
const battleLines=new WeakMap();
function musterLines(f){
  if(f.units.length<32){battleLines.delete(f);return;}
  let lines=battleLines.get(f);
  if(!lines){lines={sides:[[],[]],groups:new Map(),cells:new Map()};battleLines.set(f,lines);}
  lines.sides[0].length=lines.sides[1].length=0;
  lines.groups.clear();
  for(const u of f.units)if(u.hp>0&&!u.entering&&!u.swimming&&!u.swing)lines.sides[+!!u.foe].push(u);
  lines.ready=false;
}
const cellId=u=>floor(u.x*.2)+1024*floor(u.z*.2);
function neighbors(f,u){
  const lines=battleLines.get(f);
  if(!lines)return f.units;
  const {cells}=lines;
  if(!lines.ready){
    for(const c of cells.values()){c.units.length=0;c.list.length=0;}
    for(const v of f.units)if(v.hp>0&&!v.entering){
      const key=cellId(v);
      if(!cells.has(key))cells.set(key,{units:[],list:[]});
      cells.get(key).units.push(v);
    }
    lines.ready=true;
  }
  const key=cellId(u),c=cells.get(key);
  if(!c)return f.units;
  if(!c.list.length)for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const bin=cells.get(key+i+j*1024);
    if(bin)for(const other of bin.units)c.list.push(other);
  }
  return c.list;
}
function cluster(f,v){
  const groups=battleLines.get(f)?.groups;
  if(groups?.has(v))return groups.get(v);
  let n=1;
  for(const m of neighbors(f,v)){
    if(m!==v&&m.foe===v.foe&&(m.x-v.x)**2+(m.z-v.z)**2<2.55**2&&sameDeck(v,m)&&++n===3)break;
  }
  groups?.set(v,n);
  return n;
}
function closest(f,u,reach=Infinity){
  const order=u.orders;
  if(order==='focus'&&sameDeck(u,f.focus)&&f.focus.foe!==u.foe&&dist(u,f.focus)<reach)return f.focus;
  let found=null,best=Infinity;
  const roster=battleLines.get(f)?.sides[u.foe?0:1]||f.units;
  const officers=order==='officers'||u.role?.sniper,aggressive=u.style==='aggressive';
  const marine=u.style==='marine'&&u.leader,area=u.role?.pellets||u.role?.blast;
  // Keep hero-first and muster order for ties. Only reject a farther
  // target before scoring if no priority or group bonus can promote it.
  const ordinary=!officers&&!aggressive&&!marine&&!area;
  for(let i=-1;i<roster.length;i++){
    const v=i<0?f.hero:roster[i];
    if(!v||v.foe===u.foe)continue;
    const d2=(u.x-v.x)**2+(u.z-v.z)**2;
    if(ordinary&&d2>best*best||!sameDeck(u,v))continue;
    const d=Math.sqrt(d2);if(d>reach)continue;
    let score=d;
    // Nearby attackers take precedence over a distant valuable target.
    if(d>2.3){
      if(officers){
        if(v.officer||v.hero)score*=.32;
        else if(v.gun||v.marksman)score*=.66;
      }
      if(aggressive&&v.hp<(v.max||100)*.4)score*=.67;
      if(marine&&dist(v,marine)<4)score*=.47;
      if(area)score/=cluster(f,v);
    }
    if(score<best){best=score;found=v;}
  }
  if(order==='focus')f.focus=found;
  return found;
}

function friendInPath(f,u,v){
  const dx=v.x-u.x,dz=v.z-u.z,len=dx*dx+dz*dz||1;
  const risk=m=>{
    if(m===u||!sameDeck(u,m)||m.foe!==u.foe)return false;
    if(u.role?.blast&&dist(m,v)<=u.role.blast)return true;
    const x=m.x-u.x,z=m.z-u.z,t=(dx*x+dz*z)/len;
    return t>0&&t<1&&hypot(x-dx*t,z-dz*t)<.43+(u.role?.pellets?.085:0)*Math.sqrt(len)*t;
  };
  return risk(f.hero)||f.units.some(risk);
}

// Substep dashes, knockback and normal travel against the same walkable floor.
function step(f,u,dx,dz){
  const n=max(1,ceil(hypot(dx,dz)/.32)),h=u.host||f.host;
  if(!h.r){walkDeck(h,u,dx,dz,0);return;}
  for(let j=0;j<n;j++){
    const x=u.x+dx/n,z=u.z+dz/n;
    {
      let y=ground(h,x,z);
      if(y!=null){u.x=x;u.z=z;}
      else if((y=ground(h,x,u.z))!=null)u.x=x;
      else if((y=ground(h,u.x,z))!=null)u.z=z;
      else break;
      u.y=y;
    }
  }
}
function lineOfFire(f,u,v,height=1.24,endHeight=height){
  const start=u.y+height,end=v.y+endHeight;
  if(u.host&&v.host&&u.host!==v.host)return false;
  if(!f.island)return clearLine(u.host||f.host,u.level||0,u,v,min(start,end)-u.y,.05);
  const n=ceil(dist(u,v)/.23);
  for(let i=1;i<n;i++){
    const p=i/n,x=u.x+(v.x-u.x)*p,z=u.z+(v.z-u.z)*p,y=start+(end-start)*p;
    if(terrain(f.host,x,z)>=y||wallAt(f.host,x,z,y)||buildingAt(f.host,x,z,y))return false;
  }
  return true;
}
// Reuse a recent sighting only to decide whether to stop and shoulder
// the musket. The actual shot always tests current geometry and allies.
const aimChecks=new WeakMap();
function hasSight(f,u,v){
  if(!f.siege||f.units.length<32)return lineOfFire(f,u,v);
  let a=aimChecks.get(u);
  if(a&&a.v===v&&a.until>f.t&&a.revision===f.host.townRevision&&a.wall===f.host.wallRevision&&
     abs(u.x-a.x)+abs(u.z-a.z)+abs(v.x-a.vx)+abs(v.z-a.vz)<.62)return a.clear;
  if(!a){a={};aimChecks.set(u,a);}
  a.v=v;a.x=u.x;a.z=u.z;a.vx=v.x;a.vz=v.z;a.until=f.t+.12+(u.variant%4)*.018;
  a.wall=f.host.wallRevision;a.revision=f.host.townRevision;
  return a.clear=lineOfFire(f,u,v);
}
function windup(u,v,shot,power){
  // Both the captain and bots commit to a heading before the weapon moves.
  // A sidestep can evade the blow and another sailor can intercept it.
  if(v)u.a=bearing(u,v)+drift(shot?.058:.12);
  u.action=shot?'shoot':'slash';u.phase=0;
  u.attack={shot,power,time:0,duration:attackTime(u,shot),fired:false,heading:u.a,
    slope:shot&&v?(v.y-u.y-.18)/max(1,dist(u,v))+drift(.029):0,
    struck:new Set()};
}
function stagger(u,time){
  u.attack=null;u.stun=time;
  if(u.hero){interrupt(u);u.combo=u.comboTime=0;}
  if(u.marksman){u.aimAt=null;u.aimTime=0;}
  if(!u.hero||!u.musket){u.action='hurt';u.phase=0;}
}

// The same controls work on a quiet deck. Never serialize these temporary
// practice targets or references to the rendered host into a voyage save.
const drills=new WeakMap();
function drill(h){
  let f=drills.get(h);
  if(f?.host!==h.host){
    f={hero:h,host:h.host,island:!!h.host.r,units:[],t:0,
      cd:{slash:0,guard:0,dash:0,rally:0},guard:0,perfect:0,dodge:0,rallied:0};
    drills.set(h,f);
  }
  return f;
}
export function interrupt(h){
  h.charging=h.guarding=false;h.held=h.charge=h.pull=0;
  if(h.equipped){
    h.equipped.reloadLeft=0;h.reload=0;
    if(h.action==='reload'||h.action==='charge'||h.action==='guard')h.action='idle';
  }
}
export function captainAction(h,f,action,emit=silent){
  if(!h)return false;
  f=f||drill(h);
  if(action==='unguard'||action==='cancel'){
    h.guarding=false;f.guard=f.perfect=0;
    if(action==='cancel'){h.combo=h.comboTime=0;interrupt(h);h.attack=null;h.aiming=false;}
    if(h.action==='guard')h.action='idle';
    return true;
  }
  if(f.result||!h.hp||h.stun>0||h.swing||h.climb||h.swimming||h.stair||h.onSteps||h.mount){
    if(action==='release'&&h.charging)interrupt(h);
    return false;
  }
  if(action==='rally')return f.units.length>0&&strike(f,'rally',emit);
  const yaw=h.heading??h.a;
  if(action==='dash'){
    if(f.cd.dash>0||h.air||h.dashTime>0||h.recovery>0)return false;
    interrupt(h);h.attack=null;h.aiming=false;
    const x=h.strafe||0,z=h.forward||(!x?-1:0);
    const weight=h.gear?.weight??h.weapon?.weight??2;
    const d=clamp(3.65-weight*.105,1.9,3.55)/hypot(x,z);
    h.evade={x:(x*cos(yaw)-z*sin(yaw))*d,z:(-x*sin(yaw)-z*cos(yaw))*d,t:0};
    h.dashTime=f.cd.dash=1.35;f.dodge=.205;h.action='dodge';f.guard=f.perfect=0;
    return true;
  }
  if(h.musket&&h.weapon?.style!=='bayonet')return false;
  if(h.evade||h.recovery>0)return false;
  if(action==='guard'){
    if(h.guarding||f.cd.guard>0||h.attack||(h.guardStrength??100)<=0)return false;
    interrupt(h);h.aiming=false;h.a=yaw;
    f.guard=.15;f.perfect=h.weapon?.parry??.2;f.cd.guard=.38;
    h.guarding=true;h.action='guard';return true;
  }
  if(action==='press'&&h.guarding&&!(h.riposte>0)){
    if((h.guardStrength??100)<26||h.bashWait>0||h.air)return false;
    h.guardStrength=(h.guardStrength??100)-26;h.bashWait=1.1;
    h.guarding=false;f.guard=f.perfect=0;h.combo=h.comboTime=0;
    const a=h.attack={...cut(h),bash:true,scale:2,thrust:true,finisher:false,
      power:16,duration:.36,reach:1.08,time:.036,recovery:.25};
    h.action='slash';h.phase=.1;h.a=a.heading;f.cd.slash=a.duration-a.time;
    return true;
  }
  if(action==='press'&&h.guarding&&h.riposte>0){
    h.guarding=false;f.guard=f.perfect=0;
  }
  if(h.attack||h.guarding||f.cd.slash>0)return false;
  if(action==='press'&&!h.charging){
    interrupt(h);h.aiming=false;h.charging=true;h.action='charge';h.a=yaw;return true;
  }
  if(action==='release'&&h.charging){
    const a=h.attack=cut(h);
    h.action='slash';h.phase=a.time/a.duration;h.a=a.heading;h.lastSide=a.side;
    h.charging=false;h.held=h.charge=h.riposte=0;
    f.cd.slash=a.duration-a.time;return true;
  }
  return false;
}
function updateCaptain(f,dt,emit){
  const h=f.hero;
  h.comboTime=max(0,(h.comboTime||0)-dt);
  h.bashWait=max(0,(h.bashWait||0)-dt);
  if(!h.comboTime)h.combo=0;
  h.riposte=max(0,(h.riposte||0)-dt);
  h.dashTime=max(0,(h.dashTime||0)-dt);
  h.recovery=max(0,(h.recovery||0)-dt);
  h.guardStrength=min(100,(h.guardStrength??100)+(h.guarding||h.stun>0?0:dt*23));
  if(h.swing||h.swimming||h.climb||h.stair||h.onSteps||h.mount){
    if(h.charging||h.guarding||h.evade||h.attack){
      interrupt(h);h.attack=null;h.evade=null;f.guard=f.perfect=0;
    }
    h.stun=max(0,h.stun-dt);
    return;
  }
  if(h.evade){
    const a=h.evade,t=a.t;a.t=clamp(t+dt/.29);
    const k=(1-t)**2-(1-a.t)**2;
    step(f,h,k*a.x,k*a.z);h.phase=a.t;h.action='dodge';
    if(a.t>=1)h.evade=null;
  }else if(h.charging){
    const previous=h.charge;
    h.held=min(1.4,h.held+dt);h.charge=h.held/1.4;
    if(previous<1&&h.charge>=1)emit('parry',h);
    h.a=h.heading??h.a;h.action='charge';h.phase=h.charge;
  }else if(h.guarding){
    h.a=h.heading??h.a;h.action='guard';
    h.guardStrength=max(0,h.guardStrength-dt*1.5);
    if(!h.guardStrength){h.guarding=false;f.guard=f.perfect=0;stagger(h,.64);}
  }else if(h.musket&&!h.attack){
    h.stun=max(0,h.stun-dt);
  }else if(!animate(f,h,dt,emit)){
    if(h.action==='repair'||h.action==='load')return;
    h.action=f.guard>0?'guard':h.air?'jump':'idle';
    if(h.air)h.phase=clamp(h.air.t/.79);
  }
}
function cool(f,dt){
  f.t+=dt;
  for(const k of Object.keys(f.cd))f.cd[k]=max(0,f.cd[k]-dt);
  for(const k of ['guard','perfect','dodge','rallied'])f[k]=max(0,f[k]-dt);
}
export function captainTick(h,dt,emit=silent){
  if(!h)return;
  const f=drill(h);
  cool(f,dt);updateCaptain(f,dt,emit);
}
export function strike(f,action,emit=silent){
  if(!f||f.result||!(action in f.cd)||f.cd[action]>0)return false;
  const u=f.hero;
  if(!u.hp||u.stun>0||(u.attack&&!u.attack.fired&&action!=='dash'))return false;
  if(action==='guard'){
    u.attack=null;f.guard=.48;f.perfect=.21;u.action='guard';
  }else if(action==='dash'){
    u.attack=null;u.action='idle';f.guard=0;f.dodge=.27;
    step(f,u,-sin(u.a)*3.3,-cos(u.a)*3.3);
  }else if(action==='rally'){
    f.rallied=5;u.hp=min(100,u.hp+19);
    for(const a of f.units)if(!a.foe&&a.hp)a.hp=min(a.max,a.hp+24);
    emit('parry',u);
  }else{
    const shot=action==='shoot';
    if(!shot){
      f.chain=f.t-f.lastCut<1.05?(f.chain+1)%3:0;f.lastCut=f.t;
    }
    f.guard=0;
    windup(u,null,shot,shot?60:[21,24,36][f.chain]);
  }
  f.cd[action]=cooldowns[action];return true;
}

function hurt(f,u,v,power,shot,emit){
  if(!v.hp||v.swing||v.swimming)return;
  let blocked=false;
  if(v.hero){
    if(f.dodge>0||(!shot&&v.host!==f.host))return;
    if(!shot&&v.action==='guard'&&cos(bearing(v,u)-v.a)>=cos(70*PI/180)){
      emit('parry',v);
      if(f.perfect>0){
        f.perfect=0;v.riposte=1.35;v.guardStrength=min(100,(v.guardStrength??100)+25);
        stagger(u,.98);step(f,u,sin(u.a)*1.05,cos(u.a)*1.05);return;
      }
      const cost=(u.attack?.heavy?102:power*1.5)/(v.gear?.guard||1);
      v.guardStrength=max(0,(v.guardStrength??100)-cost);
      if(!v.guardStrength||u.attack?.heavy){
        stagger(v,.72);power*=.73;f.guard=f.perfect=0;
      }else{blocked=true;power=min(4,power*.15);}
    }
    power*=1-(v.gear?.armor||0);
    if(f.t<f.bracedUntil)power*=.28;
  }else if(v.brace>0&&!shot){
    emit('parry',v);
    if(v.perfectUntil>f.t){stagger(u,.75);v.counterUntil=f.t+1.1;return;}
    if(u.attack?.bash||u.attack?.finisher||(u.attack?.scale||1)*(u.weapon?.guardBreak||1)>=2){
      v.brace=0;stagger(v,.85);
    }else{blocked=true;power*=.36;}
  }
  if(!v.hero&&v.role?.armor)power*=1-clamp(v.role.armor,0,.65)*(1-(u.weapon?.pierce||0));
  if(!v.hero&&f.host&&v.origin===f.host&&!f.island){
    if(f.host.defenses?.hatches&&Math.hypot(v.x,v.z-.22*f.host.length)<3)power*=.75;
    if(shot&&v.specialist&&f.units.some(m=>m.role?.shield&&m.foe===v.foe&&sameDeck(v,m)&&dist(v,m)<2.5))power*=.68;
  }
  const damage=Math.round(power*(!u.foe&&f.rallied>0?1.33:1));
  v.hp=max(0,v.hp-damage);
  // Spawn the wound before knockback. Guard chip keeps the parry effect alone.
  if(!blocked&&damage>0&&v.hp>0)emit('hit',v);
  if(damage>4){
    // The final part of a committed enemy swing can only be interrupted by
    // a heavy finisher, pistol shot or parry. Light cuts cannot stunlock a crew.
    const scale=shot?1:u.attack?.scale||1;
    if(!v.attack||(!v.hero&&(u.attack?.bash||v.phase<.22||damage>=33)))stagger(v,max(v.stun||0,v.hero?.105:u.hero?(scale>=1.6?.68:.28):.14));
    const a=bearing(u,v),push=u.attack?.bash?1.75:(u.weapon?.knock||1)*(shot?.77:u.hero?.48*scale**1.65:u.attack?.heavy?1.5:.15);
    const dx=-sin(a)*push,dz=-cos(a)*push;
    if(!v.entering&&v.hp>0&&!(push>.95&&knockedOverboard(f,v,dx,dz)))step(f,v,dx,dz);
  }
  if(!shot&&u.hero&&u.attack?.weapon&&!blocked&&damage>0)u.attack.connected=true;
  if(v.hp===0){
    emit('blood',v,u);
    if(v.hero)return;
    if(v.foe)f.foes--;else f.allies--;
    if(!f.siege&&(!v.foe||!f.island)){
      const ship=v.origin||(v.foe?f.opponent:f.flag),roster=v.specialist?'musketeers':v.assault?'assault':'crew';
      if(roster==='crew')ship.crew=max(0,ship.crew-1);
      else loseSpecialist(ship,roster,v.grade,-1,v.role?.id);
      fallenHand(ship,v.station);
    }
  }
}
// Shot collision belongs to the projectile simulation. Applying damage here
// keeps casualty counts, hit reactions and boarding morale in one place.
export function musketHit(f,shooter,victim,power,emit=silent,friendlyFire=false){
  if(!f||f.result||!victim?.hp||!shooter||(!friendlyFire&&shooter.foe===victim.foe)||
     !Number.isFinite(power)||power<=0)return 0;
  const before=victim.hp;
  hurt(f,shooter,victim,power,true,emit);
  return before-victim.hp;
}

const recoilSeconds=.28;
function musketAIRecovery(u,dt){
  u.musket=true;
  if(u.recoil>0){
    u.recoil=max(0,u.recoil-dt);
    u.action='fire';u.phase=1-u.recoil/recoilSeconds;
  }else{
    u.reload=max(0,u.reload-dt);
    u.action='reload';u.phase=clamp(1-u.reload/(u.role?.load||loadSeconds));u.pitch=0;
  }
}
function musketAI(f,u,v,d,dt,emit){
  const role=u.role,load=role?.load||loadSeconds;
  const home=u.specialist&&u.host===u.origin?u.host:null;
  const range=(role?.pellets?13:role?.sniper?69:role?.id==='pirate'?17:39)*(1+(home?.rangeBonus||0));
  const press=f.t>10&&!f.units.some(m=>m.hp&&m.foe===u.foe&&!m.marksman)&&
    f.units.find(m=>m.hp&&m.foe===u.foe)===u;
  const close=role?.bayonet&&u.reload?8:role?.pellets&&!u.reload?1.95:3.25;
  if(press||d<(u.musket?close:5)){
    u.musket=false;u.pitch=0;u.aimAt=null;u.aimTime=0;u.recoil=0;
    // A bayonet remains usable even with an empty barrel.
    if(u.reload>0&&role?.bayonet)u.reload=max(0,u.reload-dt*.3);
    return false;
  }
  u.musket=true;
  if(u.recoil>0){
    u.recoil=max(0,u.recoil-dt);
    u.action='fire';u.phase=1-u.recoil/recoilSeconds;
    return true;
  }
  if(u.reload>0){
    u.reload=max(0,u.reload-dt);
    u.action='reload';u.phase=clamp(1-u.reload/load);u.pitch=0;
    if(u.orders!=='stay'&&(role?.sniper&&d<12||role?.id==='scout'||role?.id==='pirate')){
      const yaw=u.a+(role.sniper?PI:u.side*1.24);
      step(f,u,-sin(yaw)*dt*1.5,-cos(yaw)*dt*1.5);u.move=.56;
    }
    return true;
  }
  u.action='musket';u.pitch=0;
  if(u.orders==='hold'||u.orders==='cover'){
    u.aimAt=null;u.aimTime=0;return true;
  }
  if(d>range||!u.clearShot&&!hasSight(f,u,v)){
    u.aimAt=null;u.aimTime=0;
    return false;
  }
  if(f.t<u.ready)return true;
  if(u.aimAt!==v||!sameDeck(u,u.aimAt)){
    u.aimAt=v;u.aimTime=0;
    const spread=(role?.drift||1)*(1-(home?.accuracyBonus||0));
    u.sight={x:v.x,y:v.y,z:v.z,yaw:drift(.043*spread),rise:drift(.017*spread)};
  }
  const sight=u.sight,duration=role?.aim||.73+.075*(u.variant%4);
  u.aimTime+=dt;u.phase=clamp(u.aimTime/duration);
  if(duration-u.aimTime>.2){
    const k=1-Math.exp(-dt*6);
    for(const axis of ['x','y','z'])sight[axis]+=(v[axis]-sight[axis])*k;
  }
  u.action='aim';u.a=bearing(u,sight)+sight.yaw;
  const distance=dist(u,sight),y=sight.y+chestHeight(v)+distance*sight.rise;
  u.pitch=Math.atan2(u.y+1.44-y,distance);
  if(u.phase===1){
    if(f.siege&&!lineOfFire(f,u,v)||friendInPath(f,u,v)){
      u.aimAt=null;u.aimTime=0;
      if(u.orders!=='stay'){
        step(f,u,cos(u.a)*dt*u.side*3,-sin(u.a)*dt*u.side*3);
        u.move=1;
      }
      return true;
    }
    if(!volleyReady(f,u,d)){u.aimTime=max(0,duration-.23);return true;}
    u.recoil=recoilSeconds;u.reload=load;
    u.action='fire';u.phase=0;u.aimAt=null;u.aimTime=0;
    emit('musket',u,{x:u.x-sin(u.a)*distance,y,z:u.z-cos(u.a)*distance,pitch:u.pitch});
  }
  return true;
}

// Guard and tip positions sampled from the cutlass pose in crew.js. The
// cutting stroke runs from phase .36 to .58, in steps of .02. Ignore the
// windup and recovery even if the blade passes close to a fighter then.
const arc=[
  [-.86,1.42,-.11,-1.65,1.56,-.32],
  [-.82,1.40,-.26,-1.56,1.48,-.62],
  [-.74,1.38,-.42,-1.38,1.39,-.94],
  [-.62,1.36,-.56,-1.10,1.29,-1.22],
  [-.45,1.33,-.67, -.74,1.18,-1.43],
  [-.26,1.31,-.73, -.31,1.12,-1.53],
  [-.06,1.31,-.73,  .13,1.10,-1.51],
  [ .13,1.32,-.68,  .53,1.09,-1.36],
  [ .28,1.32,-.58,  .86,1.08,-1.12],
  [ .40,1.32,-.45, 1.09,1.07, -.82],
  [ .47,1.32,-.31, 1.22,1.06, -.50],
  [ .49,1.32,-.18, 1.27,1.05, -.21]
];
function sweep(f,u,a,previous,emit){
  const stop=a.bash||a.style==='fist'?1:a.weapon?(a.thrust?2:4):u.hero?(a.power>=33?3:2):1;
  if(previous>=.58||u.phase<.36||a.struck.size>=stop)return;
  const first=max(0,(previous-.36)*50),last=min(arc.length-1,(u.phase-.36)*50);
  const left=sin(a.heading),forward=cos(a.heading);
  // A swing may span several ticks. Avoid copying the entire landing
  // party each time. Entering actors can still intercept a weapon.
  const nearby=[],radius=(a.reach||1.72)+.5;
  for(let i=-1;i<f.units.length;i++){
    const v=i<0?f.hero:f.units[i];
    if(v.foe===u.foe||!v.hp||abs(v.x-u.x)>=radius||abs(v.z-u.z)>=radius)continue;
    if(!v.swimming&&!v.swing&&v.host===u.host&&(u.level||0)===(v.level||0)&&
       !a.struck.has(v)&&dist(u,v)<radius)nearby.push(v);
  }
  const solid=a.weapon&&!f.island?deckObstacles(u.host,u.level||0):null;
  // Limit tip travel per sample to about .15 m even on a long frame.
  const steps=max(1,ceil((last-first)*(a.reach>2?6:3)));
  for(let i=0;i<=steps&&(nearby.length||a.weapon);i++){
    const phase=first+(last-first)*i/steps,j=min(arc.length-2,floor(phase));
    const pose=arc[j],next=arc[j+1];
    const blade=a.weapon&&bladePose(a,.36+phase*.02);
    const part=k=>blade?blade[k]:pose[k]+(next[k]-pose[k])*(phase-j);
    const x=part(0),y=part(1),z=part(2),dx=part(3)-x,dz=part(5)-z;
    // A hit against a mast ends the stroke. A later target on the clear
    // side of that mast cannot be struck by the same interrupted swing.
    if(blade){
      const n=ceil(a.reach/.135);
      for(let k=0;k<=n;k++){
        const t=k/n,bx=x+dx*t,bz=z+dz*t;
        const px=u.x+forward*bx+left*bz,pz=u.z-left*bx+forward*bz;
        const py=u.y+y+(part(4)-y)*t-lowered(u);
        if(f.island?ground(f.host,px,pz)==null:solid.some(b=>
          abs(px-b.x)<b.w*.5+.02&&abs(pz-b.z)<b.d*.5+.02&&py<u.host.deck-(u.level||0)*2.65+b.h)){
          u.recovery=.17+a.recovery;u.attack=null;u.action='hurt';u.phase=.2;u.stun=.13;
          emit('parry',{...u,x:px,y:py-1.2,z:pz});return;
        }
      }
    }
    for(const v of nearby){
      if(a.struck.has(v))continue;
      const vx=v.x-u.x,vz=v.z-u.z;
      const rx=forward*vx-left*vz-x,rz=left*vx+forward*vz-z;
      const along=clamp((rx*dx+rz*dz)/(dx*dx+dz*dz));
      if((rx-along*dx)**2+(rz-along*dz)**2>.43**2)continue;
      const height=y+(part(4)-y)*along-lowered(u),level=u.y+height-v.y;
      if(level<.04||level>headHeight(v)||!lineOfFire(f,u,v,height,level))continue;
      hurt(f,u,v,a.power*(a.struck.size?.6:1),false,emit);
      a.struck.add(v);
      if(!u.attack||a.struck.size===stop)return;
    }
  }
}

// Legacy strike('shoot') callers have no live projectile scene. In the
// game both the captain's firearm and officer sidearms use powder rounds.
function pistol(f,u,a,emit){
  const s=sin(a.heading),c=cos(a.heading);
  let nearest=26,hit=null;
  for(const v of [f.hero,...f.units]){
    if(v===u||!v.hp||v.host!==u.host||v.swimming||v.swing)continue;
    const x=v.x-u.x,z=v.z-u.z;
    const cross=x*c-z*s+.12,along=-x*s-z*c;
    if(along<=0||abs(cross)>.39)continue;
    const d=max(0,along-Math.sqrt(.39**2-cross**2));
    const h=u.y+1.42+d*a.slope-v.y;
    if(d>=nearest||h<.04||h>headHeight(v))continue;
    nearest=d;hit=v;
  }
  if(!hit||u.foe===hit.foe)return;
  const end={x:u.x-.12*c-nearest*s,y:u.y+nearest*a.slope,z:u.z+.12*s-nearest*c};
  if(lineOfFire(f,u,end,1.42))hurt(f,u,hit,a.power,true,emit);
}
function animate(f,u,dt,emit){
  const a=u.attack;
  if(u.stun>0){
    u.stun=max(0,u.stun-dt);u.phase=clamp(u.phase+dt*4);return true;
  }
  if(!a)return false;
  const previous=u.phase;
  a.time+=dt;u.phase=min(1,a.time/a.duration);
  if(!a.fired&&u.phase>=(a.shot?.43:.36)){
    a.fired=true;
    if(a.shot&&!u.hero){
      const x=sin(a.heading),z=cos(a.heading);
      emit('musket',u,{x:u.x-.12*z-26*x,z:u.z+.12*x-26*z,
        y:u.y+1.42+26*a.slope,pistol:a.power,yaw:a.heading});
    }else{
      emit(a.shot?'pistol':'slash',u);
      if(a.shot)pistol(f,u,a,emit);
    }
  }
  if(!a.shot)sweep(f,u,a,previous,emit);
  if(u.attack&&u.phase>=1){
    if(u.hero&&a.weapon){
      // Count one contact per swing. Missing, being parried, changing
      // weapon or committing to a heavy attack breaks the sequence.
      u.combo=a.connected&&!a.finisher&&a.charge<.25/1.4&&!a.counter&&!a.bash?a.combo:0;
      u.comboTime=u.combo?1.05:0;u.comboWeapon=a.weapon.id;
    }
    if(a.weapon)u.recovery=a.struck.size?a.recovery*.25:a.recovery+.48*a.charge**2;
    u.attack=null;u.action='idle';
  }
  return true;
}
// Decide a few times per second. Animation, collisions and short-range
// reactions still run on every simulation step.
function incoming(f,u){
  const balls=f.hero.voyage?.balls;
  if(!balls?.length||f.island||u.level||u.orders==='stay'||u.evading>0||u.evadeAgain>f.t)return;
  const h=u.host,c=cos(h.a),s=sin(h.a),x=h.x+u.x*c+u.z*s,z=h.z+u.z*c-u.x*s;
  for(const b of balls){
    const dx=x-b.x,dz=z-b.z;
    if(abs(dx)>68||abs(dz)>68||b.source===h.id)continue;
    const vx=b.vx+h.speed*s,vz=b.vz+h.speed*c;
    const t=(dx*vx+dz*vz)/(vx*vx+vz*vz||1);
    if(t<.15||t>.55||t>b.life)continue;
    const y=b.y+(b.vy-.5*(b.gravity||9.81)*t)*t;
    if(y<u.y-.7||y>u.y+2.3||hypot(dx-vx*t,dz-vz*t)>1.54)continue;
    // Step perpendicular to the predicted path, toward the nearest edge
    // of the danger area. Deck collision can still trap a crowded sailor.
    const angle=Math.atan2(vx,vz)-h.a;
    const dir=dx*vz<dz*vx?-1:1;
    u.evadeX=cos(angle)*dir;u.evadeZ=-sin(angle)*dir;
    u.evading=.24;u.evadeAgain=f.t+1.75;
    u.aimAt=null;u.aimTime=0;u.brace=0;
    return;
  }
}
function think(f,u){
  const s=u.origin||(u.foe?f.opponent:f.flag);
  const next=s.soldierOrder||'free';
  if(u.orders!==next){
    u.orders=next;
    u.post=next==='stay'?{x:u.x,z:u.z}:null;
    u.path=null;
  }
  incoming(f,u);
  const roster=f.siege&&u.foe&&f.leaders||f.units;
  u.leader=roster.find(v=>v!==u&&v.foe===u.foe&&v.officer&&sameDeck(u,v));
  u.target=closest(f,u);
  const distant=f.siege&&f.units.length>50&&(!u.target||dist(u,u.target)>15);
  u.thinkAt=f.t+(distant?.46:.27)-.06*(u.foe?(f.difficulty??1):1)+.017*(u.variant%5);
  u.goal=null;
  const v=u.target;if(!v)return;
  const d=dist(u,v);
  // Take cover on the far side of a fitting from the observed shooter.
  const seeking=next==='cover'||(v.aiming||v.aimAt===u)&&(u.reload>0&&u.role||!u.marksman)&&u.style!=='aggressive'||u.role?.id==='pirate'&&u.reload;
  if(seeking&&!f.island&&d>3){
    let nearest=8;
    for(const b of deckObstacles(u.host,u.level||0)){
      if(b.h<.8)continue;
      const a=bearing(v,b);
      const p={x:b.x-sin(a)*(b.w*.5+.55),z:b.z-cos(a)*(b.d*.5+.55)};
      const r=dist(u,p);
      if(r<nearest&&clearLine(u.host,u.level||0,u,p)){
        nearest=r;u.goal=p;
      }
    }
    if(u.goal)return;
  }
  if(next==='stay')u.goal=u.post;
  else if(next==='follow'&&sameDeck(u,f.hero)&&dist(u,f.hero)>3.3)u.goal=f.hero;
  else if(u.role?.shield&&s===f.host&&d>3){
    const ally=f.units.find(m=>m.specialist&&m.foe===u.foe&&sameDeck(u,m)&&dist(u,m)<7);
    if(ally&&dist(u,ally)>1.25)u.goal=ally;
  }else if(!f.island&&(next==='defend'||u.role?.pellets&&d>13||s===f.host&&
    s.defense!=='repel'&&(u.role?.guardian||s.defense==='fortify'&&u.variant%3===0)&&d>4&&f.foes>1)){
    u.goal=freePoint(u.host,u.level||0,u.side*1.68,u.host.length*.22-1.68);
  }else if(u.style==='marine'&&u.leader&&u.leader.hp<u.leader.max*.63&&dist(u,u.leader)>2.4){
    u.goal=u.leader;
  }else if(u.style==='officer'&&u.hp<u.max*.33&&d<5){
    u.goal=f.units.find(m=>m!==u&&m.foe===u.foe&&sameDeck(u,m)&&dist(m,v)>d+2);
  }
}

// Paths to the court use the middle street or the nearest actual breach.
// Staging on either side of a wall avoids steering diagonally into its edge.
function march(f,u,dt){
  const p=f.host,zone=f.zones[0],v=u.target;
  const threatened=f.t<(f.suppressed||0);
  let goal=u.foe?u.marchPost:assaultGoal(f,u);
  const forming=u.foe&&u.drilled&&f.ordered&&goal&&dist(u,goal)>1.65;
  if(v){
    const distance=dist(u,v);
    if(distance<5)return false;
    if((!threatened||!u.foe)&&(!forming||distance<10)){
      if(u.marksman&&distance<(u.role?.sniper?69:39)&&hasSight(f,u,v)){
        u.clearShot=true;return false;
      }
      if(u.foe&&distance<14&&goal!==zone)return false;
    }
  }
  if(!u.foe&&u.orders==='stay')goal=u.post;
  if(!u.foe&&u.orders==='follow'&&f.hero.hp)goal=f.hero;
  if(!goal)return true;
  const front=f.fronts&&u.wing&&(goal===zone||goal===u.flankPost||goal===f.fronts[u.wing+1]);
  const waypoint=front&&dist(u,goal)>5?frontStep(f,u,goal):null;
  if(waypoint)goal=waypoint;
  else if(goal===zone)goal={x:Math.sin(u.variant*2.4)*2.45,z:zone.z+Math.cos(u.variant*2.4)*2.45};
  if(!front){
    const towards=Math.sign(goal.z-u.z);
    if(f.fronts&&!u.foe&&u.wing===0&&u.z>p.r*.7&&u.orders!=='stay'&&u.orders!=='follow'){
      goal={x:Math.sign(u.x)*p.r*(.066+(u.variant%6)*.018),z:p.r*.68};
    }else if(!u.foe&&u.z>p.r*.72&&Math.abs(u.x)>2)goal={x:u.side*1.2,z:Math.max(p.r*.73,u.z-1)};
    else for(const z of [p.r*.64,p.r*.42]){
      if((goal.z-z)*towards<=0||(z-u.z)*towards<-.9||z===p.r*.42&&p.level<3)continue;
      let x=1.18*u.side;
      for(const c of f.breaches)if(c.z===z&&Math.abs(c.x-u.x)<Math.abs(x-u.x))x=c.x;
      goal={x,z:z+(Math.abs(u.x-x)>.56?-1.7:2)*towards};break;
    }
  }
  const d=dist(u,goal);
  if(d<.36){
    if(u.foe&&u.marksman){u.a=PI;u.action='musket';}
    return true;
  }
  const k=Math.min(1,(u.role?.speed||3.36)*dt/d);
  u.a=bearing(u,goal);u.move=1;u.action='idle';
  let dx=(goal.x-u.x)*k,dz=(goal.z-u.z)*k;
  if(f.fronts){
    let sx=0,sz=0;
    for(const m of neighbors(f,u)){
      if(m===u||u.foe!==m.foe||!sameDeck(u,m))continue;
      const x=u.x-m.x,z=u.z-m.z,r=x*x+z*z;
      if(r>1.32)continue;
      const pressure=(1.32-r)/max(.16,Math.sqrt(r));
      sx+=x*pressure;sz+=z*pressure;
    }
    const push=dt*min(1.8,2.35/max(.1,hypot(sx,sz)));
    dx+=sx*push;dz+=sz*push;
  }
  step(f,u,dx,dz);
  return true;
}
function ai(f,u,dt,emit){
  if(u.aimAt&&(u.action!=='aim'||u.move||u.entering||u.swimming||u.swing)){u.aimAt=null;u.aimTime=0;}
  if(u.entering||u.swimming||u.swing)return;
  u.clearShot=false;
  u.move=0;
  const host=u.host||f.host,level=u.level||0;
  if(!f.island&&!clearLine(host,level,u,u)){
    Object.assign(u,freePoint(host,level,u.x,u.z));
    u.path=null;
  }
  if(animate(f,u,dt,emit))return;
  if(u.disrupted>f.t){u.action='guard';u.a+=dt*u.side*.64;return;}
  if(u.target&&!sameDeck(u,u.target)||f.t>=u.thinkAt||!u.orders||u.orders!==((u.origin||(u.foe?f.opponent:f.flag)).soldierOrder||'free'))think(f,u);
  if(u.evading>0&&u.evadeX!=null){
    u.evading=max(0,u.evading-dt);
    step(f,u,u.evadeX*dt*6.8,u.evadeZ*dt*6.8);
    u.move=1;u.action='idle';
    if(!u.evading)u.evadeX=u.evadeZ=null;
    return;
  }
  if(f.siege&&u.marksman&&!u.target){
    if(u.recoil>0||u.reload>0){
      musketAIRecovery(u,dt);
      return;
    }
    if(u.seaAim)return;
  }
  if(f.siege&&march(f,u,dt)){
    if(u.marksman){u.aimAt=null;u.aimTime=0;if(u.move)u.action='musket';}
    return;
  }
  const v=u.target;
  if(!v){u.action=u.musket?'musket':'idle';return;}
  const d=dist(u,v),role=u.role,style=u.style;
  const difficulty=u.foe?(f.difficulty??1):1;
  u.a=bearing(u,v);u.phase=0;
  if(u.brace>0){u.brace-=dt;u.action='guard';return;}
  u.action='idle';
  if(u.evading>0){
    u.evading=max(0,u.evading-dt);
    step(f,u,cos(u.a)*u.side*dt*7,-sin(u.a)*u.side*dt*7);
    u.move=1;return;
  }
  const thrust=role?.bayonet||role?.pike,reach=role?.pike?2.59:role?.bayonet?2.22:1.74;
  // A duelist reacts to a tell with a finite delay and cannot chain
  // sidesteps or parries. An aggressive sailor tries to interrupt it.
  if(d<2.65&&(v.attack&&!v.attack.shot||v.charging)){
    if(u.reaction==null)u.reaction=f.t+.21-.046*difficulty+Math.random()*.08;
    if(f.t>=u.reaction&&f.t>=(u.reactAgain||0)){
      u.reactAgain=f.t+1.3+Math.random()*.7;
      if(style==='duelist'&&(v.charging||v.attack?.heavy)&&u.orders!=='stay'){
        u.evading=.23;u.side=-u.side;return;
      }
      if(style==='defensive'||style==='duelist'||style==='officer'){
        u.brace=.53;u.action='guard';
        u.perfectUntil=style==='duelist'?f.t+.15:0;
        return;
      }
      if(style==='aggressive'&&v.charging)u.next=min(u.next,f.t);
    }
  }else u.reaction=null;
  const atPost=!u.goal||dist(u,u.goal)<(u.goal===f.hero?2.5:.72);
  if(u.marksman&&(atPost||d<=3.3)&&musketAI(f,u,v,d,dt,emit))return;
  if(f.island&&d<4&&!lineOfFire(f,u,v)){
    const side=u.x>0?-1:1,dz=abs(u.x)<1?Math.sign(v.z-u.z):0;
    step(f,u,abs(u.x)<1?0:side*dt*2.7,dz*dt*2.7);
    u.move=1;return;
  }
  const goal=u.goal&&d>reach?u.goal:v;
  if(!f.island&&!clearLine(host,level,u,goal)){
    if(!u.path||f.t>u.rethink){
      u.path=pathTo(host,level,u,goal)||[];
      u.rethink=f.t+.72+.04*(u.variant%5);
    }
    const p=u.path[0];
    if(p){
      const walk=min(dt*(role?.speed||2.8),dist(u,p));
      u.a=bearing(u,p);u.move=1;
      step(f,u,-sin(u.a)*walk,-cos(u.a)*walk);
      if(dist(u,p)<.01)u.path.shift();
      return;
    }
  }else u.path=null;
  if(f.t>=u.pistol&&u.orders!=='hold'&&d>3&&d<19&&lineOfFire(f,u,v)&&!friendInPath(f,u,v)){
    u.pistol=f.t+firearmReload(6.5);u.next=f.t+1.45;
    windup(u,v,true,14);return;
  }
  const riposte=u.counterUntil>f.t;
  if(d<reach&&(f.t>=u.next||riposte)){
    const heavy=style==='heavy'&&u.turn%2===1||v.guarding&&style!=='duelist'&&Math.random()<.55;
    const bonus=u.leader&&dist(u,u.leader)<6&&u.leader.role?.style==='officer'?1.12:1;
    const base=role?role.cut+3*(u.grade-1):u.officer?19:u.assault?fighterSkill(u.grade).cut:u.foe?13:11;
    u.turn++;
    u.next=f.t+(heavy?1.82:style==='aggressive'?.89:1.11)+Math.random()*.31+.1*(1-difficulty);
    windup(u,v,false,base*bonus*(riposte?1.62:heavy?1.54:1));
    if(thrust)Object.assign(u.attack,{weapon:role,side:1,thrust:true,reach,charge:0,recovery:.1});
    if(heavy){u.attack.duration=1.35;u.attack.heavy=true;u.attack.scale=2;}
    if(riposte||v.recovery>0||v.charging&&style==='aggressive')u.attack.duration*=.71;
    u.counterUntil=0;
    return;
  }
  if(atPost&&(u.goal||u.orders==='cover')){
    u.action='guard';u.brace=.16;return;
  }
  let dx=0,dz=0;
  const speed=role?.speed||((u.assault?3.6:u.foe?2.5:3.05)+.17*(u.variant%3));
  if(goal!==v){
    u.a=bearing(u,goal);
    dx=-sin(u.a)*speed;dz=-cos(u.a)*speed;
  }else if(d>reach-.28||style==='duelist'||v.guarding){
    let flank=clamp((d-1.6)*.26,0,.32)*u.side;
    if(d<3.2&&(v.guarding||style==='duelist'))flank=u.side*(d<reach?1.69:.72);
    if(!f.island&&flank&&!clearLine(host,level,u,{x:u.x-sin(u.a+flank)*.55,z:u.z-cos(u.a+flank)*.55}))flank=0;
    dx=-sin(u.a+flank)*speed;dz=-cos(u.a+flank)*speed;
  }
  for(const m of neighbors(f,u)){
    const r2=(u.x-m.x)**2+(u.z-m.z)**2;
    if(r2>9||m===u)continue;
    if(r2>1.05**2&&(!m.aimAt||m.foe!==u.foe))continue;
    if(!sameDeck(u,m))continue;
    const r=Math.sqrt(r2);
    if(r<3&&u.foe===m.foe&&m.aimAt&&sin(m.a)*(m.x-u.x)+cos(m.a)*(m.z-u.z)>0){
      const across=(u.x-m.x)*cos(m.a)-(u.z-m.z)*sin(m.a);
      if(abs(across)<.58){dx+=cos(m.a)*2*u.side;dz-=sin(m.a)*2*u.side;}
    }
    if(r>1.05)continue;
    const k=(1.05-r)*5/max(.12,r);dx+=(u.x-m.x)*k;dz+=(u.z-m.z)*k;
  }
  if(sameDeck(u,f.hero)&&dist(u,f.hero)<.84){dx+=(u.x-f.hero.x)*5;dz+=(u.z-f.hero.z)*5;}
  u.move=clamp(hypot(dx,dz)/2.8);
  if(u.move>.01)step(f,u,dx*dt,dz*dt);
}

export function fightTick(f,dt,emit=silent){
  if(f.result)return f.result;
  const boarding=f.members&&!f.defending;
  if(boarding&&!f.landed&&!f.sent)return '';
  const h=f.hero;
  cool(f,dt);updateCaptain(f,dt,emit);
  if(f.siege){organize(f);musterLines(f);}
  for(const u of f.units)if(u.hp>0&&!u.swimming&&!u.swing)ai(f,u,dt,emit);
  if(f.siege){
    let foes=0,allies=0;
    for(const u of f.units)if(u.hp>0){if(u.foe)foes++;else allies++;}
    f.foes=foes;f.allies=allies;
    if(h.host&&!h.hp)return 'lose';
    return raiseColors(f,dt)?'win':'';
  }
  const aboard=h.host===f.host&&!h.swimming&&!h.swing;
  let held=0;
  for(const zone of f.zones){
    let control=aboard&&!h.level&&dist(h,zone)<zone.radius?2:0;
    for(const u of f.units)if(u.hp&&u.host===f.host&&!u.level&&!u.swimming&&dist(u,zone)<zone.radius)control+=u.foe?-1:1;
    zone.progress=clamp(zone.progress+dt*clamp(control,-2,2)*.26);
    if(zone.progress===1)held++;
  }
  // Include relief still coming up the stairs. Hull casualties and the
  // regular watch count are separate from the fighters we must defeat.
  const reserves=boarding?f.guardReserve?.length||0:0;
  if(boarding||f.cutOff)f.foes=f.members.filter(u=>u.foe&&u.hp>0).length;
  if(f.cutOff){
    // No surrender or simultaneous-death prize once the return line is gone.
    if(!h.hp)f.result='lose';
    else if(aboard&&!f.foes&&!reserves){f.result='win';emit('victory',h);}
    return f.result;
  }
  const citadel=boarding&&f.host.role==='citadel';
  f.resolve=max(0,100-82*(f.starting-f.foes)/max(1,f.starting+reserves)-held*(citadel?9:23));
  // A simultaneous final hit still wins on the prize. A captain who
  // drowns before getting back aboard cannot claim it.
  const remote=f.sent&&h.host===f.flag&&!h.swimming&&!h.swing;
  const foothold=remote&&f.units.some(u=>!u.foe&&u.hp>0&&u.host===f.host&&!u.swimming);
  if(remote&&!f.members.some(u=>!u.foe&&u.hp>0))return f.result='lose';
  const cleared=boarding&&aboard&&!f.foes&&!reserves;
  if(!h.hp&&!cleared)f.result='lose';
  else if((aboard||foothold||f.defending)&&(!f.foes&&!reserves||
    (held>=(citadel?3:2)&&(!citadel||!reserves)&&f.resolve<=0))){
    f.surrendered=f.foes>0;
    f.resolve=0;f.result='win';emit('victory',h);
  }
  return f.result;
}
