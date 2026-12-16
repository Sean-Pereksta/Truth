// Orders for the forest siege. This layer chooses waypoints and points of
// aim only. The usual perception, steering, cooldown and hit rules still run.
import {defender} from './siege.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const closest=(p,list)=>list.reduce((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,null);

// The crystal itself is solid. Trace to just outside its near face, never
// through the intervening walls, deck or low cover.
function exposed(m,p,c){
  const dx=c.x-p.x,dz=c.z-p.z;
  const t=1-(c.w/2+.02)/Math.max(Math.abs(dx),Math.abs(dz));
  return t>0&&m.visible(p,{x:p.x+t*dx,y:p.y*(1-t)+c.y*t,z:p.z+t*dz});
}

function assign(m,p){
  const b=p.brain, routes=m.map.siegeRoutes;
  const bots=m.players.filter(a=>!a.human&&a.team===p.team);
  const rank=Math.max(0,bots.indexOf(p));
  // Split assault pairs across ground and canopy on the same flank.
  // Rotate approaches on respawn. Sentinels first cover all three sites,
  // then occupy the second line of posts.
  const guarding=defender(m,p);
  const order=guarding?[1,0,2,3,5,4]:[0,3,2,5,1,4];
  const preferred=routes[order[(rank+(guarding?0:p.deaths))%order.length]];
  const live=m.crystals.filter(c=>c.hp);
  const site=m.crystals[preferred.site].hp?preferred.site:closest(p,live).crystal;
  const lanes=routes.filter(r=>r.site===site);
  const lane=site===preferred.site?preferred:lanes[rank%lanes.length];
  // A team already inside the fort can redeploy across the court without
  // retracing the entire forest approach when its first crystal falls.
  let step=lane.path.indexOf(closest(p,lane.path));
  if(p.z<lane.path.at(-1).z)step=lane.path.length-1;
  const mate=bots[rank^1]??m.players.find(a=>a.human&&a.team===p.team);
  return b.order={rank,lane,step,crystal:m.crystals[site],since:m.time,
    mateId:mate?.id,reserve:rank%3===0};
}

function defend(m,p,order,q,skill){
  const b=p.brain,{lane,crystal,reserve}=order;
  // An alarm conveys a damaged site, never the position of its attacker.
  // Keep sentries on intact lanes while a reserve answers the newest alarm.
  const alarm=m.crystals.filter(c=>c.hp&&m.time-c.lastHit<5).sort((a,b)=>b.lastHit-a.lastHit)[0];
  const guard=alarm&&reserve?alarm:crystal;
  const intrusion=b.memory&&m.time-b.memory.at<skill.memory&&distance(b.memory,guard)<10;
  if(intrusion||q&&m.restriction===2&&distance(p,q)<12){
    b.watch=b.memory;
    b.hold=distance(p,b.memory)<(!q?1:m.restriction===2?1.65:5);
    return b.memory;
  }
  if(guard===alarm){
    const posts=m.map.siegeRoutes.filter(r=>r.site===guard.crystal);
    const post=posts[Number(reserve)%posts.length].path.at(-1);
    b.watch=null;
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
  if(d<(melee?2.4:15)&&exposed(m,p,crystal)&&
      (!q||!covering&&distance(p,q)>7&&d<10)){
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
  const b=p.brain;
  const order=b.order?.crystal.hp?b.order:assign(m,p);
  const {mateId,rank}=order;
  const guarding=defender(m,p);
  const covering=m.restriction!==2&&(guarding||(m.players[mateId]?.hp||q||b.memory?.seen)&&
    (rank+Math.floor(m.time/3))%2===1);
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
