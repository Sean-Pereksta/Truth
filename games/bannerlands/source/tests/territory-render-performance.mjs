import assert from 'node:assert/strict';
import {Renderer} from '../../render.js';

let checks=0;
const test=(name,fn)=>{fn();checks++;console.log('PASS '+name);};
function fixture(){
  const g={W:3,H:2,time:0,config:{fogOfWar:false},teams:[{color:'#102030'},{color:'#a0b0c0'}],tiles:[]};
  for(let y=0;y<g.H;y++)for(let x=0;x<g.W;x++)g.tiles.push({x,y,owner:-1,blocked:false});
  g.isWalkable=(x,y)=>!g.tiles[Math.floor(y)*g.W+Math.floor(x)].blocked;
  const r=new Renderer({getContext:()=>({})});let uploads=0;
  r.ownerPixels={getContext:()=>({putImageData(){uploads++;}})};
  r.ownerImageData={data:new Uint8ClampedArray(g.W*g.H*4)};
  return {g,r,get uploads(){return uploads;},refresh(){g.time+=.55;r.updateTerritory(g);},pixel(index){return [...r.ownerImageData.data.slice(index*4,index*4+4)];}};
}

test('Adjacent owned tiles retain exact colors and expose only their outside edges',()=>{
  const f=fixture(),{g,r}=f;g.tiles[0].owner=0;g.tiles[1].owner=0;g.tiles[4].owner=1;f.refresh();
  assert.deepEqual(f.pixel(0),[16,32,48,255]);assert.deepEqual(f.pixel(4),[160,176,192,255]);assert.deepEqual(f.pixel(5),[0,0,0,0]);
  const edge=(x1,y1,x2,y2,color='#102030')=>({x1,y1,x2,y2,color});
  assert.deepEqual(r.territoryEdges,[
    edge(0,0,28,14),edge(0,28,-28,14),edge(-28,14,0,0),
    edge(28,14,56,28),edge(56,28,28,42),edge(28,42,0,28),
    edge(0,28,28,42,'#a0b0c0'),edge(28,42,0,56,'#a0b0c0'),edge(0,56,-28,42,'#a0b0c0'),edge(-28,42,0,28,'#a0b0c0')
  ]);
});

test('Unchanged territory avoids pixel uploads, edge allocation and minimap invalidation',()=>{
  const f=fixture(),{g,r}=f;g.tiles[0].owner=0;f.refresh();const edges=r.territoryEdges,revision=r.minimapRevision;
  for(let i=0;i<120;i++)f.refresh();
  assert.equal(f.uploads,1);assert.equal(r.territoryEdges,edges);assert.equal(r.minimapRevision,revision);assert.equal(r.territoryTime,g.time);
  g.tiles[1].owner=0;f.refresh();assert.equal(f.uploads,2);assert.equal(r.minimapRevision,revision+1);assert.notEqual(r.territoryEdges,edges);
  g.tiles[0].owner=-1;f.refresh();assert.deepEqual(f.pixel(0),[0,0,0,0]);
});

test('Fog territory refreshes from remembered ownership without leaking hidden changes',()=>{
  const f=fixture(),{g,r}=f,known=new Int16Array(6).fill(-1);g.config.fogOfWar=true;g.vision={ownersFor:()=>known};known[0]=0;f.refresh();const revision=r.minimapRevision;
  g.tiles[0].owner=1;g.tiles[1].owner=1;f.refresh();assert.equal(r.minimapRevision,revision);assert.deepEqual(f.pixel(0),[16,32,48,255]);assert.deepEqual(f.pixel(1),[0,0,0,0]);
  known[0]=1;f.refresh();assert.equal(r.minimapRevision,revision+1);assert.deepEqual(f.pixel(0),[160,176,192,255]);
  known[0]=-1;f.refresh();assert.deepEqual(f.pixel(0),[0,0,0,0]);
});

test('Passability, palette, new maps and replaced pixel buffers invalidate cached territory',()=>{
  const f=fixture(),{g,r}=f;g.tiles[0].owner=0;f.refresh();g.tiles[0].blocked=true;f.refresh();assert.deepEqual(f.pixel(0),[0,0,0,0]);assert.deepEqual(r.territoryEdges,[]);
  g.tiles[0].blocked=false;g.teams[0].color='#abcdef';f.refresh();assert.deepEqual(f.pixel(0),[171,205,239,255]);assert.ok(r.territoryEdges.every(e=>e.color==='#abcdef'));
  r.ownerImageData={data:new Uint8ClampedArray(24)};f.refresh();assert.deepEqual(f.pixel(0),[171,205,239,255]);
  const other=fixture();other.g.tiles[1].owner=1;r.updateTerritory(other.g);assert.deepEqual(f.pixel(0),[0,0,0,0]);assert.deepEqual(f.pixel(1),[160,176,192,255]);
});

test('Fog reuses one pixel buffer, uploading only actual changes for the active viewer',()=>{
  const saved=globalThis.document,uploads=[];
  let allocations=0;
  const ctx={
    createImageData(w,h){allocations++;return {data:new Uint8ClampedArray(w*h*4)};},
    putImageData(image){uploads.push([...image.data]);}
  };
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{
    const r=new Renderer({getContext:()=>ctx}),visible=[[1,0,0],[0,0,1]],explored=[[1,1,0],[0,0,1]];
    const g={W:3,H:1,config:{fogOfWar:true},vision:{revision:1,gridFor:i=>visible[i],exploredFor:i=>explored[i]}};
    const image=r.fogPixels(g);
    assert.deepEqual(uploads[0],[23,35,43,0,23,35,43,72,23,35,43,119]);
    for(let i=0;i<20;i++){g.vision.revision++;assert.equal(r.fogPixels(g),image);}
    assert.equal(uploads.length,1);
    visible[0][1]=1;g.vision.revision++;r.fogPixels(g);
    assert.equal(uploads[1][7],0);
    g.playerTeam=1;r.fogPixels(g);
    assert.deepEqual(uploads[2],[23,35,43,119,23,35,43,119,23,35,43,0]);
    assert.equal(allocations,1);
    assert.notEqual(r.fogPixels({...g}),image);
    assert.equal(allocations,2);
  }finally{
    if(saved===undefined)delete globalThis.document;else globalThis.document=saved;
  }
});

test('Construction and fog discoveries clear exact footprints and preserve untouched scenery caches',()=>{
  const r=new Renderer({getContext:()=>({})}),point=(x,y)=>({x,y});
  const hidden={...point(16,16),id:4,hp:100,type:'tower'},seen=[];
  const g={W:64,H:64,config:{fogOfWar:true},buildings:[hidden],knownBuildings:()=>seen,knownCastleSites:()=>[point(30,45)],
    knownUnits:()=>[],isVisibleTo:()=>true,objectives:[point(5,6)],farms:[point(12,3)]};
  const corner=[point(15.6,15.6),point(16.4,15.6),point(15.6,16.4),point(16.4,16.4)];
  const safe=[point(31,47),point(15,16.5),point(54,37)];
  r.decor=[point(30,46),...corner,point(5,5),point(12,4),...safe];
  r.clearBuildingSites(g);
  assert.deepEqual(r.decor,[...corner,...safe],'Hidden towers cannot reveal themselves through cleared foliage.');
  for(const key of r.decorChunks.keys()){r.sceneryChunkCache??=new Map();r.sceneryChunkCache.set(key,{bytes:100});r.sceneryChunkBytes+=100;}
  const distant=r.sceneryChunkCache.get('3,2');
  r.strategicSceneryComposite={};r.flatGround={};r.decorOverviewDirty=false;
  r.clearBuildingSites(g);
  assert.ok(r.strategicSceneryComposite&&r.flatGround);assert.equal(r.decorOverviewDirty,false);
  seen.push(hidden);r.clearBuildingSites(g);
  assert.deepEqual(r.decor,safe,'The tower overlaps four chunks and leaves the exact radius boundary intact.');
  assert.equal(r.sceneryChunkCache.get('3,2'),distant);assert.equal(r.sceneryChunkBytes,200);
  assert.equal(r.strategicSceneryComposite,null);assert.equal(r.flatGround,null);assert.equal(r.decorOverviewDirty,true);
  assert.deepEqual(r.decorChunks.get('0,1'),[safe[1]]);
  assert.ok(!r.decorChunks.has('1,1'));
  seen.push({...safe[1],hp:0,type:'keep'});r.clearBuildingSites(g);assert.deepEqual(r.decor,safe);
});

test('The close grid batches strokes and covers shared tile edges twice without drawing outside the map',()=>{
  const segments=[];
  let strokes=0,start;
  const c={beginPath(){},moveTo(x,y){start=[x,y];},lineTo(x,y){segments.push([...start,x,y]);},stroke(){strokes++;}};
  const r=new Renderer({getContext:()=>c});
  r.drawTileGrid(c,{x0:1,x1:2,y0:1,y1:2});
  assert.deepEqual(segments,[
    [0,28,-56,56],[28,42,-28,70],[0,28,56,56],[-28,42,28,70],
    [28,42,-28,70],[56,56,0,84],[-28,42,28,70],[-56,56,0,84]
  ]);
  segments.length=strokes=0;
  r.drawTileGrid(c,{x0:0,x1:159,y0:0,y1:127});
  assert.equal(strokes,2);
  assert.equal(segments.length,2*(160+128));
});

test('High graphics depth-sort swaying trees with soldiers; Performance uses cached scenery',()=>{
  const calls=[],alpha=[];
  const ctx={
    globalAlpha:1,save(){alpha.push(this.globalAlpha);},restore(){this.globalAlpha=alpha.pop();},
    setTransform(){},translate(){},scale(){},fillRect(){},transform(){},beginPath(){},
    moveTo(){},lineTo(){},stroke(){},ellipse(){},fill(){},createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    drawImage(image){if(image==='tree'||image==='cached scenery')calls.push([image,this.globalAlpha]);}
  };
  const units=[{id:1,hp:100,x:5,y:5},{id:2,hp:100,x:6,y:6}];
  const game={W:16,H:16,time:1,buildings:[],units,teams:[],
    tiles:Array.from({length:256},()=>({claim:-1})),effects:[],projectiles:[]};
  const r=new Renderer({getContext:()=>ctx});
  Object.assign(r,{w:320,h:200,dpr:1,left:-448,top:0,mapW:896,mapH:448,terrainReady:true,
    cachedGame:game,lastBuildingCount:0,lastBuildingId:0,territoryTime:1,territoryEdges:[],
    decorChunks:new Map([['0,0',[{x:5.5,y:5.5,kind:'tree',variant:0,scale:1}]]]),
    terrainChunk:()=>({image:'terrain'}),treeSprite:()=> 'tree',
    drawStrategicScenery(c){c.drawImage('cached scenery');},
    unit(_c,unit){calls.push(['unit '+unit.id,1]);},
    drawBridgeArchitecture(){},formationBannerLayer:{draw(){}}
  });
  const view={x:0,y:154,w:320,h:200,zoom:1};
  const draw=(quality,selected,lowDetail=false)=>{
    calls.length=0;r.draw(game,view,{quality,selected:new Set(selected),lowDetail});return calls.slice();
  };
  assert.deepEqual(draw('high',[2]),[['unit 1',1],['tree',1],['unit 2',1]]);
  assert.deepEqual(draw('high',[1]),[['unit 1',1],['tree',.42],['unit 2',1]]);
  assert.deepEqual(draw('performance',[1]),[['cached scenery',1],['unit 1',1],['unit 2',1]]);
  assert.deepEqual(draw('auto',[1],true),[['cached scenery',1],['unit 1',1],['unit 2',1]]);
});

console.log(`${checks} battlefield rendering performance checks passed.`);
