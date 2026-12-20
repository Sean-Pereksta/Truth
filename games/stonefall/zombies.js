// Only the host runs the horde, station transactions and encounter clocks.
// zstate is the small public portion. horde keeps navigation and combat data
// out of room packets. The active roster has a stable bounded set of IDs.
import {waveCapacity} from './horde-size.js';
import {armory,equipRack,owns,ranks,floorOf,suitFor,suitHP,SUNBREAK} from './forsaken.js';
import {enterKeep,startShaft,tickTrack,atShaft} from './keep-routes.js';
import {BASE_HP} from './equipment.js';
import {resetMotion,blockTime,canStand,bodyHeight} from './movement.js';
import {clawWind,CLAW_RECOVERY} from './contact.js';
import {batter,barrier,approachGate} from './siege.js';

// Name, first wave, health, speed, damage, visual scale, attack interval.
const creatures={
  forgotten:    ['Forgotten',1,55,1.67,16,1,1.55],
  ravenous:     ['Ravenous',4,42,4.35,12,.9,1.16],
  crawler:      ['Crawler',3,34,2.64,15,.36,1.3],
  climber:      ['Climber',7,60,3.55,17,1.1,1.27],
  legionary:    ['Fallen Legionary',7,108,1.96,24,1.15,1.86],
  screamer:     ['Screamer',6,52,2.21,13,1,1.4],
  brute:        ['Brute',9,175,2.32,36,1.35,2.1],
  plaguebearer: ['Plaguebearer',8,65,2.53,13,1,1.58],
  shadow:       ['Shadow',11,60,3.65,22,1,1.41],
  warden:       ['The Warden',12,265,2.46,38,1.6,2.1],
  minotaur:     ['Minotaur of Knossos',10,840,2.85,38,1.8,1.9],
  pharaoh:      ['The Fallen Pharaoh',15,1120,2.13,32,1.65,1.83],
  hydra:        ['The Hydra',20,1410,1.94,42,2,2.1],
  underworld:   ['God of the Underworld',30,1950,2.94,45,2.2,1.88]
};
const monsters=Object.keys(creatures).slice(0,10);
export const undeadKinds=Object.freeze(Object.keys(creatures));
const relics=['Thunderstone','Phoenix Sling','Club of Atlas','Obsidian Meteor',
  'Frostbound Stone','Echoing Fang',"Sun God's Wrath",'The Eye of Ra'];
const blessings=['Hercules','Hermes','Athena','Apollo','Zeus','Hades','Poseidon','Artemis','Hephaestus'];
export const shop={
  barricade:['Repair barricade',100],gate:['Open gate',500],district:['Open district',1000],
  fountain:['Awaken fountain',1250],chest:["Oracle's chest",950],blessing:['Blessing',1500],
  upgrade:['Temper gear',2500],revive:['Emergency revival',3000]
};
const difficulty={recruit:.72,easy:.84,normal:1,regular:1,hardened:1.08,hard:1.14,veteran:1.17,legendary:1.28};
const curses=['Restless dead','Blood moon','Blighted earth','Shattered shields'];
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dist=(a,b)=>Math.hypot(a.x-b.x,(a.y||0)-(b.y||0),a.z-b.z);
const choose=(m,items)=>items[Math.floor(m.random()*items.length)];
const has=(p,god)=>p.blessings.includes(god);
const position=p=>({x:p.x,y:p.y||0,z:p.z});
const stations=m=>m.map.stations||[];
const isOpen=(m,i)=>m.zstate.open.includes(i);
const credit=(p,n)=>{p.obols+=n;};
const notify=(m,p,text)=>{p.reward=text;p.rewardUntil=m.time+3;};
const broadcast=(m,text)=>m.players.forEach(p=>notify(m,p,text));

function event(m,z,type) {
  m.events.push({type,by:z.id,target:z.id,weapon:2,x:z.x,y:z.y+.55,z:z.z});
}

function updateTraits(m,p) {
  const base=p.hordeTraits, speed=has(p,'Hermes')?1.13:1;
  const healing=(has(p,'Apollo')?1.5:1)*(m.zstate.variant==='nightmare'?.38:1);
  p.maxHp=m.map.keep?suitHP(suitFor(p.armor),p.blessings):BASE_HP+(has(p,'Hercules')?50:0);
  p.passives={...base,walk:base.walk*speed,sprint:base.sprint*speed,
    regenDelay:base.regenDelay+(healing<1?2:healing>1?-1:0),regenRate:base.regenRate*healing};
}

export function initZombies(m,options={}) {
  const variant=options.variant||'survival';
  m.duration=m.remaining=86400;
  m.teamMode=true;
  m.zombies=[];
  m.horde={
    quality:options.quality||'medium',
    power:(difficulty[options.difficulty||m.difficulty]||1)*(variant==='nightmare'?1.25:1),
    queue:0,next:0,summons:0,boss:'',pool:[],effects:[],magic:false,roost:0,
    pulse:0,curseAt:0,stage:0,rite:0,seals:0,extract:0,spawnIndex:0
  };
  m.zstate={
    wave:0,remaining:0,pause:0,variant,objective:'Survive the dead',curse:'',
    temple:1000,boss:'',bossHp:0,bossMax:0,open:[],chest:stations(m).findIndex(s=>s.type==='chest'),
    hazards:[],flood:0
  };
  if(m.map.keep)m.zstate.arsenal=m.players.map(()=>1);
  stations(m).forEach((s,i)=>{
    if (['gate','district','barricade'].includes(s.type)) setOpen(m,i,s.type==='barricade');
  });
  for (const p of m.players) {
    Object.assign(p,{team:0,obols:500,blessings:[],relic:'',upgrade:0,emergency:Number(m.players.length===1),
      downed:0,help:0,reviveProgress:0,revives:0,bosses:0,waves:0,reward:'',prompt:'',hordeTraits:p.passives,
      nextMagic:0,nextTide:0,requested:false});
    updateTraits(m,p);
  }
  beginWave(m);
}

function beginWave(m) {
  const h=m.horde,s=m.zstate,w=++s.wave;
  h.cap=waveCapacity(w,h.quality);
  // Keep opening purchases on schedule. From wave four, add three enemies
  // per solo wave instead of two, retaining the existing co-op multiplier.
  const solo=Math.min(87,5+2*w+Math.max(0,w-3));
  h.queue=Math.round(solo*(1+.43*(m.players.length-1)));
  const rounds=w-1;
  h.spawnDelay=Math.max(.22,1.084-.08*rounds)/(s.variant==='nightmare'?1.4:1);
  h.pursuit=1+Math.min(.35,.022*rounds);
  // Add a fraction of base HP, never compound it. Citadel racks grant
  // stronger weapons than the classic loadouts. Bosses scale separately.
  h.healthBonus=Math.min(400,rounds*(m.map.keep?8:3));
  for (const p of m.players) {
    if (!p.hp) {
      m.spawn(p);
      p.hordeTraits=p.passives;
      updateTraits(m,p);
      p.hp=p.maxHp;
      p.downed=p.help=p.reviveProgress=0;
    }
    p.hadesUsed=false;
  }
  h.boss=w%30===0?'underworld':w%20===0?'hydra':w%15===0?'pharaoh':w%10===0?'minotaur':'';
  h.summons=0;
  h.reinforce=false;
  h.next=.5;
  h.seals=h.rite=h.roost=0;
  h.curseAt=m.time+6;
  s.pause=0;
  s.remaining=h.queue;
  s.boss=h.boss?creatures[h.boss][0]:'';
  s.bossMax=s.bossHp=0;
  s.curse=w>=21?choose(m,curses):'';
  s.flood=h.boss==='hydra'?.52:0;
  s.hazards.length=0;
  s.objective=s.boss||'Survive the dead';
}

function completeWave(m) {
  const h=m.horde,s=m.zstate;
  for (const p of m.players) {
    credit(p,130+Math.min(250,s.wave*15));
    p.waves++;
    p.hp=p.hp && Math.min(p.maxHp,p.hp+35);
  }
  s.hazards.length=0;
  s.flood=0;
  s.boss='';
  if ((s.variant==='last'||s.variant==='siege') && s.wave>=15 ||
      s.variant==='expedition' && h.stage>=4 && s.wave>=10) {
    m.finish(0);
    return;
  }
  h.extract=s.wave===15 && s.variant!=='expedition'?18:0;
  s.pause=h.extract||8;
  if (h.extract) s.objective='Use the central altar to extract or stay';
  else s.objective='Resupply before the next wave';
}

// A gate is a real collision block. Do not close a barricade on top of a
// character, or let a repair trap them inside the masonry.
function intersects(b,p,margin=.42) {
  return p.x>b.x0-margin && p.x<b.x1+margin && p.z>b.z0-margin && p.z<b.z1+margin &&
    p.y<b.h && p.y+1.8>(b.base||0);
}
function setOpen(m,i,value) {
  const walls=m.blocks.filter(b=>b.station===i);
  if (!value && walls.some(b=>m.actors().some(p=>(p.hp || p.downed) && intersects(b,p)))) return false;
  const list=m.zstate.open;
  if (value && !list.includes(i)) list.push(i);
  if (!value && list.includes(i)) list.splice(list.indexOf(i),1);
  for (const b of walls) b.disabled=value;
  return true;
}

function rescue(m,p,helper) {
  p.hp=Math.ceil(p.maxHp*.65);
  p.shield=3;
  p.downed=p.help=p.respawn=p.reviveProgress=0;
  p.lastHit=m.time;
  p.climb=null;
  p.crouch=true;
  p.stamina=70;
  m.events.push({type:'spawn',by:p.id,target:p.id,weapon:p.weapon,...position(p)});
  if (helper) {
    helper.revives++;
    credit(helper,250);
    notify(m,helper,'Ally revived +250');
  } else p.emergency--;
  notify(m,p,'Back on your feet');
}

function keepPurchase(m,p,i,pressed){
  const s=stations(m)[i],rack=s.type==='rack';
  if(s.type==='armor'){
    const suit=suitFor(s.armor),cap=suitHP(suit,p.blessings);
    const locked=cap<=p.maxHp;
    const price=locked?(p.armor===s.armor?'Equipped':'Stronger armor equipped'):
      s.cost.toLocaleString('en-US')+' Obols'+(s.cost>p.obols?' · Need '+(s.cost-p.obols):'');
    p.prompt=suit.name+' armor · '+cap+' max HP\n'+(locked?'':'Use · ')+price+
      (locked?'':' · Full heal')+'\n'+suit.bonus;
    if(!pressed||locked)return;
    if(s.cost>p.obols){notify(m,p,'Need '+(s.cost-p.obols)+' more Obols');return;}
    p.obols-=s.cost;
    p.armor=s.armor;
    updateTraits(m,p);
    p.hp=p.maxHp;
    notify(m,p,suit.name+' equipped · '+p.hp+' HP');
    p.prompt='';
    m.events.push({type:'purchase',by:p.id,target:p.id,weapon:p.weapon,x:s.x,y:s.y+1.2,z:s.z});
    return;
  }
  const owned=rack&&owns(m,p,s.weapon),cost=owned?0:s.cost;
  const w=rack&&armory.get(s.weapon);
  const name=rack?w.name:s.label;
  const price=owned?(p.weapon===s.weapon?'Equipped':'Equip free'):cost.toLocaleString('en-US')+' Obols';
  const short=cost>p.obols?' · Need '+(cost-p.obols):'';
  p.prompt=(rack?'Tier '+ranks[w.tier]+' · ':'')+name+'\nUse · '+price+short+
    (rack?'\n'+w.damage+' damage · '+w.cooldown+'s · '+w.range+' m\n'+w.effect:'');
  if(!pressed||owned&&p.weapon===s.weapon)return;
  if(cost>p.obols){notify(m,p,'Need '+(cost-p.obols)+' more Obols');return;}
  if(rack){
    m.zstate.arsenal[p.id]|=1<<s.weapon;
    equipRack(p,s.weapon);
  }else if(isOpen(m,i)||!setOpen(m,i,true))return;
  p.obols-=cost;
  const label=name+(rack?' equipped':' unlocked');
  if(!rack)broadcast(m,label);
  notify(m,p,label+(cost?' · −'+cost+' Obols':''));
  m.events.push({type:'purchase',by:p.id,target:p.id,weapon:p.weapon,x:s.x,y:s.y+1.2,z:s.z});
}

function interact(m,p,i,pressed) {
  const s=m.zstate,station=stations(m)[i],type=station.type;
  let [label,cost]=shop[type];
  const blessing=blessings[Math.floor(m.time/3)%blessings.length];
  if (type==='blessing') {
    label=blessing;
    if (has(p,blessing)) { p.prompt=blessing+' equipped';return; }
    if (p.blessings.length>=4) label+=' for '+p.blessings[0];
  }
  if (type==='upgrade' && p.upgrade===3) {p.prompt='Gear at maximum';return;}
  if (type==='revive' && p.emergency) {p.prompt='Emergency revival ready';return;}
  if (type==='fountain' && isOpen(m,i)) {
    p.prompt='Sacred fountain · healing';
    if (m.time>= (p.fountainAt||0)) {
      p.hp=Math.min(p.maxHp,p.hp+8);
      p.fountainAt=m.time+.4;
    }
    return;
  }
  p.prompt=label+' · '+cost+' obols';
  if (!pressed) return;
  if (p.obols<cost) { notify(m,p,'Need '+(cost-p.obols)+' more obols');return; }
  if (type==='barricade' && !setOpen(m,i,false)) { notify(m,p,'Clear the doorway');return; }
  p.obols-=cost;
  if (['gate','district','fountain'].includes(type)) setOpen(m,i,true);
  if (type==='revive') p.emergency=1;
  if (type==='upgrade') p.upgrade++;
  if (type==='blessing') {
    if (p.blessings.length===4) p.blessings.shift();
    p.blessings.push(blessing);
    updateTraits(m,p);
    p.hp=Math.min(p.maxHp,p.hp+(blessing==='Hercules'?50:0));
  }
  if (type==='chest') {
    label=p.relic=choose(m,relics.filter(r=>r!==p.relic));
    const others=stations(m).map((a,j)=>a.type==='chest'&&j!==i?j:-1).filter(j=>j>=0);
    addField(m,'sand',station,1.5,1.7,p);
    if (others.length && m.random()<.3) {
      s.chest=choose(m,others);
      label+=' · chest moved';
    }
  }
  notify(m,p,label+' −'+cost);
  m.events.push({type:'impact',by:p.id,weapon:p.weapon,...position(station)});
}

export function zombieAction(m,p,input={},dt) {
  const pressed=input.use && !p.requested;
  p.requested=!!input.use;
  if (p.rewardUntil<=m.time) p.reward='';
  p.help=Math.max(0,p.help-dt);
  p.prompt='';
  if (p.downed) {
    if (pressed) p.help=5;
    p.prompt=p.emergency?'Emergency revival incoming':p.help?'Help requested':'Call for aid';
    return;
  }
  if (!p.hp) return;
  const ally=m.players.find(q=>q.downed && dist(p,q)<=2.35 && m.visible(p,q));
  if (ally) {
    p.prompt=input.use?'Reviving '+Math.floor(p.reviveProgress*100)+'%':'Hold to revive '+ally.name;
    if (p.rescueId!==ally.id) p.reviveProgress=0;
    p.rescueId=ally.id;
    p.reviveProgress=input.use?p.reviveProgress+dt/(p.perk==='survivor'?1.5:2.5):0;
    if (p.reviveProgress>=1-1e-8) { rescue(m,ally,p);p.reviveProgress=0; }
    return;
  }
  p.reviveProgress=0;
  if (m.horde.extract && dist(p,m.map.zone)<3) {
    p.prompt='Extract the party';
    if (pressed) m.finish(0);
    return;
  }
  if(m.map.keep){
    if(p.climb||!p.grounded)return;
    for(const s of m.map.keep.shafts){
      if(!isOpen(m,s.station)||!atShaft(p,s))continue;
      p.prompt=p.y===s.h?'Use · Descend ladder':'Walk or jump forward · Use · Climb ladder';
      if(pressed)startShaft(m,p,s);
      return;
    }
  }
  const list=stations(m);
  let best=2.6,near=-1;
  for (let i=0;i<list.length;i++) {
    const a=list[i],t=a.type;
    if(m.map.keep){
      if(a.floor!==floorOf(p.y)||a.floor&&!isOpen(m,a.floor-1)||a.lock!=null&&!isOpen(m,a.lock))continue;
      if(a.cost&&isOpen(m,i))continue;
      if(dist(p,a)>=best||!m.visible(p,a))continue;
    }
    if (!shop[t]&&!a.cost || t==='chest' && i!==m.zstate.chest ||
        (t==='gate'||t==='district') && isOpen(m,i) || t==='barricade' && !isOpen(m,i)) continue;
    const d=dist(p,a);
    if (d<best && Math.abs(p.y-(a.y||0))<1.5) { near=i;best=d; }
  }
  if(near>=0&&list[near].cost)return keepPurchase(m,p,near,pressed);
  if (near>=0) interact(m,p,near,pressed);
}

// Magic triggered by a direct hit resolves after that hit. Secondary damage
// cannot trigger another spell, avoiding chain reactions and duplicate kills.
function addField(m,kind,p,r,ttl,owner) {
  const fields=m.zstate.hazards;
  if (fields.length>=20) fields.shift();
  const field={...position(p),r,ttl,kind,owner:owner?.id??-1};
  fields.push(field);
  return field;
}
function spell(m,p,q,kind,r,power,ttl=.58,exclude=null) {
  addField(m,kind,q,r,ttl,p);
  if (power) m.horde.effects.push({p,at:position(q),r,power,exclude});
}
function resolveEffects(m) {
  const h=m.horde;
  h.magic=true;
  for (const {p,at,r,power,exclude} of h.effects) {
    for (const z of m.zombies) {
      if (z!==exclude && z.hp && dist(at,z)<=r && m.visible(at,z))
        m.hit(p,z,p.weapon,false,z.x,z.y+.6,z.z,power);
    }
  }
  h.effects.length=0;
  h.magic=false;
}

export function zombieDamage(m,by,q,amount,headshot=false,burning=false,weapon=by.weapon) {
  const s=m.zstate,h=m.horde;
  if (!q.hp || q.shield || q.team===by.team) return 0;
  if (q.isZombie) {
    if (q.hidden) return 0;
    if (!h.magic && !burning) {
      q.contributors[by.id]=m.time;
      amount*=1+by.upgrade*(has(by,'Hephaestus')?.31:.22);
      if (headshot && has(by,'Artemis')) {credit(by,25);amount*=1.1;}
      if (has(by,'Zeus') && m.random()<.16) spell(m,by,q,'lightning',3.8,32);
      if (has(by,'Poseidon') && by.nextTide<=m.time) {
        spell(m,by,q,'frost',4.6,0,4);
        by.nextTide=m.time+14;
      }
      switch (by.relic) {
        case 'Thunderstone': spell(m,by,q,'lightning',3.3,17);break;
        case 'Phoenix Sling': spell(m,by,q,'fire',2.3,0,2.7);break;
        case 'Club of Atlas':
          if (!q.boss) q.stun=Math.max(q.stun,.55);
          amount*=1.23;
          spell(m,by,q,'sand',1.4,0);
          break;
        case 'Obsidian Meteor':
          if (by.nextMagic<=m.time) {
            spell(m,by,q,'fissure',4.4,85,1.2);
            by.nextMagic=m.time+3;
          }
          break;
        case 'Frostbound Stone': spell(m,by,q,'frost',2.9,0,3.2);amount*=1.14;break;
        case 'Echoing Fang': spell(m,by,q,'venom',1.45,27);break;
        case "Sun God's Wrath":
          by.hp=by.hp && Math.min(by.maxHp,by.hp+5);
          spell(m,by,q,'sand',1,0);
          break;
        case 'The Eye of Ra': amount*=headshot?1.85:1.15;spell(m,by,q,'lightning',.86,0);break;
      }
    }
    if (q.kind==='legionary' && !headshot) amount*=.78;
    if (q.kind==='hydra' && h.seals<2) {
      const floor=Math.ceil(q.maxHp*(2-h.seals)/3);
      amount=Math.min(amount,Math.max(0,q.hp-floor));
    }
    if(m.map.keep&&!h.magic&&!burning&&weapon===SUNBREAK&&amount>0){
      const w=armory.get(SUNBREAK);
      spell(m,by,q,'lightning',w.radius,w.shock,.5,q);
    }
  } else {
    amount*=h.power*(has(q,'Athena')?.77:1)*(s.curse==='Blood moon'?1.22:1);
    if (Math.round(amount)>=q.hp && has(q,'Hades') && !q.hadesUsed && m.random()<.5) {
      q.shield=3;q.hadesUsed=true;
      notify(m,q,'Hades stayed your fall');
      return q.hp-1;
    }
  }
  return Math.max(0,Math.round(amount));
}

export function zombieKill(m,by,q) {
  if (!q.isZombie) {
    q.downed=25;
    q.respawn=q.reviveProgress=q.help=q.slide=0;
    q.climb=null;
    q.stamina=0;
    q.prompt='Call for aid';
    return;
  }
  q.recycleAt=m.time+.9;
  if (q.kind==='plaguebearer') addField(m,'plague',q,3.2,7,q);
  credit(by,q.boss?800:q.kind==='warden'?260:95);
  for (const p of m.players) {
    if (p!==by && m.time-q.contributors[p.id]<8) credit(p,45);
    if (q.boss) {
      p.bosses++;
      if (p!==by) credit(p,500);
    }
  }
  if (q.boss) { m.zstate.boss='';m.zstate.bossHp=m.zstate.flood=0; }
}

function spawnPoint(m) {
  if(m.map.keep)return m.routes.entrance();
  const h=m.horde,spawns=m.map.spawns;
  const group=m.zstate.wave<4?3:spawns.length;
  const first=(h.spawnIndex++%group+Math.floor(m.zstate.wave*2.37))%spawns.length;
  let best=-Infinity,point=spawns[first];
  for (let j=0;j<spawns.length;j++) {
    const p=spawns[(first+j)%spawns.length];
    if (!canStand(m,p.x,p.y||0,p.z)) continue;
    let near=100;
    for (const q of m.players) if (q.hp) near=Math.min(near,gap(p,q));
    if (m.zombies.some(z=>z.hp && gap(p,z)<.8)) near-=8;
    if (near>=8) return p;
    if (near>best) {best=near;point=p;}
  }
  return point;
}

function spawn(m) {
  const h=m.horde,s=m.zstate,w=s.wave;
  let kind=h.boss;
  if (!kind) {
    if (h.reinforce) {
      kind='climber';
      h.reinforce=false;
    } else if (h.summons) {
      kind=s.boss===creatures.underworld[0]?'shadow':s.boss===creatures.pharaoh[0]?'legionary':'ravenous';
      h.summons--;
    } else if (w>=7 && (h.roost>4 && m.random()<.6 || h.queue%7===0)) kind='climber';
    else if (w>=12 && h.queue%16===0) kind='warden';
    else if (m.random()<(w<7?.42:.18)) kind='forgotten';
    else kind=choose(m,monsters.filter(k=>creatures[k][1]<=w && k!=='warden'));
  }
  const boss=!!h.boss;
  const [name,,health,speed,damage,scale,interval]=creatures[kind];
  const hp=boss
    ?Math.min(9999,Math.round(health*(1+.61*(m.players.length-1))*(1+.005*w)))
    :health+Math.round(health*h.healthBonus/100);
  const pace=speed*h.pursuit*Math.sqrt(h.power)*(s.curse==='Restless dead'?1.23:1);
  const z=h.pool.pop()||{id:100+m.zombies.length};
  const place=spawnPoint(m);
  Object.assign(z,{...position(place),name,kind,boss,hp,maxHp:hp,damage,scale,interval,pace,team:1,isZombie:true,
    weapon:2,kit:0,passives:{walk:pace,sprint:pace},kills:0,deaths:0,streak:0,bestStreak:0,shield:0,
    yaw:Math.atan2(place.x,place.z),pitch:0,vx:0,vy:0,vz:0,speed:0,aim:false,sprint:false,heldJump:false,
    lastHit:-100,attacker:-1,regen:0,cooldown:1,hidden:false,action:'rise',actionUntil:m.time+.68,
    target:null,way:null,think:m.random()*.28,phase:1,stun:0,chill:0,burn:0,push:null,wind:0,rush:0,head:0,
    special:m.time+2+m.random()*2.8,contributors:[],stuck:0,anchor:position(place),check:m.time+2,
    strike:null,recycleAt:0,neighbor:null});
  if(m.map.keep){z.keep=true;z.entry=place.entry;z.radius=Math.max(.38,.465*z.scale);}
  resetMotion(z);
  m.zombies.push(z);
  event(m,z,'spawn');
  if (boss) {
    s.bossMax=s.bossHp=hp;
    h.boss='';
    broadcast(m,name+' has risen');
  }
  h.queue--;
  h.next=h.spawnDelay;
}

function summon(m,n) {
  const h=m.horde;
  // A Screamer can reinforce a wave but cannot summon more Screamers.
  n=Math.min(n,Math.max(0,14-h.summons));
  h.summons+=n;
  h.queue+=n;
  h.next=0;
}

function hurt(m,z,q,power,contact=false) {
  if (!q.hp || q.shield) return;
  const h=bodyHeight(q);
  const scale=contact?.195/Math.max(.01,dist(z,q)):0;
  const y=contact?Math.min(h*.755,z.y-q.y+(z.kind==='crawler'?.41:z.action==='smash'?1.1:1.25)):.67;
  m.hit(z,q,2,false,q.x+scale*(z.x-q.x),q.y+Math.max(.14,y),q.z+scale*(z.z-q.z),power);
}

function fields(m,dt) {
  const s=m.zstate,h=m.horde;
  h.pulse-=dt;
  const pulse=h.pulse<=0;
  if (pulse) h.pulse=.5;
  for (let i=s.hazards.length-1;i>=0;i--) {
    const f=s.hazards[i];
    f.ttl-=dt;
    if (f.ttl<=0) {s.hazards.splice(i,1);continue;}
    if (f.kind==='storm') {
      f.x+=f.dx*dt;f.z+=f.dz*dt;
      if (Math.abs(f.x)>m.edge-1) f.dx=-Math.sign(f.x)*Math.abs(f.dx);
      if (Math.abs(f.z)>m.edge-1) f.dz=-Math.sign(f.z)*Math.abs(f.dz);
    }
    if (!pulse) continue;
    if (f.owner>=0 && f.owner<100) {
      if (!['frost','fire'].includes(f.kind)) continue;
      for (const z of m.zombies) if (z.hp && dist(f,z)<=f.r && m.visible(f,z)) {
        if (f.kind==='frost') z.chill=.72;
        else {
          h.magic=true;
          m.hit(m.players[f.owner],z,1,false,z.x,z.y+.6,z.z,9);
          h.magic=false;
        }
      }
    } else {
      const by=m.actor(f.owner)||m.zombies.find(z=>z.hp);
      if (!by) continue;
      for (const p of m.players) if (p.hp && dist(f,p)<=f.r && Math.abs(p.y-f.y)<1.65 && m.visible(f,p))
        hurt(m,by,p,f.kind==='fissure'?13:f.kind==='storm'?6:8);
    }
  }
}

function animate(m,z,action,duration) {
  z.action=action;z.actionUntil=m.time+duration;
}
function demolish(m,z,reach,all=false) {
  if(m.map.keep)return;
  for (const b of m.blocks) {
    if (b.station==null || b.disabled || !intersects(b,z,reach)) continue;
    if (!all && stations(m)[b.station].type!=='barricade') continue;
    setOpen(m,b.station,true);
    addField(m,'sand',b,2,1,z);
  }
}

function special(m,z,q) {
  const s=m.zstate;
  z.special=m.time+6;
  switch (z.kind) {
    case 'screamer':
      animate(m,z,'howl',1);
      summon(m,2);
      z.special=m.time+13;
      break;
    case 'minotaur':
      // Lock heading before the charge. The warning gives a window to dodge.
      animate(m,z,'charge',2.15);
      z.rush=2.15;
      z.rushYaw=Math.atan2(z.x-q.x,z.z-q.z);
      z.special=m.time+(z.phase===2?4.4:7.4);
      break;
    case 'pharaoh': {
      animate(m,z,'summon',1.3);
      summon(m,2);
      const storm=addField(m,'storm',z,3.9,8.5,z);
      const yaw=Math.atan2(q.x-z.x,q.z-z.z);
      storm.dx=4.9*Math.sin(yaw);storm.dz=4.9*Math.cos(yaw);
      addField(m,'corruption',q,2.4,4,z);
      const idol=choose(m,m.map.points||[m.map.zone]);
      addField(m,'statue',idol,3.1,7,z);
      z.special=m.time+8;
      break;
    }
    case 'hydra': {
      // Each head has a separate pattern. Head zero tracks a player, head
      // one leaves a burning line, head two floods the low paths.
      const head=z.head;
      z.head=(head+1)%3;
      animate(m,z,['venom','fire','flood'][head],1.4);
      if (!head) {
        for (const p of m.players) if (p.hp) addField(m,'venom',p,2.65,4,z);
      } else if (head===1) {
        for (let i=1;i<=5;i++) {
          const t=i/5;
          const pos={x:z.x+(q.x-z.x)*t,y:q.y,z:z.z+(q.z-z.z)*t};
          if (m.visible(z,pos)) addField(m,'fire',pos,2.1,4,z);
        }
      } else {
        s.flood=s.flood>.6?.46:.95;
        for (const p of m.map.bases||[]) addField(m,'flood',p,5,5,z);
      }
      z.special=m.time+3.8;
      break;
    }
    case 'underworld':
      animate(m,z,'summon',1.5);
      summon(m,3);
      for (const p of m.players) if (p.hp) addField(m,'fissure',p,3.1,4,z);
      demolish(m,z,z.phase===2?100:7,true);
      z.special=m.time+(z.phase===2?4:6);
      break;
    default:return;
  }
  event(m,z,'shot');
}

function charge(m,z,dt) {
  z.rush=Math.max(0,z.rush-dt);
  z.yaw=z.rushYaw;
  if (z.rush>1.48) return;
  const step=(z.phase===2?13:11)*dt;
  const x=z.x,y=z.y,z0=z.z;
  m.move(z,-Math.sin(z.yaw)*step,-Math.cos(z.yaw)*step);
  const blocked=Math.hypot(z.x-x,z.z-z0)<step*.85;
  if (blocked) demolish(m,z,1.1,true);
  // A charging boss can run off an edge. Resume gravity immediately.
  if (!z.grounded || Math.abs(z.y-y)>.35) z.rush=0;
  for (const p of m.players) if (p.hp && dist(z,p)<1.56 && m.visible(z,p)) {
    hurt(m,z,p,44);
    z.rush=0;break;
  }
  if (!z.rush || blocked) {
    z.rush=0;z.stun=blocked?2.4:.78;
    animate(m,z,'stunned',z.stun);
  }
}

function inReach(m,z,q,r) {
  if (!q || !q.hp || q.downed || Math.abs(z.y-q.y)>1.35 || gap(z,q)>r || !m.visible(z,q)) return false;
  // A second, lower ray prevents a hit through a parapet at eye height.
  const y=z.y+(z.kind==='crawler'?.42:1);
  for (const wall of m.blocks) if (!wall.disabled &&
    blockTime(wall,z.x,y,z.z,q.x-z.x,q.y+1-y,q.z-z.z,0)!==Infinity) return false;
  return true;
}
function strike(m,z) {
  const q=z.strike;
  z.strike=null;
  const heavy=z.action==='smash';
  if (heavy) demolish(m,z,2.2);
  if(q?.destructible){
    if(!q.disabled&&dist(z,q)<z.reach+.41&&barrier(m.gates[q.gate])===q)
      batter(m,z,q,z.damage*(heavy?2:1),z.x*.86,z.kind==='crawler'?.43:Math.min(2.14,(heavy?1.08:1.23)*z.scale),q.z+Math.sign(q.z)*.22,2);
    return;
  }
  if (q===m.map.zone) {
    if (dist(z,q)<2.6 && m.visible(z,q)) m.zstate.temple=Math.max(0,m.zstate.temple-z.damage);
    return;
  }
  for (const p of m.players) {
    if ((q!==p && !heavy) || !inReach(m,z,p,heavy?3.3:z.reach+.31)) continue;
    hurt(m,z,p,z.damage*(heavy?1.1:1),true);
    if (heavy && !z.stun && !p.shield) {
      const k=1.9/Math.max(.3,gap(z,p));
      m.move(p,(p.x-z.x)*k,(p.z-z.z)*k);
    }
  }
}
function think(m,z) {
  z.think=.26+m.random()*.15;
  let best=Infinity,target=null;
  for (const p of m.players) {
    if (!p.hp) continue;
    const score=(m.map.keep?m.routes.distance(z,p):dist(z,p))+(p.shield?5:0)-(z.target===p?1.4:0);
    if (score<best) {best=score;target=p;}
  }
  if (m.zstate.variant==='siege' && (z.id%3!==0 && best>3 || !target)) target=m.map.zone;
  const gate=approachGate(m,z);
  if(gate&&(!target||target===m.map.zone||!m.visible(z,target)||best>3))
    target=barrier(gate);
  z.target=target;
  if (!target) { z.way=null;return; }
  z.way=m.routes.next(z,target.destructible?gate.approach:target);
  if (m.time<z.check) return;
  z.check=m.time+2;
  const stuck=dist(z,z.anchor)<.49 && dist(z,target)>2.2 && !z.climb && !z.stun;
  z.stuck=stuck?z.stuck+1:0;
  z.anchor=position(z);
  if(m.map.keep){
    // Recover from crowding or knockback by returning to the nearest centre,
    // never by despawning or relocating a live pursuer.
    if(z.stuck&&gap(z,m.routes.node(z))>.5)z.way=m.routes.node(z);
    return;
  }
  if (z.stuck>=2) {
    // Approach from another lane. An isolated straggler can re-enter beyond
    // players' sight rather than hold an endless wave in an inaccessible gap.
    if (z.stuck>=5 && !m.players.some(p=>p.hp && gap(p,z)<9 && m.visible(p,z))) {
      Object.assign(z,position(spawnPoint(m)),{vx:0,vy:0,vz:0,stuck:0});
      resetMotion(z);
      animate(m,z,'rise',.65);
    } else {
      z.way=m.routes.next(z,choose(m,m.map.spawns));
      z.think=1.15;
    }
  }
}

function tickMonster(m,z,dt) {
  if (!z.hp) return;
  if (z.actionUntil<m.time) z.action='';
  z.stun=Math.max(0,z.stun-dt);
  z.cooldown=Math.max(0,z.cooldown-dt);
  z.chill=Math.max(0,z.chill-dt);
  if(z.climb?.track){tickTrack(z,dt);return;}
  if (z.stun>0 || z.action==='rise') {
    z.rush=z.wind=0;
    z.strike=null;
    if (z.stun) animate(m,z,'stunned',z.stun);
    m.walk(z,{},dt);
    return;
  }
  if (z.boss) {
    m.zstate.bossHp=z.hp;
    z.phase=z.hp<=z.maxHp/2?2:1;
  }
  if(m.map.keep&&enterKeep(m,z,dt))return;
  if (z.rush>0) { charge(m,z,dt);return; }
  if (z.wind>0) {
    z.wind=Math.max(0,z.wind-dt);
    if (!z.wind) strike(m,z);
    return;
  }
  if (z.kind==='shadow') z.hidden=(m.time+z.id*.37)%4.5<1.25;
  z.think-=dt;
  if (z.climb) {
    // Finish a committed pull even if the old target fell. Replan on top.
    m.walk(z,{forward:1},dt);
    if (!z.climb) z.think=0;
    return;
  }
  // While dropping off a roof the nearest route node can still be above
  // us. Keep steering toward the landing until the feet touch down.
  if (z.think<=0 && z.grounded) think(m,z);
  const q=z.target;
  if (!q || (q!==m.map.zone && !q.hp)) {z.think=0;m.walk(z,{},dt);return;}
  if (!q.destructible && z.special<=m.time&&(!m.map.keep||m.visible(z,q))) special(m,z,q);
  if (z.rush>0) return;
  const reach=z.reach=z.boss?2.35:z.kind==='crawler'?1.18:z.scale>1.2?1.97:1.56;
  const atDoor=q.destructible && Math.abs(z.x)<1.6 && z.y<.45 && dist(z,q)<reach+.23;
  if (atDoor || !q.destructible && (q===m.map.zone ? dist(z,q)<2 && m.visible(z,q) : inReach(m,z,q,reach))) {
    z.yaw=Math.atan2(z.x-q.x,z.z-q.z);
    m.walk(z,{},dt);
    if (!z.cooldown && !z.hidden) {
      const heavy=z.kind==='brute' || (z.kind==='warden'||z.boss) && m.random()<.54;
      z.strike=q;
      z.wind=clawWind(heavy);
      z.cooldown=z.interval*(z.phase===2?.82:1);
      animate(m,z,heavy?'smash':'strike',z.wind+CLAW_RECOVERY);
      event(m,z,'shot');
    }
    return;
  }
  const step=q.destructible&&gap(z,q)<2.2&&Math.abs(z.x)<1.6?q:z.way||q;
  const d=gap(z,step);
  if(m.map.keep&&step.shaft&&d<.65){
    if(!startShaft(m,z,step.shaft))m.walk(z,{},dt);
    return;
  }
  if (d<(m.map.keep ? .28 : .45) && step.y>=z.y-.35) z.think=0;
  z.yaw=Math.atan2(z.x-step.x,z.z-step.z);
  z.moveScale=(z.chill?.44:1)*(z.phase===2?1.22:1);
  // Only reach up when the route calls for it. A crawler chasing someone
  // below a balcony must keep going under it instead of scaling its edge.
  const climb=!!step.jump || step.y>z.y+.35;
  m.walk(z,{forward:1,climb,crouch:z.kind==='crawler'},dt);
  if (z.climb) {
    const {gripX,gripZ,x,z:landingZ}=z.climb;
    z.yaw=Math.atan2(gripX-x,gripZ-landingZ);
  } else if (z.kind==='brute' && z.speed<.16) demolish(m,z,1.3);
}

// Avoid all-pairs distance tests on large waves. Only neighbors in cells
// touching the actor's footprint can collide, even on a different floor.
function separate(m) {
  const bins=m.horde.bins??=new Map();
  bins.clear();
  for (const z of m.zombies) {
    if (!z.hp || z.entry || z.climb || z.hidden) continue;
    const cell=m.map.keep?2.1:1;
    const x=Math.floor(z.x/cell),y=Math.floor(z.z/cell);
    for (let i=x-1;i<=x+1;i++) for (let j=y-1;j<=y+1;j++) {
      let a=bins.get(i*256+j);
      while (a) {
        const d=gap(z,a);
        const spacing=m.map.keep?z.radius+a.radius:.72;
        if (d<spacing && Math.abs(z.y-a.y)<1) {
          const k=(spacing-d)*.4/Math.max(.01,d);
          const dx=d?(z.x-a.x)*k:.23,dz=(z.z-a.z)*k;
          m.move(z,dx,dz);m.move(a,-dx,-dz);
        }
        a=a.neighbor;
      }
    }
    const key=x*256+y;
    z.neighbor=bins.get(key);
    bins.set(key,z);
  }
  // Resolve the camera clearance last. Otherwise a packed second row can
  // force the first monster right through a stationary player. Only move
  // the creature and retain the normal swept wall and gate collisions.
  for(const z of m.zombies){
    if(!z.hp||z.entry||z.climb||z.hidden)continue;
    const reach=z.kind==='crawler'?.69:.42+.465*z.scale;
    for(const p of m.players){
      if(!p.hp||p.climb||Math.abs(z.y-p.y)>1.19)continue;
      const dx=z.x-p.x,dz=z.z-p.z,sq=dx*dx+dz*dz;
      if(sq>=reach*reach)continue;
      const d=Math.sqrt(sq);
      const nx=d?dx/d:-Math.sin(p.yaw),nz=d?dz/d:-Math.cos(p.yaw);
      m.move(z,nx*(reach-d),nz*(reach-d));
    }
  }
}

function occupy(m,dt,required) {
  const h=m.horde;
  const allies=m.players.filter(p=>p.hp && dist(p,m.map.zone)<3 && Math.abs(p.y-m.map.zone.y)<.65);
  for (const p of allies) p.objectiveTime+=dt;
  if (allies.length) h.rite+=dt;
  if (h.rite<required) return false;
  h.rite=0;
  for (const p of allies) p.captures++;
  return true;
}
function expedition(m,dt) {
  const h=m.horde,s=m.zstate;
  const steps=['gate','district','fountain'];
  const type=steps[h.stage];
  if (type) {
    const i=stations(m).findIndex(a=>a.type===type);
    s.objective=stations(m)[i]?.label?'Open '+stations(m)[i].label:shop[type][0];
    if (i>=0 && !isOpen(m,i)) return;
  } else if (h.stage===3) {
    s.objective='Hold central altar · '+Math.ceil(12-h.rite)+' s';
    if (!occupy(m,dt,12)) return;
  } else {
    s.objective=s.wave<10?'Survive to wave 10':'Defeat the remaining dead';
    return;
  }
  h.stage++;
  for (const p of m.players) credit(p,350);
  broadcast(m,'Expedition stage cleared +350');
}
function objectives(m,dt) {
  const h=m.horde,s=m.zstate;
  if (s.boss===creatures.hydra[0] && h.seals<2) {
    s.objective='Seal '+(h.seals+1)+'/2 · hold central altar '+Math.ceil(5-h.rite)+' s';
    if (occupy(m,dt,5)) {
      h.seals++;
      broadcast(m,'Flood seal broken');
      s.flood=.25;
    }
  } else if (s.variant==='expedition') expedition(m,dt);
  else if (s.variant==='siege') s.objective=s.boss||'Protect central temple';
  else if (s.variant==='last') s.objective=s.boss||'Last Stand · wave '+s.wave+'/15';
  else s.objective=s.boss || (s.variant==='nightmare'?'Nightmare · limited healing':'Survive the dead');

  if (s.wave>=16 && m.time>=h.curseAt) {
    h.curseAt=m.time+(s.curse==='Blighted earth'?3.7:8.5);
    const live=m.players.filter(p=>p.hp);
    if (live.length) addField(m,s.wave>=30?'fissure':'corruption',choose(m,live),3,4);
  }
  for (const p of m.players) {
    if (s.curse==='Shattered shields') p.shield=Math.min(.35,p.shield);
    if (s.flood && p.y<s.flood+(m.map.keep?m.map.zone.y:0)) {
      // Wade in the flooded lanes, move at full pace across the roof routes.
      p.passives.walk=p.hordeTraits.walk*(has(p,'Hermes')?1.13:1)*.62;
      p.passives.sprint=p.hordeTraits.sprint*(has(p,'Hermes')?1.13:1)*.62;
      p.wading=true;
    } else if (p.wading) { p.wading=false;updateTraits(m,p); }
  }
}

export function stepZombies(m,dt) {
  const h=m.horde,s=m.zstate;
  for (const p of m.players) {
    if (!p.downed) continue;
    p.downed=Math.max(0,p.downed-dt);
    if (p.emergency && p.downed<=22) rescue(m,p,null);
    else if (!p.downed) {p.prompt='Return next wave';p.help=0;}
  }
  if (!m.players.some(p=>p.hp || p.downed && p.emergency)) {m.finish(1);return;}
  for (let i=m.zombies.length-1;i>=0;i--) {
    const z=m.zombies[i];
    if (!z.hp && z.recycleAt<=m.time) {
      h.pool.push(z);m.zombies.splice(i,1);
    }
  }
  if (s.pause>0) {
    s.pause=Math.max(0,s.pause-dt);
    h.extract=Math.max(0,h.extract-dt);
    if (!s.pause) beginWave(m);
    return;
  }
  h.roost=!m.map.keep&&m.players.some(p=>p.hp && p.y>1.9)?h.roost+dt:0;
  if (s.wave>=7 && h.roost>9 && !m.zombies.some(z=>z.hp && z.kind==='climber')) {
    // Reinforce sustained rooftop pressure with one faster specialist
    // while the original wave is still alive.
    if (!h.reinforce && m.zombies.some(z=>z.hp)) {h.queue++;h.next=0;h.reinforce=true;}
    h.roost=0;
  }
  h.next-=dt;
  if (h.queue>0 && h.next<=0 && m.zombies.length<h.cap) spawn(m);
  resolveEffects(m);
  fields(m,dt);
  for (const z of m.zombies) tickMonster(m,z,dt);
  separate(m);
  if (s.temple<=0 || !m.players.some(p=>p.hp || p.downed && p.emergency)) {m.finish(1);return;}
  objectives(m,dt);
  s.remaining=h.queue;
  for (const z of m.zombies) if (z.hp) s.remaining++;
  if (!s.remaining) completeWave(m);
}
