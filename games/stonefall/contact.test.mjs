import test from 'node:test';
import assert from 'node:assert/strict';
import {localHit,swingContact,flinch} from './contact.js';
import {motif} from './flash.js';
import {createWarrior,retireModel} from './figures.js';
import {hordeVisibility,ArenaView} from './render.js';

const victim={id:1,x:0,y:0,z:0,yaw:Math.PI,hp:150,pitch:0};
const attacker={x:0,y:0,z:2.1,yaw:0,pitch:0};
function strike(pitch,yaw=0,target=victim) {
  const hit=swingContact({...attacker,yaw,pitch},target);
  return localHit(target,{...hit,damage:79});
}

test('swing height, lateral aim, posture and facing select a specific joint',()=>{
  assert.equal(strike(.15).zone,'head');
  assert.equal(strike(-.13).zone,'chest');
  assert.equal(strike(-.47).zone,'leg');
  const left=strike(-.13,-.112),right=strike(-.13,.112);
  assert.equal(left.zone,'arm');
  assert.equal(right.zone,'arm');
  assert.equal(left.side,-right.side);
  assert.equal(left.front,1);
  const rear=strike(-.13,-.112,{...victim,yaw:0});
  assert.equal(rear.side,-left.side);assert.equal(rear.front,-1);
  assert.ok(strike(.1,0,{...victim,crouch:true}).dy<1.18);
  assert.ok(strike(.1,0,{...victim,isZombie:true,kind:'crawler',scale:.36}).dy<.7);
  assert.ok(strike(.6,0,{...victim,isZombie:true,kind:'brute',scale:1.5}).dy>1.9);
  assert.equal(flinch(left,-.01),0);
  assert.ok(flinch(left,.072)>.5);
  assert.ok(flinch(left,.24)<0);
  assert.equal(flinch(left,.32),0);
});

test('a moving shoulder keeps its local offset through the measured shove',()=>{
  const event={x:.23,y:1.34,z:.14,damage:79};
  const before=localHit(victim,event);
  const after=localHit({...victim,x:.1,z:-.25},event,-.1,.25);
  assert.equal(after.zone,before.zone);
  assert.equal(after.side,before.side);
  for(const key of ['dx','dy','dz'])assert.ok(Math.abs(after[key]-before[key])<1e-6);
});

test('impact, fall and barrier timing follow the active swing, with immediate ranged feedback',()=>{
  const view=Object.assign(Object.create(ArenaView.prototype),{
    attacks:new Float32Array(2),strikes:[],collapseAt:[],clock:10,pulses:[]
  });
  for(const [weapon,swing,fraction] of [[2,0,.355],[5,1,.39],[17,2,.355],[18,0,.171]]){
    view.effect({type:'shot',by:0,weapon,swing,swingMs:480});
    const body={by:0,weapon,damage:100,hp:0,x:1,y:1,z:2};
    const t=view.effect({...body,type:'hit',target:1});
    assert.equal(t,10+.48*fraction);
    assert.equal(view.effect({...body,type:'kill',target:1}),t);
    let when;
    view.world={impactGate:(_,time)=>{when=time;}};
    view.effect({...body,type:'impact'});
    assert.equal(when,t);
  }
  assert.equal(view.effect({type:'hit',by:0,target:1,weapon:0,x:1,y:1,z:2,hp:25,damage:31}),10);
  assert.equal(new Set([2,9,12,14,11,18].map(w=>motif(w,false,false))).size,6);
  assert.equal(motif(2,true,false),5);
  assert.equal(motif(9,false,true),0);
});

test('a jump cannot accumulate neck rotation and the landing leg opens for touchdown',()=>{
  const w=createWarrior(1,0),head=w.root.getObjectByName('Helmet').parent;
  const hip=w.root.getObjectByName('Left thigh').parent;
  const pose={weapon:2,air:true,speed:1,attack:.73,swing:1,pitch:-.26};
  for(let i=0;i<72;i++){
    w.update(pose,1/60);
    assert.ok(Math.abs(head.rotation.z)<.095);
  }
  const peak=hip.rotation.x;
  w.update({...pose,verticalSpeed:-5.5},1/60);
  assert.ok(hip.rotation.x<peak-.6);
  for(let i=0;i<30;i++)w.update({weapon:2},1/60);
  assert.ok(Math.abs(head.rotation.z)<.0001);
  retireModel(w);
});

test('a shared horde includes the union of split-screen views and keeps nearby or boss actors',()=>{
  const a={...victim,yaw:0},b={...victim,yaw:Math.PI};
  const tile={w:640,h:720},front={x:0,y:0,z:-18},back={...front,z:18};
  const single=hordeVisibility([a],[a],[tile]);
  const split=hordeVisibility([a,b],[a,b],[tile,tile]);
  assert.ok(single(front)&&!single(back));
  assert.ok(split(front)&&split(back));
  assert.ok(!split({...front,x:25,z:0}));
  assert.ok(single({...back,z:1.1}));
  assert.ok(single({...back,boss:true}));
  assert.ok(single({...back,kind:'hydra'}));
});
