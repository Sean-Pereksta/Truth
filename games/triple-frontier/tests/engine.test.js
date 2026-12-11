'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {DECKS,CARDS,createGame,applyAction,viewFor,resultOf} = require('../engine');

const issue = (g,s,type,data={}) => applyAction(g,s,{type,...data});
const commit = g => { issue(g,0,'commit'); issue(g,1,'commit'); };
const place = (g,s,u,lane) => issue(g,s,'place',{unit:u,lane});
const choose = (g,s,option) => issue(g,s,'choose',{option});

function fixture(round=4) {
  const g=createGame(['vanguard','airwing']);
  Object.assign(g,{units:{},hand:[[],[]],pile:[[],[]],round,supply:[25,25]});
  let id=0;
  function add(s,cardId,zone,lane=0,bonus=0) {
    const u=++id;
    g.units[u]={u,id:cardId,bonus,ready:zone==='board'};
    const target=zone==='board'?g.board[s][lane]:g[zone][s];
    target.push(u);
    return u;
  }
  return {g,add};
}

test('the six sixteen-card decks collectively field every original and new unit',()=>{
  assert.equal(DECKS.length,6);
  assert.equal(Object.keys(CARDS).length,78);
  assert.deepEqual(new Set(DECKS.flatMap(d=>d.cards)),new Set(Object.keys(CARDS)));
  for (const d of DECKS) assert.equal(d.cards.length,16);
});

test('planning preserves secrecy, enforces seat, budget, capacity, Abrahm, lock and undo',()=>{
  const {g,add}=fixture();
  const tank=add(1,'tank','hand'), rifle=add(1,'rifle','hand'), bunker=add(0,'bunker','hand');
  add(1,'abrahm','board',2);
  for(let i=0;i<5;i++) add(1,'rifle','board',1);
  g.supply[0]=1;
  const before=viewFor(g,0);
  assert.throws(()=>place(g,0,tank,0));
  assert.throws(()=>place(g,1,rifle,2));
  assert.throws(()=>place(g,1,rifle,1));
  assert.throws(()=>place(g,1,rifle,'0'));
  assert.throws(()=>place(g,0,bunker,0));
  place(g,1,tank,0);
  assert.deepEqual(viewFor(g,0),before);
  add(0,'scanner','board',0);
  assert.deepEqual(viewFor(g,0).enemyOrders,[{lane:0,id:'tank'}]);
  issue(g,1,'undo');
  assert.deepEqual(viewFor(g,0).enemyOrders,[]);
  assert.equal(g.spent[1],0);
  issue(g,1,'commit');
  assert.throws(()=>place(g,1,rifle,0));
  assert.throws(()=>issue(g,1,'undo'));
  assert.throws(()=>issue(g,1,'commit'));
});

test('bunker absorbs effective strength without discard, rescue or destruction effects',()=>{
  const {g,add}=fixture();
  const bunker=add(0,'bunker','hand');
  add(0,'commander','board');
  const rifle=add(0,'rifle','board',0,1);
  add(0,'medic','board');
  add(1,'planner','board');
  add(1,'infantry','pile');
  add(1,'infantry','pile');
  place(g,0,bunker,0); commit(g);
  assert.ok(viewFor(g,0).prompt.skip);
  assert.equal(viewFor(g,1).prompt,null);
  assert.throws(()=>choose(g,1,0));
  assert.throws(()=>choose(g,0,999));
  const option=viewFor(g,0).prompt.options.findIndex(x=>x.id==='rifle');
  choose(g,0,option);
  assert.equal(g.units[bunker].bonus,7);
  assert.ok(![...g.board[0][0],...g.hand[0],...g.discard[0]].includes(rifle));
  assert.equal(g.hand[1].length,1);
  assert.equal(g.round,5);
});

test('shock denies one opponent planning round and deployment by reveal; clears for next round',()=>{
  const {g,add}=fixture();
  const shock=add(0,'shockmortar','hand'), ground=add(1,'infantry','hand');
  place(g,0,shock,0); commit(g);
  assert.equal(g.round,5);
  assert.deepEqual(viewFor(g,1).hand.find(c=>c.u===ground).legalLanes,[1,2]);
  assert.throws(()=>place(g,1,ground,0));
  assert.deepEqual(viewFor(g,1).blocked[1],[5,0,0]);
  // Simulate an already queued reveal at the blocked front. A hand summon obeys its restriction.
  g.phase='resolve';
  const junker=add(1,'junker','board');
  g.todo=[{kind:'reveal',s:1,u:junker},{kind:'advance'}];
  g.prompt={s:0,message:'Continue',options:[],skip:true};
  choose(g,0,-1);
  assert.equal(g.round,6);
  assert.ok(g.hand[1].includes(ground));
  assert.ok(viewFor(g,1).hand.find(c=>c.u===ground).legalLanes.includes(0));
});

test('discard, reveal and delayed attack chains survive a full JSON round trip',()=>{
  let {g,add}=fixture();
  const panzer=add(0,'panzer','hand'), rifle=add(0,'rifle','hand');
  const enemy=add(1,'infantry','board');
  place(g,0,panzer,0); commit(g);
  let v=viewFor(g,0);
  assert.equal(v.prompt.options[0].id,'rifle');
  g=JSON.parse(JSON.stringify(g));
  choose(g,0,0);
  assert.equal(viewFor(g,0).prompt.options[0].id,'infantry');
  choose(g,0,0);
  assert.ok(g.discard[0].includes(rifle));
  assert.ok(g.discard[1].includes(enemy));
  assert.equal(g.phase,'plan');
});

test('Dingo gets an endgame move, front majority beats raw power, only finalized match has a result',()=>{
  const {g,add}=fixture(7);
  add(0,'dingo','board',0); add(0,'rifle','board',1);
  add(1,'goliath','board',0); add(1,'tank','board',0);
  commit(g);
  assert.equal(resultOf(g),null);
  const pick=viewFor(g,0).prompt.options.findIndex(c=>c.lane===2);
  choose(g,0,pick);
  assert.deepEqual(resultOf(g),{winner:0});
  assert.throws(()=>issue(g,0,'resign'));
});

function generator(seed) {
  return () => {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/0x100000000;
  };
}

test('all deck pairings finish with legal, bounded and reconnectable state',()=>{
  const rng=generator(514);
  let battles=0, decisionCount=0;
  for(const a of DECKS) for(const b of DECKS) {
    let g=createGame([a.id,b.id],{tactical:true,seed:a.id+'-'+b.id});
    let inputs=0;
    while(g.phase!=='finished') {
      assert.ok(++inputs<250,'match should make progress');
      g=JSON.parse(JSON.stringify(g));
      if(g.phase==='resolve') {
        const s=g.prompt.s, p=viewFor(g,s).prompt;
        assert.equal(viewFor(g,1-s).prompt,null);
        assert.ok(p.options.length);
        choose(g,s,p.skip && rng()<0.12 ? -1 : Math.floor(rng()*p.options.length));
        decisionCount++;
      } else {
        const s=g.committed[0]?1:0, v=viewFor(g,s);
        const legal=v.hand.filter(c=>c.legalLanes.length);
        if (legal.length) {
          const c=legal[Math.floor(rng()*legal.length)];
          place(g,s,c.u,c.legalLanes[Math.floor(rng()*c.legalLanes.length)]);
        } else issue(g,s,'commit');
      }
      for(const row of g.board.flat()) assert.ok(row.length<=5);
      const zones=[...g.board.flat(2),...g.hand.flat(),...g.discard.flat(),...g.pile.flat()];
      if(g.phase==='plan') zones.push(...g.orders.flat().map(o=>o.u));
      assert.equal(new Set(zones).size,zones.length);
      assert.ok(JSON.stringify(g).length<64000);
    }
    assert.equal(g.round,7);
    assert.ok(resultOf(g));
    battles++;
  }
  assert.equal(battles,36);
  assert.ok(decisionCount>80);
});


test('Node and browser peers replay a seeded battle, including Scout, through a reconnect',()=>{
  const vm=require('node:vm');
  const fs=require('node:fs');
  const path=require('node:path');
  const otherRuntime=vm.createContext({});
  for(const file of ['catalog.js','index.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../engine',file),'utf8'),otherRuntime);
  }
  const browser=otherRuntime.TripleFrontierEngine;
  const opts={seed:'S7-König-独立',tactical:true};
  const nodeGame=createGame(['armored','signals'],opts);
  let browserGame=browser.createMatch('armored','signals',opts);
  const compare=()=>assert.equal(JSON.stringify(nodeGame),JSON.stringify(browserGame));
  compare();
  const different=createGame(['armored','signals'],{tactical:true,seed:'another-seed'});
  assert.notDeepEqual(nodeGame.pile,different.pile);
  const mirror=(s,a)=>{
    applyAction(nodeGame,s,a);
    browserGame=JSON.parse(JSON.stringify(browserGame));
    browser.applyAction(browserGame,s,a);
    compare();
    assert.equal(JSON.stringify(viewFor(nodeGame,s)),JSON.stringify(browser.viewFor(browserGame,s)));
  };
  // Give both simulations a deployed Scout to exercise random private intel
  // even when a particular seed places the actual card late in the pile.
  for(const game of [nodeGame,browserGame]) {
    const scout=Object.values(game.units).find(c=>c.id==='scout').u;
    game.hand[0]=game.hand[0].filter(u=>u!==scout);
    game.pile[0]=game.pile[0].filter(u=>u!==scout);
    game.board[0][0].push(scout);
    game.units[scout].ready=true;
  }
  let sawScout=false, moves=0;
  while(nodeGame.phase!=='finished') {
    assert.ok(++moves<200);
    if(nodeGame.prompt) {
      mirror(nodeGame.prompt.s,{type:'choose',option:0});
    } else {
      const s=nodeGame.committed[0]?1:0;
      const u=viewFor(nodeGame,s).hand.find(c=>c.legalLanes.length);
      if(u) mirror(s,{type:'place',unit:u.u,lane:u.legalLanes[0]});
      else mirror(s,{type:'commit'});
    }
    if (viewFor(nodeGame,0).logs.some(line=>line.startsWith('Scout spotted'))) sawScout=true;
  }
  assert.ok(sawScout);
  assert.deepEqual(resultOf(nodeGame),JSON.parse(JSON.stringify(browser.resultOf(browserGame))));
});

test('legacy custom starters remain fixed through replay and support a mixed premade seat', () => {
  const custom = {id:'abc01234567890123456',name:'River Patrol',cards:Array(16).fill('rifle')};
  const setup = {seed:'public-library',mode:'campaign'};
  const game = createGame([custom,'siege'],setup);
  const restored = createGame(JSON.parse(JSON.stringify([custom,'siege'])),setup);
  custom.cards.fill('infantry');
  assert.ok(viewFor(game,0).hand.every(card=>card.id==='rifle'));
  assert.deepEqual(viewFor(game,0),viewFor(restored,0));
  assert.deepEqual(viewFor(game,0).campaign.deckSizes,[16,16]);
  assert.throws(()=>createGame([{cards:Array(16).fill('unknown')},'siege'],setup));
  assert.throws(()=>createGame([{cards:['rifle']},'siege'],setup));
});

test('custom deck values match Firestore and all six starter decks fit', () => {
  const {CARDS, DECKS, DECK_BUDGET, MAX_COPIES, deckTotals, customDeckProblem} = require('../engine/catalog');
  const rules = require('node:fs').readFileSync(require('node:path').join(__dirname,'../firestore.threefronts.rules'),'utf8');
  const map = rules.split('function tfDeckValues()')[1].split('};')[0];
  const firestoreValues = Object.fromEntries([...map.matchAll(/'(\w+)':(\d+)/g)].map(([,id,v])=>[id,Number(v)]));
  assert.deepEqual(firestoreValues,Object.fromEntries(Object.values(CARDS).map(c=>[c.id,c.deckValue])));
  assert.equal(DECK_BUDGET,36);
  assert.equal(MAX_COPIES,2);
  for (const deck of DECKS) assert.equal(customDeckProblem(deck.cards),'',deck.name);
  const exact=DECKS.find(d=>d.id==='siege').cards;
  assert.equal(deckTotals(exact).value,36);
  assert.match(customDeckProblem(exact.map(id=>id==='infantry'?'firefly':id)),/Reduce deck value by 1 /);
  assert.match(customDeckProblem(Array(16).fill('infantry')),/14 extra copies of Infantry/);
  assert.match(customDeckProblem(exact.slice(1)),/16 cards/);
});
