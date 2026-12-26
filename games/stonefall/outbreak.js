export const strains=['Feral','Leaper','Stalker','Brute','Spitter','Climber','Alpha'];
export const powers=['Rush','Pounce','Veil','Quake','Venom','Wall grip','Howl'];
export function unlocked(m){
  const n=m.players.reduce((n,q)=>n+q.team,0);
  return Math.min(m.players.length<4?5:6,1+Math.floor(5*Math.max(0,n-1)/Math.max(1,m.players.length-2))+Math.floor(m.time/45));
}
function available(m,p,id){
  return id<3||id===4||id===5||!m.players.some(q=>p!==q&&q.hp&&q.team&&q.strain===id);
}
export function pickStrain(m,p){
  const max=unlocked(m);
  do p.strain=((p.strain||0)+1)%(max+1);while(!available(m,p,p.strain));
}
export function mutate(m,p,input,dt){
  p.rally=Math.max(0,(p.rally||0)-dt);
  p.morph=Math.max(0,(p.morph||0)-dt);
  if(!p.team){
    if(m.scores[0]===1){p.stamina=Math.min(100,p.stamina+dt*11);p.swap=Math.max(0,p.swap-dt);}
    return;
  }
  if(p.shield>0&&!p.abilityTime&&input.use&&!p.pickHeld){
    pickStrain(m,p);
    p.maxHp=p.strain===3?200:150;
    p.hp=p.maxHp;
  }
  p.pickHeld=!!input.use;
  p.moveScale*=p.rally?1.18:p.strain===3?.84:1;
  if(!p.strain&&p.morph)p.moveScale*=1.48;
  if(p.strain===1&&p.morph)p.moveScale*=1.68;
  p.veiled=p.strain===2&&(p.speed<.15||p.morph>0)&&m.time-p.lastHit>1&&!input.fire&&!p.cooldown;
  if(p.stun||p.climb||p.abilityTime||!input.ability||p.abilityHeld)return;
  p.abilityTime=[8,6,10,12,7,5,15][p.strain||0];
  p.morph=[1.25,.65,3,.45,.5,3,4][p.strain||0];
  p.noise=1;
  switch(p.strain){
    case 1: if(p.grounded){p.vy=9;p.grounded=false;p.jumpWindow=.7;}break;
    case 3:
      for(const q of m.players)if(!q.team&&q.hp&&!q.shield&&Math.hypot(q.x-p.x,q.z-p.z)<3.6&&m.visible(p,q)){
        m.hit(p,q,p.weapon,false,q.x,q.y+1,q.z,42,true);
        if(q.hp&&!p.stun)m.move(q,(q.x-p.x)*.84,(q.z-p.z)*.84);
      }break;
    case 4:{
      const speed=24*Math.cos(p.pitch);
      m.projectiles.push({id:++m.serial,owner:p.id,weapon:12,x:p.x,y:p.y+1.5,z:p.z,
        originX:p.x,originZ:p.z,vx:-Math.sin(p.yaw)*speed,vy:Math.sin(p.pitch)*24,vz:-Math.cos(p.yaw)*speed,
        left:1.25,damage:28,venom:true});
      p.shots++;p.shield=0;break;
    }
    case 6:
      for(const q of m.players)if(q.team&&q.hp&&Math.hypot(q.x-p.x,q.z-p.z)<10)q.rally=4;
      break;
  }
}
export function outbreak(m){
  if(m.scores[0]===1&&!m.finale){
    m.finale=true;
    m.duration=Math.min(m.duration,m.time+35);
    m.remaining=m.duration-m.time;
  }
}
