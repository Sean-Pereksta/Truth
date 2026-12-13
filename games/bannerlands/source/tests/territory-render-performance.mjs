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
