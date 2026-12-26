// Orders for both siege arenas. This layer chooses waypoints and points of
// aim only. The usual perception, steering, cooldown and hit rules still run.
import {barrier,defender} from './siege.js';
import {slotWeapon} from './loadouts.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const closest=(p,list)=>list.reduce((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,null);
const allies=(m,p)=>m.players.filter(a=>a!==p&&a.hp&&a.team===p.team);

// Take different positions inside the capture radius. Leave the doorway
// clear for the next fighter, and close with visible intruders in the room.
function contest(m,p,q){
  const b=p.brain,zone=m.map.zone;
  const at=2*Math.PI*(p.role%6)/6+(p.team?Math.PI/6:0);
  const goal={x:zone.x+Math.cos(at)*1.65,y:zone.y,z:zone.z+Math.sin(at)*1.65};
  if(q&&distance(q,zone)<m.zoneRadius-1){
    b.hold=distance(p,q)<1.5&&distance(p,zone)<m.zoneRadius-.45;
    return q;
  }
  b.hold=distance(p,goal)<.65;
  return goal;
}

function assaultGate(m,p,q,team){
  const b=p.brain;
  if(Math.abs(p.x)<4.7&&Math.abs(p.z)<4.75){
    b.gate=null;
    return contest(m,p,q);
  }
  // A blocked alley can be farther from the front than it looks. Give
  // the other entrance a try after several seconds without progress.
  if(b.gate&&barrier(b.gate)){
    const d=distance(p,b.gate.approach);
    if(d<3||d<b.nearest-1){b.progress=m.time;b.nearest=d;}
    else if(m.time-b.progress>6){
      b.avoid=b.gate;
      b.avoidUntil=m.time+7;
    }
  }
  // Compare the cost of a longer flank with another barrier fight.
  // A breach always wins, even during a commitment to the other gate.
  let best=Infinity,gate;
  for(const g of m.gates){
    const crowd=team.filter(a=>a.brain.gate===g||distance(a,g.approach)<4).length;
    const guarded=q&&distance(q,g.work)<5;
    const strength=(g.door.hp+g.wall.hp)/(g.door.maxHp+g.wall.maxHp);
    const cost=distance(p,g.approach)+strength*22+(barrier(g)?100:0)+
      (g===b.avoid&&m.time<b.avoidUntil?36:0)+
      (guarded?5:0)+crowd*(p.personality==='flanker'?11:6)-
      (b.gate===g?(b.commit>m.time?16:7):0);
    if(cost<best){best=cost;gate=g;}
  }
  if(b.gate!==gate){
    b.commit=m.time+3;
    b.progress=m.time;
    b.nearest=distance(p,gate.approach);
  }
  b.gate=gate;
  const wall=barrier(gate);
  if(!wall)return contest(m,p,q);
  const d=distance(p,gate.approach);
  // A thrown javelin leaves its melee slot empty until retrieval.
  const melee=(m.restriction<0||m.restriction===2)&&(slotWeapon(p.kit,2)!==26||p.javelin);
  b.breach=melee?wall:null;
  b.hold=d<.55;
  // Shoot on approach when the front face is visible. Close to strike
  // in melee unless this round restricts everyone to ranged weapons.
  if(m.restriction!==2&&d<16&&(d>2||!melee)&&
      (!q||distance(p,q)>6&&wall.hp<wall.maxHp*.3)){
    const face={x:wall.x,y:0,z:wall.z+gate.s*(wall.d/2+.02)};
    if(m.visible(p,face))b.volley=face;
  }
  return gate.approach;
}

function guardGate(m,p,q,team){
  const b=p.brain,breach=m.gates.find(g=>!barrier(g));
  if(m.zoneTeam===0||m.zoneContested||q&&distance(q,m.map.zone)<4.8){
    b.gate=breach;
    b.watch=q?b.memory:breach?.approach;
    return contest(m,p,q);
  }
  // Reserve one engineer per legal job. A dead, interrupted or distracted
  // engineer gives up the job so another defender can take over.
  let best=-Infinity,gate,build;
  for(const g of m.gates){
    const damaged=g.door.hp<g.door.maxHp||g.wall.hp<g.wall.maxHp;
    const ready=g.repairAt<=m.time||g.door.hp&&!g.wall.hp;
    const busy=team.some(a=>a.brain.build===g||a.buildTime&&a.workOn?.gate===g.door.gate);
    const safe=!q||g.door.hp&&distance(p,q)>5;
    const repair=safe&&m.time>1.5&&damaged&&ready&&!busy&&(!breach||!barrier(g));
    const crowd=team.filter(a=>a.brain.gate===g).length;
    const alarm=g.repairAt>m.time&&damaged||q&&distance(q,g.approach)<10;
    const score=(repair?25:0)+(!barrier(g)?20:0)+(alarm?12:0)+
      (b.gate===g?3:0)-crowd*5-distance(p,g.work)*.65;
    if(score>best){best=score;gate=g;build=repair;}
  }
  b.gate=gate;
  b.watch={x:0,y:0,z:gate.s*10};
  if(!build&&breach)return contest(m,p,q);
  // Keep one sentry at each firing slit, with any reserve inside the zone.
  const posts=team.filter(a=>a.brain.gate===gate).map(a=>a.brain.post);
  b.post=build?0:!posts.includes(1)?1:!posts.includes(-1)?-1:0;
  if(build)b.build=gate;
  const goal=build?gate.work:b.post?{x:b.post*3.07,y:0,z:gate.s*4.86}:m.map.zone;
  // A repair counts as a deliberate stop throughout the use radius.
  b.hold=distance(p,goal)<(build?1.05:.65);
  if(build&&b.hold)b.recover=0;
  return goal;
}

export function templeOrder(m,p,q){
  const b=p.brain,team=allies(m,p);
  b.volley=b.watch=b.breach=b.build=null;
  b.post=0;
  b.hold=false;
  return defender(m,p)?guardGate(m,p,q,team):assaultGate(m,p,q,team);
}

// The crystal itself is solid. Trace to just outside its near face, never
// through the intervening walls, deck or low cover.
function exposed(m,p,c){
  const dx=c.x-p.x,dz=c.z-p.z;
  const t=1-(c.w/2+.02)/Math.max(Math.abs(dx),Math.abs(dz));
  return t>0&&m.visible(p,{x:p.x+t*dx,y:p.y*(1-t)+c.y*t,z:p.z+t*dz});
}

function assign(m,p,team,guarding,q){
  const b=p.brain,old=b.order;
  if(old?.crystal.hp&&m.time<old.review)return old;
  let lane,best=-Infinity;
  for(const r of m.map.siegeRoutes){
    const c=m.crystals[r.site];
    if(!c.hp)continue;
    const assigned=team.filter(a=>a.brain.order?.crystal===c||a.human&&distance(a,c)<10);
    const same=assigned.filter(a=>a.brain.order?.lane===r).length;
    const alarm=m.time-c.lastHit<5;
    const damage=1-c.hp/c.maxHp;
    // Retain progress through a crossing unless another lane is clearly
    // better. Never redirect a fighter who can already finish a crystal.
    const stay=old?.lane===r;
    let score=stay?(m.time<old.commit?9:4):0;
    if(guarding){
      // A crystal alarm reveals the site, not its attacker. One sentry
      // can answer alone, several can reinforce a failing defence.
      score+=(alarm?21+damage*9:damage*3)-assigned.length*7-same*5-
        distance(p,alarm?c:r.guard)*.33;
      if(q&&distance(q,c)<10)score+=15;
    }else{
      const approach=closest(p,r.path);
      const stranded=stay&&m.time-old.since>7&&distance(p,c)>10;
      const exposedLane=q&&distance(q,closest(q,r.path))<5;
      // Pair up on a vulnerable site, then use the other flank or the
      // canopy instead of following teammates into a defended crossing.
      score+=damage*(m.remaining<30?26:17)+(alarm?4:0)-
        distance(p,approach)*.45-distance(p,c)*.27-
        same*5-Math.max(0,assigned.length-1)*5;
      if(stranded||exposedLane&&p.hp<p.maxHp*.55)score-=13;
      if(stay&&distance(p,c)<10&&exposed(m,p,c))score+=25;
    }
    if(score>best){best=score;lane=r;}
  }
  if(!lane)return null;
  if(old?.lane===lane){
    old.review=m.time+.8;
    return old;
  }
  // A team already inside the fort can redeploy across the court without
  // retracing the entire forest approach when its first crystal falls.
  let step=lane.path.indexOf(closest(p,lane.path));
  if(p.z<lane.path.at(-1).z)step=lane.path.length-1;
  return b.order={lane,step,crystal:m.crystals[lane.site],since:m.time,
    review:m.time+.8,commit:m.time+3};
}

function defend(m,p,order,q,skill){
  const b=p.brain,{lane,crystal}=order;
  const intrusion=b.memory&&m.time-b.memory.at<skill.memory&&distance(b.memory,crystal)<10;
  if(intrusion||q&&m.restriction===2&&distance(p,q)<12){
    b.watch=b.memory;
    b.hold=distance(p,b.memory)<(!q?1:m.restriction===2?1.65:5);
    return b.memory;
  }
  if(m.time-crystal.lastHit<5){
    const post=lane.path.at(-1);
    b.watch=lane.watch;
    b.hold=distance(p,post)<.65;
    return post;
  }
  b.hold=distance(p,lane.guard)<.58;
  b.watch=b.memory&&m.time-b.memory.at<skill.memory?b.memory:lane.watch;
  return lane.guard;
}

function advance(m,p,order,q,covering){
  const b=p.brain,{lane,crystal}=order;
  const path=lane.path,last=path.length-1;
  let goal=path[order.step];
  let arrived=distance(p,goal)<1.25;
  // Bound in turns. Pause to check the next crossing even if no opponent
  // has yet been spotted. Skip a missed staging point after a long delay.
  if(arrived)order.arrived??=m.time;
  if(order.step<last&&(m.time-order.since>11||
      arrived&&(!covering||m.time-order.arrived>.85))){
    goal=path[++order.step];
    order.since=m.time;
    order.arrived=null;
    arrived=false;
  }
  b.watch=path[order.step+1]||crystal;
  const d=distance(p,crystal);
  const melee=m.restriction===2;
  const finish=crystal.hp<150||m.remaining<15||d<4&&p.hp>p.maxHp*.55;
  if(d<(melee?2:15)&&exposed(m,p,crystal)&&
      (!q||!covering&&(finish||distance(p,q)>7&&d<10))){
    b.volley=crystal;
    b.hold=melee||d<3||covering||order.step===last&&distance(p,goal)<1.5;
  }else if(order.step===last&&(arrived||melee||m.time-order.since>8)){
    // The firing post can be obstructed. Close the last few metres on foot.
    goal=crystal;
  }
  if(!b.volley&&covering&&p.grounded&&
      (arrived&&order.step<last||q&&distance(p,q)>4&&distance(p,q)<30||
        b.memory?.seen&&m.time-b.memory.at<1)){
    b.hold=true;
  }
  return goal;
}

// Stay behind a sill or fallen log between casts. In the open, look for
// nearby hard cover to one side before stopping to pin a crossing.
function takeCover(m,p,order,q,skill){
  const b=p.brain;
  if(b.hold&&p.cooldown>.25&&p.speed<1&&
      !m.visible({x:p.x,y:p.y,z:p.z,crouch:true},q)){
    b.duckUntil=m.time+p.cooldown-.15;
    return;
  }
  if(defender(m,p)||order.check>m.time)return;
  order.check=m.time+1.8;
  order.cover=null;
  const d=distance(p,q);
  const dx=(q.z-p.z)/d, dz=(p.x-q.x)/d;
  for(const s of [-1,1]){
    for(let k=1;k<=(skill.reaction<=.5?3:2);k++){
      const at={x:p.x+s*dx*k,y:p.y,z:p.z+s*dz*k};
      const clear=m.routes.clear(p,at);
      if(!clear||!m.visible(at,q)){
        if(k>1){
          order.cover={x:at.x-s*dx,y:p.y,z:at.z-s*dz};
          return;
        }
        break;
      }
    }
  }
}

export function siegeOrder(m,p,skill,q){
  const b=p.brain,team=allies(m,p);
  const guarding=defender(m,p);
  const order=assign(m,p,team,guarding,q);
  if(!order)return p;
  // The healthier partner pushes. Pairs in similar shape bound in turns.
  const mate=closest(p,team.filter(a=>a.brain.order?.crystal===order.crystal&&distance(a,p)<15));
  const cover=mate&&(Math.abs(mate.hp-p.hp)>30?p.hp<mate.hp:
    (p.id<mate.id)===(Math.floor(m.time/3)%2===0));
  const covering=m.restriction!==2&&(guarding||cover&&m.remaining>15&&order.crystal.hp>150);
  b.hold=false;
  b.volley=null;
  const goal=guarding?defend(m,p,order,q,skill):advance(m,p,order,q,covering);
  // Send a short burst across the last exposed crossing. Never aim at
  // current hidden coordinates, second-hand reports or a sound alone.
  const last=b.memory;
  if(!q&&!b.volley&&covering&&last?.seen&&m.time-last.at<Math.min(1.6,skill.memory*.6)&&
      distance(p,last)<32&&m.visible(p,last)){
    b.volley=last;
  }
  if(covering&&q&&b.hold&&p.grounded&&distance(p,q)>5){
    takeCover(m,p,order,q,skill);
    if(order.cover&&m.routes.clear(p,order.cover)){
      b.hold=distance(p,order.cover)<.5;
      return order.cover;
    }
  }else if(!covering)order.cover=null;
  return goal;
}
