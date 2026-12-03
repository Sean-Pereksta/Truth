// Run with node --test tests/salvager.test.cjs from games/cinder-relay.
const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
const records=new Map();
global.localStorage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v),
  key:i=>[...records.keys()][i],get length(){return records.size;}};
for(const name of ['creature-gear','mythic-gear','creature-combat','combat','expedition-rules','progression','hero-roster'])
  require('../'+name+'.js');
const game=()=>({player:Progress.newPlayer(),stage:1,rng:()=>.99999});

test('one payment per offer, independent pilots, decline never credits scrap',()=>{
  const a=game(),b=game(),p=a.player;
  p.scrap=Progress.drawCost-1;
  assert.equal(Progress.exchange(a,'draw'),false);
  p.scrap=2*Progress.drawCost;
  assert.ok(Progress.exchange(a,'draw'));
  const offer=p.weaponOffer;
  assert.ok(!Combat.guns[offer.id].forgeTier&&!p.guns.some(w=>w.id===offer.id));
  assert.equal(Progress.exchange(a,'draw'),false);
  assert.equal(Progress.exchange(b,'accept'),false);
  assert.ok(Progress.exchange(a,'decline'));
  assert.equal(p.scrap,Progress.drawCost);
  assert.equal(p.guns.length,1);
  assert.equal(Progress.exchange(a,'accept'),false);
});

test('scrapping preserves slot indices, protects the final weapon and returns chips',()=>{
  for(let n=2;n<=4;n++)for(let remove=0;remove<n;remove++)for(const selected of [0,1]){
    const g=game(),p=g.player;
    p.guns=Array.from({length:n},(_,i)=>Combat.makeGun(i));
    p.ready=[n-1,0];p.selected=selected;
    const old=p.guns[remove],chip=Combat.compatibleChips(old.id)[0];
    old.chip=chip;old.upgradeLevel=2;
    assert.ok(Progress.exchange(g,'scrap',remove));
    assert.equal(p.scrap,20);assert.deepEqual(p.chips,[chip]);
    assert.ok(Combat.currentGun(g));assert.ok(!p.guns.includes(old));
    assert.notEqual(p.ready[0],p.ready[1]);
    assert.ok(p.ready.every(i=>i===-1||p.guns[i]));
    if(n===2)assert.equal(Progress.exchange(g,'scrap',0),false);
  }
});

test('full inventory needs a valid replacement, pays once and returns the displaced chip',()=>{
  const g=game(),p=g.player;
  p.guns=[0,1,2,3].map(i=>Combat.makeGun(i));p.ready=[2,1];
  const old=p.guns[2];old.chip=Combat.compatibleChips(old.id)[0];
  p.scrap=Progress.drawCost;
  assert.ok(Progress.exchange(g,'draw'));
  const offer=p.weaponOffer;
  assert.equal(Progress.exchange(g,'accept'),false);
  assert.equal(Progress.exchange(g,'accept',4),false);
  assert.ok(Progress.exchange(g,'accept',2));
  assert.equal(Combat.currentGun(g),offer);
  assert.deepEqual(p.chips,[old.chip]);
  assert.equal(Progress.exchange(g,'accept',2),false);
  assert.equal(p.scrap,Progress.scrapValue(old));
});

test('paid roll survives checkpoint JSON and portable hero export, including exact affixes',()=>{
  const g=game(),p=g.player;
  p.scrap=Progress.drawCost;
  assert.ok(Progress.exchange(g,'draw'));
  assert.deepEqual(JSON.parse(JSON.stringify(p)).weaponOffer,p.weaponOffer);
  const packet=HeroRoster.exportJSON(HeroRoster.save(p,'Salvager').id);
  records.clear();
  const q=HeroRoster.load(HeroRoster.importJSON(packet).id);
  assert.equal(q.scrap,0);
  assert.ok(Progress.exchange({...g,player:q},'accept'));
  assert.deepEqual(q.guns[1],p.weaponOffer);
  assert.deepEqual(q.ready,[0,1]);
  assert.ok(!q.weaponOffer);
});
