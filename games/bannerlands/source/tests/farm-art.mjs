import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {farmGround,farmMill,farmMap} from '../../farm-art.js';
import {FARM_UPGRADES,RECOVERY_SECONDS} from '../../farms.js';

const bounds={left:-500,right:500,top:-500,bottom:500};
function fixture(village=false){
  const base={ownerAlliance:0,ownerTeam:0,castleId:7,yieldRate:village?10:2,radius:2.75,upgrades:[]};
  const farms=village?[[4,0],[-2,4],[-2,-4]].map(([x,y],id)=>({
    ...base,id,x,y,village:1,villageName:'Orchard End',cx:0,cy:0
  })):[{...base,id:0,x:0,y:0}];
  return {farms,time:30,supplyOverlay:true,teams:[{alliance:0,color:'#048acf'},{alliance:1,color:'#b05ee1'}],
    castles:[{id:7,x:-3,y:5,ruined:false}],config:{fogOfWar:true},isVisibleTo:()=>false};
}
function overview(g,mini=false,known=g.castles){
  const marks=[],links=[],items=[];
  const c={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},
    stroke(){links.push(this.strokeStyle);},fillRect(){marks.push(this.fillStyle);}};
  if(mini)farmMap(c,g,.02,0,0,known);
  else farmGround(c,g,{zoom:.15},bounds,items,true,known);
  assert.equal(items.length,0,'No detailed art or label queue in strategic view');
  return {marks,links};
}

test('Supply overlay links one visible district per castle holding and hides unknown sites',()=>{
  for(const mini of [true,false])for(const village of [true,false]){
    const g=fixture(village);
    const state=props=>{for(const f of g.farms)Object.assign(f,props);return overview(g,mini);};
    const open=state({});
    assert.equal(open.links.length,mini?1:2,'One connection with optional battlefield outline');
    assert.equal(overview(g,mini,[]).links.length,0,'Unknown castles cannot be located via supply lines');
    const partial=state({cutAt:26}),cut=state({cut:true}),excess=state({cutAt:null,cut:false,excess:true});
    const attack=state({capture:.34,contested:true}),burnt=state({capture:0,contested:false,recoveryUntil:90});
    assert.deepEqual(cut,excess);assert.deepEqual(attack,burnt);
    assert.equal(new Set([open,partial,cut,burnt].map(s=>s.marks[1])).size,4);
    const hidden=state({ownerAlliance:1,ownerTeam:1});
    assert.equal(hidden.links.length,0);
    assert.deepEqual(state({recoveryUntil:0,excess:false,upgrades:['market']}),hidden);
    g.isVisibleTo=()=>true;g.castles[0].ruined=true;
    assert.ok(state({ownerTeam:null,ownerAlliance:null}).links.length>0,'Known ruins show their potential farms');
    g.supplyOverlay=false;
    assert.equal(overview(g,mini).links.length,0);
  }
});

let canvas;
try{canvas=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{/* The strategic view is also tested on hosts without native canvas support. */}
test('Farm improvements and damage use distinct cached sprites, with one village output label',
  {skip:!canvas},()=>{
  const previous=globalThis.document;
  let allocations=0;
  globalThis.document={createElement(){allocations++;return canvas.createCanvas(1,1);}};
  try{
    const field=canvas.createCanvas(640,480),c=field.getContext('2d');
    const captions=[],text=c.fillText.bind(c);
    c.fillText=(value,...args)=>{captions.push(value);text(value,...args);};
    for(const village of [true,false]){
      const g=fixture(village);
      function draw(props,zoom=1){
        for(const f of g.farms)Object.assign(f,props);
        captions.length=0;
        const items=[];
        c.clearRect(0,0,640,480);c.save();c.translate(320,240);c.scale(zoom,zoom);
        farmGround(c,g,{zoom},bounds,items,false,g.castles);
        for(const item of items)farmMill(c,g,item,zoom,false);
        c.restore();
        return createHash('sha1').update(c.getImageData(0,0,640,480).data).digest('hex');
      }
      const normal=draw({});
      assert.equal(captions.length,1);
      assert.match(captions[0],village?/\+10\/min/:/\+2\/min/);
      const hashes=new Set([normal]);
      for(const kind of Object.keys(FARM_UPGRADES))hashes.add(draw({upgrades:[kind]}));
      assert.equal(hashes.size,Object.keys(FARM_UPGRADES).length+1);
      const burnt=draw({upgrades:[],recoveryUntil:g.time+RECOVERY_SECONDS});
      assert.notEqual(burnt,normal);assert.match(captions[0],/Recovering 180s/);
      const warm=allocations;
      assert.equal(draw({}),burnt);
      assert.equal(draw({recoveryUntil:g.time}),normal);
      for(const kind of Object.keys(FARM_UPGRADES))draw({upgrades:[kind]},.48);
      assert.equal(allocations,warm,'All zoom variants reuse the same small set of baked cells');
      const stages=new Set();
      for(let level=1;level<=5;level++){
        // At this zoom labels and sails are absent, so the art itself must differ.
        const art=draw({level,upgrades:[],prosperous:false},.48);
        stages.add(art);
        assert.equal(captions.length,0);
        draw({});
        assert.equal(captions.length,1);
        assert.ok(captions[0].includes('Lv '+level));
        assert.notEqual(draw({prosperous:true},.48),art);
        draw({});
        assert.match(captions[0],/★/);
      }
      assert.equal(stages.size,5);
      assert.equal(draw({recoveryUntil:g.time+RECOVERY_SECONDS,upgrades:['watch','market']}),burnt,
        'Burnt art suppresses higher tiers, improvements and prosperity');
      draw({recoveryUntil:g.time+RECOVERY_SECONDS/2,recoveryBoosted:true});
      assert.match(captions[0],/2× .*Recovering 90s/);
      draw({recoveryUntil:g.time+15});
      assert.equal(draw({recoveryUntil:0,level:1,upgrades:[],prosperous:false,recoveryBoosted:false}),normal);
      const expanded=allocations;
      for(let level=1;level<=5;level++)for(const zoom of [.48,1,1.55])draw({level,prosperous:true},zoom);
      assert.equal(allocations,expanded,'All stages stay cached across zoom changes');
      const unknown=draw({ownerTeam:1,ownerAlliance:1});
      assert.equal(draw({level:1,prosperous:false,upgrades:['palisade','watch'],recoveryUntil:g.time+60}),unknown);
    }
  }finally{globalThis.document=previous;}
});
