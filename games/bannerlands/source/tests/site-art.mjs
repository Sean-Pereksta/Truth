import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {defenseModel} from '../../defense-art.js';
import {drawWorks,worksPortrait,worksBounds} from '../../works-art.js';
import {deckHeights} from '../../city-art.js';
import {BUILD_DEFS,Game,HOUSES} from '../../core.js';
import {planDistrict} from '../../city-districts.js';
import {farmLots,cropland,standardSocket,keepModel,campfire} from '../../site-art.js';
import {installMaterials,texture} from '../../materials.js';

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
        const portrait=hash(icon);
        assert.ok(!icons.has(portrait),'distinct portrait for '+type);icons.add(portrait);
      }
      if(type.endsWith('gatehouse')||type==='drawbridge')
        assert.equal(new Set([digest,paint(.5),paint(1)]).size,3,'working mechanism for '+type);
    }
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
