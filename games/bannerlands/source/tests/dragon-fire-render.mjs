import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {Renderer} from '../../render.js';
import {drawDragonBreath,drawPackedFlame} from '../../dragon-flame.js';
import {DRAGON_BREATH_SECONDS} from '../../directional-art.js';

let raster;
try{raster=createRequire(import.meta.url)(process.env.LANDS_CANVAS_MODULE||'@napi-rs/canvas');}
catch{console.log('SKIP dragon fire raster checks. Install @napi-rs/canvas to run.');process.exit(0);}
const canvas=(width=1,height=1)=>raster.createCanvas(width,height);
globalThis.document={createElement:()=>canvas()};
const sheet=await raster.loadImage(fileURLToPath(new URL('../../assets/dragon/fire-breath.webp',import.meta.url)));
const surface=canvas(560,420),c=surface.getContext('2d');
const renderer=new Renderer(canvas());
renderer.dragonFlame=sheet;
const pixels=()=>c.getImageData(0,0,560,420).data;
const digest=()=>createHash('sha256').update(pixels()).digest('hex');
const empty=digest();
const clear=()=>{c.clearRect(0,0,560,420);renderer.burningCells?.clear();};
const lit=(x,y)=>c.getImageData(x-1,y-1,3,3).data.some((v,i)=>i%4===3&&v>85);

const frames=new Set();
for(let row=0;row<6;row++)for(let frame=0;frame<16;frame++){
  clear();
  assert.equal(drawPackedFlame(c,sheet,frame,row,222,200,112,160),true);
  const data=c.getImageData(166,68,112,160).data;
  assert.ok(data.some((v,i)=>i%4===3&&v>175));
  frames.add(createHash('sha256').update(data).digest('hex'));
}
assert.equal(frames.size,96);
console.log('PASS All 96 ground and shoulder fire sprites are distinct and visible.');

const ground={x:280,y:230};
for(const low of [false,true])for(let row=0;row<8;row++){
  const angle=row*Math.PI*.25,s=Math.sin(angle),d=Math.cos(angle);
  const attack=Object.freeze({dx:(s+d)*Math.SQRT1_2,dy:(s-d)*Math.SQRT1_2,distance:4.8,at:17});
  const jaw=[d*55,s*32-50],lift=18;
  clear();
  drawDragonBreath(c,ground,attack,row,DRAGON_BREATH_SECONDS,low,sheet,lift,jaw);
  assert.equal(digest(),empty);
  drawDragonBreath(c,ground,attack,row,.36,low,sheet,lift,jaw);
  assert.ok(lit(ground.x+jaw[0],ground.y+jaw[1]-lift));
  assert.ok(lit(ground.x+28*(attack.dx-attack.dy)*4.8,ground.y+14*(attack.dx+attack.dy)*4.8-4));
  assert.equal(c.globalAlpha,1);
  const still=digest();
  clear();
  drawDragonBreath(c,ground,attack,row,.36,low,sheet,lift,jaw);
  assert.equal(digest(),still);
  clear();
  drawDragonBreath(c,ground,attack,row,.4,low,sheet,lift,jaw);
  assert.notEqual(digest(),still);
}
console.log('PASS Both quality paths attach fire to the elevated jaw and projected impact across all eight directions.');

const world={time:4,dragonBurns:new Map([[23,{until:7}]])};
function soldier(game,unit){
  clear();
  renderer.drawBurningVictim(c,game,unit,141,180,false);
  assert.equal(c.globalAlpha,1);
  return digest();
}
const unit={id:23,x:10,y:11,dragonPanicUntil:5,vx:2.5,vy:0};
const local=soldier(world,unit);
assert.notEqual(local,empty);
assert.equal(local,soldier({time:4},{...unit,dragonBurnUntil:7}));
assert.notEqual(local,soldier(world,{...unit,vx:-2.5}));
assert.notEqual(local,soldier(world,{...unit,dragonPanicUntil:0}));
assert.equal(soldier({...world,time:7},unit),empty);
console.log('PASS Panic flames follow movement, match local and remote timers, and disappear at expiry.');

clear();
renderer.collectBurns=true;
renderer.burnQueue=[];
renderer.drawBurningVictim(c,world,unit,141,180,false);
assert.equal(digest(),empty);
renderer.flushBurns(c);
assert.equal(digest(),local);
renderer.flushBurns(c);
assert.equal(digest(),local);
console.log('PASS Shoulder fires layer above the ranks once, even with a second empty pass.');

for(const low of [false,true]){
  renderer.lowDetail=low;
  clear();
  let draws=0;
  const count={globalAlpha:1,drawImage(){draws++;}};
  for(let i=0;i<160;i++){
    renderer.drawBurningVictim(count,{time:1},{id:i,x:i*3,y:1,dragonBurnUntil:3},0,0,false);
  }
  assert.equal(draws,low?18:48);
}
const bounds={left:-280,right:280,top:-230,bottom:230};
clear();c.save();c.translate(280,230);
const game={time:5,config:{fogOfWar:true},isVisibleTo:()=>false,fireZones:[{x:0,y:0,radius:1.65,life:4,maxLife:5}]};
renderer.fireZones(c,game,bounds,1);
assert.equal(digest(),empty);
game.isVisibleTo=()=>true;
renderer.fireZones(c,game,bounds,1);
assert.notEqual(digest(),empty);
c.restore();
console.log('PASS One draw per visible burning unit within the crowd cap, with fog-safe ground fires.');

// Exercise the complete dragon path, including the same animation and heading
// used by the live click mask. A tap on a wing must select the airborne unit.
const {directionalSheets}=await import('../../directional-sheets.js');
const {atlasPoses,dragonLift}=await import('../../directional-art.js');
const definition=directionalSheets.dragon;
// This isolated renderer bypasses loadDirectionalSheets, which supplies
// the compact flight atlas at boot.
renderer.dragonFlightSource='assets/dragon/dragon-flight.webp';
const poses=atlasPoses('dragon');
const columns=new Map(poses.map((pose,i)=>[pose,i]));
const detailRequests=[];
renderer.loadDragonPage=page=>detailRequests.push(page);
for(const quality of ['high','auto']){
  renderer.directionalRows=new Map([['dragon',{...definition,columns}]]);
  renderer.selectDragonQuality(quality);
  const row=renderer.directionalRow('dragon');
  row.img=await raster.loadImage(fileURLToPath(new URL('../../'+row.src,import.meta.url)));
  const bank=row.packed;
  assert.equal(row.img.width,bank.width);
  assert.equal(row.img.height,bank.height);
  assert.equal(bank.cells.length,480);
  if(quality==='auto'){
    assert.ok(bank.width<=2048&&bank.height<=2048);
    for(const [index,[x,y,w,h,ax,ay,jaw]] of bank.cells.entries()){
      assert.ok(x>0&&y>0&&w>0&&h>0&&x+w<bank.width&&y+h<bank.height);
      assert.deepEqual(jaw,definition.packed.cells[index][6]);
      assert.ok(ax+jaw[0]/bank.scale>=0&&ax+jaw[0]/bank.scale<=w);
      assert.ok(ay+jaw[1]/bank.scale>=0&&ay+jaw[1]/bank.scale<=h);
    }
  }
  renderer.directionalFacings=new WeakMap();
  renderer.motion={states:new WeakMap()};
  renderer.directionalDisplayScale=3;renderer.lowDetail=false;
  const dragon={type:'dragon',id:32,x:10,y:10,hp:500,facingX:1,facingY:-1};
  const foot={x:275,y:257},clock={time:3};
  const hashes=new Set();
  for(let step=0;step<16;step++){
    const motion={action:step};
    renderer.motion.states.set(dragon,motion);
    clear();
    renderer.drawDirectional(c,dragon,clock,'dragon','#ff0000',foot,{x:1,y:-1},true,0,0,0,0,motion);
    hashes.add(digest());
    const rgba=pixels(),wing={x:0,y:0};
    for(let y=2;y<410&&!wing.x;y+=2)for(let x=2;x<555;x+=2){
      if(rgba[(y*560+x)*4+3]===255&&Math.abs(x-foot.x)>25&&
         renderer.dragonContainsScreenPoint(dragon,clock,foot,{x,y},1))Object.assign(wing,{x,y});
      if(wing.x)break;
    }
    assert.ok(wing.x,'Wing is clickable at heading '+step);
    assert.equal(renderer.dragonContainsScreenPoint(dragon,clock,foot,{x:5,y:5},1),false);
    assert.ok(dragonLift(dragon,clock)>0);
  }
  assert.equal(hashes.size,16);
  console.log('PASS '+quality+' dragon has 16 distinct headings with clickable airborne wings.');
}
const compact=renderer.directionalRow('dragon');
for(const quality of ['mobile','performance','auto']){
  renderer.selectDragonQuality(quality);
  assert.equal(renderer.directionalRow('dragon'),compact);
  for(let i=0;i<240;i++){renderer.frame++;renderer.dragonCloseupPage(i%4);}
}
assert.deepEqual(detailRequests,[]);
renderer.dragonQuality='ultra';
for(let i=0;i<160;i++){renderer.frame++;renderer.dragonCloseupPage(i%4);}
assert.deepEqual(detailRequests,[]);
for(let i=0;i<45;i++){renderer.frame++;renderer.dragonCloseupPage(2);}
assert.deepEqual(detailRequests,[2]);
console.log('PASS Rapid turns and automatic quality shifts never fetch close-ups. Ultra waits for a steady heading.');

renderer.compactFire=true;
let clusters=0,beds=0;
renderer.drawFireCluster=()=>clusters++;
const countBeds={save(){},restore(){},globalAlpha:1,drawImage(){beds++;}};
const zones=Array.from({length:24},()=>game.fireZones[0]);
renderer.fireZones(countBeds,{...game,fireZones:zones},bounds,1.6);
assert.equal(beds,24);
assert.equal(clusters,60);
console.log('PASS Mobile fire keeps all 24 impact sites with at most 60 ground flame draws.');
