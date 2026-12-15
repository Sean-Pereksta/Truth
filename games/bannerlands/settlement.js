// One row describes the whole settlement at that level. Cost is the price
// to reach it, supply and storage are totals, and rate is Manpower/min.
const villages=[
  null,
  {label:'Hamlet',     cost:0,  rate:10,supply:5, storage:60, raid:12,levy:0, levyCost:0},
  {label:'Village',    cost:200,rate:11,supply:10,storage:75, raid:15,levy:0, levyCost:0},
  {label:'Large Village',cost:350,rate:13,supply:15,storage:90,raid:18,levy:8,levyCost:100},
  {label:'Township',   cost:550,rate:15,supply:20,storage:110,raid:22,levy:12,levyCost:125},
  {label:'Market Town',cost:850,rate:20,supply:30,storage:140,raid:26,levy:16,levyCost:150}
];
const farms=[
  null,
  {label:'Smallholding',cost:0,  rate:2,supply:0,storage:0, raid:12,levy:0,levyCost:0},
  {label:'Homestead',   cost:90, rate:3,supply:2,storage:10,raid:14,levy:0,levyCost:0},
  {label:'Farmstead',   cost:140,rate:4,supply:4,storage:15,raid:16,levy:0,levyCost:0},
  {label:'Grange',      cost:220,rate:5,supply:6,storage:25,raid:18,levy:0,levyCost:0},
  {label:'Estate',      cost:320,rate:6,supply:8,storage:35,raid:20,levy:0,levyCost:0}
];
export const MAX_SETTLEMENT_LEVEL=5;
export const PROSPERITY_SECONDS=300;
export const REBUILD_SECONDS=180;
export const LEVY_COOLDOWN=120;
export const CASTLE_RECRUITS=15;
export const CASTLE_RECRUIT_COOLDOWN=300;

export function settlementTier(f,level=f.level||1){
  return (f.village?villages:farms)[level];
}

export function settlementQuote(g,f,team,action){
  const s=g.teams[team];
  if(!f||!s?.alive||f.ownerTeam!==team||g.winner!=null)
    return {available:false,cost:0,message:'Choose one of your settlements.'};
  if(action==='rebuild'){
    const left=f.recoveryUntil-g.time;
    if(!(left>0))return {available:false,cost:0,message:'This settlement has already recovered.'};
    if(f.recoveryBoosted)return {available:false,cost:0,message:'Already rebuilding at double speed.'};
    const cost=Math.ceil((f.village?180:120)*Math.min(1,left/REBUILD_SECONDS));
    return {available:s.gold>=cost,cost,message:s.gold<cost?'You need '+cost+' gold.':''};
  }
  const tier=settlementTier(f),next=settlementTier(f,(f.level||1)+1);
  const levy=action==='levies',cost=levy?tier.levyCost:next?.cost||0;
  let message='';
  if(f.recoveryUntil>g.time)message='Rebuilding for '+Math.ceil(f.recoveryUntil-g.time)+'s.';
  else if(f.contested)message='Repel the raiders first.';
  else if(levy){
    if(!tier.levy)message='Raise levies at a Level 3 or higher village.';
    else if(f.cut||f.cutAt!=null||f.excess)message='Restore the supply link and provide three farm slots.';
    else if(s.levyReadyAt>g.time)message='Levies ready in '+Math.ceil(s.levyReadyAt-g.time)+'s.';
    else if(s.manpower>=s.manpowerCap)message='Manpower is full.';
  }else if(action!=='level')message='Choose a settlement action.';
  else if(!next)message='Maximum level reached.';
  if(!message&&s.gold<cost)message='You need '+cost+' gold.';
  return {available:!message,message,cost};
}
