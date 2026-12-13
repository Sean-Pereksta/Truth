// A standard has a fast territorial claim and a separate scenario timer.
// Holding it for gold never resets, accelerates or blocks victory scoring.
const sites={
  standard:['Standard',75,5],trade:['Trade Outpost',125,10],
  mine:['Gold Mine',200,15],stronghold:['Strategic Stronghold',250,20]
};
export const FLAG_PERKS={
  watch:['Watchtower','Wider sight'],
  stables:['Stables','Cavalry train 20% faster'],
  forge:['Blacksmith','Armor for new recruits'],
  supply:['Supply Camp','Resting troops heal nearby'],
  shrine:['Ancient Shrine','Company morale recovers faster'],
  trade:['Trading Post','5 extra gold per yield']
};
const specialties=Object.keys(FLAG_PERKS);
const EPS=1e-7;
export function flagSite(seed,index,wave=false){
  // Stable per landscape seed, independent of the combat RNG stream.
  const key=Number(seed)>>>0;
  const tradeSide=1+((key>>>6)%2);
  const kind=wave?'standard':index===0?'stronghold':index===tradeSide?'trade':key%3===0?'standard':'mine';
  const [label,reward,yieldGold]=sites[kind];
  const perk=!wave&&index===1+(key%2)?specialties[(key>>>2)%specialties.length]:null;
  return {kind,label,perk,reward,stipend:yieldGold+(perk==='trade'?5:0),
    ownerAlliance:null,claimant:null,capture:0,neutralize:0,capturedAt:null,heldSeconds:0};
}
export function hasFlagPerk(g,team,perk){
  const alliance=g.teams[team]?.alliance;
  return g.objectives?.some(o=>o.perk===perk&&o.ownerAlliance===alliance&&!o.contested);
}
export function captureSeconds(strength){
  if(strength<=1)return 12/strength;
  if(strength<5)return 12-(strength-1)*1.25;
  if(strength<10)return 7-(strength-5)*.4;
  return Math.max(3.5,5-(strength-10)*.15);
}
function takeFlag(g,flag,alliance){
  const allies=g.teams.filter(s=>s.alive&&s.alliance===alliance);
  if(!allies.length)return;
  // No gold from rapid exchanges. Only actual uncontested possession refills the purse.
  const fraction=flag.capturedAt==null?1:flag.heldSeconds+EPS<10?0:Math.min(1,(flag.heldSeconds+EPS)/60);
  const gold=Math.floor(flag.reward*fraction)/allies.length;
  for(const s of allies)s.gold+=gold;
  Object.assign(flag,{ownerAlliance:alliance,capturedAt:g.time,heldSeconds:0,claimant:null,capture:0,neutralize:0});
  g.effects.push({x:flag.x,y:flag.y,team:allies[0].id,type:'capture',gold,life:1.6,maxLife:1.6});
}
function secureFlag(g,flag,dt){
  const alliance=flag.ownerAlliance;
  const previous=flag.heldSeconds;
  flag.heldSeconds+=dt;
  const cycles=period=>Math.floor((flag.heldSeconds+EPS)/period)-Math.floor((previous+EPS)/period);
  const payouts=cycles(10),seconds=cycles(1);
  let allies=0;
  for(const s of g.teams)if(s.alive&&s.alliance===alliance)allies++;
  for(const s of g.teams){
    if(!s.alive||s.alliance!==alliance)continue;
    s.flagIncome+=flag.stipend/10/allies;
    if(payouts)s.gold+=flag.stipend*payouts/allies;
    if(seconds&&flag.perk==='shrine')for(const company of s.companies||[]){
      company.morale=Math.min(100,company.morale+.6*seconds);
    }
  }
  if(seconds&&flag.perk==='supply'){
    g.hash.visit(flag.x,flag.y,7,u=>{
      if(g.teams[u.team].alliance!==alliance||u.hp<=0||u.hp>=u.maxHp||u.target||u.hit>0||u.attackAnim>0||u.charging)return;
      if((u.x-flag.x)**2+(u.y-flag.y)**2<=49)u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.015*seconds);
    });
  }
}
function claim(g,flag,leader,power,total,dt){
  if(flag.ownerAlliance!=null&&!g.teams.some(s=>s.alive&&s.alliance===flag.ownerAlliance))flag.ownerAlliance=null;
  const opposed=total>power+EPS;
  const hostile=flag.ownerAlliance!=null&&leader!=null&&leader!==flag.ownerAlliance;
  flag.contested=opposed||hostile;
  if(leader==null||leader===flag.ownerAlliance){
    if(!opposed){
      const decay=dt*(leader==null ? .085 : .28);
      flag.neutralize=Math.max(0,flag.neutralize-decay);
      flag.capture=Math.max(0,flag.capture-decay);
      if(!flag.capture&&!flag.neutralize)flag.claimant=null;
      if(flag.ownerAlliance!=null)secureFlag(g,flag,dt);
    }
    return;
  }
  // A two-to-one advantage can grind out a claim, at a third of normal pace.
  if(opposed&&power*3+EPS<total*2)return;
  const rate=(opposed?1/3:1)/captureSeconds(power);
  let step=dt*rate;
  if(flag.ownerAlliance!=null){
    flag.claimant=leader;
    const needed=(1-flag.neutralize)*.5;
    if(step+EPS<needed){flag.neutralize+=step*2;return;}
    step=Math.max(0,step-needed);
    flag.ownerAlliance=null;flag.neutralize=0;flag.contested=opposed;
  }
  if(flag.claimant!==leader){
    if(flag.capture>step){flag.capture-=step;return;}
    step-=flag.capture;flag.capture=0;flag.claimant=leader;
  }
  flag.capture+=step;
  if(flag.capture+EPS>=1){
    const leftover=Math.max(0,(flag.capture-1)/rate);
    takeFlag(g,flag,leader);
    if(!opposed)secureFlag(g,flag,leftover);
  }
}

// One local spatial query per flag serves both the fast claim and the original
// 90% scenario hold. Dragons neither capture nor contest a ground objective.
export function updateFlag(g,flag,dt){
  if(!flag.kind)Object.assign(flag,flagSite(g.config.seed,flag.id,!!flag.wave));
  const count=g.objectiveScores.length;
  const counts=g.flagCounts??=new Uint16Array(count),weights=g.flagWeights??=new Float64Array(count);
  counts.fill(0);weights.fill(0);
  let total=0,weight=0,leader=null,power=0;
  g.hash.visit(flag.x,flag.y,flag.radius,u=>{
    if(u.hp<=0||u.type==='dragon'||!g.teams[u.team].alive||(u.x-flag.x)**2+(u.y-flag.y)**2>flag.radius**2)return;
    const alliance=g.teams[u.team].alliance,kind=g.unitClass(u);
    const strength=kind==='cavalry' ? .65 : kind==='siege' ? .45 : 1;
    counts[alliance]++;total++;
    weights[alliance]+=strength;weight+=strength;
  });
  let dominant=-1;
  for(let i=0;i<count;i++){
    if(weights[i]>power){leader=i;power=weights[i];}
    if(total&&counts[i]*10>=total*9)dominant=i;
  }
  claim(g,flag,leader,power,weight,dt);
  return dominant;
}

// Weight travel cost against value, retain partly taken objectives and
// prefer lightly guarded rival holdings to expensive frontal assaults.
export function chooseFlag(g,s,flags,cost){
  const enemies=g.knownUnits(s.id).filter(u=>g.hostile(s.id,u.team));
  let choice=null,best=Infinity;
  for(const flag of flags){
    const guards=enemies.reduce((n,u)=>n+((u.x-flag.x)**2+(u.y-flag.y)**2<=49?1:0),0);
    const raid=flag.ownerAlliance!=null&&flag.ownerAlliance!==s.alliance&&guards<4;
    const score=cost(flag)-(flag.stipend||0)*1.1-(flag.perk?6:0)-(raid?12:0)
      +Math.min(20,guards)*1.4-(flag.progress?.[s.alliance]||0)*.8
      -(flag.claimant===s.alliance?flag.capture*10:0);
    if(score<best){best=score;choice=flag;}
  }
  return choice||flags[0];
}
