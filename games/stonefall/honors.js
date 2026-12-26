// Client-side observations only. The authoritative scoreboard decides wins,
// eliminations and objective progress. Never send local unlocks as combat stats.
import {WEAPONS,weaponSlot} from './loadouts.js';

export const poses=['Victory cry','Arms crossed','Plant the standard','Take a knee','Salute','Twirl','Point to the stands','Rally','Royal bow','Champion'];
export const rewardsList=['Ivory banner','Dawn salute','Blade twirl','Vanguard title','Cinder border','Point to the stands','Rally','Royal bow','Champion','Sunburst aura','Froststeel weapon','Tideglass plate'];
export const bossTitles={
  champion:'Champion of Dawn',king:'Kingsbane',queen:'Web breaker',bone:'Bone crusher',
  sickle:'Ash walker',specter:'Mist walker',legion:'Legion breaker',dragon:'Dragonslayer',death:'Deathless',
  minotaur:'Keeper of Knossos',pharaoh:'Pharaoh’s bane',hydra:'Nine lives',underworld:'Lord of shadows'
};
export const poseUnlock=[0,0,0,0,2,3,6,7,8,9];
const daily=[
  ['kills','Eliminate 15 opponents in Arena',15,300],['parries','Land 5 perfect parries',5,400],
  ['heads','Land 10 headshots',10,350],['won','Win 2 matches',2,500],
  ['undead','Eliminate 100 undead',100,400],['revives','Rescue 3 allies',3,350],
  ['lava','Win a Lava match',1,400],['climbs','Complete 12 climbs',12,300],
  ['melee','Earn 8 melee eliminations',8,350],['assists','Assist on 6 eliminations',6,300]
];
const weekly=[
  ['kills','Eliminate 150 opponents in Arena',150,2000],['won','Win 15 matches',15,2500],
  ['peak','Reach wave 25 in Zombies',25,3000],['bosses','Defeat 10 bosses',10,2500],
  ['mvp','Earn MVP 5 times',5,2000],['arsenal','Earn kills with 15 weapons',15,2000],
  ['infect','Infect 30 players',30,2000],['lava','Win 5 Lava matches',5,2000],
  ['blocks','Block 50 attacks',50,2000],['undead','Defeat 500 undead',500,2000]
];
const n=x=>Number.isFinite(x)?Math.floor(Math.max(0,Math.min(1e13,x))):0;
const copy=(data,keys)=>Object.fromEntries(keys.map(k=>[k,n(data?.[k])]));
const measures='dealt taken heads assists blocks parries mvp seconds earned extractions solo coop'.split(' ');
const weaponStats='dealt shots hits heads seconds range streak'.split(' ');
const recentStats=[...measures,'kills','deaths','shots','hits','captures','wave','win','stamp'];
const tag=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,32}$/.test(s)?s:'unknown';
export function restoreHonors(old){
  return {
    arena:copy(old?.arena,measures),zombies:copy(old?.zombies,measures),
    weapons:WEAPONS.map((_,i)=>copy(old?.weapons?.[i],weaponStats)),
    recent:(Array.isArray(old?.recent)?old.recent:[]).slice(0,30).map(x=>({
      mode:tag(x?.mode),arena:tag(x?.arena),...copy(x,recentStats),
      gear:WEAPONS.map((_,i)=>n(x?.gear?.[i]))
    })),
    regalia:old?.regalia!==false,laurels:n(old?.laurels),pose:poseUnlock[n(old?.pose)]<=n(old?.laurels)?n(old?.pose):0,
    titles:Object.keys(bossTitles).filter(k=>Array.isArray(old?.titles)&&old.titles.includes(k)),
    title:Object.hasOwn(bossTitles,old?.title)&&old?.titles?.includes?.(old.title)?old.title:'',
    daily:old?.daily,weekly:old?.weekly
  };
}

export function rotation(h,date=new Date()){
  const weekday=(date.getDay()+6)%7;
  const midnight=offset=>new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset);
  const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  return [[daily,3,day,midnight(1),'daily'],[weekly,5,Math.floor((day+3)/7),midnight(7-weekday),'weekly']].map(([set,count,id,end,key])=>{
    const tasks=Array.from({length:count},(_,i)=>set[(id*3+i*7)%set.length]);
    let progress=h[key];
    if(progress?.id!==id)progress=null;
    h[key]={id,...copy(progress,tasks.map(a=>a[0])),gear:WEAPONS.map((_,i)=>!!progress?.gear?.[i])};
    return {tasks,progress:h[key],end,key};
  });
}

export function awardContracts(h,delta,gear,date){
  const unlocks=[];
  let xp=0;
  for(const {tasks,progress:p,key} of rotation(h,date)){
    let newly=false;
    for(let i=0;i<p.gear.length;i++)if(gear?.[i])p.gear[i]=true;
    for(const [k,title,goal,reward] of tasks){
      if(p[k]>=goal)continue;
      p[k]=Math.min(goal,k==='arsenal'?p.gear.filter(Boolean).length:k==='peak'?Math.max(p[k],n(delta[k])):p[k]+n(delta[k]));
      if(p[k]>=goal){xp+=reward;unlocks.push(title+' +'+reward+' XP');newly=true;}
    }
    if(newly&&tasks.every(([k,,goal])=>p[k]>=goal)){
      const bonus=key==='daily'?500:2500;
      xp+=bonus;
      unlocks.push('Full set +'+bonus+' XP');
      for(let i=0;i<(key==='daily'?1:3);i++){
        if(rewardsList[h.laurels])unlocks.push(rewardsList[h.laurels]);
        h.laurels++;
      }
    }
  }
  return {xp,unlocks};
}

const streaks={3:'Killing spree',5:'Rampage',7:'Dominating',10:'Unstoppable',15:'Godlike',20:'Immortal',25:'Legendary',30:'Beyond mortal'};
const chain=['','','Double kill','Triple kill','Quad kill','Massacre'];
export class Chronicle {
  constructor(match){
    this.stats=match.players.map(p=>({
      ...copy(null,measures),gear:WEAPONS.map(()=>({...copy(null,weaponStats),run:0})),
      rapid:0,last:-10,lastBy:-1,lastObols:p.obols||0,infect:0,melee:0,objective:0,bossDamage:0,life:0
    }));
    this.contrib=new Map();
    this.titles=new Set();
    this.first=true;
    this.previous=0;
  }
  update(m){
    const dt=Math.max(0,m.time-this.previous);
    this.previous=m.time;
    for(const p of m.players){
      const s=this.stats[p.id],w=s.gear[p.weapon];
      s.seconds+=dt;
      if(w&&p.hp)w.seconds+=dt;
      if(p.obols!=null){
        s.earned+=Math.max(0,p.obols-s.lastObols);
        s.lastObols=p.obols;
      }
    }
  }
  event(m,e){
    const by=this.stats[e.by],q=this.stats[e.target],weapon=by?.gear[e.weapon];
    if(e.type==='spawn')this.contrib.delete(e.by);
    if(e.type==='shot'&&weapon)weapon.shots++;
    if(e.type==='impact'){
      if(q&&!e.broken){q.blocks++;if(e.parry)q.parries++;}
      if(by&&e.damage)by.objective+=n(e.damage);
    }
    if(e.type==='hit'){
      if(q)q.taken+=n(e.damage);
      if(!by||e.target===e.by)return;
      by.dealt+=n(e.damage);by.heads+=Number(!!e.headshot);
      if(m.actor(e.target)?.boss)by.bossDamage+=n(e.damage);
      if(weapon){weapon.hits++;weapon.dealt+=n(e.damage);weapon.heads+=Number(!!e.headshot);}
      if(!this.contrib.has(e.target))this.contrib.set(e.target,new Map());
      this.contrib.get(e.target).set(e.by,m.time);
    }
    if(e.type!=='kill')return;
    for(const [id,t] of this.contrib.get(e.target)||[]){
      if(id!==e.by&&m.time-t<=6)this.stats[id].assists++;
    }
    this.contrib.delete(e.target);
    const shutdown=q&&q.life>=3;
    if(q){
      q.lastBy=e.by;q.life=q.rapid=0;q.last=-10;
      for(const w of q.gear)w.run=0;
    }
    if(!by||e.target===e.by)return;
    const p=m.players[e.by],target=m.actor(e.target);
    if(target?.boss&&Object.hasOwn(bossTitles,target.kind))this.titles.add(target.kind);
    if(weapon&&!e.lava){
      const d=Math.hypot(p.x-e.x,p.y-e.y,p.z-e.z);
      weapon.range=Math.max(weapon.range,Number.isFinite(d)?Math.round(d):0);
      weapon.streak=Math.max(weapon.streak,++weapon.run);
      if(weaponSlot(e.weapon)===2)by.melee++;
    }
    if(m.mode==='infected'&&p.team)by.infect++;
    by.life=e.streak;
    by.rapid=m.time-by.last<2.5?by.rapid+1:1;
    by.last=m.time;
    const wipe=m.teamMode&&!m.zstate&&target&&!m.players.some(o=>o.team!==p.team&&o.hp);
    const title=streaks[e.streak]||chain[Math.min(5,by.rapid)]||(wipe?'Team wipe':shutdown?'Shutdown':
      by.lastBy===e.target?'Revenge':this.first?'First blood':'');
    if(by.lastBy===e.target)by.lastBy=-1;
    this.first=false;
    return title;
  }
  results(m){
    const winners=m.players.filter(p=>(m.teamMode?p.team:p.id)===m.winner);
    const score=p=>{
      const s=this.stats[p.id];
      const base=p.kills*100+s.assists*50+s.dealt*.16+s.parries*15;
      if(m.zstate)return base+p.revives*500+p.bosses*450+s.bossDamage*.1;
      if(m.mode==='race')return p.captures*500;
      if(m.mode==='lava')return base+Number(p.hp>0)*2000;
      return base+p.captures*450+p.objectiveTime*22+s.objective*.45;
    };
    const podium=[...(winners.length?winners:m.players)].sort((a,b)=>score(b)-score(a)||a.deaths-b.deaths||a.id-b.id);
    const mvp=podium[0];
    const awards=new Map();
    const prize=(title,value,min=1)=>{
      const lead=m.players.reduce((best,p)=>value(p)>value(best)?p:best);
      if(value(lead)>=min){
        if(!awards.has(lead.id))awards.set(lead.id,[]);
        awards.get(lead.id).push(title);
      }
    };
    prize('Executioner',p=>p.kills);
    prize('Untouchable',p=>p.bestStreak,3);
    prize('Guardian',p=>this.stats[p.id].blocks);
    prize('Savior',p=>p.revives);
    prize('Conqueror',p=>p.captures*100+p.objectiveTime+this.stats[p.id].objective);
    prize('Giant slayer',p=>this.stats[p.id].bossDamage);
    prize('Head hunter',p=>this.stats[p.id].heads);
    prize('Brawler',p=>this.stats[p.id].melee);
    prize('Sharpshooter',p=>p.shots>=8?Math.min(1,p.hits/p.shots):0,.01);
    prize('Survivor',p=>this.stats[p.id].seconds/(1+p.deaths));
    return {podium,mvp,awards,stats:this.stats,titles:[...this.titles]};
  }
}

export function recordHonors(h,m,me,won,date){
  const r=m.honors;
  if(!r)return {xp:0,unlocks:[]};
  const z=!!m.zstate,s=r.stats[me.id],b=z?h.zombies:h.arena;
  s.mvp=Number(r.mvp.id===me.id);
  s.seconds=Math.round(m.time);
  if(z){
    s.earned=me.earned??s.earned;
    s.extractions=Number(won&&['survival','nightmare'].includes(m.zstate.variant));
    s[m.players.length===1?'solo':'coop']=m.zstate.wave;
  }
  for(const k of measures)b[k]=['solo','coop'].includes(k)?Math.max(b[k],n(s[k])):b[k]+n(s[k]);
  s.gear.forEach((w,i)=>{
    const dest=h.weapons[i];
    for(const k of weaponStats)dest[k]=['range','streak'].includes(k)?Math.max(dest[k],n(w[k])):dest[k]+n(Math.round(w[k]));
  });
  h.recent.unshift({...copy({...me,...s},recentStats),mode:m.mode,arena:m.map.id,stamp:+date,
    gear:me.weaponKills.slice(),wave:m.zstate?.wave||0,win:Number(won)});
  h.recent.length=Math.min(30,h.recent.length);
  const contracts=awardContracts(h,{...s,kills:z?0:me.kills,undead:z?me.kills:0,won:+won,revives:me.revives,
    lava:Number(won&&m.mode==='lava'),bosses:me.bosses,peak:m.zstate?.wave,climbs:me.climbs},me.weaponKills,date);
  for(const k of r.titles||[])if(!h.titles.includes(k)){
    h.titles.push(k);if(!h.title)h.title=k;
    contracts.unlocks.push('Title · '+bossTitles[k]);
  }
  return contracts;
}
