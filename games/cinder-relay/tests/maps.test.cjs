const assert=require('node:assert/strict');
global.window=global;
require('../topology.js');
require('../labyrinth.js');
const L=Labyrinth,names=new Set();
function reachable(l) {
  const cell=p=>Math.floor(p.y/32)*l.cols+Math.floor(p.x/32);
  const queue=[cell(l.entry)],seen=new Set(queue);
  for(let i=0;i<queue.length;i++)for(const d of [-1,1,-l.cols,l.cols]){
    const j=queue[i]+d;
    if(!seen.has(j)&&!L.solid(l,j%l.cols,Math.floor(j/l.cols))){
      seen.add(j);queue.push(j);
    }
  }
  return p=>seen.has(cell(p));
}
const pilot=p=>({...p,hp:1});
let count=0;
for(let runSeed=1;runSeed<=3;runSeed++)for(let mapId=0;mapId<13;mapId++)
for(let stage=1;stage<=5;stage++)for(let room=0;room<4;room++){
  const g={runSeed,mapId,stage,room},l=L.create(g),walk=reachable(l);
  assert.equal(L.preview(g).layoutId,l.layoutId);
  assert(!walk(l.gate),l.layoutName+' has an unguarded exit');
  if(l.horror)names.add(l.layoutName);
  if(!l.access){
    assert(walk(l.key));L.interact(l,pilot(l.key));L.interact(l,pilot(l.door));
  }else{
    const {kind,marks}=l.access;
    if(kind==='bells'){
      L.step(l,[pilot(marks[1])],false,.1);
      assert(!marks[1].done);
    }
    for(const m of marks){
      assert(walk(m)&&!L.blocked(l,m.x,m.y,14),l.layoutName+' '+m.name);
      if(kind==='sweep')l.rooms.find(r=>r.id===m.id).state='clear';
      L.step(l,[pilot(m)],false,2);
      if(kind==='wards')assert.equal(m.charge,.5);
      const copy=L.create(g,{savedLayout:l.layoutId});
      L.restore(copy,JSON.parse(JSON.stringify(L.snapshot(l))));
      assert.deepEqual(copy.access,l.access);
      L.step(l,[pilot(m)],false,2);
      assert(m.done);
    }
  }
  assert(l.door.open&&reachable(l)(l.gate),l.layoutName);
  const old=L.create(g,{savedLayout:'2-old',originalBossVault:true});
  assert(!old.horror&&!old.access&&!old.layoutId.startsWith('dread4-'));
  count++;
}
assert.equal(names.size,6);
console.log(count+' layouts passed reachability, access and checkpoint checks');
