// Test the shipped client with a seeded enemy stronghold and real campaign
// actions. BANNERLANDS_SHOTS enables optional JPEG captures for release notes.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
const root=fileURLToPath(new URL('../../',import.meta.url)),shots=process.env.BANNERLANDS_SHOTS;
const browser=await chromium.launch({headless:true,executablePath:process.env.BANNERLANDS_BROWSER});
const errors=[];
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:1280,height:780},serviceWorkers:'block'});
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message);});
 await page.route('http://localhost/**',r=>{
   const url=new URL(r.request().url()),file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   return file.startsWith(root)&&fs.existsSync(file)?r.fulfill({path:file}):r.fulfill({status:404,body:''});
 });
 await page.goto('http://localhost/');
 await page.waitForFunction(()=>window.__bannerlands&&!document.querySelector('#startButton').disabled,null,{timeout:60000});
 const shot=async name=>{
   await page.waitForTimeout(420);
   if(shots)await page.screenshot({path:path.resolve(shots,name+'.jpg'),quality:90});
 };
 const fixture=await page.evaluate(()=>{
   const api=window.__bannerlands;
   for(const [id,value] of Object.entries({scaleSelect:'standard',landscapeSelect:'open',enemySelect:'1',fogSelect:'off',lightSelect:'morning',weatherSelect:'clear'}))document.getElementById(id).value=value;
   // Pin the map seed while the normal menu initializes a campaign.
   const random=Math.random;
   try{Math.random=()=>.000004828;api.start();}finally{Math.random=random;}
   const g=api.game;
   g.humanTeams.add(1);
   g.teams[0].gold=g.teams[1].gold=5000;
   const k=g.buildings.find(b=>b.team===1&&b.type==='keep');
   const dir=k.x<g.W/2?1:-1;
   const focus={x:k.x+dir*2,y:k.y};
   Object.assign(api.view,{x:(focus.x-focus.y)*28,y:(focus.x+focus.y)*14-25,zoom:1.8});
   g.paused=true;
   return {id:k.id,dir};
 });
 await page.waitForTimeout(2900);
 await shot('Outpost');
 const staged=await page.evaluate(({id,dir})=>{
   const api=window.__bannerlands,g=api.game,k=g.byId.get(id);
   const good=r=>{if(!r?.ok)throw new Error(r?.message||'Order rejected');};
   const fort=(action,extras={})=>good(g.fortify({keepId:id,action,...extras},1));
   const tick=n=>{g.paused=false;for(let j=0;j<n;j++)g.update(1/30);g.paused=true;};
   for(let i=0;i<4&&k.stage<4;i++)fort('invest');
   fort('perimeter',{kind:'stone_wall'});
   tick(600);fort('close');fort('man');
   const gate=g.buildings.find(b=>b.fort===k.id&&b.type.endsWith('gatehouse')&&(b.x-k.x)*dir>2);
   const army=g.group(0);
   for(const [i,u]of army.entries()){
     u.x=k.x+dir*(6.7+Math.floor(i/12)*.63);u.y=k.y+(i%12-5.5)*.68;
     g.idle([u.id]);u.facingX=-dir;u.facingY=0;
   }
   const crew=['ram','siege_tower','ladders','engineers','supply_wagon','siege_escort','mantlet','siege','trebuchet'];
   for(const [i,type]of crew.entries()){
     const u=g.addUnit(0,type,k.x+dir*(6+(i%2)*1.4),k.y+(i-4)*1.12);g.idle([u.id]);u.facingX=-dir;u.facingY=0;
   }
   g.hash.rebuild(g.units);
   const ids=g.group(0).map(u=>u.id);
   good(g.bannerCommand(ids,'create',{name:'The King’s Road',symbol:1,color:1}));
   tick(24);
   api.selectArmy();
   return {stage:k.stage,gate:gate.id,guards:g.units.filter(u=>u.onWall).length};
 },fixture);
 assert.equal(staged.stage,4);
 await shot('Capital');
 const tap=selector=>page.locator(selector).tap({timeout:4000});
 await tap('#siegeMenuButton');
 await page.getByLabel('Siege objective').selectOption(String(staged.gate));
 await tap('[data-operation="lay"]');
 assert.ok(await page.evaluate(()=>window.__bannerlands.game.buildings.some(b=>b.type==='siege_camp')));
 await tap('[data-operation="blockade"]');
 await tap('[data-operation="bombard"]');
 const cut=await page.evaluate(()=>{
   const g=window.__bannerlands.game;
   g.paused=false;for(let i=0;i<23;i++)g.update(1/30);g.paused=true;
   return g.buildings.find(b=>b.type==='keep'&&b.team===1).blockaded;
 });
 assert.equal(cut,true);
 await tap('#siegeOrders header button');
 await page.setViewportSize({width:390,height:844});
 await page.waitForTimeout(700);
 await page.evaluate(({id,dir})=>{
   const api=window.__bannerlands,k=api.game.byId.get(id);
   Object.assign(api.view,{x:(k.x+dir*2-k.y)*28,y:(k.x+dir*2+k.y)*14-20,zoom:1.03});
 },fixture);
 await tap('#siegeMenuButton');
 await shot('Mobile-siege');
 for(const selector of ['#siegeOrders','#siegeMenuButton','[data-operation="assault"]']){
   const rect=await page.locator(selector).boundingBox();
   assert.ok(rect&&rect.x>=-1&&rect.y>=-1&&rect.x+rect.width<=391&&rect.y+rect.height<=845,selector+JSON.stringify(rect));
 }
 await tap('[data-operation="assault"]');
 assert.ok(await page.evaluate(()=>window.__bannerlands.game.units.some(u=>u.order?.siegeAction==='assault')));
 await tap('#siegeOrders header button');
 await page.setViewportSize({width:1280,height:780});
 const breached=await page.evaluate(({gate})=>{
   const api=window.__bannerlands,g=api.game,b=g.byId.get(gate);
   Object.assign(api.view,{x:(b.x-b.y)*28,y:(b.x+b.y)*14-32,zoom:2.08});
   g.paused=false;let ticks=0;
   while(b.hp>0&&ticks++<600)g.update(1/30);
   for(let i=0;i<8;i++)g.update(1/30);
   g.paused=true;
   return b.hp<=0;
 },staged);
 await shot('Breach');
 assert.ok(breached,'Assault opens the selected gate');
 const second=await page.evaluate(({id,dir})=>{
   const g=window.__bannerlands.game,k=g.byId.get(id);
   const keep=g.addBuilding(1,'keep',k.x+dir*12,k.y);
   return keep.id;
 },fixture);
 await tap('#siegeMenuButton');
 await page.getByLabel('Enemy settlement').selectOption(String(second));
 await tap('[data-operation="blockade"]');
 assert.ok(await page.evaluate(id=>window.__bannerlands.game.units.some(u=>u.order?.siegeKeep===id),second));
 assert.deepEqual(errors,[]);
 console.log('PASS Outpost to capital, crew muster, desktop blockade, bombardment, mobile assault and a real gate breach.');
}finally{await browser.close();}
