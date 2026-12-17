'use strict';
// Run against either the repository entry or the self-contained HTML build.
// Use the real input handlers and renderer. The test drives its own frame
// clock so the outcome never depends on wall-clock scheduling or the GPU.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const file=process.argv[2]?path.resolve(process.argv[2]):path.resolve(__dirname,'../crossing.html');
const target=pathToFileURL(file).href;
const failures=[];
async function boot(browser,touch=false){
 const context=await browser.newContext({hasTouch:touch,viewport:touch?{width:844,height:390}:{width:1280,height:720}});
 await context.setOffline(true);
 const page=await context.newPage();
 page.on('pageerror',e=>failures.push(e.stack));
 page.on('requestfailed',r=>{// Pausing an HTML audio element can cancel a pending byte-range request.
 if(r.resourceType()==='media'&&r.failure()?.errorText==='net::ERR_ABORTED')return;
 if(!r.url().startsWith('data:'))failures.push([r.url().slice(0,180),r.failure()?.errorText])});
 await page.addInitScript(()=>{
  window.requestAnimationFrame=fn=>{window.frameCallback=fn;return 1};
  window.pads=[];
  Object.defineProperty(navigator,'getGamepads',{value:()=>window.pads});
  window.advanceTestTime=(n=1)=>{for(let i=0;i<n&&!menu;i++)simulate(1/60);camera(n/60);render(S.seconds);updateHUD(S.seconds)};
 });
 await page.goto(target);
 await page.waitForFunction(()=>window.ready,null,{polling:100,timeout:90000});
 return page
}
async function desktop(page){
 const run=(fn,arg)=>page.evaluate(fn,arg);
 const check=async(fn,message)=>assert.ok(await run(fn),message);
 const click=async id=>page.locator('#panel [data-do="'+id+'"]:not([disabled])').first().dispatchEvent('click');
 await check(()=>!menu&&Object.keys(art).length>380&&Object.values(art).every(i=>i instanceof HTMLCanvasElement?i.width>0:i.complete&&i.naturalWidth>0),'decoded game art');
 const at=await run(()=>S.x);
 await page.keyboard.down('d');
 await run(()=>advanceTestTime(8));
 await page.keyboard.up('d');
 assert.ok((await run(()=>S.x))>at+8);
 await page.keyboard.down('k');
 await run(()=>advanceTestTime(26));await page.keyboard.up('k');await run(()=>advanceTestTime(2));
 await check(()=>P.swing>0&&S.stamina<100,'melee release');
 await page.waitForFunction(()=>music?.exploration.readyState>=2&&!music.exploration.error,null,{polling:80,timeout:15000});
 await run(()=>{advanceTestTime(50);S.muted=true;pauseScore()});
 await page.keyboard.press('Tab');await run(()=>advanceTestTime(9));
 await page.keyboard.down('k');await run(()=>advanceTestTime(2));await page.keyboard.up('k');
 await check(()=>S.active===1&&S.ammo[weapon().id]<weapon().magazine,'carbine fire');
 await page.keyboard.press('r');await page.keyboard.press('Space');
 await check(()=>P.reload>0&&P.dash>0&&P.inv>0,'dodge during reload');
 await run(()=>advanceTestTime(160));
 await check(()=>!P.reload&&S.ammo[weapon().id]===weapon().magazine,'reload finish');
 await page.keyboard.press('i');
 await page.locator('#gearQuery').fill('carbine');
 await check(()=>menu==='bag'&&focusItem==='woodland_carbine'&&panel.querySelectorAll('.grid .pick').length===1,'inventory search');
 await click('equip:0');
 await check(()=>S.active===0&&S.load.join(',')==='woodland_carbine,saber','move an equipped weapon');
 await click('favorite');
 await check(()=>S.fav.includes(weapon().id)&&panel.querySelector('[data-do="salvage"]').disabled,'protected weapon');
 await page.locator('#gearQuery').fill('Field pistol');
 await click('salvage');
 await check(()=>S.bag.includes('field_pistol')&&confirmId==='field_pistol','first salvage click must only ask');
 await click('salvage');
 await check(()=>!S.bag.includes('field_pistol')&&S.scrap>18&&parseSave(localStorage.getItem(key)),'second salvage click');
 await click('category:Collection');
 await check(()=>panel.querySelectorAll('.grid .pick').length===all.length,'full collection');
 await page.locator('#gearQuery').fill('grappling');
 await check(()=>panel.querySelector('.detail').textContent.includes('The Marshal'),'boss source points to the right target');
 await click('close');
 await run(()=>{travel(forgeNearby().door||forgeNearby());interact()});
 await check(()=>menu==='forge','workbench');
 await click('upgrade');
 await check(()=>level(weapon().id)===2&&parseSave(localStorage.getItem(key)).rank[weapon().id]===2,'persist upgrade');
 await click('station:Trophies');
 await check(()=>!panel.innerText.includes('undefined')&&panel.innerText.includes('The Marshal'),'trophies');
 await click('close');
 await page.keyboard.press('m');await click('minnowPin');
 await check(()=>!menu&&S.mark.name==='Copper Minnow'&&dist(S.mark,minnowHouse.door)<1,'tavern tracking');
 await run(()=>{
  const pad={axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
  window.pads=[pad];
  window.pressPad=n=>{pad.buttons[n].pressed=true;gamepad();pad.buttons[n].pressed=false;gamepad()};
  pressPad(12)
 });
 await check(()=>menu==='bag','controller inventory');await run(()=>pressPad(1));
 await check(()=>!menu,'controller close');
 await run(()=>{pressPad(3);advanceTestTime(12);pressPad(1)});
 await check(()=>S.active===1&&P.dash,'controller swap and roll');
 await run(()=>{window.pads=[];gamepad();startState({...fresh(),muted:true,guide:false})});
 console.log('PASS · keyboard and simulated controller, equipment, crafting, protected salvage and tracking')
}


async function taproom(page){
 const run=fn=>page.evaluate(fn);
 assert.equal(await run(()=>{Math.random=seed(271);travel(minnowHouse.door);interact();return menu}),'minnow');
 for(let i=3;i<=6;i++){
  const scene=await page.evaluate(i=>{
   toSeat(i);visit.goal.enter=true;
   for(let step=0;step<475&&visit.scene==='room';step++)innStep(1/60);
   return visit.scene
  },i);
  if(i===6){
   assert.equal(scene,'darts');
   assert.equal(await run(()=>{for(let j=0;j<3;j++){holdDart();innStep(.799);releaseDart()}return visit.game.throws.length}),3)
  }else{
   assert.equal(scene,'lobby');
   const saved=await run(()=>{
    const before=S.coins;innAction('deal');
    const hand=readHand(S.minnow),r=restore();
    return before-r.coins===5*hand.unit&&r.coins===S.coins&&JSON.stringify(hand)===JSON.stringify(readHand(r.minnow));
   });
   assert.ok(saved,'one stake reserve and reproducible draw');
   if(i===3){
    const before=await run(()=>[S.coins,S.minnow.hand]);
    await page.reload();await page.waitForFunction(()=>window.ready,null,{polling:100,timeout:90000});
    const after=await run(()=>{interact();sit(3);innAction('deal');return [S.coins,S.minnow.hand]});
    assert.deepEqual(after,before,'resume after a real page reload without charging twice')
   }
   const ended=await run(()=>{
    let h=readHand(S.minnow);
    for(let k=0;k<24&&h.phase!=='done';k++){
     if(h.seats[h.turn].id===2)innStep(1);
     else drawMove(tableRules.legal(h).find(m=>['check','call','draw'].includes(m)));
     h=readHand(S.minnow)
    }
    return h.phase==='done'&&S.coins===restore().coins&&S.coins>=0
   });
   assert.ok(ended,'settled draw '+i)
  }
  await run(()=>innAction('stand'))
 }
 await run(()=>innAction('close'));
 assert.ok(await run(()=>!menu&&validBook(S.minnow)&&!validBook({...S.minnow,hand:{table:8,seed:0,moves:[]}})));
 console.log('PASS · Copper Minnow walk, three stakes, reload and settlement, darts and exit')
}
async function world(page){
 const run=fn=>page.evaluate(fn);
 assert.deepEqual(await run(()=>{
  startState({...fresh(),muted:true,guide:false});
  const broken=[];
  for(let o of sites)if(o.door){Object.assign(S,o.door);if(sitesNear()!==o)broken.push(o.title)}
  return broken
 }),[]);
 assert.ok(await run(()=>{
  Math.random=seed(615);travel(camps[4]);interact();
  if(menu!=='camp')return false;
  menuAct('join:0');menuAct('defend');swap(1);
  const waves=new Set();
  for(let k=0;k<4000&&defense&&!menu;k++){
   const dx=-236-S.x,dy=915-S.y,d=max(8,hypot(dx,dy));
   stick={x:dx/d,y:dy/d};held=true;waves.add(defense.wave);simulate(1/60)
  }
  held=false;
  return waves.has(3)&&S.camps.includes(4)&&S.ally===0&&partner&&S.hp>0
 }),'defend Orchard Camp with Saffron');
 assert.ok(await run(()=>{
  const gate=vaultEntrance(8),p=gate.door||gate;
  travel(p);interact();
  if(menu!=='vault')return false;
  menuAct('delve');
  if(!chamber)return false;
  advanceTestTime(1);save();
  const below=restore();
  const side=chamber.sites.find(o=>o.action==='switch'||o.action==='sideLoot');
  Object.assign(S,{x:side.x,y:side.y});interact();camera(0,true);render(S.seconds);
  surface();
  return side.opened&&!chamber&&dist(S,p)<2&&dist(below,p)<2
 }),'dungeon, side room and surface checkpoint');
 assert.deepEqual(await run(()=>{
  startState({...fresh(),muted:true,guide:false});
  const counts=[0,0];
  for(const i of all){
   if(!i.gun&&!i.blade&&i.slot!=='gadget')continue;
   P=hero();bullets.length=bursts.length=trails.length=0;
   if(i.slot==='gadget'){
    S.kit.gadget=i.id;
    const dummy=spawn(S.x+91,S.y,4,'shield');skill();if(!P.skill)throw Error('inactive '+i.id);
    foes.splice(foes.indexOf(dummy),1);counts[1]++
   }else{
    S.load=[i.id,i.id==='saber'?'spade':'saber'];
    if(i.gun){fire(i);projectiles(1/60)}
    else{S.stamina=100;swing(i,true)}
    counts[0]++
   }
   render(S.seconds);updateHUD(S.seconds)
  }
  return counts
 }),[97,10]);
 console.log('PASS · all doors, camp defense, dungeon entry, side room, all 97 weapons and 10 gadgets')
}


async function mobile(page){
 await page.evaluate(()=>{S.muted=true;S.guide=false;advanceTestTime()});
 const tap=async sel=>{
  const b=await page.locator(sel).first().boundingBox();
  assert.ok(b&&b.width>10&&b.height>10&&b.x>=-1&&b.y>=-1&&b.x+b.width<=845&&b.y+b.height<=391,sel+' on screen '+JSON.stringify(b));
  await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
 };
 await tap('#stick');await tap('#blade');
 assert.ok(await page.evaluate(()=>{advanceTestTime(2);return P.swing>0}),'touch attack');
 await tap('#dodge');
 assert.ok(await page.evaluate(()=>P.dash>0),'touch dodge');
 await tap('.portrait');
 assert.equal(await page.evaluate(()=>menu),'bag');
 await tap('.close');
 await page.evaluate(()=>{travel(minnowHouse.door);advanceTestTime()});
 await tap('#interact');
 assert.equal(await page.evaluate(()=>menu),'minnow');
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
 console.log('PASS · landscape touch controls and tavern entrance')
}
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
 try{
  const page=await boot(browser);
  await desktop(page);await taproom(page);await world(page);await duel(page);
  await page.context().close();
  const phone=await boot(browser,true);await mobile(phone);
  await phone.context().close();
  assert.deepEqual(failures,[]);
  console.log('PASS · '+path.basename(file)+' fully offline')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);console.error(failures.slice(0,4));process.exitCode=1});


// This is a repeatable movement-and-input script, using the actual weapon
// timings, pathing, collisions, stamina and health of a new character.
async function duel(page){
 const outcomes=await page.evaluate(()=>{
  function pilot(f,plan,tick){
 held=true;
 if(!plan)return;
 if(S.hp<life()-64&&!P.healing)heal();
 if(!f||!f.hp)return;
 const d=dist(S,f),a=angle(S,f);
 let side=tick%477<240?1:-1;
 const resolve=(x,y)=>clearLine(S,{x:S.x+158*x,y:S.y+158*y},14,false);
 let v=a+side*(d>340?.8:d>230?1.42:d<157?2.26:1.68);
 let hx=S.x-f.hx,hy=S.y-f.hy;
 if(hypot(hx,hy)>347)v=atan2(-hy,-hx)+side*.47;
 if(!resolve(cos(v),sin(v)))for(const offset of [1.35,-1.35,2.33,-2.33,3.1]){
    if(resolve(cos(v+offset),sin(v+offset))){v+=offset;break}
 }
 stick={x:cos(v),y:sin(v)};
 if(plan===1)return;
 let danger=f.cast>0&&f.cast<.14||f.rush&&d<190||hazards.some(h=>h.t<.138&&dist(h,S)<h.r+10)||bullets.some(b=>b.enemy&&dist(b,S)<71);
 if(danger&&P.inv<.05){
  if(P.roll<=0&&S.stamina>=22){
   const bearing=f.aim+side*PI/2;
   if(resolve(cos(bearing),sin(bearing)))dash(cos(bearing),sin(bearing));else dash(stick.x,stick.y)
  }else if(!P.skill)skill();
 }
}
  return [0,2].map(plan=>{
   Math.random=seed(145+plan);
   startState({...fresh(),guide:false,muted:true,active:1,x:922,y:0});
   let f=foes.find(o=>o.boss?.id===4),evades=0,phases=new Set();
   mouse=null;
   for(let tick=0;tick<3400&&!menu;tick++){
    if(!(tick%3))pilot(f,plan,tick);
    const counter=P.counter;
    simulate(1/60);
    if(!counter&&P.counter)evades++;
    phases.add(f.phase)
   }
   return [menu,S.dead.includes(4),S.bag.includes('hook'),phases.size,evades]
  })
 });
 assert.equal(outcomes[0][0],'down');
 assert.deepEqual(outcomes[1].slice(0,4),['prize',true,true,3]);
 assert.ok(outcomes[1][4]>=3,'fewer than three timed dodges');
 console.log('PASS · rank-one carbine, lethal stationary run and three-phase victory with '+outcomes[1][4]+' timed dodges')
}
