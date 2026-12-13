// Chromium touch emulation exercises the shipped game with DPR 2. No hardware
// performance claims are inferred from the optional CPU-throttled sample.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
const root=fileURLToPath(new URL('../../',import.meta.url));
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const server=createServer(async(req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname;
  const name=path.resolve(root,route==='/'?'index.html':'.'+route);
  if(!name.startsWith(root))return res.writeHead(403).end();
  try{
    const bytes=await readFile(name);
    res.writeHead(200,{'Content-Type':types[path.extname(name)]||'application/octet-stream'}).end(bytes);
  }catch{res.writeHead(404).end();}
});
const browser=await chromium.launch({headless:true,executablePath:process.env.BANNERLANDS_BROWSER});
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const page=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,isMobile:true,deviceScaleFactor:2,serviceWorkers:'block'});
  const session=await page.context().newCDPSession(page),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],i)=>({id:i+1,x,y}))});
  const tap=selector=>page.locator(selector).tap({timeout:7000});
  const action=name=>tap('[data-fort="'+name+'"]');
  const reachable=async selectors=>{
    for(const selector of selectors){
      const info=await page.locator(selector).evaluate(node=>{
        const r=node.getBoundingClientRect(),point=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        return {width:r.width,height:r.height,inside:r.left>=0&&r.top>=0&&r.right<=innerWidth+.1&&r.bottom<=innerHeight+.1,hit:node.contains(point)};
      });
      assert.ok(info.inside&&info.hit&&info.width>=44&&info.height>=44,selector+' '+JSON.stringify(info));
    }
  };
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>window.__bannerlands&&!document.querySelector('#startButton').disabled,null,{timeout:120000});
  await page.evaluate(()=>{
    const api=window.__bannerlands;
    for(const [key,value] of Object.entries({scaleSelect:'standard',enemySelect:'1',landscapeSelect:'open',fogSelect:'off',qualitySelect:'mobile'}))document.getElementById(key).value=value;
    const random=Math.random;
    try{Math.random=()=>.000004828;api.start();}finally{Math.random=random;}
    api.game.paused=true;api.game.teams[0].gold=5000;api.home();
  });
  await page.touchscreen.tap(180,372);
  await page.locator('#fieldWheel button').first().waitFor();
  assert.ok(await page.locator('#fortPanel').isHidden());
  await tap('[data-choice=works]');
  await page.locator('#fortPanel').waitFor();
  const thumbnails=await page.evaluate(()=>{
    const canvas=document.querySelector('#fortArt'),select=document.querySelector('#fortKind');
    const original=select.value,icons=new Set();
    for(const option of select.options){
      select.value=option.value;select.dispatchEvent(new Event('change'));
      const rgba=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      if(rgba.some((a,i)=>i%4===3&&a>96))icons.add(canvas.toDataURL());
    }
    select.value=original;select.dispatchEvent(new Event('change'));
    return icons.size;
  });
  assert.equal(thumbnails,18,'Each fortification has its own visible thumbnail');
  await reachable(['[data-fort=fold]','[data-fort=perimeter]']);
  await action('perimeter');
  await reachable(['[data-fort=cancel]','[data-fort=confirm]']);
  await action('confirm');
  await page.evaluate(()=>{
    const g=window.__bannerlands.game;
    g.paused=false;for(let i=0;i<420;i++)g.update(1/30);g.paused=true;
  });
  await action('defense');await action('man');await action('close');
  assert.ok(await page.evaluate(()=>{
    const g=window.__bannerlands.game;
    return g.units.some(u=>u.team===0&&u.order?.postId)&&g.buildings.some(b=>b.fort&&b.type==='gatehouse'&&!b.open);
  }));
  await action('fold');
  await page.evaluate(()=>{
    const api=window.__bannerlands,g=api.game,k=g.buildings.find(b=>b.team===1&&b.type==='keep');
    const side=k.x<g.W/2?1:-1;
    g.addUnit(0,'trebuchet',k.x+side*7,k.y);
    g.addUnit(0,'siege',k.x+side*8,k.y);
    g.hash.rebuild(g.units);api.selectArmy();
  });
  await page.locator('#siegeMenuButton').waitFor();
  await tap('#companyToggle');await tap('#companyCreate');
  await page.locator('#companyForm [name=name]').fill('Watch of the Southern Coast');
  await tap('#companyForm [type=submit]');await page.locator('.companyCard').first().waitFor();
  await tap('#companyClose');
  console.log('PASS Touch construction, wall guards, gate closure and company creation');
  const orders=['lay','bombard','assault','blockade','withdraw'].map(k=>'[data-operation="'+k+'"]');
  for(const [width,height,inset] of [[360,800,0],[740,350,32],[568,320,0],[667,375,32],[320,740,0]]){
    await session.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:inset,right:inset,bottom:inset?8:0,top:0}});
    await page.setViewportSize({width,height});
    await page.waitForFunction(([w,h])=>window.__bannerlands.view.w===w&&window.__bannerlands.view.h===h,[width,height]);
    await reachable(['#trebuchetSetupButton','#companyToggle','#quickHoldButton','#quickAdvanceButton','#quickRetreatButton','#mobileAttack','#mobileOptions','#quickFormButton','#siegeMenuButton']);
    const trigger=await page.locator('#siegeMenuButton').boundingBox();
    await tap('#siegeMenuButton');
    await reachable(['#siegeOrders header button','#siegeMenuButton','#companyToggle',...orders]);
    // A second tap at exactly the same position must close the tray without issuing anything.
    await page.touchscreen.tap(trigger.x+trigger.width/2,trigger.y+trigger.height/2);
    assert.ok(await page.locator('#siegeOrders').isHidden());
    assert.equal(await page.evaluate(()=>window.__bannerlands.game.units.some(u=>u.order?.siegeAction)),false);
    await tap('#siegeMenuButton');await tap('#mobileOptions');
    assert.ok(await page.locator('#siegeOrders').isHidden());
    await tap('#mobileOptions');
    console.log('PASS Siege targets, repeat taps and popup switching at '+width+'×'+height);
  }
  assert.equal(await page.evaluate(()=>window.__bannerlands.view.dpr),1.25,'Mobile caps battlefield pixels without shrinking controls');
  const before=await page.evaluate(()=>window.__bannerlands.view.zoom);
  await touch('touchStart',[[92,310],[228,310]]);
  await touch('touchMove',[[72,310],[248,310]]);
  await touch('touchEnd',[]);
  assert.ok(await page.evaluate(()=>window.__bannerlands.view.zoom)>before);
  await tap('#siegeMenuButton');await tap('[data-operation=blockade]');
  assert.ok(await page.evaluate(()=>window.__bannerlands.game.units.some(u=>u.order?.siegeAction==='blockade')));
  await tap('#siegeOrders header button');
  console.log('PASS Multitouch zoom and deliberate siege order');
  if(process.env.BANNERLANDS_MOBILE_CPU){
    const rate=Number(process.env.BANNERLANDS_MOBILE_CPU);
    await session.send('Emulation.setCPUThrottlingRate',{rate});
    const metrics=await page.evaluate(async adaptive=>{
      const api=window.__bannerlands,intervals=[];api.game.paused=false;
      if(adaptive){
        api.ui.quality='auto';
        const begin=performance.now();
        while(performance.now()-begin<3500)await new Promise(requestAnimationFrame);
      }
      let previous=0;
      for(let i=0;i<71;i++){
        const t=await new Promise(requestAnimationFrame);
        if(i>10)intervals.push(t-previous);previous=t;
      }
      api.game.paused=true;
      intervals.sort((a,b)=>a-b);
      return {troops:api.game.units.length,medianMs:intervals[29],p95Ms:intervals[56],dpr:devicePixelRatio,renderRatio:api.view.dpr,
        preset:api.ui.quality,level:api.ui.qualityLevel};
    },process.env.BANNERLANDS_MOBILE_AUTO==='1');
    console.log('Emulated CPU sample',rate,metrics);
  }
  assert.deepEqual(errors,[]);
}finally{
  await browser.close();
  server.closeAllConnections();server.close();
}
