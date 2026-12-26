// The high ground is solid all the way down. Four mirrored staircases meet
// each landing, so slipping off a side never strands a player under the map.
export const calderas={caldera:'Crown of Cinders'};
export function buildCaldera(){
  const blocks=[],spawns=[],tiers=[],point=(x,z,y=0)=>({x,y,z});
  for(let n=0;n<5;n++){
    const r=25-5*n,h=(n+1)*1.8;
    tiers.push({r,h});
    blocks.push({kind:'basalt',x:0,z:0,w:r*2,d:r*2,base:h-1.8,h,handhold:true});
    for(const side of [-1,1])for(let j=0;j<6;j++){
      const at=side*(r+2.75-.5*j),top=h-(5-j)*.3;
      for(const swap of [false,true])blocks.push({kind:'step',x:swap?0:at,z:swap?at:0,
        w:swap?4:.5,d:swap?.5:4,base:h-1.8,h:top});
    }
  }
  for(const s of [1,-1])for(const x of [-18,-6,6,18]){
    spawns.push(point(s*x,s*30),point(s*30,-s*x));
  }
  // Cover on the corner landings. Leave straight runs at all four stairs.
  for(const {r,h} of tiers.slice(0,4))for(const a of [-1,1])for(const b of [-1,1]){
    blocks.push({kind:'vent',x:a*(r-2.4),z:b*(r-2.4),w:2,d:2,base:h,h:h+1.15});
  }
  return {id:'caldera',name:calderas.caldera,size:66,blocks,tiers,spawns,zone:point(0,0,9),
    ladders:[],checkpoints:[],points:[],stations:[],bases:[]};
}
// The managed server already transports duration and limit. In Lava they
// represent the flood clock and heat damage (plus 100 for team play).
export function lavaHeight(m){
  const t=m.time*150/m.duration;
  if(t<20)return -.5+.025*t;
  const stage=Math.min(4,Math.floor((t-20)/24));
  const f=(t-20-stage*24)/24;
  return stage*1.8+Math.min(1,f)*1.8+Math.max(0,t-140)*.42;
}
// The last terrace would otherwise submerge all survivors on the same tick.
// Lava spills across its rim during the last rise, leaving the centre dry longest.
// Includes the top stair (0.5 m) and a fighter's supporting radius (0.38 m).
export const CROWN_EDGE=5.9;
export function crownRadius(m){
  // Leave more time to fight over the last few metres.
  const f=Math.max(0,Math.min(1,(140-m.time*150/m.duration)/24));
  return CROWN_EDGE*f*(.3+.7*f);
}
export function inLava(m,p,h=lavaHeight(m),dry=crownRadius(m)){
  if(p.y<=h)return true;
  const r=Math.max(Math.abs(p.x),Math.abs(p.z));
  return dry<CROWN_EDGE&&r>=dry&&r<=CROWN_EDGE&&p.y<=9.1;
}
export function lavaLabel(m,p){
  const t=m.time*150/m.duration,h=lavaHeight(m);
  if(t<20)return 'Climb now · Pushes unlock in '+Math.ceil((20-t)*m.duration/150)+'s';
  if(inLava(m,p,h))return t>=116?'BURNING  ·  Get to the centre!':'BURNING  ·  Jump to higher ground!';
  if(t>=116)return 'Summit shrinking  ·  Hold the centre';
  return (p.y-h<.8?'CLIMB NOW':'Lava rising')+'  ·  '+(p.y-h).toFixed(1)+' m clear';
}
export function flood(m,dt){
  const h=lavaHeight(m),dry=crownRadius(m);
  let alive=0,last=-1;
  m.scores.fill(0);
  for(const p of m.players){
    if(!p.hp)continue;
    if(inLava(m,p,h,dry)){
      p.heat=Math.min(.5,(p.heat||0)+dt);
      if(p.heat>.48){
        p.scorch=(p.scorch||0)+dt*(m.limit%100||55);
        const damage=Math.floor(p.scorch);
        p.scorch-=damage;
        p.hp=Math.max(0,p.hp-damage);
        p.regen=0;
        if(!p.hp){
          p.deaths++;p.streak=0;p.respawn=0;p.burn=0;
          const a=m.players[p.attacker],credit=a&&m.isEnemy(a,p)&&m.time-p.lastHit<5?a:p;
          const weapon=credit===p?p.weapon:p.pushWeapon??credit.weapon;
          if(credit!==p){
            credit.kills++;
            credit.weaponKills[weapon]++;
            if(credit.hp)credit.bestStreak=Math.max(credit.bestStreak,++credit.streak);
          }
          m.events.push({type:'kill',by:credit.id,target:p.id,weapon,lava:true,
            x:p.x,y:p.y,z:p.z,streak:credit.streak});
          continue;
        }
      }
    }else{
      // Brief hops stop burns immediately. Repeated dips share the grace
      // period until the fighter has had a moment to cool down.
      p.heat=Math.max(0,(p.heat||0)-dt*.25);
    }
    m.scores[p.team]++;alive++;last=m.teamMode?p.team:p.id;
  }
  if(alive<=1||m.teamMode&&!Math.min(...m.scores))m.finish(last);
  else if(!m.remaining)m.finish(-1);
}
export function spectate(m,p){
  return m.players.find(q=>q.hp&&(!m.teamMode||p.team===q.team))||m.players.find(q=>q.hp)||p;
}
// The terraces are concentric squares. A bot can reason about the live
// shoreline and stair entrances without a graph over the 120 treads.
export function ascend(m,p,dt,rank=m.skill){
  if(p.climb)return {forward:1};
  const b=p.brain,x=p.x,z=p.z,r=radius(p),h=lavaHeight(m);
  const open=m.time*150>=20*m.duration;
  const side=Math.abs(x)>Math.abs(z),lane=side?z:x;
  const sign=Math.sign(side?x:z)||1;
  // A body is supported while its footprint still overlaps the landing.
  // On a step, commit to the next landing before making a combat turn.
  let level=0;
  while(level<m.map.tiers.length&&r<m.map.tiers[level].r+.38)level++;
  const next=m.map.tiers[level];
  const lip=level?m.map.tiers[level-1].r:m.edge;
  const ledge=next?lip:Math.min(lip+.38,crownRadius(m));
  const cushion=Math.min(1.3,ledge*.32);
  const stairs=next&&Math.abs(lane)<2.3&&r<next.r+3.36;
  const urgent=!!next&&(p.y-h<.72+rank.think*2||p.heat>0);
  const margin=ledge-r;
  if(!(b.scan>m.time)){
    b.scan=m.time+rank.think;
    b.error=(m.random()*2-1)*rank.error;
    b.defensive=m.random()<.15+.34*rank.lead;
    let best=-Infinity;
    const previous=b.target;
    b.target=-1;
    if(open)for(const foe of m.players){
      if(!foe.hp||foe.shield||!m.isEnemy(p,foe))continue;
      const d=Math.hypot(foe.x-x,foe.z-z);
      if(d>28||!m.visible(p,foe))continue;
      // Prefer exposed targets and enemies threatening a teammate, while
      // giving an immediate close threat priority over a distant shot.
      const exposed=ledge-radius(foe)<1.65&&Math.abs(foe.y-p.y)<.7&&radius(foe)>r;
      const ally=m.teamMode&&m.players.some(a=>a!==p&&a.team===p.team&&a.hp&&
        Math.hypot(a.x-foe.x,a.y-foe.y,a.z-foe.z)<2.6);
      const value=(d<2.7?8:0)+(exposed?3.4:0)+(ally?2:0)+(previous===foe.id?.9:0)-d;
      if(value>best){best=value;b.target=foe.id;}
    }
  }
  const q=m.players[b.target];
  const aim=open&&q?.hp&&!q.shield&&m.isEnemy(p,q);
  const d=aim?Math.hypot(q.x-x,q.z-z):Infinity;
  const same=aim&&Math.abs(p.y-q.y)<.9;
  const inside=same&&radius(q)>r+.24;
  // Stagger teammates a landing apart, then regroup as the flood rises.
  const targetLevel=Math.max(2,Math.floor(h/1.8)+2)+(p.role%3===0?1:0);
  const climb=next&&(urgent||stairs||level<targetLevel||aim&&q.y>p.y+1.15&&d<8);
  let tx,tz,jump=false;
  const spin=b.strafe||1;
  if(climb){
    // Mantle a clear side if the stairs would be a long detour or an
    // opponent is guarding them. Never spend the last stamina on a jump.
    const held=aim&&Math.abs(side?q.z:q.x)<2.3&&Math.abs(radius(q)-next.r)<2;
    const scale=next.r+3.45;
    const flank=!stairs&&Math.abs(lane)>2.4&&p.stamina>=24&&
      (held||urgent||Math.abs(lane)>7);
    // Avoid the corner vents on all but the open summit.
    const clear=next.r-(level===m.map.tiers.length-1?.85:4.12);
    const across=flank?bound(lane,clear):0;
    const along=flank||stairs||Math.abs(lane)<1.3?next.r-1:scale;
    tx=side?sign*along:across;tz=side?across:sign*along;
    jump=flank&&p.grounded&&r<next.r+.81&&Math.abs(lane)<clear+.18;
    b.lavaPlan=flank?'mantle':'stairs';
  }else if(margin<cushion||p.push&&margin<2*cushion){
    // Turn away from the brink before trying to finish an opponent.
    const safe=Math.max(0,ledge-2.65);
    tx=bound(x,safe);tz=bound(z,safe);
    b.lavaPlan='recover';
  }else if(same&&d<(next?5.8:12)){
    // Approach the inside shoulder. When pinned outside, step around the
    // opponent first instead of gifting them a shove toward safety.
    const flank=!inside&&d<3.45;
    const u=(q.x-x)/(d||1),v=(q.z-z)/(d||1);
    const spacing=flank?1.35:p.contact?1.04:1.56;
    tx=q.x-u*spacing+(flank?spin*v*1.65:0);
    tz=q.z-v*spacing-(flank?spin*u*1.65:0);
    // Spread around a contested target rather than stacking in the centre.
    for(const a of m.players){
      if(a===q||a===p||!a.hp||Math.abs(a.y-p.y)>.9)continue;
      const gap=Math.hypot(x-a.x,z-a.z);
      if(gap&&gap<3){
        const steer=(3-gap)/gap;
        tx+=(x-a.x)*steer;tz+=(z-a.z)*steer;
      }
    }
    tx=bound(tx,ledge-cushion);tz=bound(tz,ledge-cushion);
    b.lavaPlan=flank?'circle':'press';
  }else{
    // Watch the stair exit from an offset, leaving room for allies.
    const edge=Math.max(0,ledge-1.5);
    const cut=spin*Math.min(edge,2.8+.92*Math.sin(m.time*.78+p.id));
    tx=side?sign*edge:cut;tz=side?cut:sign*edge;
    b.lavaPlan=aim?'harass':'hold';
  }
  if(level&&next&&Math.abs(lane)>ledge-4.02){
    // A shove can wedge a fighter between a vent and the lip. Skirt the
    // outer face until there is room to cut inward or take the stairs.
    if(side){tx=sign*(ledge-.74);tz=bound(lane,ledge-4.35);}
    else{tx=bound(lane,ledge-4.35);tz=sign*(ledge-.74);}
    jump=false;
  }
  const dx=tx-x,dz=tz-z,length=Math.max(1.25,Math.hypot(dx,dz));
  const club=!!p.contact||same&&d<2.66;
  // A leap requires facing the lip. Outside escape moves, locomotion and
  // aim are independent so a bot can contest a lane while backing up.
  const attack=aim&&!urgent&&b.lavaPlan!=='mantle'&&!stairs;
  const lead=attack?rank.lead*(club?.15:d/31):0;
  const goal=attack?Math.atan2(x-q.x-q.vx*lead,z-q.z-q.vz*lead)+b.error:Math.atan2(-dx,-dz);
  const delta=Math.atan2(Math.sin(goal-p.yaw),Math.cos(goal-p.yaw));
  const yaw=p.yaw+bound(delta,rank.turn*dt),sin=Math.sin(yaw),cos=Math.cos(yaw);
  const advance=-(sin*dx+cos*dz)/length;
  // Cover a retreat or a committed windup. Guards cost stamina, so a
  // tired fighter prioritises climbing and creating distance instead.
  const guard=attack&&same&&d<2.55&&q.weapon===2&&Math.abs(delta)<.8&&
    !p.contact&&!p.guardWait&&p.stamina>34&&b.defensive&&
    (q.charge>.22||margin<cushion||!inside&&q.cooldown<.12);
  if(p.shots&&b.counted!==p.shots){
    b.counted=p.shots;
    b.nextCast=m.time+p.cooldown+rank.delay*(.32+.66*m.random());
  }
  const fire=!!attack&&!guard&&!p.contact&&!p.cooldown&&!p.swap&&!p.guardWait&&
    !(b.nextCast>m.time)&&Math.abs(delta)<(club?.37:.126)&&
    (!club||d<2.4&&(inside||d<1.6||margin<cushion));
  const pace=urgent||jump||b.lavaPlan==='recover'?1:rank.pace;
  return {yaw,pitch:attack?Math.atan2(q.y-p.y-.49+5*(d/31)**2,d):.1,
    forward:advance*pace,right:pace*(cos*dx-sin*dz)/length,
    jump:jump&&advance>.6&&!p.push,sprint:urgent&&p.stamina>25,
    weapon:club?2:0,guard:!!guard,fire};
}
const radius=p=>Math.max(Math.abs(p.x),Math.abs(p.z));
const bound=(v,n)=>Math.max(-n,Math.min(n,v));
