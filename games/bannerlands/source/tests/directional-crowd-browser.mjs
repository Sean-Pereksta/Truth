import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

// Run against two checkouts with --root to compare their actual browser code,
// artwork, and simulation with an identical placement and update schedule.
const args=process.argv.slice(2);
function option(name,fallback){
  const i=args.indexOf('--'+name);
  return i<0?fallback:args[i+1];
}
const root=path.resolve(option('root',fileURLToPath(new URL('../..',import.meta.url))));
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?
  path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
const config={army:Number(option('units',2500)),warmup:Number(option('warmup',30)),
  samples:Number(option('frames',100)),zoom:Number(option('zoom',.82)),dragon:args.includes('--dragon'),
  focusDragon:args.includes('--focus-dragon'),verifyRanks:args.includes('--verify-ranks')};
assert.ok(Number.isInteger(config.army)&&config.army>0&&config.samples>0&&config.warmup>=0&&config.zoom>0);
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript',
  '.css':'text/css','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml'};
const browser=await chromium.launch({headless:true,executablePath:process.env.BANNERLANDS_BROWSER,
  args:['--disable-background-timer-throttling','--disable-renderer-backgrounding']});
try{
  const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1280,height:800},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Drive a single real animation loop in the benchmark, independent of the menu.
  await page.addInitScript(()=>{window.benchRaf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=()=>0;});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=='bannerlands.test')return route.abort();
    if(url.pathname==='/Truth/hub/play-signal.mjs')return route.fulfill({body:'',contentType:'application/javascript'});
    const file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({body:await fs.readFile(file),contentType:mime[path.extname(file)]||'application/octet-stream'});}
    catch{await route.fulfill({status:404,body:''});}
  });
  await page.goto('https://bannerlands.test/index.html',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__bannerlands&&document.querySelector('#startButton')?.disabled===false,null,{timeout:120000,polling:100});
  const result=await page.evaluate(async({army,warmup,samples,zoom,dragon,focusDragon,verifyRanks})=>{
    const {Game}=await import('./core.js'),r=window.__bannerlands.renderer;
    const g=new Game({scale:'continent',landscape:'riverlands',enemies:15,seed:44277,difficulty:'warlord',fogOfWar:false});
    for(const u of g.units)g.byId.delete(u.id);
    g.units=[];
    // Keep both armies engaged for the sample; disable AI order replacement,
    // training, and victory. Combat, navigation and crowd separation run normally.
    for(const t of g.teams){t.count=0;t.cap=10000;t.alliance=t.id%2;t.aiClock=1e9;t.powerReadyAt=1e9;}
    for(const b of g.buildings){b.spawnTimer=-1e9;b.cooldown=1e9;}
    g.checkVictory=()=>{};g.objectives=[];g.castles=[];g.time=10;
    const cx=g.W/2,cy=g.H/2,slots=[],dragonTeam=g.teams.find(t=>t.sigil==='dragon').id;
    for(let y=cy-28;y<cy+28;y+=.55)for(let x=cx-27;x<cx+27;x+=.55)
      if(g.navigation.isClearPoint(x,y,.25))slots.push({x,y});
    if(army>slots.length)throw Error('Too many units for the fixed battle area');
    const types=['infantry','archer','cavalry','infantry','archer','siege','infantry','cavalry','archer','infantry'];
    for(let i=0;i<army;i++){
      const team=i%16,p=slots[Math.floor(i*slots.length/army)];
      const type=dragon&&i===dragonTeam?'dragon':i%7===0?g.houseContent(team).unit:types[i%types.length];
      // Keep the same soldier at the camera center in both A/B runs. The
      // default spawn for the dragon house is far off screen at close zoom.
      const focus=focusDragon&&i===dragonTeam;
      const u=g.addUnit(team,type,focus?cx:p.x,focus?cy:p.y);u.cooldown=(i%19)*.07;u.seek=(i%7)*.02;
      u.order={x:cx,y:cy,mode:'attack',formation:'line',groupX:cx,groupY:cy};
    }
    g.hash.rebuild(g.units);g.vision.update(true);
    g.captureUnitPresentation=true;
    await r.loadDirectionalSheets(g);r.resize(1280,800,1);
    const camera={x:(cx-cy)*28,y:(cx+cy)*14,w:1280,h:800,zoom,dpr:1};
    const ui={selected:new Set(),selectedBuildings:new Set(),quality:'auto',lowDetail:false,showGrid:false,hover:null};
    let dragonFrames=0;
    const draw=r.drawDirectional;
    if(focusDragon)r.drawDirectional=function(c,u,...args){
      const drawn=draw.call(this,c,u,...args);
      if(drawn&&u.type==='dragon')dragonFrames++;
      return drawn;
    };
    const intervals=[],renders=[],updates=[];let previous=null,smoothed=16.7,reducedFrames=0,dragonAttacks=0;
    const attack=g.attack;g.attack=function(u,...args){const res=attack.call(this,u,...args);if(u.type==='dragon'&&u.attackVisual?.at===g.time)dragonAttacks++;return res;};
    for(let i=-warmup;i<samples;i++){
      const now=await new Promise(resolve=>window.benchRaf(resolve));
      if(previous!==null){const elapsed=now-previous;smoothed=.95*smoothed+.05*Math.min(100,elapsed);if(i>=0)intervals.push(elapsed);}
      previous=now;
      if(focusDragon){ui.quality='mobile';ui.qualityLevel=1;}
      ui.lowDetail=!focusDragon&&1000/smoothed<46;if(i>=0&&ui.lowDetail)reducedFrames++;
      if(i%2===0){const at=performance.now();g.update(1/30);if(i>=0)updates.push(performance.now()-at);}
      // Sample both 60 Hz presentation frames around each 30 Hz simulation tick.
      const at=performance.now();
      ui.localPoseMix=i%2===0?0:.5;
      r.draw(g,camera,ui);
      if(i>=0)renders.push(performance.now()-at);
    }
    function stats(values){
      const sorted=values.slice().sort((a,b)=>a-b),pct=n=>Math.round(100*sorted[Math.floor(n*sorted.length)])/100;
      return {samples:sorted.length,p50:pct(.50),p95:pct(.95)};
    }
    const living=g.units.filter(u=>u.hp>0),visible=living.filter(u=>
      Math.abs((u.x-u.y)*28-camera.x)<640/zoom&&Math.abs((u.x+u.y)*14-camera.y)<400/zoom).length;
    // The page shell stays on the menu during the benchmark. Read the
    // field itself, outside the timed loop. Compare the same frozen scene
    // with both atlas paths, without letting the simulation or downloads run.
    let comparison;
    if(verifyRanks){
      const prepare=r.prepareRanks,canvas=r.canvas;
      // Render the uniforms into an independent layer as well. The full
      // scene can include time-driven smoke, weather and hit reactions.
      const read=ctx=>ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const layer=()=>{
        const image=document.createElement('canvas');
        image.width=canvas.width;image.height=canvas.height;
        return image.getContext('2d',{willReadFrequently:true});
      };
      ui.lowDetail=true;ui.qualityLevel=0;
      let prepared=0;
      r.prepareRanks=function(...args){
        prepare.apply(this,args);
        prepared=args[0].filter(it=>it.sample?.sprite).length;
      };
      r.draw(g,camera,ui);
      const paint=r.levies.paint;
      let calls=[],units=layer();
      r.levies.paint=function(c,sprite,p,dx=0,dy=0){
        const {f,scale}=sprite;
        const t=c.getTransform();
        calls.push([f.sheet.kit,f.key,f.ax,f.ay,f.sw,f.sh,scale,p.x,p.y,dx,dy,t.a,t.b,t.c,t.d,t.e,t.f,c.globalAlpha]);
        units.setTransform(t);units.globalAlpha=c.globalAlpha;
        units.imageSmoothingEnabled=c.imageSmoothingEnabled;
        paint.call(this,units,sprite,p,dx,dy);
        return paint.call(this,c,sprite,p,dx,dy);
      };
      r.draw(g,camera,ui);
      const first=read(units),packed=calls;calls=[];units=layer();
      r.prepareRanks=()=>{};
      r.draw(g,camera,ui);
      const second=read(units);
      r.prepareRanks=prepare;r.levies.paint=paint;
      const identical=JSON.stringify(packed)===JSON.stringify(calls);
      let changed=0,maxDelta=0;
      for(let i=0;i<first.length;i+=4){
        const delta=Math.max(Math.abs(first[i]-second[i]),Math.abs(first[i+1]-second[i+1]),
          Math.abs(first[i+2]-second[i+2]),Math.abs(first[i+3]-second[i+3]));
        if(delta>0)changed++;
        maxDelta=Math.max(maxDelta,delta);
      }
      // Also compare the new decode path against Image -> ImageBitmap,
      // with the same resampling as the original compact turn sheet.
      const decoded=[];
      for(const [name,sheet] of [['levy',r.levies.request('knight0')],
        ['turn',r.turnArt.request('blade0',true)],['impact',{src:'assets/world/impacts.webp',img:r.impactAtlas}]]){
        await sheet.ready;
        if(!(sheet.img instanceof ImageBitmap))throw Error('Missing decoded '+name+' bitmap');
        const source=new Image();source.src=sheet.src;
        await source.decode();
        const {width,height}=sheet.img;
        const bitmap=await createImageBitmap(source,sheet.compact?
          {resizeWidth:width,resizeHeight:height,resizeQuality:'low'}:{});
        if(bitmap.width!==width||bitmap.height!==height)throw Error(name+' bitmap dimensions');
        // Compare every pixel in bounded strips, including transparent edges.
        const strip=document.createElement('canvas');strip.width=width;strip.height=128;
        const c=strip.getContext('2d',{willReadFrequently:true});
        function pixels(image,y,h){
          c.clearRect(0,0,width,h);c.drawImage(image,0,y,width,h,0,0,width,h);
          return new Uint32Array(c.getImageData(0,0,width,h).data.buffer);
        }
        let different=0;
        for(let y=0;y<height;y+=128){
          const h=Math.min(128,height-y),a=pixels(sheet.img,y,h),b=pixels(bitmap,y,h);
          for(let k=0;k<a.length;k++)if(a[k]!==b[k])different++;
        }
        bitmap.close();
        decoded.push({name,pixels:width*height,different});
      }
      // Slow pikes must keep every footfall at the crowded-field zoom.
      const marcher={id:7,type:'winter_pikeman',hp:100,maxHp:100,team:0,order:{mode:'advance'}};
      const savedScale=r.directionalDisplayScale;
      r.directionalDisplayScale=.82;
      await r.levies.request('winter2').ready;
      const gait=new Set();
      for(let i=0;i<8;i++){
        const sprite=r.levies.prepare(r,marcher,g,'#77ccff',{x:1,y:0},true,0,i*Math.PI/4+.01,{row:0,step:0},'wolf');
        gait.add(sprite.f.key);
      }
      r.directionalDisplayScale=savedScale;
      comparison={prepared,sprites:packed.length,identical,changed,maxDelta,decoded,marchPoses:gait.size};
    }
    const gl=document.createElement('canvas').getContext('webgl'),ext=gl?.getExtension('WEBGL_debug_renderer_info');
    return {comparison,seed:44277,viewport:[1280,800],quality:focusDragon?'mobile':'auto',browser:navigator.userAgent,
      gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,living:living.length,visible,reducedFrames,
      dragonAttacks,dragonFrames,detailPages:r.dragonPages?.size||0,
      longestDrawMs:Math.max(...renders),slowFrames:intervals.filter(n=>n>80).length,frameIntervalMs:stats(intervals),drawMs:stats(renders),simulationTickMs:stats(updates)};
  },config);
  assert.deepEqual(errors,[]);
  const picture=option('capture',null);
  if(picture){
    const png=await page.evaluate(()=>window.__bannerlands.renderer.canvas.toDataURL('image/png').split(',')[1]);
    await fs.writeFile(picture,Buffer.from(png,'base64'));
  }
  if(config.verifyRanks){
    assert.equal(result.comparison.marchPoses,8,'A slow advance needs all eight walking poses');
    assert.ok(result.comparison.prepared>100,'Choose a packed scene at field zoom');
    assert.equal(result.comparison.identical,true,JSON.stringify(result.comparison));
    assert.equal(result.comparison.changed,0,JSON.stringify(result.comparison));
    for(const item of result.comparison.decoded)assert.equal(item.different,0,JSON.stringify(item));
  }
  if(config.dragon)assert.ok(result.dragonAttacks>0,'The dragon must breathe fire during the stress test');
  if(config.dragon&&config.focusDragon)assert.ok(result.dragonFrames>0,'Camera missed the dragon');
  const json=JSON.stringify({...config,...result},null,2);
  console.log(json);
  if(option('output',null))await fs.writeFile(option('output'),json+'\n');
}finally{await browser.close();}
