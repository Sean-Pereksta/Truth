import {drawTrain,crewActivity,drawEngineCrew,trainPortrait} from '../../siege-art.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {UNIT_DEFS,HOUSES} from '../../core.js';
import {dragonLift,dragonWing,atlasPose,atlasPoses,attackFacing,attackFacingRow,directionalAnchor,facingRow,stableFacingRow} from '../../directional-art.js';
import {directionalSheets} from '../../directional-sheets.js';
import {folkKit,folkFrame} from '../../folk-art.js';

const headings=[[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1]];
assert.deepEqual(headings.map(([x,y])=>facingRow(x,y)),[0,1,2,3,4,5,6,7]);
function bearing(octant){
  const angle=octant*Math.PI/4,x=Math.cos(angle),y=Math.sin(angle);
  return [x+y,y-x];
}
assert.equal(stableFacingRow(...bearing(.53)),1);
assert.equal(stableFacingRow(...bearing(.53),0),0);
assert.equal(stableFacingRow(...bearing(.47),1),1);
assert.equal(stableFacingRow(...bearing(.65),0),1);
assert.equal(stableFacingRow(...bearing(-.53),0),0);
assert.equal(stableFacingRow(...bearing(-.65),0),7);
assert.equal(stableFacingRow(...bearing(3),0),3);
assert.equal(stableFacingRow(0,0,6),6);
// The siege train uses projected geometry. Verify all eight orientations
// actually draw and contain only finite coordinates.
function trace(paint){
  const calls=[];
  const c=new Proxy({}, {get:(_,method)=>(...args)=>{
    for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),String(method));
    calls.push([method,...args]);
  }});
  paint(c);
  assert.ok(calls.some(x=>x[0]==='fill'));
  return JSON.stringify(calls);
}
for(const type of Object.keys(UNIT_DEFS)){
  if(folkKit(type)){
    // Free Folk use live geometry on the same view compass as baked troops.
    const views=headings.map((_,i)=>{
      const {w,h,data}=folkFrame(type,0,i*4);
      assert.ok(w>8&&h>8&&data.length===w*h*4&&data.includes(255));
      return Buffer.from(data).toString('base64');
    });
    assert.equal(new Set(views).size,8,type+' has eight distinct facing views');
    continue;
  }
  if(UNIT_DEFS[type].train){
    const poses=headings.map(([facingX,facingY])=>trace(c=>drawTrain(c,
      {id:1,type,hp:10,maxHp:10,spawn:0,facingX,facingY,phase:1,deployment:.5},HOUSES[0],{x:0,y:0},2,true)));
    assert.ok(new Set(poses).size>=2,type+' changes facing');
    continue;
  }
  assert.ok(Object.keys(directionalSheets).some(id=>id===type||id.startsWith(type+'-')),type);
}
for(const h of HOUSES)assert.ok(directionalSheets['hero-'+h.sigil],h.sigil);
// A late wagon crew sheet must only touch wagon icons. Engineers and
// escort portraits have already been painted by the time it arrives.
{
  let image;
  globalThis.window={};
  globalThis.Image=class {constructor(){image=this;this.width=704;this.height=1280;}};
  try{
    const paints={},icons=['engineers','siege_escort','supply_wagon'];
    const palette={frame:()=>({page:{},cell:{left:0,top:0},w:10,h:10})};
    for(const type of icons){
      paints[type]=0;
      const c=new Proxy({},{get:(_,method)=>()=>{if(method==='clearRect')paints[type]++;}});
      trainPortrait({width:96,height:96,isConnected:true,dataset:{unitIcon:type},getContext:()=>c},type,HOUSES[0],palette);
    }
    image.onload();
    await new Promise(resolve=>setImmediate(resolve));
    assert.deepEqual(paints,{engineers:1,siege_escort:1,supply_wagon:2});
  }finally{
    delete globalThis.Image;
    delete globalThis.window;
  }
}
for(const [id,d] of Object.entries(directionalSheets)){
  const poses=atlasPoses(d.kit,id.startsWith('hero-'));
  for(const name of ['idle','walk0','walk1','walk2','walk3','wind','strike','recover'])assert.ok(poses.includes(name),id+' '+name);
  const data=fs.readFileSync(new URL('../../'+d.src,import.meta.url));
  assert.equal(data.toString('ascii',12,16),'VP8X');
  if(d.packed){
    assert.equal(id,'dragon');
    assert.equal(poses.length,30);
    assert.equal(d.details.length,4);
    for(const [index,bank] of [d.packed,...d.details].entries()){
      const bytes=index?fs.readFileSync(new URL('../../'+d.detailSources[index-1],import.meta.url)):data;
      assert.equal(bytes.readUIntLE(24,3)+1,bank.width);
      assert.equal(bytes.readUIntLE(27,3)+1,bank.height);
      assert.ok(bank.width<=4096&&bank.height<=4096);
      assert.equal(bank.cells.length,(index?4:16)*poses.length);
      for(const [i,[x,y,w,h,ax,ay,jaw]] of bank.cells.entries()){
        assert.ok(x>0&&y>0&&w>0&&h>0&&x+w<bank.width&&y+h<bank.height);
        assert.ok(jaw.every(Number.isFinite));
        const [jx,jy]=jaw.map(n=>n/bank.scale);
        assert.ok(ax+jx>=0&&ax+jx<=w&&ay+jy>=0&&ay+jy<=h,'Projected jaw falls inside the pose');
        if(index){
          const step=((index-1)*4+14+Math.floor(i/poses.length))%16;
          const base=d.packed.cells[step*poses.length+i%poses.length];
          assert.deepEqual(jaw,base[6],'Every detail level follows the same mouth');
        }
      }
    }
    continue;
  }
  assert.equal(data.readUIntLE(24,3)+1,d.w*poses.length,id+' columns');
  assert.equal(data.readUIntLE(27,3)+1,d.h*8,id+' directions');
  for(const [row,anchors] of Object.entries(d.anchors??{})){
    assert.ok(Number(row)>=0&&Number(row)<8,id+' calibrated direction');
    for(const [col,anchor] of Object.entries(anchors)){
      assert.ok(Number(col)>=0&&Number(col)<poses.length,id+' calibrated pose');
      assert.ok(anchor.x>=0&&anchor.x<d.w&&anchor.y>=0&&anchor.y<d.h,id+' calibrated ground point');
      assert.equal(directionalAnchor(d,row,col),anchor,id+' reuses its source anchor');
    }
  }
}
const cavalry=directionalSheets.cavalry,strikeCol=atlasPoses(cavalry.kit).indexOf('strike');
assert.ok(directionalAnchor(cavalry,0,strikeCol).x>cavalry.ax);
assert.ok(directionalAnchor(cavalry,4,strikeCol).x<cavalry.ax);
assert.equal(directionalAnchor(directionalSheets.dragon,0,strikeCol),undefined);
const soldier={type:'infantry',hp:100,facingX:0,facingY:1,attackVisual:{at:2,faceX:-1,faceY:-1}};
assert.equal(atlasPose(soldier,{time:2.04},false),'strike');
assert.equal(atlasPose(soldier,{time:2.22},false),'recover');
assert.deepEqual(attackFacing(soldier,{time:2.22},{x:0,y:1}),{x:-1,y:-1});
assert.deepEqual(attackFacing(soldier,{time:2.5},{x:0,y:1}),{x:0,y:1});
assert.equal(attackFacingRow(soldier,{time:2.22}),6);
assert.equal(attackFacingRow(soldier,{time:2.5}),undefined);
for(const [row,[faceX,faceY]] of headings.entries()){
  const guard={...soldier,type:'winter_guard',attackVisual:{at:2,faceX,faceY}};
  for(const [time,pose] of [[2.03,'strike'],[2.22,'recover']]){
    assert.equal(atlasPose(guard,{time},false),pose);
    assert.equal(attackFacingRow(guard,{time}),row,'The Winter Guard keeps its contact heading throughout '+pose);
  }
}
assert.equal(atlasPose({...soldier,attackVisual:null},{time:2.6},false,.5),'wind');
const marcher={...soldier,attackVisual:null,phase:0};
assert.equal(atlasPose(marcher,{time:2.6},true),'walk0');
assert.equal(atlasPose(marcher,{time:2.6},true,0,Math.PI+.001),'walk2');
assert.equal(marcher.phase,0);
const dragon={type:'dragon',id:1,hp:10,attackVisual:{action:'dragonBreath',at:2,elapsed:0,faceX:-1,faceY:-1}};
const turning={x:1,y:1};
assert.equal(atlasPose(dragon,{time:2.8},true),'strike');
assert.deepEqual(attackFacing(dragon,{time:2.8},turning),{x:-1,y:-1});
assert.equal(atlasPose(dragon,{time:2.95},false),'recover');
assert.deepEqual(attackFacing(dragon,{time:3.1},turning),turning);
const hovering={...dragon,attackVisual:null};
const wingPhases=new Set();
for(let i=0;i<12;i++){
  const clock={time:i/(.94*12)};
  const frame=atlasPose(hovering,clock,false);
  assert.equal(frame,atlasPose(hovering,clock,true));
  assert.equal(frame,'walk'+dragonWing(hovering,clock));
  wingPhases.add(frame);
}
assert.equal(wingPhases.size,12,'All twelve wing beats animate without a speed-change jump');
console.log(Object.keys(directionalSheets).length+' troop and hero sheets checked across eight facings.');

const engine={id:1,type:'trebuchet',trebuchetState:'settingUp'};
const activity=progress=>trace(c=>drawEngineCrew(c,engine,HOUSES[0],{x:0,y:0},3,false,progress,false));
assert.notEqual(activity(.15),activity(.66));
assert.equal(activity(.66),activity(.66),'pause freezes the crew');
assert.equal(crewActivity(engine,2,.25).height,.25);
engine.trebuchetState='takingDown';
assert.equal(crewActivity(engine,2,.25).height,.75);
engine.trebuchetState='deployed';
engine.attackVisual={at:5,cycle:7.5};engine.cooldown=3.75;
assert.equal(crewActivity(engine,5.12,1).firing,true);
assert.equal(crewActivity(engine,8.75,1).reload,.5);
engine.cooldown=0;
assert.equal(crewActivity(engine,12.5,1).recovery,false);

assert.equal(dragonLift({...hovering,spawn:0},{time:0}),0);
assert.ok(dragonLift(hovering,{time:2.3})>dragonLift(dragon,{time:2.3}),'dives on the replicated strike');
assert.equal(dragonLift({...hovering,order:{bannerOrder:'hold'}},{time:3}),0);
assert.equal(atlasPose({...hovering,hitVisual:{at:1.9}},{time:2},false),'hit');
assert.equal(dragonLift({...hovering,hp:0},{time:3}),0);

// Bearings between atlas rows must turn the actual timber frame.
// Travel rotates the spokes even while the chassis holds the same heading.
for(const type of ['siege','trebuchet']){
  const model=(angle,phase,height)=>{
    const unit={id:7,type,hp:100,maxHp:100,trebuchetState:type==='trebuchet'?'settingUp':undefined};
    return trace(c=>drawTrain(c,unit,HOUSES[0],{x:20,y:24},3,false,false,angle,phase,null,crewActivity(unit,3,height)));
  };
  assert.notEqual(model(.12,0,1),model(.13,0,1));
  assert.notEqual(model(.12,0,1),model(.12,.3,1));
  if(type==='trebuchet')assert.notEqual(model(.12,0,.2),model(.12,0,.8));
}
