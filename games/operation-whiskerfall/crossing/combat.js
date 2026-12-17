'use strict';
const bullets=[],dust=[],hazards=[],echoes=[],trails=[],calls=[];
const activeBoss=()=>foes.find(f=>f.boss&&f.aggro&&f.hp>0);
const hero=()=>({aim:-.15,walk:false,step:0,shake:0,hit:0,inv:0,hide:0,charge:0,recoil:0,reload:0,dash:0,roll:0,skill:0,
 cd:0,counter:0,combo:0,chain:0,swing:0,heat:0,spin:0,parry:0,healing:0,delay:0,freeze:0,timeSlow:0,burst:0,burstTime:0,buffer:0,guard:0,roof:0,drop:0});
let P=hero(),tick=0;
const timer=(o,dt,fields)=>{for(const f of fields)if(o[f]>0)o[f]=max(0,o[f]-dt)};
const playerTimers='ward snared hit inv hide recoil dash roll skill cd counter chain swing parry healing delay timeSlow burstTime buffer guard'.split(' ');
const enemyTimers='closeIn recovery cool hurt stun chill cast flash vanish rush wait rethink burn protect'.split(' ');
const fx=(x,y,hue,n=9,force=100)=>{
 for(let i=0;i<n;i++){
  let a=Math.random()*TAU,v=force*(.25+Math.random());
  dust.push({x,y,vx:cos(a)*v,vy:sin(a)*v,z:16,vz:55+Math.random()*83,t:.16+Math.random()*.24,hue})
 }
};
function word(o,str,color='#fff2b1'){calls.push({x:o.x,y:o.y,str,color,t:.85})}
function ring(o,hue,r=90,duration=.34){trails.push({x:o.x,y:o.y,hue,r,duration,t:duration})}
function shake(n){if(S.shake)P.shake=max(P.shake,n)}
function hurt(n,from){
 if(P.roof||S.hp<=0)return;
 if(P.inv>0){
  if(P.dash>0&&!P.counter){P.counter=1.35;P.timeSlow=.23;P.cd=0;burst(19,S,89,.33,28);word(S,'Perfect dodge','#84fff5');tone('parry');ring(S,'#86ffff')}
  return
 }
 if(P.parry>0){P.counter=1;P.cd=0;P.inv=.38;burst(19,S,104,.27,27);word(S,'Parry','#ffed90');tone('parry');if(from?.hp)from.stun=.7;return}
 let dmg=max(1,round(n*(1-min(.68,total('armor')))));
 S.hp=max(0,S.hp-dmg);P.hit=.17;P.inv=.59;P.delay=6;
 P.charge=P.burst=0;shake(4);tone('hurt');word(S,'−'+dmg,'#ff8074');
 if(from){let a=angle(from,S);slide(S,cos(a)*18,sin(a)*18)}
 if(S.hp===0)show('down')
}
function breakProp(p,n){
 if(!p?.hp)return;
 p.hp-=n;fx(p.x,p.y,'#ecb468',5);
 if(p.hp<=0){p.broken=true;S.scrap+=3;S.parts[zone(p.x,p.y)]++;word(p,'+3 scrap');tone('wood')}
}
function hit(f,n,a,force=12,breaks=false){
 if(f.hp<=0||f.vanish>0||f.boss&&dist(S,f)>822)return;
 if(f.shield>0&&abs(turn(f.aim,a+PI))<1.76){
  f.shield-=breaks?n*3:n;
  if(f.shield<=0){word(f,'Guard broken','#83edff');f.stun=1.1;fx(f.x,f.y,'#87dfff',24,162)}
  else{n*=.28;force*=.2}
 }
 if(f.protect>0)n*=.65;
 f.hp=max(0,f.hp-round(n));f.hurt=.077;f.aggro=true;f.last=tick;
 if(!f.boss&&(!f.shield||f.shield<=0||breaks)){
  if(breaks||force>=19){f.stun=breaks?.55:.25;f.cast=0;f.attack=null}
 }else force*=.28;
 slide(f,cos(a)*force,sin(a)*force,f.rad);
 word(f,round(n),breaks?'#ffcc5a':'#fff8df');fx(f.x,f.y,breaks?'#ffd071':'#ffc760',breaks?14:5,breaks?198:99);
 if(f.hp<=0){
  S.kills[f.r]++;fx(f.x,f.y,'#ffda87',23,170);tone('kill');
  if(f.elite){winElite(f);return}
  if(f.boss){
   const b=f.boss;S.dead.push(b.id);
   S.coins+=b.major?62:32;S.scrap+=18;S.parts[f.r]+=5;S.keys++;S.med+=2;S.hp=life();
   const id=bossDrops[b.id];
   grant(id);
   if(b.id===4){grant('coat_6');S.kit.gadget='hook';P.skill=0}
   if(b.id<9)S.mark=null;
   hazards.length=bullets.length=0;
   for(const e of foes)if(e.source===b.id)e.hp=0;
   P.inv=3;save();reveal(id,b.name,b)
  }else if(!f.decoy){
   S.coins+=3;S.scrap+=2;S.parts[f.r]++;
   if(S.kills[f.r]%4===0)S.med++;
   if(S.kills[f.r]%5===0)S.keys++;
   if(Math.random()<.22){let pool=shopPool.filter(i=>i.region===f.r);let drop=pool[floor(Math.random()*pool.length)];grant(drop.id);word({x:f.x,y:f.y-38},drop.name,colors[drop.rarity])}
  }
 }
}
function swap(slot=1-S.active){
 if(P.roof||slot===S.active)return;
 S.active=slot;P.reload=P.burst=P.charge=P.swing=P.spin=P.heat=P.buffer=P.combo=P.parry=0;P.cd=.095;tone('swap')
}
function reload(){
 let i=weapon();if(!i.gun||P.reload||P.dash||P.roof||(S.ammo[i.id]??i.magazine)>=i.magazine)return;
 P.reload=i.reload*(level(i.id)>=3?.76:1);P.burst=0;P.charge=0;tone('reload')
}
function dash(ax,ay){
 if(P.roll||P.roof||S.stamina<22)return;
 S.stamina-=22;P.dash=.205;P.roll=.72;P.inv=max(.275,P.inv);P.charge=P.swing=P.burst=P.buffer=0;
 P.da=hypot(ax,ay)>.1?atan2(ay,ax):P.aim;P.cd=.09;
 tone('dash');fx(S.x,S.y,'#70eadd',11);burst(weather()==='Rain'?31:22,S,98,.31,9)
}
function swing(i,charged){
 const counter=P.counter>0,heavy=charged||counter;
 const cost=counter?0:charged?23:6;
 if(S.stamina<cost){word(S,'Catch your breath');return}
 S.stamina-=cost;P.combo=P.chain>0?P.combo%3+1:1;P.chain=1/i.rate+.5;
 const finisher=P.combo===3,impact=heavy||finisher||i.kind==='Hammer';
 let arc=i.arc*(heavy?1.42:finisher?1.22:1),r=i.range+(impact?20:0)+(level(i.id)>=3?17:0);
 P.swingDir=P.combo===2?-1:1;P.cd=1/i.rate*(charged?1.17:1);P.duration=P.swing=min(.32,P.cd*.83);
 P.parry=i.kind==='Saber'?.15:0;P.counter=0;
 let a=P.aim;
 slide(S,cos(a)*(counter?61:14),sin(a)*(counter?61:14));
 const hue=counter?'#82fffb':impact?'#ffbd4b':'#e4f5ff';
 trails.push({x:S.x,y:S.y,r,a,arc,kind:i.kind,finish:finisher,dir:P.swingDir,t:P.swing,duration:P.swing,hue,impact,counter});

 tone(impact?'heavy':'swing');
 let connected=false;
 const inArc=o=>dist(S,o)<r+(o.rad||12)&&abs(turn(a,angle(S,o)))<arc;
 for(let o of nearby(S.x,S.y,r+40))if(o.hp&&inArc(o)&&clearLine(S,{x:o.x+.66*(S.x-o.x)*min(1,68/dist(o,S)),y:o.y+.66*(S.y-o.y)*min(1,68/dist(o,S))}))breakProp(o,power(i)*(heavy?3:1));
 for(let f of foes)if(f.hp>0&&inArc(f)&&clearLine(S,f)){
  const crit=Math.random()<(i.kind==='Knife'?.32:.06);
  const mult=(counter?3:charged?2.37:finisher?1.68:1)*(crit?1.58:1);
  hit(f,power(i)*mult,angle(S,f),impact?52:12,impact);connected=true;
  if(level(i.id)>=5)f.burn=2
 }
 if(connected&&i.kind==='Hammer'){
  const impactX=S.x+cos(a)*r*.72,impactY=S.y+sin(a)*r*.72;
  burst(27,{x:impactX,y:impactY},heavy?154:98,.33,16,false,a);
  fx(impactX,impactY,'#ffd360',22,194)
 }
 if(connected){burst(19,{x:S.x+cos(a)*r*.72,y:S.y+sin(a)*r*.72},impact?91:52,.21,22);P.freeze=impact?.061:.026;shake(impact?5:1.6);tone('hit')}
}
function shot(o,a,v,n,range,enemy=false,opt={}){
 bullets.push({x:o.x,y:o.y,sx:o.x,sy:o.y,a,v,n,range,enemy,seen:new Set(),...opt})
}
function fire(i,charged=1,fromBurst=false){
 let ammo=S.ammo[i.id]??i.magazine;
 if(ammo<=0){reload();return}
 const m=i.mechanic;
 S.ammo[i.id]=--ammo;P.recoil=.115;
 if(!fromBurst){
  P.cd=1/i.rate*(m==='spinup'?1.85-P.spin*.85:1);
  if(m==='burst'){P.burst=(i.burstCount||3)-1;P.burstTime=i.burstDelay||.085}
 }
 const heat=i.heatPerShot||(m==='heat'?.075:0);
 P.heat+=heat;
 if(P.heat>=1){P.cd=max(P.cd,i.overheatTime||1);P.heat=1;word(S,'Cooling','#ffc560')}
 let multi=P.counter?2.4:1;P.counter=0;
 let spread=(i.spread||0)*(P.walk?1.26:.8)*(level(i.id)>=2?.86:1);
 for(let k=0;k<i.pellets;k++){
  let a=P.aim+(i.pellets>1?(k/(i.pellets-1)-.5)*spread*1.7:(Math.random()-.5)*spread);
  shot(S,a,m==='beam'?2700:i.speed||960,power(i)*multi*charged,i.range,false,{
   type:i.kind,slug:m==='slug',pierce:['explosive','rocket','homing'].includes(m)?0:(i.penetration??(['beam','pierce','penetrate','charge'].includes(m)?2:0))+(level(i.id)>=4?1:0),
   bounce:m==='ricochet'?2:0,homing:m==='homing',blast:(m==='explosive'?64:['rocket','homing'].includes(m)?114:0)*(level(i.id)>=4?1.19:1),
   force:i.knockback||(i.kind==='shotgun'?12:6),breaks:i.guardBreak||['slug','charge','rocket'].includes(m),
   burn:m==='flame'||i.burn||level(i.id)===5,cold:i.freeze||i.id==='winterswhisper',
   color:i.color||({plasma:'#7dfcff',flame:'#ff8233',rocket:'#ffbd61'}[i.kind]||'#ffdf8a'),flame:m==='flame',beam:m==='beam'
  })
 }
 tone(i.kind);shake(i.kind==='shotgun'||i.kind==='rocket'?3:.95);
 dust.push({x:S.x,y:S.y,vx:-cos(P.aim)*55,vy:-52,z:23,vz:110,t:.47,hue:'#ffe598',case:true});
 if(ammo<=0)P.burst=0
}
function detonate(b){
 if(b.blast){
  for(let f of foes)if(f.hp>0&&dist(f,b)<b.blast&&clearLine(b,f))hit(f,b.n,angle(b,f),42,true);
  for(let p of nearby(b.x,b.y,b.blast))if(p.hp)breakProp(p,b.n);
  impact('bomb',b.x,b.y,b.blast);fx(b.x,b.y,'#ff9c33',24,226);ring(b,'#ffae40',b.blast);shake(5);tone('boom')
 }
 b.range=0
}
function projectiles(dt){
 for(const b of bullets){
  if(b.homing){
   let f=nearestEnemy(b,440);if(f)b.a+=clamp(turn(b.a,angle(b,f)),-dt*5,dt*5)
  }
  const steps=Math.ceil(b.v*dt/7),d=b.v*dt/steps;
  for(let j=0;j<steps&&b.range>0;j++){
   let x=b.x+cos(b.a)*d,y=b.y+sin(b.a)*d;b.range-=d;
   let wall=obstacle(x,y,2,true);
   if(wall){
    fx(x,y,wall.hp?'#e3a866':'#ffe4a1',4);
    if(!b.enemy){breakProp(wall,b.n);burst(27,{x,y},36,.17,16,false,b.a+PI)}
    if(b.bounce>0){b.bounce--;b.a=obstacle(x,b.y,2,true)?PI-b.a:-b.a;continue}
    detonate(b);break
   }
   b.x=x;b.y=y;
   if(b.enemy){
    if(dist(b,S)<19){
     const hp=S.hp;hurt(b.n,b);
     if(b.kind==='frostbolt'&&S.hp<hp)P.snared=1.1;
     b.range=0
    }
   }else for(const f of foes)if(f.hp>0&&dist(b,f)<f.rad+6&&!b.seen.has(f)&&!f.vanish){
    b.seen.add(f);
    if(!b.blast){
     hit(f,b.n,b.a,b.force,b.breaks);
     burst(b.type==='plasma'?17:b.flame?29:19,b,b.slug?61:b.type==='plasma'?50:b.flame?39:27,.15,23,false,b.a);
    }
    if(b.burn)f.burn=2.6;if(b.cold)f.chill=2;
    if(!b.pierce){detonate(b);break}b.pierce--
   }
   if(b.range<=0&&b.blast&&!b.seen.size)detonate(b)
  }
 }
}
function nearestEnemy(o,r){
 let best;
 for(const f of foes){const d=dist(o,f);if(f.hp>0&&!f.vanish&&d<r&&clearLine(o,f)){r=d;best=f}}
 return best
}
function skill(){
 if(P.roof){descend();return}
 if(P.skill)return;
 let id=S.kit.gadget,l=level(id),r=230+l*21;
 P.skill=9-.62*l;P.skillMax=P.skill;tone('parry');
 let list=foes.filter(f=>f.hp>0&&dist(S,f)<r&&clearLine(S,f)).sort((a,b)=>dist(a,S)-dist(b,S));
 if(id==='hook'){
  if(!list.length){P.skill=0;toast('Aim near a foe or use E at a marked tower.');return}
  list=list.slice(0,l>=4?4:1);
  if(l===1){let a=angle(S,list[0]);slide(S,cos(a)*92,sin(a)*92);P.inv=.36}
 }
 if(id==='aid')S.hp=min(life(),S.hp+25+l*8);
 if(id==='cloak'||id==='smoke'){P.hide=P.inv=(id==='cloak'?3:1.3)+.26*l;if(id==='cloak')S.stamina=100}
 if(id==='ward')P.inv=2+l*.5;
 const hue=({smoke:'#ebdaca',flare:'#ffab47',aid:'#78ffb0',frost:'#b5ebff',hook:'#ffd059'}[id]||'#6bffff');
 if(id==='storm')for(let k=0;k<14+l*4;k++)shot(S,k*TAU/(14+l*4),490,31+l*6,440,false,{color:hue,pierce:1,type:'plasma',electric:true});
 for(let f of list){
  if(id==='smoke'||id==='frost')f.stun=f.boss?.45:1+l*.26;
  if(id==='frost')f.chill=3.5;
  if(id==='flare')f.burn=3+l;
  if(id==='tesla'||id==='hook')trails.push({x:S.x,y:S.y,target:f,t:.31,duration:.31,hue,hook:id==='hook'});
  if(id==='hook'){if(l>=2)f.shield=0;if(l>=3){let a=angle(f,S);slide(f,cos(a)*min(170,dist(S,f)-32),sin(a)*min(170,dist(S,f)-32),f.rad)}}
  hit(f,(id==='tesla'?77:id==='hook'&&l===5?150:23)+l*9,angle(S,f),id==='hook'?0:36,true)
 }
 if(id==='hook'&&l===5){P.leap=.44;P.inv=.55}
 heroGadget(id,r);
 if(id==='frost')impact('ice',S.x,S.y,151);
 if(id==='hook'&&l===5){burst(27,S,206,.47,17);impact('slam',S.x,S.y,146);shake(6);tone('boom')}
 fx(S.x,S.y,hue,id==='smoke'?65:30,300);ring(S,hue,r,.5)
}
function heal(){
 if(P.healing||!S.med||S.hp>=life())return;
 S.med--;P.healing=4;burst(23,S,118,.82,22,true);S.hp=min(life(),S.hp+65);ring(S,'#64ff9a');tone('heal');word(S,'First aid','#74ffb0')
}

const captainTactics=[
 ['traps','spray','crash','rush'],['volley','anchor','tide','crash'],['rush','line','fan','cleave'],
 ['smoke','rush','knives','cleave'],['slam','rush','wave','slam'],['rush','guard','cleave','rush'],
 ['snipe','snare','rush','fan'],['ice','wave','crash','rush'],['spark','storm','line','rush'],
 ['crash','traps','fire','rush'],['tide','anchor','fan','crash'],['knives','rush','volley','cleave'],
 ['storm','spark','traps','crash'],['guard','crash','rush','lock'],['snipe','knives','snare','rush']
];
function spawn(x,y,r,role,boss=null,source=null){
 const level=zones[r].level,major=boss?.major;
 const hp=round((boss?(major?1450:740):role==='shield'?81:role==='knife'?54:61)*(1+(level-1)*.29));
 const rad=boss?(major?33:24):15;
 let f={...safeAt(x,y,rad),r,role,rad,hp,max:hp,boss,source,hx:x,hy:y,phase:1,cool:.5,cast:0,stun:0,hurt:0,
  aim:PI,side:foes.length%2?1:-1,step:0,count:0,aggro:false,wait:0,flash:0,vanish:0,chill:0,burn:0,protect:0,rush:0,
  shield:role==='shield'?60:boss?.mode===5?hp*.28:boss?.mode===4?110:boss?.mode===13?135:0};
 foes.push(f);return f
}
function populate(){
 foes.length=0;bullets.length=hazards.length=dust.length=trails.length=echoes.length=calls.length=impacts.length=bursts.length=0;
 for(const b of bosses)if(!S.dead.includes(b.id))spawn(b.x,b.y,b.r,'boss',b);
 for(const z of zones){
  const local=['coil','guard','bomber','knife','guard','officer','tracker','frost','sniper'];
  for(let [j,[x,y]] of [[-720,-200],[376,646],[961,807],[-980,-740],[-1020,-732],[1300,585],[-1542,625],[443,-891],[802,-784],[-1530,267],[-1550,190],[763,-1363]].entries()){
   if(S.dead.includes(z.r)&&j<5||z.r===4&&j===1)continue;
   spawn(z.x+x,z.y+y,z.r,j%3?roles[(j+z.r*2)%roles.length]:local[z.r])
  }
 }
}
function reinforce(f,n,decoy=false){
 if(foes.filter(e=>e.source!=null&&e.hp>0&&dist(e,f)<700).length>=5)return;
 for(let i=0;i<n;i++){
  let a=i*2.6+f.count;
  let e=spawn(f.x+cos(a)*173,f.y+sin(a)*154,f.r,decoy?'knife':i?'shield':'guard',null,f.boss?.id??-1);
  e.aggro=true;e.cool=1;e.decoy=decoy;if(decoy){e.disguise=arts(f);e.hp=e.max=1}
  ring(e,'#9ae5fa')
 }
}
// Search for a route wide enough for the actor. A sight line through a
// gap is not a movement path. Keep the route until the target moves or an
// obstacle (such as the train) blocks the next leg.
function route(f,target,reach=0){
 const step=32,base=2048,open=[{x:f.x,y:f.y,g:0,score:0,key:0}];
 const seen=new Map([[0,0]]),initial=dist(f,target);
 let best=open[0],score=initial;
 const goal=o=>dist(o,target)<(reach||step)&&clearLine(o,target,reach?1:f.rad,!!reach);
 for(let n=0;n<380&&open.length;n++){
  open.sort((a,b)=>b.score-a.score);const o=open.pop();
  if(seen.get(o.key)<o.g)continue;
  if(goal(o)){best=o;break}
  for(const [dx,dy] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
   const key=o.key+dx+dy*base,g=o.g+(dx*dy?1.414:1)*step;
   if(seen.get(key)<=g)continue;
   const p={x:o.x+dx*step,y:o.y+dy*step,key,g,prev:o};
   if(!clearLine(o,p,f.rad+.3,false))continue;
   seen.set(key,g);
   const d=dist(p,target);p.score=g+max(0,d-reach)*1.4;
   if(d<score){score=d;best=p}
   open.push(p)
  }
 }
 const path=[];
 if(!reach&&goal(best))path.push({x:target.x,y:target.y});
 for(let p=best;p.prev;p=p.prev)path.push({x:p.x,y:p.y});
 return path
}
function navigate(f,target,speed,dt,reach=0){
 let path=f.path;
 if(!f.rethink||!path||dist(target,f.target)>55){
  f.target={x:target.x,y:target.y};
  const straight=clearLine(f,target,f.rad,false);
  f.path=path=straight?[f.target]:route(f,f.target,reach);
  f.rethink=straight?.21:path.length?1.52:.41;
 }
 while(path.length&&dist(f,path[path.length-1])<6)path.pop();
 if(!path.length){f.rethink=min(.17,f.rethink);return}
 if(path.length>1&&clearLine(f,path[path.length-2],f.rad+.2,false))path.pop();
 f.next=path[path.length-1];
 let a=angle(f,f.next),v=min(dist(f,f.next),speed*dt*(f.chill?.42:1));
 const x=f.x,y=f.y;
 slide(f,cos(a)*v,sin(a)*v,f.rad);
 if(hypot(f.x-x,f.y-y)<v*.2){f.rethink=0;return}
 f.step+=dt*12;f.walk=true
}
const lockPatrol=[[-746,290],[-718,401],[-536,401],[-458,289],[-381,284],[-458,289],[-536,401],[-718,401]];
function patrolBoss(f,dt){
 const lock=f.boss.id===13;
 f.patrol??=0;
 if(f.wait)return;
 let [x,y]=lock?lockPatrol[f.patrol%lockPatrol.length]:[f.hx+cos(f.patrol*PI*.5)*77,f.hy+sin(f.patrol*PI*.5)*54];
 const dest={x,y};
 if(dist(f,dest)<11||obstacle(x,y,f.rad)){f.patrol++;f.wait=.32;f.rethink=0;return}
 f.aim=angle(f,dest);navigate(f,dest,lock?66:34,dt)
}
function planMove(f,d,los){
 const b=f.boss;
 if(!b){
  const options=patrolMoves[f.role];
  return options[f.count%options.length]
 }
 const seq=captainTactics[b.mode],next=seq[f.count%seq.length];
 // Break a ranged stalemate. Committed charges keep the final third of a
 // second dodgeable. A hit on a wall leaves the attacker open to a counter.
 if(los&&d>209&&f.lastMove!=='rush'&&!f.closeIn){
  let move=bossCloser[b.mode];
  if(f.lastMove===move||d>382)move='rush';
  if(move!=='rush'||clearLine(f,S,f.rad,false))return move
 }
 if(f.lastMove==='rush'&&d<195)return ['crash','tide','cleave','knives','slam','cleave','snare','ice','spark','crash','anchor','fan','storm','guard','knives'][b.mode];
 if(b.mode===13&&f.count%4===3)return 'lock';
 return next
}
function think(f,dt){
 const d=dist(f,S);if(d>1250||f.hp<=0)return;
 timer(f,dt,enemyTimers);f.walk=false;
 if(f.burn&&floor(f.burn*3)!==floor((f.burn+dt)*3))hit(f,5,0,0);
 if(f.stun||f.vanish||f.hp<=0){f.attack=null;f.cast=f.rush=0;return}
 const b=f.boss,mode=b?.mode,ranged=!b&&!['shield','knife'].includes(f.role);
 if(f.raider)return;
 if(!chamber&&!b&&f.source==null&&dist(S,camps[f.r])<324){
  f.aggro=false;f.cast=0;f.attack=null;
  if(dist(f,camps[f.r])<354)navigate(f,{x:f.hx,y:f.hy},151,dt);
  return
 }
 if(f.rush){chargeStep(f,dt);return}
 if(f.flash||f.recovery>.15)return;
 if(f.attack){
  if(f.attack==='rush'&&f.cast>.34&&clearLine(f,S,f.rad,false)){
   f.aim=angle(f,S);f.range=clamp(d+16,137,545)
  }
  if(f.cast<=0)execute(f);return
 }
 let home={x:f.hx,y:f.hy},leash=dist(f,home);
 if(f.aggro&&!chamber&&(d>805||leash>840)){f.aggro=false;f.returning=true;f.cool=1;f.rethink=0}
 if(f.returning){
  if(leash<60){f.returning=false;f.hp=f.max;f.phase=1;f.rethink=0;f.patrol=0}
  else navigate(f,home,151,dt);
  return
 }
 if(!f.aggro&&d<(b?b.id===13?251:348:f.role==='sniper'?425:315)&&!P.hide&&clearLine(f,S)){
  f.aggro=true;f.wait=f.rethink=0
 }
 if(!f.aggro){
  if(b)patrolBoss(f,dt);else {let u=S.seconds*.51+f.hx;let dest={x:f.hx+cos(u)*91,y:f.hy+sin(u*.67)*47};
   if(dist(f,dest)>12&&clearLine(f,dest,f.rad,false)){f.aim=angle(f,dest);navigate(f,dest,43,dt)}}
  return
 }
 if(b&&!f.intro){
  f.intro=true;f.cool=.91;P.intro=1.14;tone('boss');P.inv=max(.7,P.inv);
  if(mode===4&&b.id===4)S.mark=null
 }
 if(P.hide||P.roof)return;
 f.aim=angle(f,S);
 if(b){
  let phase=f.hp/f.max<=.30?3:f.hp/f.max<=.65?2:1;
  if(phase>f.phase){
   f.phase=phase;f.cool=.33;if(mode===5)f.shield=f.max*.18;word(f,'Phase '+phase);ring(f,'#ffbb47',178);
   if(mode===5||mode===4&&phase===2){telegraph(f,'signal');f.wind=f.cast=.76;return}
   if(mode===4&&phase===3){f.shield=0;fx(f.x,f.y,'#ffaa36',31)}
   if(mode===3)reinforce(f,2,true)
  }
 }
 const los=clearLine(f,S);
 if(!b&&f.role==='shield')for(let ally of foes)if(ally!==f&&!ally.boss&&dist(ally,f)<116)ally.protect=.2;
 let type=planMove(f,d,los);
 if(type==='rush'&&!clearLine(f,S,f.rad,false))type=d<195?'crash':b?.mode===13?'lock':'fan';
 let reach=({slam:179,guard:140,cleave:166,claw:79,crash:208,bash:102,brace:110,wave:211,rush:531,snipe:635,signal:314,rally:277}[type]||403);
 if(!f.cool&&d<reach&&los&&(type!=='rush'||clearLine(f,S,f.rad,false)||d<112)){telegraph(f,type);return}
 let speed=b?171+f.phase*33:f.elite?183:133;
 let target=S;
 if(ranged&&!b&&(f.wait||f.hp<f.max*.32)){
  if(!f.cover||dist(f.cover,S)<48){
   let cover=nearby(f.x,f.y,230).find(o=>(o.box||o.house)&&!o.broken);
   let a=cover?angle(S,cover):f.aim+PI+f.side*.82;
   f.cover=cover?safeAt(cover.x+cos(a)*63,cover.y+sin(a)*63):safeAt(f.x+cos(a)*108,f.y+sin(a)*108);
  }
  if(f.wait||!f.fled){target=f.cover;if(dist(f,target)<18)f.fled=true}
  }else if(!ranged&&!b&&d>128&&los){
  const flank={x:S.x+cos(f.aim+f.side*1.59)*73,y:S.y+sin(f.aim+f.side*1.59)*73};
  if(clearLine(f,flank,f.rad,false))target=flank
 }else if(d<reach*.72&&los){
  if(!ranged)return;
  target={x:f.x+79*cos(f.aim+f.side*1.96),y:f.y+79*sin(f.aim+f.side*1.96)}
 }
 navigate(f,target,speed,dt,target===S?reach*.92:0)
}
function updateCombat(dt,axis,attack){
 if(P.freeze>0){P.freeze-=dt;return}
 tick++;timer(P,dt,playerTimers);P.intro=max(0,(P.intro||0)-dt);P.leap=max(0,(P.leap||0)-dt);
 P.shake=max(0,P.shake-26*dt);
 const i=weapon(),move=hypot(axis.x,axis.y);
 P.walk=move>.1;
 if(P.reload>0&&!P.dash){
  P.reload=max(0,P.reload-dt);if(!P.reload){S.ammo[i.id]=i.magazine;tone('swap')}
 }
 if(P.dash>0){
  echoes.push({x:S.x,y:S.y,t:.21,aim:P.aim});
  slide(S,cos(P.da)*dt*740,sin(P.da)*dt*740)
 }else if(P.walk&&!P.roof){
  const pace=(axis.run&&S.stamina>3?324:216)*(P.snared?.48:1)*(1+total('speed'))*(P.charge>0&&i.blade?.66:P.swing?.77:1);
  let prev=P.step;P.step+=dt*pace/216;
  if(floor(prev*5)!==floor(P.step*5)){
   dust.push({x:S.x,y:S.y,z:1,vx:0,vy:0,vz:0,print:true,t:.59,hue:'#261d2b'});
   if(weather()==='Rain')fx(S.x,S.y,'#abdcff',2,44)
  }
  slide(S,axis.x*pace*dt,axis.y*pace*dt);
  if(axis.run&&S.stamina>3)S.stamina=max(0,S.stamina-dt*13)
 }
 if(!P.dash&&!P.swing&&(!axis.run||!move))S.stamina=min(100,S.stamina+dt*22);
 if(!attack)P.heat=max(0,P.heat-dt*(i.coolingRate||.43));
 if(i.mechanic==='spinup')P.spin=clamp(P.spin+(attack?dt/(i.spinupTime||.65):-dt*2),0,1);
 if(P.burst>0&&!P.burstTime&&!P.reload){P.burst--;P.burstTime=i.burstDelay||.085;fire(i,1,true)}
 if(!P.reload&&!P.dash&&!P.roof){
  if(i.blade||i.mechanic==='charge'){
   if(attack)P.charge+=dt;
   if(!attack&&P.charge){
    P.buffer=.18;P.held=P.charge;P.charge=0
   }
   if(P.buffer&&!P.cd){
    if(i.blade)swing(i,P.held>=.42);
    else fire(i,.65+min(1,P.held/(i.chargeTime||.75))*1.35);
    P.buffer=0
   }
  }else if((attack||P.buffer)&&!P.cd&&!P.burst){fire(i);P.buffer=0}
 }
 const elapsed=dt*(P.timeSlow?.33:1);
 for(const f of foes)think(f,elapsed);
 campStep(elapsed);projectiles(elapsed);
 for(const h of hazards){
  h.t-=elapsed;if(h.t<=0){
   resolveHazard(h)
  }
 }
 for(const a of [echoes,dust,calls,trails,bursts,impacts]){
  for(const p of a){
   p.t-=dt;
   if(p.vx!==undefined){p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(!p.print)p.vz-=525*dt}
  }
 }
 for(const a of [echoes,dust,calls,trails,bursts,impacts,hazards,bullets,foes])for(let j=a.length-1;j>=0;j--)if(a[j].t<=0||a[j].range<=0||a[j].hp<=0)a.splice(j,1);
}
