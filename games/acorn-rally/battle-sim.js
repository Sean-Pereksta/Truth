(function(root, factory) {
  const server=typeof module==='object' && module.exports;
  const api=factory(server?require('./race-sim.js'):root.AcornSim,server?require('./kart-rig.js'):root.AcornRig);
  if(server) module.exports=api;
  else root.AcornBattle=api;
})(typeof globalThis==='object'?globalThis:this,function(Sim,Rig){
  'use strict';
  const radius=64, kartRadius=1, shotSpeed=53, tau=Math.PI*2;
  const colors=['#ff4054','#269aff','#ffcd24','#3bd673','#b766ff','#ff812e','#29e8de','#ff68c9'];
  const items=['Acorn','Fan shot','Volley'];
  const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
  const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
  const ring=(n,r,offset=0)=>Array.from({length:n},(_,i)=>({
    x:r*Math.sin(offset+i*tau/n),z:r*Math.cos(offset+i*tau/n)
  }));
  const obstacles=[
    ...ring(4,17,Math.PI/4).map(p=>({...p,r:3.1,height:5})),
    ...ring(8,50,Math.PI/8).map(p=>({...p,r:2.65,height:5}))
  ];
  const platforms=ring(4,33).map((p,i)=>({...p,axis:i%2?'z':'x',halfLength:21,halfWidth:5.5,ramp:12,height:4}));
  const cross=p=>p.axis==='x'?'z':'x';
  function ground(x,z){
    for(const p of platforms){
      const along=Math.abs(p.axis==='x'?x-p.x:z-p.z),side=Math.abs(p.axis==='x'?z-p.z:x-p.x);
      if(side<=p.halfWidth && along<p.halfLength)
        return p.height*Math.min(1,(p.halfLength-along)/p.ramp);
    }
    return 0;
  }
  function random(st){
    st.seed=(Math.imul(st.seed,1664525)+1013904223)>>>0;
    return st.seed/4294967296;
  }
  function create(options={}){
    const players=clamp(options.players|0||1,1,4),gridSize=clamp(options.gridSize|0||8,Math.max(2,players),8);
    // Reuse driver selection, including unlocked drivers and duplicate local choices.
    const roster=Sim.create({...options,mode:'race',trackIndex:0,players,gridSize});
    const spawns=ring(gridSize,56);
    const racers=roster.racers.map(({seat,driverIndex,name,human})=>({
      seat,driverIndex,name,human,bot:!human,color:colors[seat],balloons:3,hits:0,place:0,
      ...spawns[seat],y:0,yaw:angle(Math.PI+seat*tau/gridSize),pitch:0,v:0,vy:0,steer:0,air:0,
      item:-1,invulnerable:0,hit:0,volley:0,reload:0,fireSeq:0,pickupSeq:0,
      motion:Rig.fresh(),think:0,aim:null
    }));
    const pickups=[...ring(8,43),...ring(4,20),...ring(4,33),{x:0,z:0}]
      .map(({x,z})=>({x,z,y:ground(x,z),cooldown:0}));
    return {mode:'battle',cc:roster.cc,difficulty:roster.difficulty,seed:roster.seed,
      countdown:3,time:0,done:false,winner:-1,racers,pickups,shots:[],pops:[],serial:0};
  }
  function standings(st){
    return st.racers.slice().sort((a,b)=>b.balloons-a.balloons||a.place-b.place||b.hits-a.hits||a.seat-b.seat);
  }
  function spectator(st,seat){
    return st.racers[seat]?.balloons?seat:standings(st)[0].seat;
  }

  // Enter raised decks from their sloped ends. A kart can drop from either side,
  // but cannot climb the vertical face or tunnel through the retaining wall.
  function constrain(r){
    const d=Math.hypot(r.x,r.z),limit=radius-kartRadius;
    if(d>limit){r.x*=limit/d;r.z*=limit/d;r.v*=.74;}
    for(const o of obstacles){
      const gap=distance(r,o),min=o.r+kartRadius;
      if(gap>=min||r.y>o.height)continue;
      r.x=o.x+(gap?(r.x-o.x)/gap:1)*min;
      r.z=o.z+(gap?(r.z-o.z)/gap:0)*min;
      r.v*=.74;
    }
    for(const p of platforms){
      const side=cross(p),h=p.height*clamp((p.halfLength-Math.abs(r[p.axis]-p[p.axis]))/p.ramp,0,1);
      const offset=r[side]-p[side];
      if(h>r.y+.65 && Math.abs(offset)<p.halfWidth+kartRadius){
        r[side]=p[side]+(Math.sign(offset)||1)*(p.halfWidth+kartRadius);
        r.v*=.8;
      }
    }
  }
  function drive(st,r,input,dt){
    const gas=clamp(+input.gas||0,0,1),brake=clamp(+input.brake||0,0,1);
    const speed=({50:17,100:22,150:26,200:30})[st.cc];
    r.steer=clamp(+input.steer||0,-1,1);
    const target=brake?-10*brake:gas*speed;
    const force=brake&&r.v>0?34:gas||brake?19:10;
    r.v+=clamp(target-r.v,-force*dt,force*dt);
    const turning=(2.55-.78*Math.abs(r.v)/speed)*(input.drift?1.42:1);
    if(input.drift)r.v*=Math.exp(-.47*dt);
    r.yaw=angle(r.yaw+r.steer*turning*dt*(r.v<-.4?-1:1));
    r.x+=Math.sin(r.yaw)*r.v*dt;
    r.z+=Math.cos(r.yaw)*r.v*dt;
    constrain(r);
  }
  function settle(r,dt){
    const floor=ground(r.x,r.z);
    r.vy-=28*dt;
    r.y+=r.vy*dt;
    if(r.y<=floor+.22){r.y=floor;r.vy=0;}
    r.air=r.y-floor;
    const ahead=ground(r.x+.65*Math.sin(r.yaw),r.z+.65*Math.cos(r.yaw));
    const tilt=r.air>0?-.12:Math.atan(clamp((ahead-floor)/.65,-.34,.34));
    r.pitch+=(tilt-r.pitch)*Math.min(1,dt*15);
    Rig.advance(r,dt);
  }
  function separate(a,b){
    const d=distance(a,b),overlap=2*kartRadius-d;
    if(overlap<=0||Math.abs(a.y-b.y)>1.8)return;
    const dx=(d?(a.x-b.x)/d:1)*overlap*.51,dz=(d?(a.z-b.z)/d:0)*overlap*.51;
    a.x+=dx;a.z+=dz;b.x-=dx;b.z-=dz;
    constrain(a);constrain(b);
  }
  function fire(st,r,pressed){
    if(r.reload>0||(!r.volley&&(!pressed||r.item<0)))return;
    const type=r.volley?2:r.item;
    if(!r.volley){r.item=-1;if(type===2)r.volley=3;}
    if(r.volley)r.volley--;
    r.reload=type===2?.16:.25;
    r.fireSeq++;
    for(const spread of type===1?[-.17,0,.17]:[0]){
      // Start at the kart so even a point-blank shot tests cover and opponents.
      st.shots.push({id:++st.serial,type,owner:r.seat,x:r.x,y:r.y+1,z:r.z,yaw:r.yaw+spread,age:0,vy:0});
    }
  }
  function pop(st,r,owner){
    if(r.invulnerable>0||!r.balloons)return;
    st.racers[owner].hits++;
    st.pops.push({id:++st.serial,x:r.x,y:r.y+3,z:r.z,color:r.color,seat:r.seat,owner,age:0});
    r.balloons--;r.invulnerable=1.65;r.hit=.38;r.v*=.55;
    if(r.balloons)return;
    r.item=-1;r.volley=0;r.v=0;
    const alive=st.racers.filter(a=>a.balloons);
    r.place=alive.length+1;
    if(alive.length===1){
      st.done=true;st.winner=alive[0].seat;alive[0].place=1;
    }
  }
  function fly(st,s,dt){
    if(st.done)return false;
    s.age+=dt;
    s.x+=Math.sin(s.yaw)*shotSpeed*dt;s.z+=Math.cos(s.yaw)*shotSpeed*dt;
    if(Math.hypot(s.x,s.z)>radius-.3||obstacles.some(o=>distance(s,o)<o.r+.3&&s.y<o.height+.3))return false;
    // Only elevation follows terrain. Crossing a ledge drops the shot under gravity.
    const floor=ground(s.x,s.z);
    if(floor>s.y-.36)return false;
    s.vy-=37*dt;s.y+=s.vy*dt;
    if(s.y<=floor+1.32){s.y=floor+1;s.vy=0;}
    for(const r of st.racers){
      if(!r.balloons||r.seat===s.owner||distance(s,r)>1.6||Math.abs(s.y-r.y-1)>1.55)continue;
      pop(st,r,s.owner);return false;
    }
    return true;
  }

  // Bots share a small visibility graph. The deck ends are explicit waypoints
  // so a target above a retaining wall can be approached via either ramp.
  function clear(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,dd=dx*dx+dz*dz||1;
    for(const o of obstacles){
      const t=clamp(((o.x-a.x)*dx+(o.z-a.z)*dz)/dd,0,1);
      if(Math.hypot(a.x+t*dx-o.x,a.z+t*dz-o.z)<o.r+1.12)return false;
    }
    for(const p of platforms){
      const side=cross(p),u=p.axis,change=b[side]-a[side];
      if(!change)continue;
      for(const sign of [-1,1]){
        const t=(p[side]+sign*(p.halfWidth+.75)-a[side])/change;
        if(t>0&&t<1&&Math.abs(a[u]+t*(b[u]-a[u])-p[u])<p.halfLength-1)return false;
      }
    }
    return true;
  }
  let graph;
  function navigation(){
    if(graph)return graph;
    const nodes=[{x:0,z:0},...ring(8,24),...ring(16,58)];
    for(const p of platforms)for(const sign of [-1,1]){
      const side=cross(p);
      for(const lane of [-9,0,9])nodes.push({[p.axis]:p[p.axis]+sign*24,[side]:p[side]+lane});
    }
    for(const o of obstacles.slice(0,4))
      for(const v of ring(4,6.7))nodes.push({x:o.x+v.x,z:o.z+v.z});
    const costs=nodes.map(a=>nodes.map(b=>clear(a,b)?distance(a,b):Infinity));
    for(let k=0;k<nodes.length;k++)for(const row of costs)for(let j=0;j<nodes.length;j++)
      row[j]=Math.min(row[j],row[k]+costs[k][j]);
    return graph={nodes,costs};
  }
  function waypoint(a,b){
    if(clear(a,b))return b;
    const {nodes,costs}=navigation();
    const end=nodes.map(n=>clear(n,b)?distance(n,b):Infinity);
    let best=Infinity,next=b;
    nodes.forEach((n,i)=>{
      const d=distance(a,n);
      if(d<1.4||!clear(a,n))return;
      for(let j=0;j<nodes.length;j++){
        const total=d+costs[i][j]+end[j];
        if(total<best){best=total;next=n;}
      }
    });
    return next;
  }
  function botInput(st,r,dt){
    const skill=['easy','normal','hard','ultimate'].indexOf(st.difficulty);
    r.think-=dt;
    const armed=r.item>=0||r.volley>0;
    if(r.think<=0||r.aim?.armed!==armed){
      r.think=.2+random(st)*.09;
      let best=Infinity,target=null;
      for(const a of armed?st.racers:st.pickups){
        if(armed?(a===r||!a.balloons):a.cooldown>0)continue;
        const cost=distance(r,a)+(clear(r,a)?0:23)+Math.abs(angle(bearing(r,a)-r.yaw))*3
          +(armed&&a.invulnerable>0?14:0);
        if(cost<best){target=a;best=cost;}
      }
      const dest=target?waypoint(r,target):{x:0,z:0};
      r.aim={x:dest.x,z:dest.z,seat:armed&&dest===target?target.seat:-1,armed};
    }
    const enemy=st.racers[r.aim.seat],d=distance(r,enemy||r.aim);
    let aim=r.aim;
    if(enemy){
      const lead=d/shotSpeed*enemy.v*(.57+.14*skill);
      aim={x:enemy.x+Math.sin(enemy.yaw)*lead,z:enemy.z+Math.cos(enemy.yaw)*lead};
    }
    const error=angle(bearing(r,aim)-r.yaw+(enemy?(.095-.029*skill)*Math.sin(st.time*3+r.seat):0));
    const speed=(.73+.09*skill)*clamp(1-Math.abs(error)*.72,0,1);
    return {steer:clamp(error*3,-1,1),gas:speed,brake:Math.abs(error)>1&&r.v>5?1:0,
      drift:Math.abs(error)>.65,item:!!enemy&&enemy.balloons>0&&enemy.invulnerable<d/shotSpeed
        &&Math.abs(error)<.045+1.15/Math.max(2,d)&&d<34+skill*13};
  }
  function tick(st,inputs,dt){
    st.pops=st.pops.filter(p=>(p.age+=dt)<.7);
    if(st.done)return;
    if(st.countdown>0){st.countdown=Math.max(0,st.countdown-dt);return;}
    st.time+=dt;
    for(const p of st.pickups)p.cooldown=Math.max(0,p.cooldown-dt);
    const alive=st.racers.filter(r=>r.balloons),controls=[];
    for(const r of alive){
      r.invulnerable=Math.max(0,r.invulnerable-dt);
      r.hit=Math.max(0,r.hit-dt);r.reload=Math.max(0,r.reload-dt);
      controls[r.seat]=r.bot?botInput(st,r,dt):inputs[r.seat]||{};
      drive(st,r,controls[r.seat],dt);
    }
    for(let i=0;i<alive.length;i++)for(let j=0;j<i;j++)separate(alive[i],alive[j]);
    for(const r of alive){
      settle(r,dt);
      if(r.item<0&&!r.volley){
        const box=st.pickups.find(p=>!p.cooldown&&distance(p,r)<2.35&&Math.abs(p.y-r.y)<1.6);
        if(box){box.cooldown=4;r.item=Math.floor(random(st)*items.length);r.pickupSeq++;}
      }
      fire(st,r,controls[r.seat].item);
    }
    st.shots=st.shots.filter(s=>fly(st,s,dt));
  }
  function step(st,inputs={},dt){
    if(typeof inputs==='number'){const seconds=inputs;inputs=dt||{};dt=seconds;}
    dt=clamp(Number(dt)||0,0,.1);
    const n=Math.ceil(dt*60);
    for(let i=0;i<n;i++)tick(st,inputs,dt/n);
    return st;
  }
  return {radius,obstacles,platforms,ground,items,standings,spectator,create,step};
});

