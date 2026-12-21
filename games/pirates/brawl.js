// Self-contained boarding and shore-party simulation. All positions are local
// to the prize or island, so maneuvers and waves cannot displace a fighter.
import { bearing, clamp, classes, dist } from './voyage.js';
import { ground } from './islands.js';
import { freePoint,walkDeck,clearLine,pathTo } from './traversal.js';
import { gradeAt,fighterSkill,loseSpecialist } from './volunteers.js';
import { assaultLimit } from './stations.js';
import { crewProfile } from './opposition.js';
import { cuts, cutlassPose, cutStart, cutEnd } from './cutlass.js';

const {sin,cos,min,max,ceil,floor,abs,hypot,PI} = Math;
const drift=amount=>(Math.random()*2-1)*amount;
const silent=()=>{};
const cooldowns={shoot:4.5,guard:.52,dash:2.6,rally:16};
const available=(n,limit)=>max(0,min(limit,floor(n)));

// The regular detachment leaves at least four hands on the flagship.
export const boardingHands=flag=>available(flag.crew-4,min(9,ceil(Math.sqrt(flag.crew)*.42)+(flag.order==='Board'?3:0)));

// A depleted crew must still sail and man the guns. Scale the regular
// detachment with its remaining hands, then count each specialist once.
function defendersOnWatch(s){
  const full=classes[s.kind].crew;
  const watch=min(14,ceil(2+Math.sqrt(full)*.61));
  return available(s.crew,ceil(watch*clamp(s.crew/full)));
}
const assaultParty=s=>available(s.assault||0,assaultLimit(s));
export function defenderCount(s){
  return defendersOnWatch(s)+assaultParty(s)+(s.musketeers||0);
}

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
  return start;
}

export function begin(host,flag,hero,island=false,opponent=host){
  const span=island?host.r:host.length;
  // Keep the arrival clear of the stair lip so both sides can reach the captain.
  if(island)hero.y=ground(host,hero.x,hero.z)??hero.y;
  else{
    Object.assign(hero,freePoint(host,0,hero.x,hero.z));
    hero.y??=host.deck;
  }
  // Assault fighters have their own berths. Muster adds the defending
  // specialists separately, with their real rail positions and weapons.
  const regulars=boardingHands(flag);
  const defenders=island?min(13,4+host.level+ceil(host.fort*.036)):defendersOnWatch(opponent);
  const allies=regulars+assaultParty(flag);
  const foes=defenders+(island?0:assaultParty(opponent));
  const tier=island?1:crewProfile(opponent).tier;
  const zones=(island?['Quay','Market','Fort']:['Helm','Guns','Bow']).map((name,i)=>({
    name,x:0,z:(island?[.72,.53,.315]:[.25,0,-.265])[i]*span,
    progress:0,radius:clamp(span*(island?.075:.1),2.4,5.8)
  }));
  const fight={host,opponent,flag,hero,island,tier,units:[],allies,foes,zones,resolve:100,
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
      }else{
        z=clamp(z,-span*.4,span*.388);
        const spawn=deploy(fight,x,z);
        if(spawn){x=spawn.x;z=spawn.z;}
      }
      const officer=foe&&i===base-1&&base>3;
      // Space the gun crews through the rear ranks, even in a small party.
      const marksman=!assault&&(base===1||i%3===1)&&!(officer&&tier>1);
      const grade=assault?gradeAt(foe?opponent:flag,'assault',slot):1;
      const skill=foe?tier:1;
      const hp=assault?fighterSkill(max(grade,skill)).hp:
        officer?115+18*(skill-1):foe?66+min(16,opponent.kind??host.level)+12*(skill-1):65+min(12,flag.xp||0);
      fight.units.push({
        host,foe,tier:skill,x,z,y:island?ground(host,x,z):host.deck,a:foe?PI:0,move:0,
        hp,max:hp,grade,assault,variant:assault?1+slot%3*2:i+(foe?2:0),color:foe?opponent.color:flag.color,
        marksman,musket:marksman,pitch:0,ready:.24+.08*(i%4),
        reload:0,recoil:0,aimTime:0,aimAt:null,
        officer,action:marksman?'musket':'idle',phase:0,stun:0,attack:null,next:.32+.17*(i%4),
        pistol:officer&&!marksman?1.25:Infinity,side,turn:0,brace:0
      });
    }
  }
  return fight;
}

function closest(f,u,reach=Infinity){
  let found=null;
  if(u.foe&&f.hero.hp>0&&dist(u,f.hero)<=reach){found=f.hero;reach=dist(u,found);}
  for(const other of f.units){
    if(!other.hp||other.foe===u.foe)continue;
    const d=dist(u,other);
    if(d<reach){found=other;reach=d;}
  }
  return found;
}

// Substep dashes, knockback and normal travel against the same walkable floor.
function step(f,u,dx,dz){
  const n=max(1,ceil(hypot(dx,dz)/.32)),h=f.host;
  if(!f.island){walkDeck(h,u,dx,dz,0);return;}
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
  if(!f.island)return clearLine(f.host,0,u,v,min(start,end)-f.host.deck,.05);
  const n=ceil(dist(u,v)/.23);
  for(let i=1;i<n;i++){
    const p=i/n,y=ground(f.host,u.x+(v.x-u.x)*p,u.z+(v.z-u.z)*p);
    if(y==null||y>=start+(end-start)*p)return false;
  }
  return true;
}
function windup(u,v,shot,power,cut=null){
  // Both the captain and bots commit to a heading before the weapon moves.
  // A sidestep can evade the blow and another sailor can intercept it.
  const experience=(u.tier||1)-1;
  if(v)u.a=bearing(u,v)+drift((shot?.058:.12)*(1-.16*experience));
  u.action=shot?'shoot':cut.name;u.phase=0;
  const duration=shot?(u.hero?.37:.89):u.hero?cut.duration:
    cut.duration+.33-(u.assault?.10:0)-.06*experience;
  u.attack={shot,cut,power,time:0,duration,fired:false,heading:u.a,
    slope:shot&&v?(v.y-u.y-.18)/max(1,dist(u,v))+drift(.029):0,
    struck:new Set()};
}
function stagger(u,time){
  u.attack=null;u.stun=time;
  if(u.marksman){u.aimAt=null;u.aimTime=0;}
  if(!u.hero||!u.musket){u.action='hurt';u.phase=0;}
}

export function strike(f,action,emit=silent){
  if(!f||f.result||!Object.hasOwn(f.cd,action)||f.cd[action]>0)return false;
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
  }else if(action==='slash'){
    f.guard=0;
    f.chain=f.t-f.lastCut<1.05?(f.chain+1)%cuts.length:0;f.lastCut=f.t;
    const cut=cuts[f.chain];
    windup(u,null,false,cut.power,cut);
    f.cd.slash=cut.duration+.02;
    return true;
  }else{
    f.guard=0;
    windup(u,null,true,60);
  }
  f.cd[action]=cooldowns[action];return true;
}

function hurt(f,u,v,power,shot,emit){
  if(!v.hp)return;
  if(v.hero){
    if(f.dodge>0)return;
    if(!v.musket&&v.action==='guard'&&!shot){
      v.a=bearing(v,u);emit('parry',v);
      if(f.perfect>0){stagger(u,.98);step(f,u,sin(u.a)*1.05,cos(u.a)*1.05);return;}
      power=2;
    }
  }else if(v.brace>0&&!shot){
    v.brace=0;
    if(u.attack?.cut?.name!=='overhead'){emit('parry',v);power*=.36;}
  }
  const damage=Math.round(power*(!u.foe&&f.rallied>0?1.33:1));
  v.hp=max(0,v.hp-damage);
  if(damage>4){
    // The final part of a committed enemy swing can only be interrupted by
    // a heavy finisher, pistol shot or parry. Light cuts cannot stunlock a crew.
    if(!v.attack||(!v.hero&&(v.phase<.22||damage>=33)))stagger(v,v.hero?.105:u.hero?.28:.14);
    const a=bearing(u,v),push=shot?.77:u.hero?.48:.15;
    if(!v.entering)step(f,v,-sin(a)*push,-cos(a)*push);
    emit('hit',v);
  }
  if(v.hp===0){
    emit('blood',v);
    if(v.hero)return;
    if(v.foe)f.foes--;else f.allies--;
    if(!v.foe||!f.island){
      const ship=v.foe?f.opponent:f.flag,roster=v.specialist?'musketeers':v.assault?'assault':'crew';
      if(roster==='crew')ship.crew=max(0,ship.crew-1);
      else loseSpecialist(ship,roster,v.grade);
      if(v.station&&!v.specialist&&!v.station.id.startsWith('watch:'))ship.detached?.delete(v.station.id);
    }
  }
}
// Shot collision belongs to the projectile simulation. Applying damage here
// keeps casualty counts, hit reactions and boarding morale in one place.
export function musketHit(f,shooter,victim,power,emit=silent){
  if(!f||f.result||!victim?.hp||!shooter||shooter.foe===victim.foe||
     !Number.isFinite(power)||power<=0)return 0;
  const before=victim.hp;
  hurt(f,shooter,victim,power,true,emit);
  return before-victim.hp;
}

const loadSeconds=4.05, recoilSeconds=.28;
function musketAI(f,u,v,d,dt,emit){
  // Once the melee line falls, one marksman presses forward with a cutlass
  // while the others cover the approach. Avoid a permanent ranged standoff.
  const press=f.t>10&&!f.units.some(m=>m.hp&&m.foe===u.foe&&!m.marksman)&&
    f.units.find(m=>m.hp&&m.foe===u.foe)===u;
  // Re-equip only after the enemy backs away. Preserve an unfinished reload
  // while the sword is in use, and require a fresh sight picture afterwards.
  if(press||d<(u.musket?3.25:5)){
    u.musket=false;u.pitch=0;u.aimAt=null;u.aimTime=0;u.recoil=0;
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
    u.action='reload';u.phase=1-u.reload/loadSeconds;u.pitch=0;
    return true;
  }
  u.action='musket';u.pitch=0;
  if(d>39||!lineOfFire(f,u,v)){
    u.aimAt=null;u.aimTime=0;
    return false;
  }
  if(f.t<u.ready)return true;
  if(!u.aimAt || !u.aimAt.hp || dist(u,u.aimAt)>39 || !lineOfFire(f,u,u.aimAt)){
    u.aimAt=v;u.aimTime=0;
    const spread=1-.18*((u.tier||1)-1);
    u.sight={x:v.x,y:v.y,z:v.z,yaw:drift(.043*spread),rise:drift(.017*spread)};
  }
  const target=u.aimAt,sight=u.sight;
  const duration=.73+.075*(u.variant%4);
  u.aimTime+=dt;u.phase=clamp(u.aimTime/duration);
  // Track with some delay, then hold the aim through the trigger pull.
  if(duration-u.aimTime>.2){
    const k=1-Math.exp(-dt*6);
    for(const axis of ['x','y','z'])sight[axis]+=(target[axis]-sight[axis])*k;
  }
  u.action='aim';u.a=bearing(u,sight)+sight.yaw;
  const range=dist(u,sight),y=sight.y+1.18+range*sight.rise;
  u.pitch=Math.atan2(u.y+1.44-y,range);
  if(u.phase===1){
    u.recoil=recoilSeconds;u.reload=loadSeconds;
    u.action='fire';u.phase=0;u.aimAt=null;u.aimTime=0;
    emit('musket',u,{x:u.x-sin(u.a)*range,y,z:u.z-cos(u.a)*range,pitch:u.pitch});
  }
  return true;
}

// Sweep the actual grip-to-tip segment, even when a frame skips across
// the entire active strike. Windup and follow-through cannot deal damage.
function sweep(f,u,a,previous,emit){
  const stop=u.hero?a.cut.targets:1;
  if(previous>=cutEnd||u.phase<cutStart||a.struck.size>=stop)return;
  const first=max(previous,cutStart),last=min(u.phase,cutEnd);
  const left=sin(a.heading),forward=cos(a.heading);
  const nearby=[f.hero,...f.units].filter(v=>v.hp&&u.foe!==v.foe&&
    !a.struck.has(v)&&dist(u,v)<2.4);
  // Limit tip travel per sample to about .15 m even on a long frame.
  const steps=max(1,ceil((last-first)*160));
  for(let i=0;i<=steps&&nearby.length;i++){
    const phase=first+(last-first)*i/steps;
    const [x,y,z,tipX,tipY,tipZ]=cutlassPose(a.cut.name,phase);
    const dx=tipX-x,dz=tipZ-z;
    for(const v of nearby){
      if(a.struck.has(v))continue;
      const vx=v.x-u.x,vz=v.z-u.z;
      const rx=forward*vx-left*vz-x,rz=left*vx+forward*vz-z;
      const along=clamp((rx*dx+rz*dz)/(dx*dx+dz*dz));
      if((rx-along*dx)**2+(rz-along*dz)**2>.43**2)continue;
      const height=y+(tipY-y)*along,level=u.y+height-v.y;
      if(level<.04||level>1.9||!lineOfFire(f,u,v,height,level))continue;
      hurt(f,u,v,a.power*(a.struck.size?.6:1),false,emit);
      a.struck.add(v);
      if(!u.attack||a.struck.size===stop)return;
    }
  }
}

// The pistol traces a single 26 m shot. An intervening ally stops it safely.
function pistol(f,u,a,emit){
  const s=sin(a.heading),c=cos(a.heading);
  let nearest=26,hit=null;
  for(const v of [f.hero,...f.units]){
    if(v===u||!v.hp)continue;
    const x=v.x-u.x,z=v.z-u.z;
    const cross=x*c-z*s+.12,along=-x*s-z*c;
    if(along<=0||abs(cross)>.39)continue;
    const d=max(0,along-Math.sqrt(.39**2-cross**2));
    const h=u.y+1.42+d*a.slope-v.y;
    if(d>=nearest||h<.04||h>1.89)continue;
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
  u.a=a.heading;
  const previous=u.phase;
  a.time+=dt;u.phase=min(1,a.time/a.duration);
  if(!a.fired&&u.phase>=(a.shot?.43:cutStart)){
    a.fired=true;emit(a.shot?'pistol':'slash',u);
    if(a.shot)pistol(f,u,a,emit);
  }
  if(!a.shot)sweep(f,u,a,previous,emit);
  if(u.phase>=1){u.attack=null;u.action='idle';}
  return true;
}
function ai(f,u,dt,emit){
  u.move=0;
  // A moving target can pull the last segment of a route across the
  // very corner of a hatch or mast. Recover before either axis locks.
  if(!f.island&&!clearLine(f.host,0,u,u)){
    Object.assign(u,freePoint(f.host,0,u.x,u.z));
    u.path=null;
  }
  if(animate(f,u,dt,emit))return;
  const v=closest(f,u);if(!v)return;
  const d=dist(u,v);
  u.a=bearing(u,v);u.phase=0;
  if(u.brace>0){u.brace-=dt;u.action='guard';return;}
  u.action='idle';
  if(u.marksman&&musketAI(f,u,v,d,dt,emit))return;
  // Route around the quay's barrels and stalls via the clear central street.
  if(f.island&&d<4&&!lineOfFire(f,u,v)){
    const side=u.x>0?-1:1;
    const dz=abs(u.x)<1?Math.sign(v.z-u.z):0;
    step(f,u,abs(u.x)<1?0:side*dt*2.7,dz*dt*2.7);
    u.move=1;return;
  }
  if(!f.island&&!clearLine(f.host,0,u,v)){
    if(!u.path?.length||f.t>u.rethink){
      u.path=pathTo(f.host,0,u,v)||[];
      u.rethink=f.t+.9;
    }
    const p=u.path[0]
    if(p){
      const walk=min(dt*2.8,dist(u,p))
      u.a=bearing(u,p);u.move=1
      // Follow the same checked segments as manual stair approaches.
      u.x-=sin(u.a)*walk;u.z-=cos(u.a)*walk;
      if(dist(u,p)<.001)u.path.shift()
      return
    }
  }else u.path=null;
  const experience=(u.tier||1)-1;
  if(f.t>=u.pistol&&d>3&&d<19&&lineOfFire(f,u,v)){
    u.pistol=f.t+6.5-.7*experience;u.next=f.t+1.45;
    windup(u,v,true,14+3*experience);return;
  }
  // Trained defenders can read a windup aimed at them and riposte. They
  // cannot block repeatedly and an overhead chop breaks their guard.
  if(experience&&d<2.14&&f.t>=(u.blockAt||0)&&v.attack&&!v.attack.shot&&
     v.phase>.25-.065*experience&&v.phase<cutStart&&cos(v.attack.heading-u.a)<-.68){
    u.blockAt=f.t+5.6-1.25*experience;
    u.brace=.39;u.next=f.t+.4;u.action='guard';return;
  }
  if(d<1.74+.14*experience&&f.t>=u.next){
    const beat=u.turn++ + u.variant;
    u.next=f.t+1.18+.095*(u.variant%4)-.13*experience;
    if(beat%5===4){u.brace=.52;u.action='guard';return;}
    const cut=cuts[d>1.72?2:beat%cuts.length];
    let power=u.officer?19+4*experience:u.assault?fighterSkill(max(u.grade,u.tier)).cut:u.foe?13+3*experience:11;
    if(cut.name==='overhead')power+=5;
    windup(u,v,false,power,cut);
    return;
  }
  // Circle into openings. Avoid stacking a boarding party on one point.
  let dx=0,dz=0;
  if(d>1.43){
    const speed=(u.assault?3.6:u.foe?2.5:3.05)+.17*(u.variant%3)+.27*experience;
    let flank=clamp((d-1.6)*.26,0,.32)*u.side;
    // Follow the open lane if circling would push against a fitting.
    if(!f.island&&flank&&!clearLine(f.host,0,u,{x:u.x-sin(u.a+flank)*.55,z:u.z-cos(u.a+flank)*.55}))flank=0;
    dx=-sin(u.a+flank)*speed;dz=-cos(u.a+flank)*speed;
  }
  for(const m of f.units){
    if(m===u||!m.hp)continue;
    const r=dist(u,m);if(r>1.05)continue;
    const k=(1.05-r)*5/max(.12,r);dx+=(u.x-m.x)*k;dz+=(u.z-m.z)*k;
  }
  if(dist(u,f.hero)<.84){dx+=(u.x-f.hero.x)*5;dz+=(u.z-f.hero.z)*5;}
  u.move=clamp(hypot(dx,dz)/2.8);
  if(u.move>.01)step(f,u,dx*dt,dz*dt);
}

export function fightTick(f,dt,emit=silent){
  if(f.result)return f.result;
  const boarding=f.members&&!f.defending;
  if(boarding&&!f.landed)return '';
  f.t+=dt;const h=f.hero;
  for(const k of Object.keys(f.cd))f.cd[k]=max(0,f.cd[k]-dt);
  for(const k of ['guard','perfect','dodge','rallied'])f[k]=max(0,f[k]-dt);
  if(h.musket){
    // Player aim and load animation run in the input/weapon controller.
    h.attack=null;h.stun=max(0,h.stun-dt);
  }else if(!animate(f,h,dt,emit)){
    h.action=(h.guarding||f.guard>0)?'guard':h.air?'jump':'idle';
    if(h.air)h.phase=clamp(h.air.t/.79);
  }
  for(const u of f.units)if(u.hp>0)ai(f,u,dt,emit);
  let held=0;
  for(const zone of f.zones){
    let control=dist(h,zone)<zone.radius?2:0;
    for(const u of f.units)if(u.hp&&dist(u,zone)<zone.radius)control+=u.foe?-1:1;
    zone.progress=clamp(zone.progress+dt*clamp(control,-2,2)*.26);
    if(zone.progress===1)held++;
  }
  // Include relief still coming up the stairs. Hull casualties and the
  // regular watch count are separate from the fighters we must defeat.
  if(boarding)f.foes=f.members.filter(u=>u.foe&&u.hp>0).length;
  f.resolve=max(0,100-82*(f.starting-f.foes)/max(1,f.starting)-held*23);
  // A ship with no defenders surrenders even if the captain was wounded
  // in that same exchange. Island landings and repelling a raid are separate.
  const cleared=boarding&&!f.foes;
  if(!h.hp&&!cleared)f.result='lose';
  else if(!f.foes||(held>=2&&f.resolve<=0)){
    f.surrendered=f.foes>0;
    f.resolve=0;f.result='win';emit('victory',h);
  }
  return f.result;
}
