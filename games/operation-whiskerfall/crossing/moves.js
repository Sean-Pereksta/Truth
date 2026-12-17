'use strict';
// Animation frame 2 is reserved for contact. The simulation, warning marks
// and impact art all use one committed aim and attack pattern.
const roles=['guard','knife','officer','sniper','shield','bomber','frost','coil','tracker'];
const patrolMoves={
 guard:['shot','volley'],knife:['claw','knives','claw'],officer:['signal','rally'],
 sniper:['snipe','volley'],shield:['bash','brace'],bomber:['bomb','traps'],frost:['frostbolt','ice'],
 coil:['spark','line'],tracker:['arrow','snare']
};
const bossCloser=['rush','anchor','rush','smoke','rush','rush','snare','rush','rush','rush','anchor','rush','rush','rush','rush'];
const styleFor={
 slam:[0,0],rush:[0,1],wave:[0,0],crash:[1,0],cleave:[0,1],claw:[6,1],guard:[1,0],brace:[1,1],bash:[1,1],
 snipe:[6,13],shot:[6,13],knives:[5,12],spray:[1,9],fan:[6,12],volley:[6,13],line:[3,3],arrow:[7,13],frostbolt:[2,14],
 smoke:[5,6],traps:[1,9],storm:[3,3],spark:[3,3],ice:[2,2],snare:[7,10],fire:[0,7],bomb:[0,7],tide:[4,4],anchor:[8,5],signal:[4,11],rally:[4,11],aftershock:[0,0],lock:[8,8]
};
const tint=['#ff773f','#ffc05a','#82edff','#df94ff','#64ebf3','#d2a6ff','#ff5539','#b3ff71','#ffb951'];
const meleeMoves=['claw','slam','cleave','wave','crash','guard','bash','brace'];
const lineMoves=['snipe','rush','line','shot','volley','fan','knives','spray','arrow','frostbolt'];
const arts=f=>f.boss?.mode??f.disguise??15+roles.indexOf(f.role);
function pose(f){
 return f.flash>0||f.rush>0?2:f.recovery>0?3:f.cast>0?1:0
}
function special(f){
 const mode=f.boss?.mode;
 if(mode===7&&['wave','rush','crash'].includes(f.attack))return 'ice';
 if(mode===9&&f.attack==='crash')return 'fire';
 if(mode===13&&f.attack==='guard')return 'lock';
 return f.attack
}
function angles(f){
 const type=f.attack,n=type==='spray'?8:type==='fan'||type==='knives'?4+f.phase:type==='volley'||type==='rally'?3:1;
 return Array.from({length:n},(_,i)=>f.aim+(i-(n-1)/2)*(type==='volley'?.14:.23))
}
function targetPattern(f){
 const kind=f.attack,p=f.phase,target=f.dest;
 const count=({anchor:1,tide:6,traps:3,storm:5,ice:4,spark:2,fire:4,snare:2,bomb:1,lock:2}[kind]||1);
 const n=f.boss?count+(kind==='anchor'?0:p-1):min(count,f.elite?4:2);
 const marks=[];
 for(let k=0;k<n;k++){
  const wave=kind==='tide',spiral=kind==='storm';
  let v=wave?(k-floor(n/2))*90:k===0?0:spiral?134:78+k*23;
  let u=wave?f.aim+PI*.5:k*2.39+f.count;
  marks.push({x:target.x+cos(u)*v,y:target.y+sin(u)*v,r:kind==='anchor'?123:kind==='traps'?57:kind==='bomb'?99:kind==='lock'?67:78,
   delay:(f.boss?.21:.48)+(wave||spiral?.096:.07)*k})
 }
 return marks
}
function telegraph(f,type){
 const p=f.phase,charge=type==='rush';
 f.attack=type;f.aim=angle(f,S);f.dest={x:S.x,y:S.y};f.recovery=f.flash=0;
 let duration=f.boss?(type==='snipe'?.84:charge?.66:meleeMoves.includes(type)?.65:.62):
   ({snipe:1.07,signal:1.22,rally:.89,bash:.66,shot:.63,bomb:.87}[type]||.69);
 if(f.elite)duration*=.82;
 f.cast=f.wind=duration*[1,1,.87,.74][p];
 f.range=({slam:186,cleave:175,claw:88,bash:109,brace:116,wave:222,crash:217,guard:150,snipe:845,rally:445,shot:546,arrow:608}[type]||527);
 f.sweep=type==='cleave'?1.74:type==='claw'||type==='bash'?1.27:type==='slam'?1.42:PI;
 if(charge)f.range=clamp(dist(f,S)+16,137,545);
 f.count++;
 f.marks=lineMoves.includes(type)||meleeMoves.includes(type)||['signal','rally','smoke'].includes(type)?[]:targetPattern(f);
 if(f.boss)tone(charge?'dash':'wind')
}
function hazard(x,y,r,dmg,delay,kind,source){
 hazards.push({x,y,r,dmg,t:delay,full:delay,hue:tint[styleFor[kind][0]],kind,source})
}
const impacts=[];
function impact(kind,x,y,r,a=0,source){
 const duration=['smoke','ice','anchor','signal','rally'].includes(kind)?.55:kind==='claw'||kind==='cleave'?.25:.39;
 impacts.push({kind,x,y,r,a,source,t:duration,duration})
}
function resolveHazard(h){
 const hitPlayer=dist(S,h)<h.r&&clearLine(h,S);
 if(hitPlayer){
  const hp=S.hp;hurt(h.dmg,h);
  if(S.hp<hp){
   if(h.kind==='anchor'&&h.source){
    const a=angle(S,h.source);slide(S,cos(a)*132,sin(a)*132);word(S,'Hooked','#75ecff')
   }
   if(h.kind==='snare'||h.kind==='ice'||h.kind==='lock'){
    P.snared=1.14;word(S,h.kind==='ice'?'Chilled':'Snared','#9ae3ff')
   }
   if(h.kind==='spark'||h.kind==='storm')S.stamina=max(0,S.stamina-18)
  }
 }
 fx(h.x,h.y,h.hue,12,183);
 impact(h.kind,h.x,h.y,h.r,0,h.source);shake(2);
 if(h.kind==='bomb'||h.kind==='anchor')tone('boom')
}
function execute(f){
 const a=f.aim,kind=f.attack,p=f.phase,mode=f.boss?.mode,d=dist(f,S),artKind=special(f);
 const damage=(f.boss?(f.boss.major?36:29):f.elite?23:11)+zones[f.r].level*2.05+(p-1)*3;
 f.cool=f.boss?(.81-p*.138+Math.random()*.11):f.elite?.76:(f.role==='sniper'?2.19:1.44)+Math.random()*.27;
 f.flash=.159;f.recovery=.367;f.lastMove=kind;
 const shots=angles(f);f.attack=null;
 if(kind==='rush'){
  f.chargeSpeed=865+p*107;f.rush=f.range/f.chargeSpeed;f.cool=f.rush+.23;f.recovery=f.rush+.18;
  f.closeIn=1.25;f.rushHit=false;tone('dash');return
 }
 if(lineMoves.includes(kind)){
  const speed=({snipe:968,arrow:590,knives:423,frostbolt:444,line:668}[kind]||(f.boss?466+p*52:390));
  for(const theta of shots)shot(f,theta,speed,damage,f.range,true,{color:tint[styleFor[kind][0]],kind,source:f});
  f.wait=.83;f.side*=-1;tone('enemy');return
 }
 if(kind==='signal'||kind==='rally'){
  const squad=foes.filter(o=>o!==f&&o.hp>0&&!o.boss&&dist(o,f)<420);
  if(kind==='signal'&&(!f.called||f.boss)&&!chamber){f.called=true;reinforce(f,f.boss?2:1)}
  // A three-note countercall can still hurt the player when the squad is gone.
  if(kind==='rally')for(const theta of shots)shot(f,theta,367,damage,f.range,true,{kind,color:tint[4],source:f});
  for(let ally of squad){
   ally.aggro=true;ally.protect=2.7;
   if(!ally.cast)ally.cool=min(.35,ally.cool)
  }
  f.cool=f.boss?.39:squad.length?3.74:1.61;
  impact(kind,f.x,f.y-58,78);tone('bugle');return
 }
 if(kind==='smoke'){
  impact('smoke',f.x,f.y,127);fx(f.x,f.y,'#c3a4dd',39,229);
  f.vanish=.39;f.cool=.51;f.closeIn=1.48;
  Object.assign(f,safeAt(S.x-110*cos(P.aim),S.y-110*sin(P.aim),f.rad));f.rethink=0;
  impact('smoke',f.x,f.y,78);reinforce(f,p,true);return
 }
 if(meleeMoves.includes(kind)){
  if(d<f.range+12&&abs(turn(a,angle(f,S)))<=f.sweep&&clearLine(f,S))hurt(damage,f);
  if(kind==='guard'||kind==='brace')f.shield=max(48,f.shield+62);
  const x=f.x+cos(a)*f.range*.62,y=f.y+sin(a)*f.range*.62;
  impact(artKind,x,y,f.boss?117:59,a,f);fx(x,y,'#ffbf53',f.boss?24:7,240);
  if(f.boss){
   shake(5);tone('boom');
   if(kind==='wave'||kind==='crash'){
    for(let k=0;k<9+p*2;k++)shot(f,k*TAU/(9+p*2),294+p*32,damage*.72,443,true,{color:mode===7?'#b0f5ff':'#ffb74d',kind:mode===7?'frostbolt':'shard'})
   }
   if(mode===4&&p>1)for(let k=1;k<=p-1;k++)hazard(x+cos(a)*k*103,y+sin(a)*k*103,95,damage,.32*k+.09,'aftershock',f);
   if(p===3&&f.count%3===1)f.cool=.245
  }
  return
 }
 for(const m of f.marks)hazard(m.x,m.y,m.r,damage,m.delay,kind,f);
 if(kind==='anchor')f.closeIn=.92;
 tone(kind==='spark'?'parry':'enemy')
}
function chargeStep(f,dt){
 const x=f.x,y=f.y,step=f.chargeSpeed*dt;
 slide(f,cos(f.aim)*step,sin(f.aim)*step,f.rad);
 if(hypot(x-f.x,y-f.y)<step*.48){
  f.rush=0;f.stun=.83;f.closeIn=0;word(f,'Staggered');impact('slam',f.x,f.y,83)
 }
 if(!f.rushHit&&dist(f,S)<f.rad+28){
  f.rushHit=true;hurt(34+f.phase*4+zones[f.r].level*2,f)
 }
 if(f.rush)fx(f.x,f.y,'#ffc978',1)
}

// Rows 1–3 are separately drawn actions. Zero is the original signature
// motion. Keep the selected row through strike and recovery, including charges.
const motions=[
 {traps:1,spray:2,rush:3},                          // Engineer
 {volley:1,tide:2,anchor:3,rush:3},                 // Admiral
 {rush:1,line:2,fan:3,knives:3},                    // Corsair
 {smoke:1,rush:2,knives:3,fan:3},                   // Ghost
 {rush:1,wave:2,signal:3,fan:2},                    // Marshal
 {rush:1,guard:2,signal:3,fan:3},                   // Commander
 {snare:1,fan:2,rush:3,cleave:3},                   // Huntsman
 {ice:1,wave:2,rush:3,fan:1},                       // Avalanche
 {spark:1,storm:2,rush:3,fan:1},                    // Conductor
 {traps:1,fire:2,rush:3,fan:1},                     // Foundry King
 {tide:1,anchor:2,fan:3,rush:1},                    // Ferryman
 {volley:1,rush:2,cleave:3,fan:1},                  // Harrier
 {storm:1,spark:2,traps:3,fan:3,rush:2},            // Watchmaker
 {crash:1,rush:2,lock:3,fan:3},                     // Locksmith
 {knives:1,snare:2,rush:3,fan:1},                   // Falcon
 {volley:1},{knives:1},{rally:1},{volley:1},{brace:1},
 {traps:1},{ice:1},{spark:1},{snare:1}
];
function attackStrip(f){
 const k=arts(f),type=f.attack||f.lastMove,n=motions[k]?.[type];
 return 'stance'+k+(n&&(f.cast||f.flash||f.rush||f.recovery)?'-'+n:'')
}
function drawingFrame(f){
 if(f.cast>0&&f.cast/f.wind>.78&&attackStrip(f).includes('-'))return 0;
 return pose(f)
}
