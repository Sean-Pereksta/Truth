import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {Renderer} from '../../render.js';
import {LevyRenderer} from '../../levy-art.js';

const require=createRequire(import.meta.url);
let raster;
try{raster=require(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{console.log('SKIP alliance marker pixels. Set LANDS_CANVAS_MODULE or install @napi-rs/canvas.');process.exit(0);}
globalThis.document={createElement:()=>raster.createCanvas(1,1)};
const image=raster.createCanvas(100,100),r=new Renderer(image),c=r.ctx;
r.levies=Object.create(LevyRenderer.prototype);
r.directionalRows=[];r.lowDetail=true;r.packMarks=true;
const team={id:0,color:'#ff3300',teamColor:'#0066ff'},g={time:4,teams:[team],mode:{teams:true}};
const u={id:1,team:0,type:'infantry',x:0,y:0,hp:100,maxHp:100,phase:0};
const page={canvas:raster.createCanvas(64,64)},sheet={cache:new Map()};
const ctx=page.canvas.getContext('2d');
ctx.fillStyle='#ffb85b';ctx.fillRect(7,7,4,24);
function sprite(key){
  // A tall narrow crop leaves the mark extending past both sides and the
  // bottom edge. The boot must still meet the same ground coordinate.
  const f={page,sheet,key,x:6,y:7,w:6,h:24,sw:18,sh:72,ax:9,ay:72};
  sheet.cache.set(key,f);return {f,scale:1/3};
}
const body=sprite(1);
const item=(changes={},soldier=u)=>({obj:soldier,sample:{sprite:body,direction:{x:1,y:0},...changes}});
const first=item(),second=item();
// A marching block uses a few hundred shared poses. A many-house fight
// can have almost as many distinct frames as people.
const ranks=n=>Array.from({length:n},()=>item());
assert.equal(r.repeatingRanks(ranks(40)),false);
assert.equal(r.repeatingRanks(ranks(1000)),true);
const varied=Array.from({length:420},(_,i)=>item({sprite:sprite(i+500)}));
assert.equal(r.repeatingRanks(varied.slice(0,300)),false);
assert.equal(r.repeatingRanks([...varied,...ranks(1600)]),false);
assert.equal(r.repeatingRanks([...varied.slice(0,288),...ranks(1600)]),true);
r.prepareMarks([first,second],g);
const cell=first.sample.alliancePose;
assert.ok(cell);assert.equal(second.sample.alliancePose,cell);
assert.equal(cell.image.width*cell.image.height*4,4*1024*1024);
function paint(sample,selected=false){
  c.fillStyle='#000';c.fillRect(0,0,100,100);
  r.unit(c,u,g,{selected:new Set(selected?[1]:[])},.75,null,{x:50,y:60},0,0,0,false,sample);
  return c.getImageData(0,0,100,100).data;
}
const reference=paint(item().sample),joined=paint(first.sample);
const pixel=(data,x,y)=>Array.from(data.subarray(4*(100*y+x),4*(100*y+x+1)));
assert.deepEqual(joined.subarray(0,57*400),reference.subarray(0,57*400),'The full upper body keeps its pixels and anchor');
assert.deepEqual(pixel(joined,50,59),[255,184,91,255]);
assert.ok(pixel(joined,56,62)[2]>100,'The alliance color extends past the boots');
assert.ok(pixel(joined,50,62)[0]>100,'The house color remains visible');
assert.deepEqual(paint(first.sample,true),paint(item().sample,true),'Selection rings keep their draw order');
team.teamColor='#00ff00';
const switched=item();r.prepareMarks([switched],g);
assert.notEqual(switched.sample.alliancePose,cell);
assert.ok(pixel(paint(switched.sample),56,62)[1]>100,'A different alliance must replace the disk');

const separate=[item({pose:{hitX:1}}),item({pose:{crossbow:true,dy:-1}}),
  item({sailing:true}),item({buildingCanoe:true}),item({mounted:true},{...u,charging:true}),
  item({},{...u,elite:true}),item({},{...u,saltwindSprintUntil:5})];
r.prepareMarks(separate,g);
assert.ok(separate.every(it=>!it.sample.alliancePose),'Keep independent effects on their own layers');
const crowd=Array.from({length:20},(_,i)=>item({sprite:sprite(10+i)}));
r.prepareMarks(crowd,g);
assert.equal(crowd.filter(it=>it.sample.alliancePose).length,16,'Bound the number of new poses per frame');
sheet.cache.delete(1);assert.equal(r.rankWithMark(body,team,false),null,'Ignore evicted source cells');
r.markedRanks.full=true;
const next=item({sprite:sprite(95)});
r.prepareMarks([next],g);
assert.equal(next.sample.alliancePose.image,cell.image,'Recycle the same page between frames');
console.log('PASS alliance mark alignment, color, selection, effects and bounded reuse');
