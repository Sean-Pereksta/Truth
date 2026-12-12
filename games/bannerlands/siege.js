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
      const breach=u.type==='ram'?nearest(walls.filter(gate),u):
        ['ladders','siege_tower'].includes(u.type)?nearest(walls.filter(climb),u):null;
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
      job.hp=Math.min(job.maxHp,job.hp+dt*(g.byId.get(job.fort)?.supply<20?3:9));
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
function updateSupply(g,k,dt){
  let besiegers=0,blockade=0,inside=0,garrison=0,stores=0;
  g.hash.visit(k.x,k.y,14,u=>{
    if(u.hp<=0)return;
    const dist=sq(k,u);
    if(g.allied(k.team,u.team)){if(dist<49)garrison++;return;}
    if(u.order?.siegeKeep!==k.id||dist>196)return;
    besiegers++;
    if(dist<121&&u.order.siegeAction==='blockade')blockade++;
    if(dist<12.25)inside++;
  });
  for(const b of g.buildings)if(b.hp>0&&b.team===k.team&&b.fort===k.id&&b.type==='storehouse'&&b.progress>=1)stores++;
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
function think(g,s,keeps){
  const army=g.group(s.id);
  if(army.length<12)return;
  const visible=keeps.filter(k=>g.hostile(s.id,k.team)&&g.isVisibleTo(s.id,k));
  const style=s.aiPlan?.style||'';
  if(!visible.length)return;
  const posture=/siege|defensive/.test(style)||['beacon','flayed'].includes(s.sigil);
  const k=nearest(visible,s.home);
  const field=army.filter(u=>!u.isKing&&!u.onWall&&!u.order?.defendId&&sq(u,k)<14**2);
  if(field.length<7)return;
  const walls=footprint(g,s.id,k);
  const health=field.reduce((sum,u)=>sum+u.hp/u.maxHp,0)/field.length;
  const known=g.knownUnits(s.id).filter(u=>g.hostile(s.id,u.team)&&sq(u,k)<64);
  const ids=field.map(u=>u.id);
  const first=field.every(u=>!u.order?.siegeKeep);
  const action=health<.4||known.length>field.length*2.2?'withdraw':
    first&&posture&&walls.length?'lay':!walls.length||k.breaches?.length?'assault':
      posture&&known.length>=field.length*.65?'blockade':'assault';
  if(action!=='withdraw'&&walls.length){
    // Stage at the near side of the keep. Use the real production building,
    // prices and routes. Keep the treasury available for home defense.
    const choices=[walls.some(b=>gate(b)&&!b.open)?'ram':null,posture?'siege_tower':'ladders',
      'siege_escort','engineers',posture?'mantlet':null,'supply_wagon'];
    const needed=choices.find(type=>type&&!army.some(u=>u.type===type));
    if(needed&&s.gold>450&&!keeps.some(b=>b.team===s.id&&b.threatened)){
      const before=g.units.length;
      if(g.recruit(needed,s.id).ok)army.push(...g.units.slice(before));
    }
    const train=army.filter(u=>Object.hasOwn(SIEGE_TRAIN,u.type)&&!u.onWall&&
      !u.order?.defendId&&!u.order?.retreat&&sq(u,k)>=14**2&&u.order?.trainDestination!==k.id);
    if(train.length){
      const rally=approach(g,nearest(field,s.home),k,8);
      g.command(train.map(u=>u.id),rally.x,rally.y,'move','spread');
      for(const u of train)if(u.order)u.order.trainDestination=k.id;
    }
  }
  siegeCommand(g,ids,action,k.id,null,s.id);
  if(action==='blockade'&&field.some(gun))siegeCommand(g,ids,'bombard',k.id,null,s.id);
}
export function updateSieges(g,dt){
  g.siegeClock=(g.siegeClock||0)+dt;
  if(g.siegeClock<.5)return;
  dt=g.siegeClock;g.siegeClock=0;
  const keeps=g.buildings.filter(b=>live(b)&&b.type==='keep');
  for(const k of keeps)updateSupply(g,k,dt);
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
      target=k;
      if(gun(u))bombard(g,u,k);
      else if(!['supply_wagon','mantlet','engineers','siege_escort'].includes(u.type))g.attackTarget([u.id],k.id);
      mark(u,k,action,k);
    }
    if(u.type==='trebuchet'&&u.trebuchetState&&g.isVisibleTo(u.team,target)&&
       (u.trebuchetState==='packed'&&g.trebuchetTargetInRange(u,target)||
        u.trebuchetState==='deployed'&&u.order.targetId!==target.id||
        u.trebuchetState==='packed'&&u.order.mode==='hold')){
      bombard(g,u,target);mark(u,k,action,target);
    }
  }
  if(g.time>45)for(const s of g.teams)if(s.alive&&!g.isHuman(s.id)&&g.time>=(s.nextSiegeDecision??(45+s.id*.45))){
    s.nextSiegeDecision=g.time+7+(s.id%4);
    think(g,s,keeps);
  }
}
