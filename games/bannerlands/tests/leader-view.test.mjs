import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {HOUSES} from '../core.js';
import {showLeader} from '../leader-view.js';

test('all house miniatures have distinct geometry, turn and suspend when hidden',t=>{
  const canvas=Object.assign(new EventTarget(),{isConnected:true,clientWidth:96,clientHeight:96});
  const doc=new EventTarget();
  let serial=0,paintCount=0,pixels;
  const frames=new Map();
  const context={
    createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
    putImageData(frame){pixels=frame.data;paintCount++;}
  };
  canvas.getContext=()=>context;
  canvas.setPointerCapture=()=>{};
  globalThis.requestAnimationFrame=fn=>{frames.set(++serial,fn);return serial;};
  globalThis.cancelAnimationFrame=id=>frames.delete(id);
  globalThis.document=doc;
  t.after(()=>{
    delete globalThis.requestAnimationFrame;
    delete globalThis.cancelAnimationFrame;
    delete globalThis.document;
  });
  const flush=()=>{
    assert.equal(frames.size,1);
    const [[id,fn]]=frames;
    frames.delete(id);
    fn();
    assert.equal(frames.size,0,'idle bust must never schedule another frame');
  };
  const key=name=>canvas.dispatchEvent(Object.assign(new Event('keydown'),{key:name}));
  const hash=data=>createHash('sha256').update(data).digest('hex');
  const silhouettes=new Set();
  let dispose;
  for(const house of HOUSES){
    dispose=showLeader(canvas,house);
    flush();
    const front=hash(pixels);
    const mask=pixels.filter((_,i)=>i%4===3);
    assert.ok(mask.some(p=>p===255)&&mask.some(p=>p===0));
    silhouettes.add(hash(mask));
    for(let i=0;i<7;i++)key('ArrowRight');
    flush();
    assert.notEqual(hash(pixels),front,house.sigil);
    key('Home');
    flush();
    assert.equal(hash(pixels),front);
    assert.equal(showLeader(canvas,house),dispose);
    assert.equal(frames.size,0);
  }
  assert.equal(silhouettes.size,HOUSES.length);
  const last=hash(pixels);
  const pointer=(type,x)=>canvas.dispatchEvent(Object.assign(new Event(type),{pointerId:1,clientX:x,button:0}));
  pointer('pointerdown',0);
  pointer('pointermove',48);
  flush();
  assert.ok(canvas.width<240);
  pointer('pointerup',48);
  flush();
  assert.equal(canvas.width,240);
  assert.notEqual(hash(pixels),last);
  const before=paintCount;
  doc.hidden=true;
  doc.dispatchEvent(new Event('visibilitychange'));
  flush();
  assert.equal(paintCount,before);
  dispose();
  key('ArrowLeft');
  doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(frames.size,0);
});
