// Orders are stored on the unit's normal order. A manual command replaces that
// order, immediately releasing this soldier from automatic siege decisions.
export const SIEGE_TRAIN = {
  ram:['Battering ram',190,1,490,12,.85,.87,2.25,.27,'Break gates with a covered ram'],
  siege_tower:['Siege tower',270,1,570,8,.85,.73,2.4,.30,'Bridge the wall for nearby infantry'],
  ladders:['Ladder crews',120,2,108,6,.66,1.24,1.25,.16,'Climb walls during an assault'],
  engineers:['Engineers',145,3,112,8,.64,1.28,1.14,.15,'Repair nearby structures and siege engines'],
  supply_wagon:['Supply wagon',160,1,210,0,.4,1.03,2,.24,'Carry provisions to a keep or army'],
  siege_escort:['Siege escorts',135,4,165,14,.8,1.38,.93,.16,'Guard the engines from nearby attackers'],
  mantlet:['Mobile barricade',115,2,275,0,.4,1.05,2,.20,'Stop to shelter allies from missiles']
};
export const SIEGE_ORDERS=['lay','bombard','assault','blockade','withdraw'];
export function registerSiege(units,buildings){
  for(const [type,[label,cost,batch,hp,damage,range,speed,rate,radius,role]] of Object.entries(SIEGE_TRAIN)){
    units[type]={label,cost,batch,hp,damage,range,speed,rate,radius,role,class:'infantry',train:true,fixedBatch:true};
  }
  buildings.siege_camp={label:'Siege camp',hp:650,radius:.52,cost:65,role:'Rest and resupply besieging companies'};
}
export function siegeFacility(sigil){return sigil==='sun'?'sunbow_corral':'workshop';}
const sq=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
const live=b=>b.hp>0&&!b.remembered;
const gun=u=>u.type==='siege'||u.type==='trebuchet';
const gate=b=>['gatehouse','great_gatehouse','drawbridge'].includes(b.type);
const climb=b=>b.fort&&/wall|palisade|tower/.test(b.type);
const reply=(ok,message,count=0)=>({ok,message,count});
const nearest=(list,p)=>list.reduce((best,b)=>!best||sq(b,p)<sq(best,p)?b:best,null);
const footprint=(g,team,k)=>g.buildings.filter(b=>b.fort===k.id&&live(b)&&g.isVisibleTo(team,b));
function approach(g,u,k,r){
  const dist=Math.sqrt(sq(u,k))||1;
  const p=g.bound({x:k.x+(u.x-k.x)*r/dist,y:k.y+(u.y-k.y)*r/dist});
  return g.navigation.nearestPassable(p)||u;
}
function fieldCamp(g,team,k,leader){
  const existing=g.buildings.find(b=>live(b)&&b.type==='siege_camp'&&b.team===team&&b.campTarget===k.id);
  if(existing){existing.expires=g.time+150;return existing;}
  const s=g.teams[team];
  if(s.gold<65||g.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='siege_camp').length>=3)return;
  // Build at the approaching force, never teleport an outpost to the objective.
  for(let i=0;i<12;i++){
    const x=Math.floor(leader.x+Math.cos(i*2.4)*1.75)+.5,y=Math.floor(leader.y+Math.sin(i*2.4)*1.75)+.5;
    if(sq({x,y},k)<25||!g.buildingGround('siege_camp',x,y)||!g.isVisibleTo(team,{x,y})||
       g.buildings.some(b=>live(b)&&sq(b,{x,y})<(g.buildingRadius(b)+.9)**2)||
       g.castles.some(c=>c.ruined&&sq(c,{x,y})<4))continue;
    const camp=g.addBuilding(team,'siege_camp',x,y);
    Object.assign(camp,{campTarget:k.id,expires:g.time+150,progress:0});
    s.gold-=65;
    return camp;
  }
}
function mark(u,keep,action,target){
  if(!u.order)return;
  Object.assign(u.order,{siegeKeep:keep.id,siegeAction:action,siegeObjective:target?.id});
}
function bombard(g,u,target){
  if(u.type!=='trebuchet'||!u.trebuchetState){g.attackTarget([u.id],target.id);return;}
  if(g.trebuchetTargetInRange(u,target)){
    if(u.trebuchetState==='packed')g.beginTrebuchetTransition(u,true);
    if(u.trebuchetState==='deployed')g.attackTarget([u.id],target.id);
  }else if(u.trebuchetState==='packed'){
    const p=approach(g,u,target,g.unitRange(u)-1);
    if(u.order?.setupOnArrival)g.setTrebuchetDeployment([u.id],false);
    g.command([u.id],p.x,p.y,'move');
  }else if(u.trebuchetState!=='takingDown')g.beginTrebuchetTransition(u,false);
}
function withdraw(g,troops,team){
  const mobile=[];
  for(const u of troops){
    if(u.trebuchetState&&u.trebuchetState!=='packed'){
      if(u.trebuchetState!=='takingDown')g.beginTrebuchetTransition(u,false);
      u.order.siegeAction='withdraw';
      delete u.order.siegeKeep;
    }else{
      if(u.order?.setupOnArrival)g.setTrebuchetDeployment([u.id],false);
      mobile.push(u.id);
    }
  }
  if(mobile.length)g.retreat(mobile);
  return reply(true,'Regrouping at a friendly stronghold.',troops.length);
}
function resolveObjective(walls,k,leader){
  return nearest(walls.filter(b=>gate(b)&&!b.open),leader)||
    nearest(walls.filter(b=>climb(b)&&b.hp<b.maxHp*.45),leader)||nearest(walls.filter(climb),leader)||k;
}
export function siegeCommand(g,ids,action,keepId,objectiveId,team){
  if(!SIEGE_ORDERS.includes(action)||!g.teams[team]?.alive)return reply(false,'Choose a siege order.');
  const troops=[...new Set(ids)].map(id=>g.byId.get(id)).filter(u=>u?.team===team&&u.hp>0&&g.unitDefinition(u));
  if(!troops.length)return reply(false,'Select a company first.');
  if(action==='withdraw')return withdraw(g,troops,team);
  const k=g.byId.get(keepId);
  if(k?.type!=='keep'||!live(k)||!g.hostile(team,k.team)||!g.isVisibleTo(team,k))return reply(false,'Select a visible enemy castle.');
  const leader=nearest(troops,k);
  if(sq(leader,k)>18**2)return reply(false,'Move your troops closer to the castle.');
  const walls=footprint(g,team,k);
  const target=objectiveId==null?resolveObjective(walls,k,leader):objectiveId===k.id?k:walls.find(b=>b.id===objectiveId);
  if(!target)return reply(false,'Choose a visible section of this castle.');
  const guns=troops.filter(gun);
  if(action==='bombard'&&!guns.length)return reply(false,'Select catapults or trebuchets.');
  const camp=action==='lay'?fieldCamp(g,team,k,leader):null;
  const front=approach(g,leader,k,action==='blockade'?7:8.5);
  if(action==='lay'||action==='blockade'){
    const line=troops.filter(u=>!gun(u));
    if(line.length)g.command(line.map(u=>u.id),front.x,front.y,'move','line',{x:k.x-front.x,y:k.y-front.y});
    for(const u of line)mark(u,k,action,target);
  }
  if(action==='assault'){
    const infantry=[],support=[];
    for(const u of troops){
      if(gun(u))continue;
      if(['engineers','supply_wagon','mantlet','siege_escort'].includes(u.type)){support.push(u);continue;}
      const breach=u.type==='ram'&&target!==k?(gate(target)?target:nearest(walls.filter(b=>gate(b)&&!b.open),u)):
        ['ladders','siege_tower'].includes(u.type)&&target!==k?nearest(walls.filter(climb),u):null;
      if(breach){g.attackTarget([u.id],breach.id);mark(u,k,action,breach);}
      else infantry.push(u);
    }
    if(infantry.length)g.attackTarget(infantry.map(u=>u.id),target.id);
    if(support.length)g.command(support.map(u=>u.id),front.x,front.y,'move','spread');
    for(const u of [...infantry,...support])mark(u,k,action,target);
  }
  for(const u of guns){
    if(action==='bombard'||action==='assault')bombard(g,u,target);
    else if(!u.trebuchetState||u.trebuchetState==='packed')g.command([u.id],front.x,front.y,'move','spread');
    mark(u,k,action,target);
  }
  const count=action==='bombard'?guns.length:troops.length;
  const message={lay:camp?'Siege camp established.':'Siege line formed without a camp.',bombard:'Bombardment ordered.',assault:'Assault underway.',blockade:'Maintain four troops nearby to cut supplies.'};
  return reply(true,message[action],count);
}
function support(g,u,keeps,dt){
  const still=Math.hypot(u.vx,u.vy)<.16;
  if(['mantlet','ladders','siege_tower','ram'].includes(u.type)){
    const target=g.byId.get(u.order?.siegeObjective)??u.target;
    const atWall=target?.fort&&live(target)&&g.hostile(u.team,target.team)&&sq(u,target)<2.8&&g.isVisibleTo(u.team,target);
    const deploying=still&&(u.type==='mantlet'||atWall);
    u.deployment=deploying?Math.min(1,(u.deployment||0)+dt/(u.type==='siege_tower'?4:1.5)):0;
    if(u.deployment>=1&&atWall&&climb(target)&&['ladders','siege_tower'].includes(u.type)){
      target.ladderTeam=u.team;target.ladderUntil=g.time+(u.type==='ladders'?4:9);
    }
  }
  if(u.type==='supply_wagon'){
    u.cargo??=65;
    const home=keeps.find(k=>k.team===u.team&&sq(k,u)<16);
    if(home&&!home.blockaded)u.cargo=Math.min(65,u.cargo+dt*5);
    if(home&&home.blockaded&&u.cargo>0){
      const amount=Math.min(u.cargo,dt*3,100-home.supply);
      home.supply+=amount;u.cargo-=amount;
    }
  }
  if(u.type==='engineers'&&still){
    let job=null;
    const consider=b=>{if(b!==u&&b.team===u.team&&b.hp>0&&b.hp<b.maxHp&&sq(u,b)<6.25&&(!job||b.hp/b.maxHp<job.hp/job.maxHp))job=b;};
    for(const b of g.buildings)consider(b);
    g.hash.visit(u.x,u.y,2.5,b=>{if(gun(b)||['ram','siege_tower','supply_wagon','mantlet'].includes(b.type))consider(b);});
    if(job&&g.teams[u.team].gold>=dt){
      g.teams[u.team].gold-=dt;
      job.hp=Math.min(job.maxHp,job.hp+dt*(g.byId.get(job.fort)?.supply<35?3:9));
      u.workingUntil=g.time+.65;
    }
  }
  const wagon=u.type==='supply_wagon'&&u.cargo>0;
  const cover=u.type==='mantlet'&&u.deployment>=1;
  if(!wagon&&!cover&&u.type!=='siege_escort')return;
  let supplied=0;
  const radius=wagon?3.6:cover?1.6:2.5;
  g.hash.visit(u.x,u.y,radius,b=>{
    if(b===u||b.team!==u.team||b.hp<=0||sq(u,b)>radius**2)return;
    if(cover)b.screenUntil=g.time+.65;
    else if(wagon&&b.stamina<95&&supplied<10){
      b.stamina=Math.min(100,b.stamina+dt*4);supplied++;
    }else if(u.type==='siege_escort'&&(gun(b)||b.type==='ram'||b.type==='siege_tower'))b.escortedUntil=g.time+.65;
  });
  if(wagon)u.cargo=Math.max(0,u.cargo-supplied*.08*dt);
}
function updateSupply(g,k,dt,stores){
  let besiegers=0,blockade=0,inside=0,garrison=0;
  g.hash.visit(k.x,k.y,14,u=>{
    if(u.hp<=0)return;
    const dist=sq(k,u);
    if(g.allied(k.team,u.team)){if(dist<49)garrison++;return;}
    if(u.order?.siegeKeep!==k.id||dist>196)return;
    besiegers++;
    if(dist<121&&u.order.siegeAction==='blockade')blockade++;
    if(dist<12.25)inside++;
  });
  k.blockaded=blockade>=4;
  k.siegeStage=!besiegers?'':inside&&k.hp<k.maxHp*.55?'Keep contested':inside?'Street fighting':
    k.breaches?.length?'Wall breached':k.blockaded?'Blockaded':k.hit>0||k.hp<k.maxHp*.95?'Under bombardment':'Siege lines';
  const s=g.teams[k.team],supply=k.supply??100;
  const food=.55+Math.min(1.2,s.tiles/180)+.18*(k.stage||1)+stores*.55+Math.min(.5,(s.keeps-1)*.2);
  const rate=k.blockaded?-(1.35+Math.min(1.45,blockade*.04)+Math.min(.8,garrison*.015))/(1+stores*.22):food*(besiegers?.28:1);
  k.supply=Math.max(0,Math.min(100,supply+dt*rate));
  if(supply>=35&&k.supply<35)g.event('Low provisions. Recruitment and repairs are slowing.',k.team,k);
  if(k.supply<35||k._rationing){
    k._rationing=k.supply<35;
    for(const b of g.buildings)if(b.team===k.team&&sq(k,b)<64)b.rationedUntil=k._rationing?g.time+1:0;
  }
}
// A front lives only while an assault has friendly troops nearby. Keep this
// tactical memory off the wire, and base every decision on current vision.
const operations=new WeakMap();
function retainMission(u,old){
  if(!old?.aiTask||!u.order)return;
  for(const key of ['aiTask','aiTarget','aiOrder','tactic','priority'])if(old[key]!=null)u.order[key]=old[key];
}
function armyOrders(g,team,k,field,action,target){
  // Keep the strategic wave intact. Losing this metadata caused the parent AI
  // to count its entire army as casualties when it first reached the walls.
  const troops=field.filter(u=>{
    const o=u.order;
    return o?.siegeKeep!==k.id||o.siegeAction!==action||o.siegeObjective!==target.id;
  });
  if(!troops.length)return;
  const orders=troops.map(u=>u.order);
  if(!siegeCommand(g,troops.map(u=>u.id),action,k.id,target.id,team).ok)return;
  for(let i=0;i<troops.length;i++){
    const u=troops[i],old=orders[i];
    if(!u.order)continue;
    if(action==='withdraw'){u.order.aiTask='retreat';continue;}
    retainMission(u,old);
  }
}
function provision(g,s,k,army,walls,field,slow,buy){
  const types=new Set(army.map(u=>u.type));
  // Work through the ordinary paid production path, one batch per decision.
  // A ram can leave on a long march before the infantry reaches the castle.
  const choices=[walls.some(gate)?'ram':null,slow?'siege_tower':'ladders',
    'siege_escort','engineers',slow?'mantlet':null,'supply_wagon'];
  const needed=choices.find(type=>type&&!types.has(type));
  if(buy&&needed&&s.gold>=SIEGE_TRAIN[needed][1]+Math.max(160,s.aiPlan?.economyReserve||0)){
    const before=g.units.length;
    if(g.recruit(needed,s.id).ok)army.push(...g.units.slice(before));
  }
  const train=army.filter(u=>Object.hasOwn(SIEGE_TRAIN,u.type)&&!u.onWall&&
    !u.order?.defendId&&!u.order?.retreat&&!u.order?.siegeKeep&&sq(u,k)>=14**2);
  if(!train.length)return;
  const rally=approach(g,nearest(field,s.home)||s.home,k,8);
  g.command(train.map(u=>u.id),rally.x,rally.y,'move','spread');
  for(const u of train)if(u.order)Object.assign(u.order,{trainDestination:k.id,siegeKeep:k.id,siegeAction:'lay'});
}
function think(g,s,keeps){
  if(g.mode.kingSurvival)return;
  let fronts=operations.get(s);
  if(!fronts){fronts=new Map();operations.set(s,fronts);}
  const visible=keeps.filter(k=>g.hostile(s.id,k.team)&&g.isVisibleTo(s.id,k));
  const seen=new Map(visible.map(k=>[k.id,k]));
  for(const [id,f]of fronts)if(!seen.has(id)||g.time-f.last>16)fronts.delete(id);
  if(!visible.length&&!fronts.size&&!s.trainActive)return;
  const army=g.group(s.id),plan=s.aiPlan;
  const slow=['siege','defensive'].includes(plan?.style)||s.sigil==='beacon';
  const raiding=plan?.style==='raider';
  const fields=new Map(),target=plan?.phase==='advance'?seen.get(plan.targetId):null;
  const reserve=keeps.some(b=>b.team===s.id&&b.threatened);
  let trainActive=false;
  const marching=[];
  for(const u of army){
    const o=u.order;
    if(o?.trainDestination){
      const goal=seen.get(o.trainDestination);
      if(!goal||!fronts.has(goal.id)&&target!==goal){
        g.retreat([u.id]);continue;
      }
      trainActive=true;
    }
    if(u.isKing||u.onWall||u.standardAction||u.championRegroup||o?.defendId||o?.postId||
       o?.retreat||['retreat','team','kingGuard','defend','castleGuard','forage','objective','objectiveDefense','spearBrace'].includes(o?.aiTask))continue;
    if(target&&o?.aiTarget===target.id)marching.push(u);
    // Assign each soldier to exactly one visible objective. Stick with a
    // committed front until recalled or until the destination disappears.
    const k=seen.get(o?.siegeKeep)||seen.get(o?.aiTarget)||nearest(visible,u);
    if(!k||sq(u,k)>18**2)continue;
    if(!fields.has(k))fields.set(k,[]);
    fields.get(k).push(u);
  }
  s.trainActive=trainActive;
  const active=[...fields].filter(([k,units])=>units.length>=(fronts.has(k.id)?3:7));
  active.sort(([a,x],[b,y])=>Number(b===target)-Number(a===target)||y.length-x.length||a.id-b.id);
  // Only the primary front can spend on a train in this decision window.
  const primary=active[0]?.[0]||(marching.length>=7?target:null);
  if(primary){
    const walls=footprint(g,s.id,primary);
    if(walls.length){
      provision(g,s,primary,army,walls,fields.get(primary)||marching,slow,!reserve);
      s.trainActive=true;
    }
  }
  for(const [k,field]of active){
    const walls=footprint(g,s.id,k);
    const leader=nearest(field,k),bank=g.navigation.regions[g.navigation.index(leader)];
    const open=bank>=0&&bank===g.navigation.regions[g.navigation.index(k)];
    // Prefer the side facing the column. An inner gate behind an intact
    // curtain cannot be struck by infantry standing outside the outer ring.
    const reachable=walls.filter(b=>{
      const i=g.navigation.index(b),r=g.navigation.regions;
      return bank>=0&&(r[i-1]===bank||r[i+1]===bank||r[i-g.W]===bank||r[i+g.W]===bank);
    });
    let f=fronts.get(k.id);
    if(!f){f={start:g.time,progress:g.time,peak:field.length};fronts.set(k.id,f);}
    f.last=g.time;
    const broken=(k.breaches||[]).some(b=>g.isVisibleTo(s.id,b));
    const clear=open&&(broken||walls.some(b=>gate(b)&&b.open&&sq(b,leader)<25));
    const goal=clear?k:reachable.find(b=>b.id===f.goal&&!b.open)||resolveObjective(reachable,k,leader);
    const damaging=f.goal===goal.id&&goal.hp<f.hp-1;
    if(f.goal!==goal.id||damaging){f.progress=g.time;f.hp=goal.hp;f.goal=goal.id;}
    let foes=0;
    g.hash.visit(k.x,k.y,10,u=>{
      if(u.hp>0&&g.hostile(s.id,u.team)&&sq(k,u)<100&&g.isVisibleTo(s.id,u))foes++;
    },s.id);
    // Fighting through the garrison counts as progress even before a breach.
    if(foes<f.foes)f.progress=g.time;
    f.foes=foes;
    const health=field.reduce((sum,u)=>sum+u.hp/u.maxHp,0)/field.length;
    const exhausted=field.filter(u=>u.stamina<18).length>field.length*.6;
    f.peak=Math.max(f.peak,field.length);
    const guns=field.filter(gun);
    const waiting=g.time-f.start;
    const stalled=g.time-f.progress>(raiding?22:slow?56:38);
    const overwhelmed=foes>field.length*(raiding?1.7:2.4)&&!guns.length;
    const advantage=field.length>=foes*1.25&&(health>=.38||damaging||goal.hp<goal.maxHp*.3);
    if(!advantage&&(health<.38||field.length<f.peak*.32)||stalled||overwhelmed||exhausted&&foes>field.length){
      armyOrders(g,s.id,k,field,'withdraw',k);fronts.delete(k.id);continue;
    }
    const entrenched=goal!==k&&slow;
    // Use an actual camp once, then bind line holders and artillery to
    // different orders. A breakthrough or a deadline commits the whole host.
    const lay=entrenched&&!reserve&&waiting===0&&sq(k,leader)>25;
    const screen=entrenched&&waiting<24&&foes>=field.length*.45&&goal.hp>goal.maxHp*.45;
    if(lay||screen){
      armyOrders(g,s.id,k,field.filter(u=>!gun(u)),lay?'lay':'blockade',goal);
      if(guns.length)armyOrders(g,s.id,k,guns,'bombard',goal);
    }else armyOrders(g,s.id,k,field,'assault',goal);
  }
  for(const [k,field]of fields)if(field.length<3&&fronts.has(k.id)){
    armyOrders(g,s.id,k,field,'withdraw',k);fronts.delete(k.id);
  }
}
export function updateSieges(g,dt){
  g.siegeClock=(g.siegeClock||0)+dt;
  if(g.siegeClock<.5)return;
  dt=g.siegeClock;g.siegeClock=0;
  const keeps=[],stores=new Map();
  // Index production once, even with multiple rings and dozens of keeps.
  for(const b of g.buildings)if(live(b)){
    if(b.type==='keep')keeps.push(b);
    else if(b.type==='storehouse'&&b.progress>=1&&g.byId.get(b.fort)?.team===b.team)
      stores.set(b.fort,(stores.get(b.fort)||0)+1);
  }
  for(const k of keeps)updateSupply(g,k,dt,stores.get(k.id)||0);
  for(const b of g.buildings){
    if(b.type!=='siege_camp'||!live(b))continue;
    if(b.expires<=g.time||!g.byId.get(b.campTarget)?.hp||g.byId.get(b.campTarget).hp<=0){b.hp=0;continue;}
    b.progress=Math.min(1,b.progress+dt/6);
    if(b.progress>=1)g.hash.visit(b.x,b.y,3.5,u=>{
      if(u.hp>0&&u.team===b.team&&sq(b,u)<12.25){
        if(u.stamina<100)u.stamina=Math.min(100,u.stamina+dt*3);
        if(u.type==='supply_wagon')u.cargo=Math.min(65,(u.cargo??65)+dt);
      }
    });
  }
  for(const u of g.units){
    if(u.hp<=0)continue;
    if(Object.hasOwn(SIEGE_TRAIN,u.type))support(g,u,keeps,dt);
    const action=u.order?.siegeAction;
    if(!action)continue;
    if(action==='withdraw'){
      if(u.trebuchetState==='packed'){delete u.order.siegeAction;g.retreat([u.id]);}
      continue;
    }
    const k=g.byId.get(u.order.siegeKeep);
    if(!k||k.hp<=0||!g.hostile(u.team,k.team)){
      delete u.order.siegeAction;delete u.order.siegeKeep;delete u.order.siegeObjective;continue;
    }
    if(!g.isVisibleTo(u.team,k))continue;
    let target=g.byId.get(u.order.siegeObjective);
    if(action!=='bombard'&&action!=='assault')continue;
    if(!target||target.hp<=0){
      const old=u.order;
      target=k;
      if(gun(u))bombard(g,u,k);
      else if(!['supply_wagon','mantlet','engineers','siege_escort'].includes(u.type))g.attackTarget([u.id],k.id);
      mark(u,k,action,k);retainMission(u,old);
    }
    if(u.type==='trebuchet'&&u.trebuchetState&&g.isVisibleTo(u.team,target)&&
       (u.trebuchetState==='packed'&&g.trebuchetTargetInRange(u,target)||
        u.trebuchetState==='deployed'&&u.order.targetId!==target.id||
        u.trebuchetState==='packed'&&u.order.mode==='hold')){
      const old=u.order;
      bombard(g,u,target);mark(u,k,action,target);retainMission(u,old);
    }
  }
  if(g.time>45)for(const s of g.teams)if(s.alive&&!g.isHuman(s.id)&&g.time>=(s.nextSiegeDecision??(45+s.id*.45))){
    s.nextSiegeDecision=g.time+4+(s.id%4)*.45;
    think(g,s,keeps);
  }
}
