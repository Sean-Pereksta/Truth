import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {defenseModel} from '../../defense-art.js';
import {drawTrain,crewActivity} from '../../siege-art.js';
import {LevyRenderer,tintLevyPixels} from '../../levy-art.js';
import {DirectionalPalette} from '../../directional-palette.js';
import {drawWorks,worksPortrait,worksBounds} from '../../works-art.js';
import {deckHeights} from '../../city-art.js';
import {BUILD_DEFS,Game,HOUSES} from '../../core.js';
import {planDistrict} from '../../city-districts.js';
import {farmLots,cropland,standardSocket,keepModel,campfire} from '../../site-art.js';
import {installMaterials,texture} from '../../materials.js';

test('opening ranks show the gate and split cavalry between the flanks on every map size',()=>{
  for(const scale of ['standard','epic','continent']){
    const g=new Game({scale,enemies:15,seed:71932});
    for(const team of g.teams){
      const force=g.group(team.id),home=team.home;
      const yaw=Math.atan2(g.H/2-home.y,g.W/2-home.x);
      const yards=g.buildings.filter(b=>b.team===team.id);
      const wings=[0,0];
      assert.equal(force.length,70);
      for(let i=0;i<force.length;i++){
        const u=force[i];
        assert.ok(Math.hypot(u.x-home.x,u.y-home.y)<=g.spawnSafety.armyRadius);
        for(let j=0;j<i;j++)assert.ok(Math.hypot(u.x-force[j].x,u.y-force[j].y)>.8);
        for(const b of yards){
          const x=u.x-b.x,y=u.y-b.y,keep=b.type==='keep';
          assert.ok(Math.abs(x-y)>=(keep?1.3:.88)||x+y<=(keep?-3.55:-2.55)||x+y>=(keep?4.05:2.95));
        }
        if(u.type==='cavalry'){
          const side=(u.y-home.y)*Math.cos(yaw)-(u.x-home.x)*Math.sin(yaw);
          assert.ok(Math.abs(side)>4);
          wings[Number(side>0)]++;
        }
      }
      assert.deepEqual(wings,team.sigil==='bone'?[0,0]:[4,4]);
    }
  }
});

test('wheat stays out of every work yard, improvement lot and gate',()=>{
  for(let level=1;level<=5;level++)for(let mask=0;mask<32;mask++){
    const plots=farmLots(level,mask);
    for(const {x,y,w,d} of plots){
      assert.ok(Math.abs(x)+w/2<44&&Math.abs(y)+d/2<44);
      for(const dx of [-w/2,0,w/2])for(const dy of [-d/2,0,d/2])
        assert.equal(cropland(x+dx,y+dy,plots),false);
    }
    for(const [x,y] of [[2,-13],[14,-14],[19,-13],[21,-20],[9,8],[0,38],[40,0]])
      assert.equal(cropland(x,y,plots),false);
    assert.ok(cropland(-36,-36,plots));
  }
});

test('a new capital leaves the gate clear, including its projected silhouette',()=>{
  const g=new Game({seed:17,enemies:1,scale:'standard',landscape:'open'});
  const home=g.buildings.filter(b=>b.team===0),keep=home.find(b=>b.type==='keep');
  const posts=home.filter(b=>['range','barracks'].includes(b.type));
  assert.equal(posts.length,2);
  const dx=b=>(b.x-b.y-keep.x+keep.y)*28;
  assert.ok(dx(posts[0])*dx(posts[1])<0);
  for(const b of posts)assert.ok(Math.abs(dx(b))>91);
  for(let stage=1;stage<=4;stage++){
    keep.appearance={stage,city:stage===4?5:stage,defense:stage,at:0};
    for(const p of planDistrict(g,keep,home).plots){
      if(!['hall','house','watch','picket','market'].includes(p.type))continue;
      for(const b of posts)assert.ok(Math.abs(dx(p)-dx(b))>=30+15*p.scale-1e-6||
        Math.abs((p.x+p.y-b.x-b.y)*14)>=33);
    }
    for(const house of HOUSES){
      const [x,y]=standardSocket(100,house,stage,stage);
      assert.equal(x,39);
      assert.ok(y<-30&&y>-60);
    }
  }
});

let canvas;
try{canvas=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{/* The geometry checks also run on hosts without a raster backend. */}
test('textured courts, animated fire and low-detail coals reuse baked surfaces',{skip:!canvas},async()=>{
  const previous=globalThis.document;
  let allocations=0;
  globalThis.document={createElement(){allocations++;return canvas.createCanvas(1,1);}};
  try{
    const sheet=await canvas.loadImage(readFileSync(new URL('../../assets/world/materials.webp',import.meta.url)));
    assert.ok(installMaterials(sheet));
    for(const name of ['oak','iron','stone','slate','clay','lime','paving','wheat','earth']){
      const tile=texture(name);
      assert.equal(tile.width,64);
      const pixels=tile.getContext('2d').getImageData(0,0,64,64).data;
      assert.ok(new Set(new Uint32Array(pixels.buffer)).size>120,name);
    }
    const art=canvas.createCanvas(240,240),ctx=art.getContext('2d');
    const icon=canvas.createCanvas(96,96);
    const models=new Set(),icons=new Set(),hash=a=>createHash('sha256').update(a.toBuffer('image/png')).digest('hex');
    for(const [type,def] of Object.entries(BUILD_DEFS)){
      if(type==='keep')continue;
      const team=HOUSES.find(t=>t.sigil===def.house)||HOUSES[0];
      const fort=Object.hasOwn(deckHeights,type);
      const paint=lift=>{
        ctx.setTransform(2,0,0,2,120,175);ctx.clearRect(-60,-88,120,122);
        assert.ok(fort?defenseModel(ctx,type,team,lift):drawWorks(ctx,type,team),type);
        return hash(art);
      };
      const digest=paint(0),warm=allocations;
      assert.equal(paint(0),digest,type);
      assert.equal(allocations,warm,'cached '+type);
      assert.ok(!models.has(digest),'distinct model for '+type);models.add(digest);
      if(!fort){
        assert.ok(worksBounds(type));
        assert.ok(worksPortrait(icon,type,team));
        const pixels=icon.getContext('2d').getImageData(0,0,96,96).data;
        for(let i=0;i<96;i++){
          for(const p of [i,i+95*96,i*96,i*96+95])assert.ok(pixels[4*p+3]<120,'unclipped '+type);
        }
        const size=worksBounds(type),top=175-Math.ceil((size.drawHeight-(type==='tower'?10:19)+1)*2);
        if(top>0)assert.ok(!ctx.getImageData(0,0,240,top).data.some((v,i)=>i%4===3&&v>150),
          'nothing floating above '+type);
        const portrait=hash(icon);
        assert.ok(!icons.has(portrait),'distinct portrait for '+type);icons.add(portrait);
      }
      if(type.endsWith('gatehouse')||type==='drawbridge')
        assert.equal(new Set([digest,paint(.5),paint(1)]).size,3,'working mechanism for '+type);
    }
    // The same field hull must animate and take a different livery without
    // allocating another set of wheels or painting the previous house on top.
    const engine=(type,house,phase,age)=>{
      const u={id:1,type,hp:100,maxHp:100,attackVisual:{at:3-age,cycle:5},cooldown:4};
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,240,240);
      drawTrain(ctx,u,house,{x:120,y:158},3,false,false,.38,phase,null,crewActivity(u,3,1),true);
      return hash(art);
    };
    for(const type of ['siege','trebuchet']){
      const frame=engine(type,HOUSES[0],0,0),count=allocations;
      assert.notEqual(frame,engine(type,HOUSES[0],.25,0),'wheel spin');
      assert.notEqual(frame,engine(type,HOUSES[1],0,0),'house colour');
      assert.equal(allocations,count,'the underlying hull is shared');
      assert.notEqual(frame,engine(type,HOUSES[0],0,.2),'firing arm');
      assert.equal(frame,engine(type,HOUSES[0],0,0));
    }
    // Verify every colour channel against the full recolour path.
    const palette=new DirectionalPalette(),artist=new LevyRenderer(null,palette);
    const src=canvas.createCanvas(18,18),srcCtx=src.getContext('2d');
    srcCtx.fillStyle='#1844b6';srcCtx.fillRect(0,0,18,18);
    srcCtx.fillStyle='#deb065';srcCtx.fillRect(0,0,9,9);
    const data={img:src,cache:new Map(),frames:[0,0,18,18,9,17],sx:1,sy:1,kit:'blade0'};
    artist.sheets.set('blade0',data);
    const renderer={lowDetail:true,directionalDisplayScale:.8,directionalFacing:()=>0};
    for(const color of ['#c92a57','#23864a','#74a6d2']){
      artist.draw(renderer,ctx,{id:0,type:'infantry',hp:100},{time:2},color,{x:32,y:32},null,false,0,0,0,0,null,'wolf');
      const f=artist.pending.at(-1),reference=srcCtx.createImageData(6,6);
      for(let y=0;y<6;y++)for(let x=0;x<6;x++){
        reference.data.set(x<3&&y<3?[222,176,101,255]:[24,68,182,255],(y*6+x)*4);
      }
      tintLevyPixels(reference.data,6,6,parseInt(color.slice(1),16));
      assert.deepEqual(f.pixels.data,reference.data);
    }
    // Large armies bypass staging. Every color, alpha value and anchor
    // must agree with the small-company renderer, even on a cache miss.
    const staged=artist.pending.at(-1),waiting=artist.pending.length;
    data.cache.delete(staged.key);artist.packing=true;
    const prepared=artist.prepare(renderer,{id:0,type:'infantry',hp:100},{time:2},'#74a6d2',null,false,0,0,null,'wolf');
    artist.packing=false;
    const packed=prepared.f;
    assert.equal(artist.pending.length,waiting);assert.equal(packed.stage,null);
    assert.deepEqual([packed.ax,packed.ay,packed.sw,packed.sh],[staged.ax,staged.ay,staged.sw,staged.sh]);
    assert.deepEqual(packed.page.ctx.getImageData(packed.x,packed.y,packed.w,packed.h).data,staged.pixels.data);
    assert.equal(artist.uniforms.size,1,'one neutral source per pose');
    assert.ok(artist.uniformBytes>0&&artist.uniformBytes<=8*1024*1024);
    const c=canvas.createCanvas(360,360).getContext('2d');
    c.translate(180,240);
    const draw=t=>{
      c.clearRect(-180,-240,360,360);
      keepModel(c,185,HOUSES[0],4,4,5);
      c.save();c.translate(-140,60);campfire(c,t,true);c.restore();
      c.save();c.translate(140,60);campfire(c,t,false);c.restore();
      return c.getImageData(0,269,80,70).data;
    };
    const first=draw(0),next=draw(.48);
    assert.notDeepEqual(first,next);
    const count=allocations;
    for(let i=0;i<40;i++)draw(i%2?.48:0);
    assert.equal(allocations,count);
    const all=c.getImageData(0,0,360,360).data;
    assert.ok(new Set(new Uint32Array(all.buffer)).size>4000);
  }finally{globalThis.document=previous;}
});
