import {lavaLabel} from './caldera.js';
import {defender} from './siege.js';
// Ground objectives are cylinders. Crossing a balcony overhead doesn't count.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const on=(p,q,r)=>p.hp>0 && Math.abs(p.y-(q.y||0))<.65 && distance(p,q)<r;
const closest=(p,list)=>list.reduce((a,b)=>!a||distance(p,b)<distance(p,a)?b:a,null);

export function objectives(map,n) {
  return {
    points:(map.points||[]).map(p=>({...p,owner:-1,progress:0,capturing:-1})),
    bases:map.bases||[], checkpoints:map.checkpoints||[],
    carriers:[-1,-1], race:Array(n).fill(0), laps:Array(n).fill(0),
    temple:100, nextPoint:1, round:1, intermission:0
  };
}
export function goal(p) {
  const s=this.state, t=p.team;
  switch(this.mode) {
    case 'hill': return this.map.zone;
    case 'siege': return this.crystals?closest(p,this.crystals.filter(c=>c.hp)):this.map.zone;
    case 'dom': {
      const open=s.points.filter(q=>q.owner!==t);
      if(p.personality==='defender')return closest(p,s.points.filter(q=>q.owner===t))||s.points[t*2];
      return open.length?open[p.role%open.length]:s.points[p.role%3];
    }
    case 'relic':
      if(s.carriers[1-t]===p.id || p.personality==='defender') return s.bases[t];
      return this.players[s.carriers[1-t]] || s.bases[1-t];
    case 'race':return s.checkpoints[s.race[p.id]];
    default:return null;
  }
}
export function tickObjectives(m,dt) {
  const s=m.state, ps=m.players;
  if(m.mode==='hill') return m.scoreHill(dt);
  if(m.mode==='dom'){
    for(const q of s.points) {
      const present=ps.filter(p=>on(p,q,2.85));
      const t=present[0]?.team;
      if(t==null||present.some(p=>p.team!==t)||q.owner===t) {
        q.progress=Math.max(0,q.progress-dt*.35);
        continue;
      }
      if(q.capturing!==t) {q.progress=0;q.capturing=t;}
      q.progress+=dt*.4;
      for(const p of present)p.objectiveTime+=dt;
      if(q.progress>=1){
        q.owner=t;q.progress=0;
        for(const p of present)p.captures++;
      }
    }
    if(m.time>=s.nextPoint){
      s.nextPoint++;
      for(const q of s.points) if(q.owner>=0)m.scores[q.owner]++;
      if(Math.max(...m.scores)>=m.limit)m.endOnTime();
    }
  }
  if(m.mode==='relic'){
    for(const t of [0,1]){
      const runner=ps[s.carriers[t]];
      if(!runner?.hp) {
        s.carriers[t]=ps.find(p=>p.team!==t&&on(p,s.bases[t],1.9))?.id??-1;
      } else {
        runner.objectiveTime+=dt;
        if(on(runner,s.bases[1-t],1.9)){
          runner.captures++;s.carriers[t]=-1;
          if(++m.scores[1-t]>=m.limit)return m.finish(1-t);
        }
      }
    }
  }
  if(m.mode==='race'){
    for(const p of ps) {
      if(!on(p,s.checkpoints[s.race[p.id]],1.75))continue;
      p.captures++;
      if(++s.race[p.id]===s.checkpoints.length){
        s.race[p.id]=0;
        if(++s.laps[p.id]>=m.limit)return m.finish(p.id);
      }
    }
  }
  if(m.mode==='infected'){
    const survivors=ps.filter(p=>p.team===0).length;
    m.scores=[survivors,ps.length-survivors];
    if(!survivors)m.finish(1);
  }
  if(m.mode==='siege'){
    if(m.crystals){
      // Credit time spent contesting a live site without capturing it
      // passively. Only direct impacts can change the score.
      for(const p of ps)if(m.crystals.some(c=>c.hp&&on(p,c,4.5)))p.objectiveTime+=dt;
      return;
    }
    const zone=ps.filter(p=>on(p,m.map.zone,m.zoneRadius));
    for(const p of zone)p.objectiveTime+=dt;
    const attack=zone.filter(p=>p.team===0).length;
    m.zoneContested=!!attack&&attack!==zone.length;
    m.zoneTeam=!zone.length||m.zoneContested?-1:zone[0].team;
    if(m.zoneTeam===0)s.temple=Math.max(0,s.temple-dt*(3+attack));
    m.scores=[100-Math.ceil(s.temple),Math.ceil(s.temple)];
    if(!s.temple){
      for(const p of zone)p.captures++;
      m.finish(0);
    }
  }
  if(m.mode==='last'&&!s.intermission){
    const left=new Set(ps.filter(p=>p.hp).map(p=>p.team));
    if(left.size<2){
      const [t]=left;
      if(t!=null&&++m.scores[t]>=m.limit)return m.finish(t);
      s.intermission=3;
      m.projectiles.length=0;
      m.spent.length=0;
    }
  }
}
export function objectiveLabel(m,p){
  const s=m.state,t=p.team;
  switch(m.mode){
    case 'relic':return s.carriers[1-t]===p.id?'Carry the relic home':s.carriers[t]>=0?'Your relic was taken':s.carriers[1-t]>=0?'Escort the carrier':'Steal the enemy relic';
    case 'dom':return s.points.map((q,i)=>'ABC'[i]+' '+(q.progress?Math.round(q.progress*100)+'%':q.owner<0?'open':q.owner===t?'ours':'lost')).join('   ·   ');
    case 'race':return 'Gate '+(s.race[p.id]+1)+' / '+s.checkpoints.length+'   ·   Lap '+Math.min(m.limit,s.laps[p.id]+1)+' / '+m.limit;
    case 'last':return s.intermission?'Next round in '+Math.ceil(s.intermission):'Round '+s.round+'   ·   One life';
    case 'lava':return p.hp?lavaLabel(m,p):'Spectating';
    case 'infected':return m.scores[0]===1?'Last survivor · '+m.players.find(q=>!q.team)?.name+' · '+Math.ceil(m.remaining)+'s':t?'Convert all survivors':'Survive until time runs out';
    case 'siege':return m.crystals?(defender(m,p)?'Defend':'Destroy')+' crystals · '+m.crystals.filter(c=>c.hp).length+' left':
      (t?'Defend':'Capture')+' the temple   ·   '+Math.ceil(s.temple)+'%';
    case 'zombies':return m.zstate.objective;
    default:return '';
  }
}
