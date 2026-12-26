import test from 'node:test';
import assert from 'node:assert/strict';
import {Seats} from './pads.js';
import {assignButton,cleanLayout,readLayout,saveLayout,listenForButton,pollMapping,mapController} from './controller.js';

const pad=index=>({index,axes:[0,0,0,0],buttons:Array.from({length:24},()=>({pressed:false,value:0}))});
const controls=()=>({weapon:0,look:{yaw:0,pitch:0},read(){return {...this.look,weapon:this.weapon}}});
const dt=1/60;
function storage(t){
  const old=Object.getOwnPropertyDescriptor(globalThis,'localStorage'),data=new Map();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}});
  t.after(()=>old?Object.defineProperty(globalThis,'localStorage',old):delete globalThis.localStorage);
  return data;
}
test('custom buttons remain unique, bad saves fall back safely and players reset independently',t=>{
  const data=storage(t),layout=cleanLayout();
  assert.equal(assignButton(layout,'jump',7),'fire');
  assert.equal(layout.buttons.fire,0);
  assignButton(layout,'guard',21);
  assert.equal(saveLayout(0,layout),true);
  assert.equal(saveLayout(1,cleanLayout()),true);
  assert.equal(data.size,2);
  assert.deepEqual(readLayout(0),layout);
  assert.deepEqual(readLayout(1),cleanLayout());
  for(const bad of [-1,1.3,64,null,{},'5',7]){
    const broken={...layout,buttons:{...layout.buttons,guard:bad},lookZone:400,swap:1};
    assert.deepEqual(cleanLayout(broken),cleanLayout());
  }
  saveLayout(0,cleanLayout());
  assert.deepEqual(readLayout(0),cleanLayout());
});

test('capture waits for release, rejects chords and accepts analog buttons',()=>{
  const p=pad(3),q=pad(5);
  p.buttons[0].pressed=true;
  const read=listenForButton([p,q]);
  assert.equal(read([p,q]),undefined);
  p.buttons[0].pressed=false;read([p,q]);
  q.buttons[1].pressed=true;p.buttons[4].pressed=true;
  assert.equal(read([p,q]),undefined);
  p.buttons[4].pressed=false;
  assert.equal(read([p,q]),undefined);
  q.buttons[1].pressed=false;read([p,q]);
  q.buttons[6].value=.76;
  const result=read([p,q]);
  assert.equal(result.pad,q);
  assert.equal(result.index,6);
});

test('seat one can be keyboard, changes take effect on resume and stick settings are independent',t=>{
  storage(t);
  const a=pad(2),b=pad(4),devices=[a,b];
  const seats=new Seats([0,1,2],true,{sensitivity:1},controls(),()=>{});
  assert.equal(seats.bind(devices),'');
  const layout=cleanLayout({swap:true,invert:true,moveZone:27,lookZone:25});
  assignButton(layout,'jump',7);
  saveLayout(1,layout);
  assert.equal(seats.bind(devices),'');
  seats.read(dt,true,devices);
  a.axes=b.axes=[.22,-1,.2,0];
  a.buttons[7].pressed=b.buttons[7].pressed=true;
  const inputs=seats.read(dt,true,devices);
  assert.equal(inputs[1].right,undefined);
  assert.ok(inputs[1].pitch<0&&inputs[1].jump&&!inputs[1].fire);
  assert.ok(inputs[2].forward>0&&inputs[2].fire&&!inputs[2].jump);
});

test('online guest uses the first local layout and remapped pause cannot dismiss the menu',t=>{
  storage(t);
  const layout=cleanLayout(),events=[],devices=[pad(8)];
  assignButton(layout,'pause',1);
  assignButton(layout,'switch',19);
  saveLayout(0,layout);
  const seats=new Seats([5],false,{sensitivity:1},controls(),action=>events.push(action));
  seats.bind(devices);seats.read(dt,true,devices);
  devices[0].buttons[19].pressed=true;
  seats.read(.004,false,devices);
  devices[0].buttons[19].pressed=false;
  const input=seats.read(dt,true,devices)[5];
  assert.equal(input.weapon,1);
  assert.equal(input.cycle,true);
  assert.ok(!seats.read(dt,true,devices)[5].cycle);
  devices[0].buttons[1].pressed=true;
  assert.equal(seats.read(dt,true,devices),null);
  assert.deepEqual(events,['switch','pause']);
  const lobby={dialog:'pause'};
  assert.equal(pollMapping(lobby,devices,99),true);
  devices[0].buttons[1].pressed=false;
  assert.equal(pollMapping(lobby,devices,100),false);
});

test('mapping dialog swallows menu navigation during capture and allows restoring a binding',t=>{
  storage(t);
  const original=Object.getOwnPropertyDescriptor(globalThis,'document');
  t.after(()=>original?Object.defineProperty(globalThis,'document',original):delete globalThis.document);
  const fake=()=>({dataset:{},focus(){},classList:{add(){},remove(){},toggle(){}},lastElementChild:{}});
  const fields=new Map(),keys=[];
  const root={...fake(),querySelectorAll:k=>k==='[data-bind-pad]'?keys:[...fields.values(),...keys]};
  const panel={querySelector:()=>root};
  const document={getElementById:id=>id==='panel'?panel:fields.get(id)};
  Object.defineProperty(globalThis,'document',{configurable:true,value:document});
  const lobby={p:{locals:2,keyboard:true},modal(state,title,body){
    this.dialog=state;
    for(const [,id] of body.matchAll(/id="([^"]+)"/g))fields.set(id,fake());
    for(const [,k] of body.matchAll(/data-bind-pad="([^"]+)"/g))keys.push({...fake(),dataset:{bindPad:k}});
    fields.get('padSource').value='any';
  }};
  const devices=[pad(3)];
  mapController(lobby,true);
  assert.equal(lobby.dialog,'inControls');
  assert.equal(fields.get('padSeat').value,'1');
  const p=devices[0],jump=keys.find(k=>k.dataset.bindPad==='jump');
  p.buttons[0].pressed=true;
  const tick=()=>pollMapping(lobby,devices,performance.now());
  tick();jump.onclick();
  assert.equal(tick(),true);
  p.buttons[0].pressed=false;tick();
  p.buttons[1].pressed=true;
  assert.equal(tick(),true);
  assert.equal(tick(),true);
  assert.equal(readLayout(1).buttons.jump,1);
  assert.equal(readLayout(1).buttons.crouch,0);
  assert.equal(readLayout(0).buttons.jump,0);
  p.buttons[1].pressed=false;
  assert.equal(tick(),false);
  jump.onclick();
  assert.equal(lobby.cancelMapping(),true);
  assert.equal(lobby.cancelMapping(),false);
  fields.get('padReset').onclick();
  assert.equal(readLayout(1).buttons.jump,0);
  fields.get('padReset').onclick();
  assert.equal(readLayout(1).buttons.jump,1);
});
