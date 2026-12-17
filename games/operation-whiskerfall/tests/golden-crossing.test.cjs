'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const file = name => fs.readFileSync(path.join(root, name), 'utf8');
const sources = [...file('crossing.html').matchAll(/<script src="([^"]+)"/g)].map(m=>m[1]);
function simulation(name,fn){
 test(name,()=>{
  const box = vm.createContext({assert, console, asset:id=>fs.existsSync(path.join(root,id.startsWith('inn-')?'assets/tavern/'+id.slice(4)+'.webp':'crossing/art/'+id+'.webp'))});
  vm.runInContext('window=globalThis',box);
  for(const name of sources){
   if(/(paint|paving|life|telegraphs|menus|game)\.js$/.test(name)) continue;
   vm.runInContext(file(name),box,{filename:name})
  }
  vm.runInContext(`
   Math.random=seed(8105);
   const tone=()=>{},save=()=>{},reveal=()=>{},toast=()=>{},show=()=>{},weather=()=>climate(region(),S.seconds).wx;
   let mouse=null,lastRad=0;
   function camera(){}
   function travel(o){Object.assign(S,{x:o.x,y:o.y})}
   makeWorld();populate();
  `,box);
  vm.runInContext('('+fn.toString()+')()',box,{filename:name})
 })
}
simulation('Roads, trees, buildings, bridges and landing points agree with collision geometry',()=>{
 assert.equal(zones.length,9);
 assert.equal(towns.length,36);
 assert.equal(bosses.length,45);
 assert.equal(camps.length,9);
 assert.equal(jobs.length,63);
 assert.equal(caches.length,72);
 for(const p of props){
  if(p.marine){
   assert(['l1','l2'].includes(p.id));
   assert.equal(abs(stream(p.x,p.y)),p.id==='l1'?177:0);
   continue
  }
  if(['s0','s1','s2','s3'].includes(p.id))continue;
  for(let dy=-p.w*.24;dy<=p.w*.13;dy+=4)assert(abs(stream(p.x,p.y+dy))>=131+p.w*.48,p.id+' crosses water');
  if(/^n[0-3]$|^s(7|11)$/.test(p.id)){
   assert(roadDistance(p.x,p.y)>=p.w*.39+8,p.id+' on road');
   if(plazaDistance(p.x,p.y)<0)assert(p.treeBed,p.id+' on cobbles without planter')
  }
  assert(abs(p.y-track(p.y))>=50,p.id+' on rail');
  assert(asset(p.id),p.id)
 }
 for(const o of sites)if(o.door)assert(!obstacle(o.door.x,o.door.y,13),o.title+' door blocked');
 for(const f of foes.filter(o=>o.boss))assert(!obstacle(f.x,f.y,f.rad),f.boss.name);
 for(let col=-1;col<=1;col++)for(let y=-4000;y<=4000;y+=1000){
  const x=river(col,y);
  for(let u=x-200;u<=x+200;u+=8)assert(!obstacle(u,y,13),'blocked bridge '+col+' '+y);
  assert(obstacle(river(col,y+176),y+176,13),'river allows walking between crossings')
 }
 assert(rows.some(r=>r.id==='rear'));
 assert(!props.some(o=>o.id==='s12'&&props.some(p=>p.id==='n13'&&dist(o,p)<185)))
});
simulation('Every boss has committed windup, contact, recovery, phase behavior and a unique guaranteed item',()=>{
 assert.equal(bossDrops.length,bosses.length);
 assert.equal(new Set(bossDrops).size,45);
 for(const [i,b] of bosses.entries()){
  assert.equal(i,b.id);
  const f=foes.find(o=>o.boss===b);
  assert(f);assert(asset('stance'+arts(f)));
  assert(captainTactics[b.mode].length>=3);
  Object.assign(S,safeAt(f.x-156,f.y));P.inv=100;
  for(const kind of captainTactics[b.mode]){
   Object.assign(f,{cast:0,rush:0,recovery:0,flash:0,vanish:0});
   assert.equal(pose(f),0);
   telegraph(f,kind);assert.equal(pose(f),1);assert(f.wind>0);
   f.cast=0;execute(f);assert.equal(pose(f),2);
   f.flash=f.rush=0;assert.equal(pose(f),3)
  }
  f.vanish=0;Object.assign(S,safeAt(f.x-117,f.y));
  hit(f,f.max*40,PI,0,true);
  assert(S.bag.includes(bossDrops[i]),b.name);assert(S.dead.includes(i));
  assert(!stock.includes(bossDrops[i]))
 }
 assert(S.bag.includes('coat_6'))
});
simulation('A majority of equipment is exclusive to encounters and all 54 vault floors can be cleared and exited',()=>{
 const ids=[...bossDrops,'coat_6',...elitePool.flat().map(i=>i.id)];
 assert(new Set(ids).size>all.length/2);
 assert.equal(new Set(ids).size,ids.length);
 for(const id of ids){assert(items[id]);assert(!starter.includes(id));assert(!stock.includes(id))}
 assert(all.every(i=>ids.includes(i.id)||stock.includes(i.id)||starter.includes(i.id)));
 assert(all.every(i=>asset(i.icon)));
 assert.equal(new Set(all.map(i=>i.icon)).size,all.length,'every item has distinct art');
 let entries=new Set();
 for(let v=0;v<18;v++){
  const gate=vaultEntrance(v);entries.add(gate);assert.equal(entryNumber(gate),v);
  const xy=gate.door||gate;Object.assign(S,{x:xy.x,y:xy.y});
  for(let lap=0;lap<2;lap++){
   enterDepth(v);
   for(let j=0;j<3;j++){
    assert.equal(chamber.depth,j);
    const elite=foes.find(f=>f.elite);
    assert(elite);assert(!obstacle(elite.x,elite.y,elite.rad));
    assert(!obstacle(S.x,S.y,13));
    const door=chamber.door;
    assert(!obstacle(door.x,door.y,13));
    assert(route({...S,rad:13},door,70).length,'no walkable route to stairs');
    const i=vaultLoot(v,j);
    assert.equal(originFor(i.id).v,v);
    useStairs();assert.equal(chamber.depth,j);
    hit(elite,100000,0,0,true);assert(chamber.won);
    assert(S.bag.includes(i.id));useStairs()
   }
   assert.equal(chamber,null);assert.equal(S.x,xy.x);assert.equal(S.y,xy.y)
  }
  assert.equal(S.clears[v],2);assert.equal(unclaimed(v),0)
 }
 assert.equal(entries.size,18);
 assert(elitePool.flat().every(i=>S.found.includes(i.id)))
});
simulation('Weather stays in its district, builds snow, holds, thaws, then leaves dry roofs',()=>{
 S.weather='Snow';S.weatherZone=4;S.weatherStart=0;S.seconds=0;
 snowfall(2);let d=S.snow[4];assert(d>0&&d<1);assert.equal(snowStep(1),0);
 S.seconds=34;snowfall(32);assert.equal(snowStep(4),16);
 S.seconds=53;snowfall(19);assert.equal(snowStep(4),16);assert(S.thaw[4]>0);
 S.seconds=70;snowfall(17);assert(snowStep(4)>0&&snowStep(4)<10);
 S.seconds=78.9;snowfall(8.9);assert.equal(snowStep(4),0);
 S.weather='Clear';S.snow[4]=1;assert.equal(snowStep(4),0);snowfall(1);assert.equal(S.snow[4],0);
 for(let t=0;t<460;t++){
  S.seconds=t;snowfall(1);
  for(let r=0;r<9;r++)if(climate(r,t).wx!=='Snow')assert.equal(snowStep(r),0)
 }
});
simulation('Weapon catalog fires, swings, spends ammunition and checks cover',()=>{
 const weapons=all.filter(i=>i.group==='Weapons');
 assert(weapons.length>=C.weapons.length+C.melee.length);
 for(const i of weapons){
  S.load=[i.id,'saber'];P=hero();bullets.length=0;
  if(i.gun){
   fire(i);assert.equal(S.ammo[i.id],i.magazine-1);assert(bullets.length>0);
   for(let b of bullets)assert([b.a,b.n,b.v,b.range].every(Number.isFinite),i.id);
   projectiles(1/60)
  }else{
   S.stamina=100;swing(i,true);assert(P.swing>0);assert(S.stamina<100)
  }
 }
 const fountain=props.find(o=>o.id==='n13');
 assert(!clearLine({x:fountain.x-100,y:fountain.y},{x:fountain.x+100,y:fountain.y}))
});
simulation('The Locksmith routes around the market furniture and can fight from all sides',()=>{
 for(const [x,y] of [[-400,140],[-395,16],[-733,98],[-890,105],[-440,330],[-585,432],[-280,121],[-719,-134],[-230,15],[-720,438],[-240,0],[-505,-148],[-394,-210]]){
  const b=bosses[13],f=spawn(b.x,b.y,4,'boss',b);
  Object.assign(S,safeAt(x,y));f.aggro=true;P.inv=100;
  for(let i=0;i<600;i++)think(f,1/60);
  assert(f.count>=3,'stuck aiming at '+x+','+y);
  assert(!obstacle(f.x,f.y,f.rad));
  Object.assign(S,{x:520,y:1000});
  f.returning=true;
  for(let i=0;i<740&&f.returning;i++){S.x=f.x+590;S.y=f.y;think(f,1/60)}
  assert(!f.returning,'failed to get home')
 }
});


simulation('Every vault side room has an unbroken passage in both directions with a usable switch or coffer',()=>{
 let rooms=0,slots=new Set();
 for(let v=0;v<18;v++)for(let d=0;d<3;d++){
  enterDepth(v,d);const u=chamber;
  assert.equal(u.wings.length,d===2?2:1);
  for(const room of u.wings){
   rooms++;slots.add(room.slot);
   const act=u.sites.find(o=>o.slot===room.slot);
   assert(act);assert(asset(act.id));
   assert(!obstacle(act.x,act.y,13));
   const y=u.y+room.port;
   const p={x:u.x+(u.w-79)*room.s,y};
   const x=p.x;
   const width=room.x0-u.w+159;
   assert.equal(obstacle(p.x,p.y,13),false);
   slide(p,room.s*width,0);
   assert(Math.abs(p.x-x-room.s*width)<.1);
   assert(route({...p,rad:13},act,70).length>0);
   slide(p,-room.s*width,0);
   assert(Math.abs(p.x-x)<.1);
   assert(obstacle(u.x+room.s*(u.w+37),y-room.width-1,13));
   assert(obstacle(u.x+room.s*(u.w+37),y+room.width+1,13));
   const keys=S.keys=2;
   useAnnex(act);assert(act.opened);useAnnex(act);
   assert.equal(S.keys,keys-Number(room.secret));
   if(!room.secret)assert(u.disarmed)
  }
  surface()
 }
 assert.equal(rooms,72);assert.equal(slots.size,rooms)
});


simulation('Each commander style has four separate action strips and every field role has two',()=>{
 const sheets=new Set();
 function checkActions(f,orders,count){
  const variants=new Set();
  for(const action of new Set(orders)){
   Object.assign(f,{cast:0,flash:0,rush:0,recovery:0,stun:0});
   telegraph(f,action);
   const sheet=attackStrip(f);
   assert(asset(sheet),sheet);sheets.add(sheet);variants.add(sheet);
   f.cast=f.wind*.56;
   assert.equal(drawingFrame(f),1,sheet+' windup');
   f.cast=0;execute(f);
   assert.equal(attackStrip(f),sheet);
   assert.equal(drawingFrame(f),2,sheet+' contact');
   f.flash=0;f.rush=0;
   assert.equal(attackStrip(f),sheet);
   assert.equal(drawingFrame(f),3,sheet+' recovery');
   f.recovery=0;
   assert.equal(drawingFrame(f),0)
  }
  assert.equal(variants.size,count,'missing distinct action in '+arts(f)+' '+[...variants].join(', '))
 }
 P.inv=100;
 for(const b of bosses){
  const actions=[...captainTactics[b.mode],bossCloser[b.mode]];
  if(b.mode===4||b.mode===5)actions.push('signal');
  checkActions(foes.find(f=>f.boss===b),actions,4)
 }
 for(const role of roles){
  const f=spawn(0,140,4,role);checkActions(f,patrolMoves[role],2)
 }
 assert.equal(sheets.size,15*4+9*2)
});
simulation('The bugler warns and fires the same three lines, even without allies',()=>{
 foes.length=0;
 const f=spawn(0,141,4,'officer');
 Object.assign(S,{x:20,y:230});
 telegraph(f,'rally');
 const warnings=angles(f);
 assert.equal(warnings.length,3);assert.equal(new Set(warnings).size,3);
 S.x=140;execute(f);
 assert.deepEqual(bullets.map(b=>b.a),warnings);
 assert(bullets.every(b=>b.enemy&&b.kind==='rally'))
});
simulation('Each road and railway crossing provides a clear deck, attached banks and a continuous channel',()=>{
 // The south train is on the viaduct at boot. Let all three trains
 // clear the decks before testing the full pedestrian corridor.
 assert(obstacle(trainX(1,0),2273,13));
 S.seconds=9.8;
 for(const col of [-1,0,1]){
  let last;
  for(let y=-WY;y<=WY;y+=2){
   const mid=river(col,y);
   if(last!=null)assert(abs(mid-last)<4,'channel step at '+col+' '+y);
   last=mid
  }
  for(const y of [-4000,-3000,-2000,-1000,0,1000,2000,3000,4000,-3727,-727,2273]){
   const x=river(col,y);
   for(let dy=0;dy<110;dy+=7){
    assert(abs(river(col,y+dy)-x)<3);
    assert(bankSpan(y+dy)>=155)
   }
   for(let u=-205;u<=205;u+=5)assert(!obstacle(x+u,y,13),'blocked span '+col+' '+y+' '+u)
  }
 }
});
