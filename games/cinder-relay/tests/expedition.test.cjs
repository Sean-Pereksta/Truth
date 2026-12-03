const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
// Exercise the shipped script order, frame loop and checkpoint path without a browser.
// Canvas calls are stubs. These checks cover game state, not pixel output.
const read=file=>fs.readFileSync(require('node:path').join(__dirname,'..',file),'utf8');
const noop=()=>{},store=new Map(),nodes=new Map();
const ctx=new Proxy({createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)}),measureText:()=>({width:30}),getImageData:()=>({data:new Uint8ClampedArray(4)}),
  createLinearGradient:()=>ctx,createRadialGradient:()=>ctx,createPattern:()=>ctx},{get:(o,k)=>o[k]??noop});
const node=()=>({style:{setProperty:noop,removeProperty:noop},dataset:{},classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},
  getAttribute:noop,contains:()=>false,children:[],addEventListener:noop,removeEventListener:noop,setAttribute:noop,removeAttribute:noop,appendChild:noop,append:noop,replaceChildren:noop,focus:noop,blur:noop,
  querySelector:node,querySelectorAll:()=>[],getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:960,height:540}),toDataURL:()=>''});
const byId=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)};
function boot(){
  const w={console,performance,structuredClone,HTMLElement:class{},Image:class{},Path2D:class{constructor(){return ctx}},innerWidth:1280,innerHeight:720,
    document:{...node(),getElementById:byId,createElement:node,body:node(),documentElement:node(),querySelector:byId},
    navigator:{getGamepads:()=>[]},matchMedia:()=>({matches:false,addEventListener:noop}),addEventListener:noop,
    localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},
    setTimeout:noop,clearTimeout:noop,requestAnimationFrame:fn=>w.frame=fn};
  w.window=w;vm.createContext(w);
  for(const [,file] of read('index.html').matchAll(/<script defer src="([^"?]+)/g)){
    let source=read(file);
    if(file==='main.js')source=source.replace('window.Game={','window.test={showBase,enterRoom,saveAt,step,render};window.Game={');
    vm.runInContext(source,w,{filename:file});
  }
  return w;
}
let w=boot(),g=w.Game.state;
assert(w.Game.start());
for(let i=1;i<=3;i++)w.frame(i*17);
console.log('Started',g.screen,g.map.lab.layoutId);
assert.equal(g.screen,'play');
assert.equal(w.Game.exchange(0,'draw'),false);
g.seed=1043;
const kinds=new Set(),themes=new Set();
for(let stage=1;stage<=3;stage++)for(let room=1;room<=3;room++){
  Object.assign(g,{stage,room});
  w.test.enterRoom();
  const lab=g.map.lab;
  if(room<3){
    assert(lab.horror);
    themes.add(lab.horror);
    assert(lab.rooms.some(r=>r.rounds===3));
  }
  kinds.add(lab.access.kind);
  w.test.render();
  for(const mark of lab.access.marks){
    assert(Number.isFinite(mark.x+mark.y));
    if(lab.access.kind==='sweep')lab.rooms.find(r=>r.id===mark.id).state='clear';
    w.Labyrinth.step(lab,[{hp:10,x:mark.x,y:mark.y}],false,4);
    assert(mark.done);
  }
  assert(lab.door.open);
  const snapshot=w.World.labCheckpoint(g);
  assert(snapshot);
  w.test.saveAt('lab',123,snapshot);
  w=boot();w.Game.resumeSave();g=w.Game.state;
  assert.equal(g.map.lab.layoutId,lab.layoutId);
  assert(g.map.lab.door.open&&g.map.lab.access.marks.every(m=>m.done));
}
assert.equal(kinds.size,3);assert.equal(themes.size,3);
// A regional checkpoint made before the expansion must keep its original geometry.
Object.assign(g,{stage:2,room:1,mapId:11});
w.World.build(g,{savedLayout:'regional-1'});
const old=w.World.labCheckpoint(g);
assert(old&&!g.map.lab.access);
w.test.saveAt('lab',321,old);
w=boot();w.Game.resumeSave();g=w.Game.state;
assert.equal(g.map.lab.layoutId,old.layoutId);
assert(!g.map.lab.access);
g.player.scrap=100;
w.test.showBase('junction');w.Game.open('salvager');
assert(w.Game.exchange(0,'draw'));
const roll=JSON.stringify(g.player.weaponOffer),balance=g.player.scrap;
w=boot();w.Game.resumeSave();g=w.Game.state;
assert.equal(g.screen,'junction');
w.Game.open('salvager');
assert.equal(JSON.stringify(g.player.weaponOffer),roll);
assert.equal(g.player.scrap,balance);
assert(!w.Game.exchange(0,'draw'));
assert(w.Game.exchange(0,'decline'));
assert.equal(g.player.scrap,balance);
assert(w.Game.exchange(0,'draw'));
const id=g.player.weaponOffer.id;
assert(w.Game.exchange(0,'accept'));
assert(g.player.guns.some(item=>item.id===id));





