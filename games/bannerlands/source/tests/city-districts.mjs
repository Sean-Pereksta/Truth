import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {Game,HOUSES} from '../../core.js';
import {FORTS} from '../../fortifications.js';
import {CityAtlas,cityStyle,deckHeights} from '../../city-art.js';
import {CityDistricts,planDistrict,cityHitbox,wallFoot} from '../../city-districts.js';

const game=new Game({seed:17,enemies:1,scale:'standard',landscape:'open'});
const k=game.buildings[0],posts=game.buildings.filter(b=>b.team===0);
const originalSeed=game.seed;
const layouts=[];
for(let stage=1;stage<=4;stage++){
  k.stage=stage;
  const plan=planDistrict(game,k,posts);
  assert.deepEqual(plan,planDistrict(game,k,posts),'Plot placement is deterministic');
  assert.ok(plan.roads.length>=4&&plan.plots.length>5);
  for(const plot of plan.plots){
    const t=game.tileAt(plot.x,plot.y);
    assert.ok(t&&!t.feature&&!['forest','water','mountain'].includes(t.terrain));
    for(const b of posts)assert.ok(Math.hypot(plot.x-b.x,plot.y-b.y)>b.radius);
  }
  layouts.push(plan);
}
assert.equal(game.seed,originalSeed,'Scenery cannot advance the match RNG');
assert.ok(layouts[3].plots.length>=2*layouts[0].plots.length);
assert.ok(layouts[3].plots.some(p=>p.type==='monument'));
assert.ok(layouts[0].plots.some(p=>p.type==='fire'));
const spot=layouts[3].plots[0],built={...posts[1],id:8961,x:spot.x,y:spot.y};
assert.ok(!planDistrict(game,k,[...posts,built]).plots.some(p=>p.x===spot.x&&p.y===spot.y));
const road=game.tileAt(spot.x,spot.y);road.feature='road';
assert.ok(!planDistrict(game,k,posts).plots.some(p=>game.tileAt(p.x,p.y)===road));road.feature=null;
assert.equal(new Set(HOUSES.map(h=>JSON.stringify(cityStyle(h)))).size,16);
assert.deepEqual(Object.keys(deckHeights).sort(),Object.keys(FORTS).sort());
const section={id:8959,type:'archer_tower',progress:1,hp:700,maxHp:700,team:0,fort:k.id,x:k.x+3,y:k.y};
game.byId.set(section.id,section);
const foot={x:40,y:80};wallFoot(game,{onWall:section.id},foot);assert.equal(foot.y,46);
assert.ok(cityHitbox(section,null).drawHeight>=34);
assert.ok(cityHitbox({type:'moat'},null).drawHeight<cityHitbox(section,null).drawHeight);
console.log('PASS district growth, deterministic roads and plots, structure clearance, house identities and battlement heights');

const require=createRequire(import.meta.url);let raster;
try{raster=require(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{console.log('SKIP city raster checks: set LANDS_CANVAS_MODULE.');process.exit(0);}
globalThis.document={createElement:()=>raster.createCanvas(1,1)};
const atlas=new CityAtlas(),typeHashes=new Set(),digest=c=>createHash('sha256').update(c.toBuffer('image/png')).digest('hex');
for(const type of Object.keys(FORTS)){
  const cell=atlas.get(game.teams[0],type);
  assert.equal(atlas.get(game.teams[0],type),cell);
  const data=cell.getContext('2d').getImageData(0,0,cell.width,cell.height).data;
  assert.ok(data.filter((v,i)=>i%4===3&&v>96).length>200);
  typeHashes.add(digest(cell));
  if(FORTS[type].gate)assert.notEqual(digest(cell),digest(atlas.get(game.teams[0],type,true)));
}
assert.equal(typeHashes.size,Object.keys(FORTS).length);
const renderer=new CityDistricts(),art=raster.createCanvas(320,280),c=art.getContext('2d');
const px=(section.x-section.y)*28,py=(section.x+section.y)*14;
const paint=b=>{
  c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,320,280);c.translate(160,200);c.scale(3,3);c.translate(-px,-py);
  assert.equal(renderer.drawStructure(c,{},b,game),true);
  return digest(art);
};
const states=[0,.33,.66,.95,1].map(progress=>paint({...section,progress}));
assert.equal(new Set(states).size,states.length);
const damaged=paint({...section,hp:130});
assert.notEqual(damaged,paint(section));
assert.notEqual(damaged,paint({...section,hp:130,repairing:true}));
const scene={buildings:posts},bounds={left:-1e4,right:1e4,top:-1e4,bottom:1e4};
renderer.layout(c,game,scene,bounds,1,false,false);
const before=renderer.districts.get(k.id);
renderer.layout(c,game,{buildings:posts.map(p=>({...p}))},bounds,1,false,false);
assert.equal(renderer.districts.get(k.id),before,'Identical snapshots reuse road textures');
renderer.layout(c,game,{buildings:[...posts,built]},bounds,1,false,false);
assert.notEqual(renderer.districts.get(k.id),before,'New buildings replan occupied lots');
renderer.layout(c,game,scene,bounds,.2,true,false);
assert.equal(renderer.drawList.length,0,'Far overview excludes individual village props');
console.log('PASS all defensive sprites, gate positions, scaffolding, destruction, repair, road cache and strategic culling');
