// BANNERLANDS_BROWSER=/path/to/chromium node source/tests/soundscape-browser.mjs
// Set BANNERLANDS_AUDIO_RECORDING=/path/to/battle.webm to retain a gameplay take.
// No microphone permission: this records only the game's own Web Audio output.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'):'playwright');
const root=path.resolve(fileURLToPath(new URL('../..',import.meta.url)));
const browser=await chromium.launch({headless:true,executablePath:process.env.BANNERLANDS_BROWSER});
const output=process.env.BANNERLANDS_AUDIO_RECORDING;
const page=await browser.newPage({viewport:{width:1024,height:720}});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
try{
  // Serve the real game using its shipped entry point and relative files.
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
    if(url.origin!=='http://localhost'||!file.startsWith(root+path.sep))return route.abort();
    try{await route.fulfill({path:file});}catch{await route.fulfill({status:404});}
  });
  await page.addInitScript(()=>{
    const connect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(target,...options){
      if(target===this.context.destination&&!window.capture){
        const ctx=this.context,meter=ctx.createAnalyser();
        const tap=ctx.createMediaStreamDestination();
        const data=new Float32Array(meter.fftSize);
        connect.call(this,meter);connect.call(this,tap);
        const peak=()=>{meter.getFloatTimeDomainData(data);return Math.max(...data);};
        window.capture={meter,tap,peak,ctx};
      }
      return connect.call(this,target,...options);
    };
  });
  await page.goto('http://localhost/');
  await page.waitForFunction(()=>!document.getElementById('startButton').disabled,null,{timeout:90000});
  // Instrument only in the test page. No sound or debug state enters a snapshot.
  await page.evaluate(async()=>{
    const {BattleAudio}=await import('./battle-audio.js'),proto=BattleAudio.prototype;
    const update=proto.update;
    proto.update=function(...args){window.mixer=this;return update.apply(this,args);};
    document.getElementById('enemySelect').value='1';
    document.getElementById('scaleSelect').value='standard';
    document.getElementById('landscapeSelect').value='open';
    document.getElementById('fogSelect').value='off';
  });
  await page.locator('#startButton').click();
  await page.waitForFunction(()=>!!window.mixer);
  const stats=await page.evaluate(async()=>{
    await mixer.ready;
    const {SOUNDBANK}=await import('./soundbank.js');
    let count=0,seconds=0,minPeak=1;
    for(const [bank,def] of Object.entries(SOUNDBANK)){
      const buffer=mixer.buffers[bank],samples=buffer.getChannelData(0);
      seconds+=buffer.duration;
      for(const variants of Object.values(def.clips))for(const [at,length] of variants){
        let peak=0;
        for(let i=Math.round(at*buffer.sampleRate);i<Math.round((at+length)*buffer.sampleRate);i++)peak=Math.max(peak,Math.abs(samples[i]));
        minPeak=Math.min(minPeak,peak);count++;
      }
    }
    return {count,seconds,minPeak};
  });
  assert.ok(stats.count>=80&&stats.minPeak>.1);
  console.log('PASS Web Audio decodes all '+stats.count+' clips ('+stats.seconds.toFixed(1)+' seconds).');
  await page.waitForFunction(()=>capture.peak()>.001);
  if(output){
    await page.evaluate(()=>{
      const recorder=new MediaRecorder(capture.tap.stream,{mimeType:'audio/webm;codecs=opus'});
      const chunks=[];
      recorder.ondataavailable=e=>chunks.push(e.data);
      window.finish=()=>new Promise(resolve=>{
        recorder.onstop=async()=>{
          const bytes=new Uint8Array(await new Blob(chunks).arrayBuffer());
          let text='';
          for(let i=0;i<bytes.length;i+=2048)text+=String.fromCharCode(...bytes.subarray(i,i+2048));
          resolve(btoa(text));
        };
        recorder.stop();
      });
      recorder.start();
    });
    await page.waitForTimeout(2300);
    await page.keyboard.press('q');
    await page.keyboard.press('h');
    await page.waitForTimeout(2400);
    await page.keyboard.press('a');
    await page.waitForTimeout(2000);
    // Move the camera to the front. Reinforcements use real attack, projectile,
    // collision and damage updates, not a prerecorded list of effect calls.
    await page.evaluate(()=>{
      const {game:g,view}=window.__bannerlands;
      const cx=Math.floor(g.W/2),cy=Math.floor(g.H/2);
      view.x=(cx-cy)*28;view.y=(cx+cy)*14;view.zoom=1.27;
      for(const team of [0,1]){
        const direction=team===0?1:-1;
        const party=[];
        for(let i=0;i<42;i++){
          const type=i<14?'infantry':i<24?'cavalry':i<39?'archer':'siege';
          const u=g.addUnit(team,type,cx-direction*(1.4+Math.floor(i/7)*.6),cy+(i%7-3)*.55);
          if(u)party.push(u.id);
        }
        g.command(party,cx+direction*3,cy,'attack','spread');
      }
      g.hash.rebuild(g.units);
    });
    await page.waitForTimeout(10000);
    await page.keyboard.press('v');
    await page.waitForTimeout(3800);
    const bytes=Buffer.from(await page.evaluate(()=>window.finish()),'base64');
    assert.ok(bytes.length>10000);
    await fs.writeFile(output,bytes);
    console.log('PASS Captured game output. '+bytes.length+' bytes.');
  }
  await page.evaluate(()=>{
    // Exercise a real Web Audio fade, including orders issued in one frame.
    mixer.play('hold');mixer.play('bombard');mixer.play('lay');
  });
  await page.waitForFunction(()=>mixer.bugle?._call==='siegeOrder');
  assert.equal(await page.evaluate(()=>[...mixer.voices].filter(s=>s.buffer===mixer.buffers.bugle).length),1);
  await page.evaluate(()=>{
    document.getElementById('soundButton').click();
    const level=document.querySelector('[data-audio-bus="music"]');
    level.value=31;level.dispatchEvent(new Event('input',{bubbles:true}));
    document.getElementById('commandBugles').click();
  });
  await page.waitForTimeout(400);
  const muted=await page.evaluate(async()=>{
    const {readSoundSettings}=await import('./sound-settings.js');
    return {mix:readSoundSettings(),peak:capture.peak(),active:mixer.voices.size+mixer.loops.size+mixer.notes.size+mixer.environment.size};
  });
  assert.equal(muted.mix.muted,true);
  assert.equal(muted.mix.music,31);
  assert.equal(muted.mix.bugles,false);
  assert.ok(muted.peak<.00001&&muted.active===0,JSON.stringify(muted));
  await page.evaluate(()=>document.getElementById('soundButton').click());
  await page.waitForFunction(()=>capture.peak()>.001);
  await page.evaluate(()=>document.getElementById('commandBugles').click());
  await page.waitForFunction(()=>mixer.bugle?._call==='rally');
  assert.deepEqual(errors,[]);
  console.log('PASS Gameplay output, saved volume and bugle choices, master mute, cleanup, recovery.');
}finally{await browser.close();}
