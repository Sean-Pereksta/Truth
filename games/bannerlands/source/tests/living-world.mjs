import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {LAND_MAPS,generateLands} from '../../lands.js';
import {addBiomes,prepareWorld,worldClimate,updateQuality,battlefieldPixelRatio,drawWorldSurface,drawWorldSky} from '../../living-world.js';
import {preparePaintedGround,roadsideFields,bakePaintedGround} from '../../terrain-polish.js';

const settings={weather:'dynamic',light:'cycle'};
const g={landscape:{id:'highlands'},config:{seed:9381}};
const skies=new Set();
for(let i=0;i<1500;i++){
  const sky=worldClimate({...g,time:i},settings);
  skies.add(sky.weather);
  assert.deepEqual(sky,worldClimate({...g,time:i},settings));
  for(const key of ['night','rain','snow','fog','thunder','wind','overcast','dawn','sunset'])assert.ok(sky[key]>=0&&sky[key]<=1,key);
}
assert.ok(skies.has('snow')&&skies.has('storm')&&skies.has('clear'));
assert.equal(worldClimate(g,{weather:'clear',light:'night'}).night,1);
assert.equal(worldClimate(g,{weather:'clear',light:'morning'}).night,0);
assert.equal(worldClimate(g,{weather:'downpour',light:'morning'}).rain,.9);
assert.ok(worldClimate(g,{weather:'fog',light:'sunset'}).sunset>.95);
console.log('PASS local weather profiles, deterministic fronts, fixed lighting and day cycle');

for(const [level,quality] of ['performance','mobile','balanced','high','ultra'].entries()){
  const ui={quality};
  assert.equal(updateQuality(ui,1,1),level);
}
const ui={quality:'auto'};
for(let i=0;i<600;i++)updateQuality(ui,15,1/60);
assert.equal(ui.qualityLevel,0);
for(let i=0;i<600;i++)updateQuality(ui,60,1/60,false);
assert.equal(ui.qualityLevel,0);
for(let i=0;i<1800;i++)updateQuality(ui,60,1/60);
assert.equal(ui.qualityLevel,3);
console.log('PASS five fixed graphics levels, adaptive fallback, menu hold and recovery');

function map(landscape){
  const g={W:112,H:96,config:{seed:44277,landscape},tiles:[],random(){throw Error('Renderer used simulation RNG');}};
  for(let y=0;y<g.H;y++)for(let x=0;x<g.W;x++)g.tiles.push({x,y,terrain:'grass'});
  generateLands(g);
  return g;
}
const anchors=new Set(),materials=new Set();
for(const {id} of LAND_MAPS){
  const world=map(id),snapshot=JSON.stringify(world.tiles);
  const fieldTiles=roadsideFields(world);
  const data=preparePaintedGround(world,{sliceGround:{},fieldTiles});
  addBiomes(data,world,[{}, {}, {}, {}, {}, {}]);
  assert.equal(data.materials.length,14);
  for(const surface of data.ids)materials.add(surface);
  const places=prepareWorld(world,fieldTiles,data);
  assert.deepEqual(places,prepareWorld(world,fieldTiles,data));
  for(const locations of places.values())for(const p of locations){
    anchors.add(p.kind);
    if(p.kind==='merchant'){
      assert.ok(p.route.to-p.route.from>=5);
      for(let i=p.route.from;i<=p.route.to;i++){
        const x=Math.floor(p.x+p.route.dx*i),y=Math.floor(p.y+p.route.dy*i);
        assert.equal(world.tiles[y*world.W+x].feature,'road');
      }
    }
  }
  assert.equal(snapshot,JSON.stringify(world.tiles));
}
for(const key of ['birds','merchant','rock','wave','farm','fold','ruin','grass'])assert.ok(anchors.has(key),key);
for(let i=9;i<=13;i++)assert.ok(materials.has(i));
console.log('PASS all nine maps, biome coverage, reproducible placements, cart routing and immutable land');

const calls=[];
const ctx={save(){},restore(){},drawImage(...args){calls.push(args);}};
const state={time:1,config:{fogOfWar:true},W:16,H:16,vision:{isVisible(){return false;}}};
const renderer={countryArt:{},qualityLevel:4,sky:worldClimate(state),countryChunks:new Map([[0,[{x:4,y:5,phase:0,kind:'merchant',variant:12,route:{dx:1,dy:0,from:-1,to:4}}]]])};
const paint=()=>drawWorldSurface(ctx,renderer,state,{zoom:1},{left:-500,right:500,top:0,bottom:500},{x0:0,x1:15,y0:0,y1:15},{buildings:[]},[]);
paint();assert.equal(calls.length,0);
state.vision.isVisible=()=>true;
ctx.translate=ctx.scale=()=>{};
paint();assert.equal(calls.length,1);
console.log('PASS no moving traders outside current vision');

let canvas;
try{canvas=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{console.log('SKIP optional terrain raster checks without @napi-rs/canvas.');}
if(canvas){
  const {createCanvas,loadImage}=canvas;
  globalThis.document={createElement:()=>createCanvas(1,1)};
  const src=name=>fileURLToPath(new URL('../../assets/world/'+name+'.webp',import.meta.url));
  const ground=await loadImage(src('ground')),country=await loadImage(src('country'));
  assert.equal(ground.width,768);assert.equal(ground.height,512);
  assert.equal(country.width,768);assert.equal(country.height,768);
  const world=map('coast');
  const data=preparePaintedGround(world,{sliceGround:{}});
  data.materials.fill(ground);addBiomes(data,world,Array(6).fill(ground));
  const c=createCanvas(520,360).getContext('2d');
  const region={x0:0,y0:0,x1:8,y1:8};
  c.translate(253,10);bakePaintedGround(c,data,region);
  const first=data.buffers.out;
  bakePaintedGround(c,data,{x0:8,y0:0,x1:16,y1:8});
  assert.equal(first,data.buffers.out);
  c.resetTransform();
  for(const weather of ['clear','fog','snow','downpour','wind','storm','overcast','rain']){
    renderer.sky=worldClimate(state,{weather,light:'sunset'});
    drawWorldSky(c,renderer,state,{w:520,h:360,x:0,y:0,zoom:1});
  }
  console.log('PASS WebP decoding, terrain work buffer reuse and all eight weather options');
}

assert.deepEqual([0,1,2,3,4].map(level=>battlefieldPixelRatio(level,3)),[1,1.25,1.75,2,2]);
assert.ok([0,1,2,3,4].every(level=>battlefieldPixelRatio(level,1)===1));
