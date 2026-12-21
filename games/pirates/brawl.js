// Self-contained boarding and shore-party simulation. All positions are local
// to the prize or island, so maneuvers and waves cannot displace a fighter.
import { bearing, clamp, dist, wrap } from './voyage.js';
import { ground } from './islands.js';
import { freePoint,walkDeck,clearLine,pathTo } from './traversal.js';

const {sin,cos,min,max,ceil,floor,abs,hypot,PI} = Math;
const silent=()=>{};
const cooldowns={slash:.51,shoot:4.5,guard:.52,dash:2.6,rally:16};
const attackTime=(u,shot)=>u.hero?(shot?.37:.49):(shot?.89:.82);
const available=(n,limit)=>max(0,min(limit,floor(n)));

export function begin(host,flag,hero,island=false,opponent=host){
  const span=island?host.r:host.length;
  const allies=available(flag.crew-4,min(9,ceil(Math.sqrt(flag.crew)*.42)+(flag.order==='Board'?3:0)));
  const foes=island?min(13,4+host.level+ceil(host.fort*.036))
    :available(opponent.crew,min(14,ceil(2+Math.sqrt(opponent.crew)*.61)));
  const zones=(island?['Quay','Market','Fort']:['Helm','Guns','Bow']).map((name,i)=>({
    name,x:0,z:(island?[.72,.53,.315]:[.25,0,-.265])[i]*span,
    progress:0,radius:clamp(span*(island?.075:.1),2.4,5.8)
  }));
  const fight={host,opponent,flag,hero,island,units:[],allies,foes,zones,resolve:100,
    starting:foes,t:0,result:'',cd:{slash:0,shoot:0,guard:0,dash:0,rally:0},
    chain:0,lastCut:-1,guard:0,perfect:0,dodge:0,rallied:0};
  Object.assign(hero,{host,hero:true,foe:false,hp:hero.hp??100,action:'idle',phase:0,stun:0,attack:null});
  for(const foe of [true,false]){
    const count=foe?foes:allies;
    for(let i=0;i<count;i++){
      const rank=floor(i/2),side=i%2?1:-1;
      const gap=foe?min(2.3,span*(island?.28:.395)/max(1,ceil(count/2))):.91;
      let z=foe?zones[0].z-min(span*.125,6)-rank*gap:hero.z+rank*gap;
      let x=side*(1.05+(rank%2)*.85);
      if(island){
        if(ground(host,x,z)==null)x=side*.85;
      }else{
        z=clamp(z,-span*.4,span*.388);
        const spawn=freePoint(host,0,x,z);
        if(spawn){x=spawn.x;z=spawn.z;}
      }
      const officer=foe&&i===count-1&&count>3;
      // Space the gun crews through the rear ranks, even in a small party.
      const marksman=count===1||i%3===1;
      const hp=officer?115:foe?66+min(16,host.kind??host.level):65+min(12,flag.xp||0);
      fight.units.push({
        host,foe,x,z,y:island?ground(host,x,z):host.deck,a:foe?PI:0,move:0,
        hp,max:hp,variant:i+(foe?2:0),color:foe?opponent.color:flag.color,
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
function lineOfFire(f,u,v){
  if(!f.island)return clearLine(f.host,0,u,v,1.24,.05);
  const n=ceil(dist(u,v));
  for(let i=1;i<n;i++)if(ground(f.host,u.x+(v.x-u.x)*i/n,u.z+(v.z-u.z)*i/n)==null)return false;
  return true;
}
function windup(u,v,shot,power){
  if(v)u.a=bearing(u,v);
  u.action=shot?'shoot':'slash';u.phase=0;
  u.attack={v,shot,power,time:0,duration:attackTime(u,shot),fired:false,heading:u.a};
}
function stagger(u,time){
  u.attack=null;u.stun=time;
  if(u.marksman){u.aimAt=null;u.aimTime=0;}
  if(!u.hero||!u.musket){u.action='hurt';u.phase=0;}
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
    const shot=action==='shoot',v=closest(f,u,shot?26:3.2);
    if(shot&&(!v||!lineOfFire(f,u,v)))return false;
    if(!shot){
      f.chain=f.t-f.lastCut<1.05?(f.chain+1)%3:0;f.lastCut=f.t;
    }
    f.guard=0;
    windup(u,v,shot,shot?60:[21,24,36][f.chain]);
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
    emit('parry',v);power*=.36;
  }
  const damage=Math.round(power*(!u.foe&&f.rallied>0?1.33:1));
  v.hp=max(0,v.hp-damage);
  if(damage>4){
    // The final part of a committed enemy swing can only be interrupted by
    // a heavy finisher, pistol shot or parry. Light cuts cannot stunlock a crew.
    if(!v.attack||(!v.hero&&(v.phase<.22||damage>=33)))stagger(v,v.hero?.105:u.hero?.28:.14);
    const a=bearing(u,v),push=shot?.77:u.hero?.48:.15;
    step(f,v,-sin(a)*push,-cos(a)*push);
    emit('hit',v);
  }
  if(v.hp===0){
    emit('blood',v);
    if(v.hero)return;
    if(v.foe){
      f.foes--;
      if(!f.island)f.opponent.crew=max(0,f.opponent.crew-1);
    }else{
      f.allies--;f.flag.crew=max(0,f.flag.crew-1);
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
  // Re-equip only after the enemy backs away. Preserve an unfinished reload
  // while the sword is in use, and require a fresh sight picture afterwards.
  if(d<(u.musket?3.25:5)){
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
  }
  const target=u.aimAt;
  const duration=.73+.075*(u.variant%4);
  u.aimTime+=dt;u.phase=clamp(u.aimTime/duration);
  u.action='aim';u.a=bearing(u,target);
  const y=target.y+1.18;
  u.pitch=Math.atan2(u.y+1.44-y,dist(u,target));
  if(u.phase===1){
    u.recoil=recoilSeconds;u.reload=loadSeconds;
    u.action='fire';u.phase=0;u.aimAt=null;u.aimTime=0;
    emit('musket',u,{x:target.x,y,z:target.z,pitch:u.pitch});
  }
  return true;
}
function animate(f,u,dt,emit){
  const a=u.attack;
  if(u.stun>0){
    u.stun=max(0,u.stun-dt);u.phase=clamp(u.phase+dt*4);return true;
  }
  if(!a)return false;
  a.time+=dt;u.phase=min(1,a.time/a.duration);
  if(!a.fired&&u.phase>=(a.shot?.43:.5)){
    a.fired=true;emit(a.shot?'pistol':'slash',u);
    if(u.hero&&!a.shot){
      const targets=f.units.filter(v=>v.foe&&v.hp&&dist(u,v)<2.36&&
        abs(wrap(bearing(u,v)-a.heading))<1.34&&lineOfFire(f,u,v));
      targets.sort((p,q)=>dist(u,p)-dist(u,q));
      for(let i=0;i<min(targets.length,a.power>=33?3:2);i++)
        hurt(f,u,targets[i],a.power*(i===0?1:.6),false,emit);
    }else if(a.v?.hp>0&&dist(u,a.v)<=(a.shot?26:2.16)&&lineOfFire(f,u,a.v)){
      hurt(f,u,a.v,a.power,a.shot,emit);
    }
  }
  if(u.phase>=1){u.attack=null;u.action='idle';}
  return true;
}
function ai(f,u,dt,emit){
  u.move=0;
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
  if(!f.island&&d>1.1&&!clearLine(f.host,0,u,v)){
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
  if(f.t>=u.pistol&&d>3&&d<19&&lineOfFire(f,u,v)){
    u.pistol=f.t+6.5;u.next=f.t+1.45;
    windup(u,v,true,14);return;
  }
  if(d<1.74&&f.t>=u.next){
    u.next=f.t+1.18+.095*(u.variant%4);
    if((u.turn++ + u.variant)%5===4){u.brace=.52;u.action='guard';return;}
    windup(u,v,false,u.officer?19:u.foe?13:11);
    return;
  }
  // Circle into openings. Avoid stacking a boarding party on one point.
  let dx=0,dz=0;
  if(d>1.43){
    const speed=(u.foe?2.5:3.05)+.17*(u.variant%3);
    const flank=clamp((d-1.6)*.26,0,.32)*u.side;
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
  f.resolve=max(0,100-82*(f.starting-f.foes)/max(1,f.starting)-held*23);
  if(!h.hp)f.result='lose';
  else if(!f.foes||(held>=2&&f.resolve<=0)){
    f.resolve=0;f.result='win';emit('victory',h);
  }
  return f.result;
}
