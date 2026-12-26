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
export function lavaLabel(m,p){
  const t=m.time*150/m.duration,h=lavaHeight(m);
  if(t<20)return 'Protected · Gold stairs · Flood in '+Math.ceil((20-t)*m.duration/150)+'s';
  if(h>=p.y)return 'BURNING  ·  Jump to higher ground!';
  if(t>=116)return 'Final ascent  ·  Hold the crown';
  return (p.y-h<.8?'CLIMB NOW':'Lava rising')+'  ·  '+(p.y-h).toFixed(1)+' m clear';
}
export function flood(m,dt){
  const h=lavaHeight(m);
  let alive=0,last=-1;
  m.scores.fill(0);
  for(const p of m.players){
    if(!p.hp)continue;
    if(p.y<=h){
      p.heat=(p.heat||0)+dt;
      if(p.heat>.48){
        p.scorch=(p.scorch||0)+dt*(m.limit%100||55);
        const damage=Math.floor(p.scorch);
        p.scorch-=damage;
        p.hp=Math.max(0,p.hp-damage);
        p.regen=0;
        if(!p.hp){
          p.deaths++;p.streak=0;p.respawn=0;p.burn=0;
          const a=m.players[p.attacker],credit=a&&a!==p&&m.time-p.lastHit<5?a:p;
          if(credit!==p){
            credit.kills++;
            if(credit.hp)credit.bestStreak=Math.max(credit.bestStreak,++credit.streak);
          }
          m.events.push({type:'kill',by:credit.id,target:p.id,weapon:credit.weapon,lava:true,
            x:p.x,y:p.y,z:p.z,streak:credit.streak});
          continue;
        }
      }
    }else p.heat=0;
    m.scores[p.team]++;alive++;last=m.teamMode?p.team:p.id;
  }
  if(alive<=1||m.teamMode&&!Math.min(...m.scores))m.finish(last);
  else if(!m.remaining)m.finish(-1);
}
export function spectate(m,p){
  return m.players.find(q=>q.hp&&(!m.teamMode||p.team===q.team))||m.players.find(q=>q.hp)||p;
}
// Analytic steering avoids baking a generic navigation graph for 120 treads.
export function ascend(m,p,dt){
  if(p.climb)return {forward:1};
  const b=p.brain,x=p.x,z=p.z,r=Math.max(Math.abs(x),Math.abs(z));
  const tier=m.map.tiers.find(v=>r>v.r-.8);
  const onX=Math.abs(x)>Math.abs(z);
  const lane=onX?z:x;
  const edge=tier?tier.r+3.9:0;
  const along=Math.abs(lane)>1.2&&r>edge-1?edge:Math.max(0,edge-5);
  let dx=(onX?Math.sign(x)*along:0)-x,dz=(onX?0:Math.sign(z)*along)-z;
  if(!tier){
    const t=m.time*.57+p.id*2.4;
    dx=2.9*Math.sin(t)-x;dz=2.9*Math.cos(t)-z;
  }
  // Spread bots along the safe rim. Move up before the floor is lost.
  const floor=Math.max(0,Math.round(p.y/1.8));
  if(tier&&p.grounded&&floor&&floor<5&&p.y-lavaHeight(m)>.75+p.id%4*.21){
    const edge=27.3-floor*5,side=(p.id%2?1:-1);
    const lane=side*(3+Math.abs(Math.sin(m.time*.48+p.id))*(edge-5));
    dx=(onX?Math.sign(x)*edge:lane)-x;
    dz=(onX?lane:Math.sign(z)*edge)-z;
  }
  const length=Math.max(1.4,Math.hypot(dx,dz));
  if(!(b.scan>m.time)){
    b.error=(m.random()-.5)*(p.difficulty==='legendary'?.055:.25);b.scan=m.time+.14;b.target=-1;
    let near=35;
    for(const q of m.players)if(q.hp&&m.isEnemy(p,q)){
      const d=Math.hypot(x-q.x,z-q.z);
      if(d<near&&m.visible(p,q)){near=d;b.target=q.id;}
    }
  }
  const q=m.players[b.target],aim=q?.hp&&lavaHeight(m)>0;
  const d=aim?Math.hypot(q.x-x,q.z-z):99;
  const goal=aim?Math.atan2(x-q.x,z-q.z)+b.error:Math.atan2(-dx,-dz);
  const delta=Math.atan2(Math.sin(goal-p.yaw),Math.cos(goal-p.yaw));
  const yaw=p.yaw+Math.max(-5*dt,Math.min(5*dt,delta)),sin=Math.sin(yaw),cos=Math.cos(yaw);
  const speed=m.stats(p).speed||36;
  return {yaw,pitch:aim?Math.atan2(q.y-p.y-.23+5*(d/speed)**2,d):.14,
    forward:-(sin*dx+cos*dz)/length,right:(cos*dx-sin*dz)/length,
    jump:!!tier&&p.grounded&&p.speed<.4&&m.time%1<.13,
    sprint:tier&&p.y-lavaHeight(m)<1,weapon:d<2.35?2:p.id%2,
    fire:!!aim&&m.time%(2.5+p.id*.15)<.27&&Math.abs(delta)<.2&&!q.shield&&!p.cooldown};
}
