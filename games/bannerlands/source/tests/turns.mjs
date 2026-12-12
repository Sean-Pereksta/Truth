import assert from 'node:assert/strict';
import fs from 'node:fs';
import {TroopMotion} from '../../turn-motion.js';
import {turnSheets} from '../../turn-sheets.js';
import {levySheets} from '../../levy-sheets.js';
import {heroGeometry} from '../../hero-geometry.js';
import {levyPose} from '../../levy-art.js';
import {actionSheets} from '../../action-sheets.js';
import {TurnArt,turnCell,actionCell} from '../../turn-art.js';

function heading(index){
  const radians=(index-4)*Math.PI/16;
  return {x:Math.cos(radians),y:Math.sin(radians)};
}
const arc=(a,b)=>(a-b+48)%32-16;
function setup(){
  const unit={hp:100,id:7,type:'infantry',x:1,y:1},motion=new TroopMotion();
  const sample=(time,angle,speed=0,phase=0,mix=null,wind=0)=>
    motion.sample(unit,{time},mix,angle==null?{x:0,y:0}:heading(angle),speed*speed,phase,false,wind);
  return {unit,motion,sample};
}
const paths=[];
for(const hz of [30,60,120]){
  const {sample}=setup();
  let last=sample(0,0).step;
  const angles=[];
  for(let i=1;i<=hz;i++){
    const s=sample(i/hz,16),d=arc(s.step,last);
    assert.ok(d>=0&&d<=Math.ceil(51/hz),'no abrupt flip on a half turn');
    if(i%(hz/30)===0)angles.push(s.step);
    last=s.step;
  }
  assert.equal(last,16);
  paths.push(angles);
}
assert.deepEqual(paths[0],paths[1]);assert.deepEqual(paths[1],paths[2]);
{
  const {sample}=setup();
  assert.equal(sample(0,31).step,31);
  for(let i=1;i<=30;i++)assert.ok([31,0,1].includes(sample(i/60,1).step),'short arc across north');
  assert.equal(sample(.52,null).step,1,'no facing on a stalled tick retains the last angle');
  for(let i=0;i<50;i++)assert.equal(sample(.55+i/60,i%2?1.42:1.56).step,1,'no boundary flicker');
  const stuck=sample(1.5,14).angle;
  assert.equal(sample(1.5,25).angle,stuck,'a second paint or pause cannot advance motion');
  assert.equal(sample(3,23).step,23,'reappearing after culling starts at the current facing');
  assert.equal(sample(0,4).step,4,'a restarted clock cannot inherit the previous angle');
}
{
  const {sample,unit}=setup();
  sample(1,0,0,0,0);
  const a=sample(1,8,0,0,.5).angle;
  const b=sample(1,8,0,0,1).angle;
  assert.ok(a>0&&b>a&&b<2,'stationary pivots advance between local ticks');
  sample(1.1,8,1,1.45);
  assert.equal(sample(1.13,8,0,1.45).moving,true,'one collision tick does not reset the gait');
  assert.equal(sample(1.17,8,.06,1.45).moving,true);
  assert.equal(sample(1.27,8,0,1.45).moving,false,'a real stop settles');
  assert.equal(sample(1.3,8,.08,1.45).moving,false,'small corrections cannot restart a march');
  for(const phase of [1.45,Math.PI,2*Math.PI+5.1,82.3]){
    const pose=levyPose(unit,{time:2},true,0,sample(1.4+phase/10,8,1,phase).phase);
    unit.backpedaling=!unit.backpedaling;
    const next=sample(1.41+phase/10,8,1,phase);
    assert.equal(levyPose(unit,{time:2},true,0,next.phase),pose,'preserve planted foot on a reversal');
  }
}
{
  const {sample,unit}=setup();
  sample(0,0);
  const aim=heading(8);
  unit.target={x:1+aim.x,y:1+aim.y};
  assert.ok(sample(.03,0,0,0,null,.2).angle>0);
  unit.attackVisual={at:.05,dx:aim.x,dy:aim.y};
  for(let i=1;i<=18;i++)sample(.05+i/60,0);
  assert.equal(sample(.36,0).step,8);
  const recovering=sample(.38,0).step;
  assert.ok(recovering>0&&recovering<8,'recovery starts from contact');
  unit.hitVisual={at:.39,dx:aim.x,dy:aim.y,blocked:true};
  assert.ok(Math.abs(arc(sample(.4,0).step,recovering))<=2,'a rear parry cannot snap the torso around');
  assert.equal(levyPose(unit,{time:.4},false),5,'reaction still happens on the correct tick');
  assert.deepEqual(Object.keys(unit).sort(),['attackVisual','hitVisual','hp','id','target','type','x','y']);
}
{
  // Adjacent idle gestures have a coarser grid. A stationary standard bearer
  // should neither swivel nor move the planted foot when those poses alternate.
  const art=new TurnArt(async src=>{
    const sheet=Object.values(turnSheets).find(s=>s.src===src);
    return {width:sheet.w,height:sheet.h};
  });
  const sheet=art.request('hero-wolf');await sheet.ready;
  const calls=[],ctx={drawImage(...args){calls.push(args.slice(1));}};
  const motion={step:5,action:2};
  for(const pose of ['carry','carryBreathe','carryWatch']){
    assert.ok(art.hero(ctx,'hero-wolf',pose,motion,100,200,.615,false));
  }
  assert.deepEqual(calls[0],calls[1]);assert.deepEqual(calls[1],calls[2]);
}
const expected=[...Object.keys(levySheets),...Object.keys(heroGeometry).map(key=>'hero-'+key)].sort();
assert.deepEqual(Object.keys(turnSheets).sort(),expected);
assert.deepEqual(Object.keys(actionSheets).sort(),expected.map(id=>id+'-action').sort());
let cells=0;
for(const [id,s] of Object.entries({...turnSheets,...actionSheets})){
  const combat=id.endsWith('-action');
  const bytes=fs.readFileSync(new URL('../../'+s.src,import.meta.url));
  assert.equal(bytes.toString('ascii',12,16),'VP8X');
  assert.equal(bytes.readUIntLE(24,3)+1,s.w,id);
  assert.equal(bytes.readUIntLE(27,3)+1,s.h,id);
  const poses=id.startsWith('hero-')?(combat?32:20):(combat?28:18);
  let count=0;
  for(let pose=0;pose<poses;pose++)for(let step=0;step<32;step+=combat?2:1){
    const index=combat?actionCell(pose,step/2):turnCell(pose,step);
    if(step%4===0){assert.equal(index,-1);continue;}
    assert.equal(index,count++);
    const k=index*6,[x,y,w,h,ax,ay]=s.frames.slice(k,k+6);
    assert.ok(w>0&&h>0&&x>0&&y>0&&x+w<s.w&&y+h<s.h,id+' crop '+index);
    assert.ok(Number.isInteger(ax)&&Number.isInteger(ay));
  }
  assert.equal(s.frames.length,count*6);cells+=count;
}
{
  const size=id=>turnSheets[id].w*turnSheets[id].h*4;
  const cache=new TurnArt(async src=>Object.values(turnSheets).find(s=>s.src===src),size('blade0')+size('blade1')-1);
  const first=cache.request('blade0');
  assert.equal(cache.request('blade0'),first);
  assert.equal(cache.request('blade1'),undefined,'pending sources reserve space');
  await first.ready;
  assert.ok(first.failed,'wrong dimensions fall back to base art');
  assert.equal(cache.used,0);
  cache.load=async src=>{
    const sheet=Object.values(turnSheets).find(s=>s.src===src);
    return {width:sheet.w,height:sheet.h};
  };
  const second=cache.request('blade1');
  await second.ready;assert.ok(second.img);
  cache.frame=100;
  const third=cache.request('blade2');
  await third.ready;assert.ok(third.img);
  assert.equal(second.img,null,'off-camera sheets are retired before allocating replacements');
  assert.ok(cache.used<=cache.limit);
}
console.log('PASS turns, interpolation, gait continuity, combat, cache and '+cells+' anchored cells across '+(2*expected.length)+' sheets.');
