export const RECRUIT_RADIUS=16;
export const MAX_RESERVE=1000;
export const RECRUIT_POLICIES=Object.freeze(['priority','normal','low','stop']);

// The cost is per body, including extra riders from house bonuses. Ordinary
// specialists and heavy infantry cost two unless listed separately.
const costs=Object.freeze({
  hero:0,infantry:1,archer:1,freefolk_spear:1,freefolk_slinger:1,freefolk_archer:1,
  ladders:1,engineers:1,siege_escort:1,mantlet:1,
  cavalry:3,winter_guard:3,bear_mauler:3,stormbreaker:3,dragonfire_acolyte:3,
  beacon_engineer:3,ram:3,siege_tower:3,
  storm_rider:4,thorn_lancer:4,lance_champion:4,sun_horse_archer:4,
  siege:5,giant:6,trebuchet:8,dragon:20
});
export function manpowerCost(type){
  return costs[type]??2;
}

// Resolve castle assignment when buildings change or a policy is edited.
// A stopped facility stays stopped even if its castle falls or changes policy.
export function refreshRecruitment(g){
  const keeps=[];
  for(const s of g.teams){
    s.manpowerReserve=Math.min(s.manpowerReserve||0,s.manpowerCap??MAX_RESERVE,MAX_RESERVE);
  }
  for(const b of g.buildings){
    if(b.type!=='keep'||b.hp<=0)continue;
    b.recruitPolicy??='normal';
    (keeps[b.team]??=[]).push(b);
  }
  for(const b of g.buildings){
    if(b.hp<=0||!g.productionUnit(b))continue;
    let keep=null,best=RECRUIT_RADIUS**2;
    if(b.type==='keep')keep=b;
    else if(keeps[b.team])for(const k of keeps[b.team]){
      const d=(k.x-b.x)**2+(k.y-b.y)**2;
      if(d<best||d===best&&(!keep||k.id<keep.id)){best=d;keep=k;}
    }
    b.recruitKeep=keep?.id??null;
    b.hallBonus=!!keep?.hallBonus;
    b.recruitPriority=b.trainingStopped?'stop':keep?.recruitPolicy??'normal';
    if(b.recruitPriority==='stop')b.readySince=null;
  }
}

const order={priority:0,normal:1,low:2};
function compare(a,b){
  // A ready dragon gets first use of a 50-supply opening in its priority
  // band. Other companies wait their turn, even when a cheaper batch fits.
  return order[a.recruitPriority]-order[b.recruitPriority]||
    (b.type==='dragonspire')-(a.type==='dragonspire')||
    a.readySince-b.readySince||a.id-b.id;
}
const pools=new WeakMap();
export function queueCompany(g,b){
  let queues=pools.get(g);
  if(!queues){queues=[];pools.set(g,queues);}
  const q=queues[b.team]??=[];
  // Keep the next candidate at the front. In a shortage the expensive part
  // of the queue stays untouched until there is enough to train a company.
  if(q.length&&compare(b,q[0])<0){q.push(q[0]);q[0]=b;}
  else q.push(b);
}
export function trainQueuedCompanies(g){
  const queues=pools.get(g);
  if(!queues)return;
  for(const q of queues){
    if(!q?.length)continue;
    if(g.trainCompany(q[0])&&q.length>1){
      q[0]=q.pop();
      if(q.length>1)q.sort(compare);
      for(const b of q)if(!g.trainCompany(b))break;
    }
    q.length=0;
  }
}
