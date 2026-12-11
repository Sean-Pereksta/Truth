// With the Firebase Web SDK available to Node and a local Firestore emulator running:
// FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node tests/campaign-history.cjs
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {initializeApp,deleteApp} = require('firebase/app');
const dbAPI = require('firebase/firestore');
const transport = require('../client/firestore-game.js');
const engine = require('../engine');

const endpoint = process.env.FIRESTORE_EMULATOR_HOST || '';
if (!/^127\.0\.0\.1:\d+$/.test(endpoint)) throw Error('Start the local Firestore emulator first.');
const port = Number(endpoint.split(':')[1]);
const project = process.env.GCLOUD_PROJECT || 'magic-servers-1ca0c';
const accounts = [];
function seat(uid) {
  const app = initializeApp({projectId:project,apiKey:'test',appId:'1:1:web:test'},randomUUID());
  const db = dbAPI.getFirestore(app);
  dbAPI.connectFirestoreEmulator(db,'127.0.0.1',port,{mockUserToken:{sub:uid}});
  const store = transport.create({db,dbAPI,uid});
  const x = {app,db,uid,store,stop:null,room:null,view:null,failure:null};
  x.command = (op,body={}) => store.call({op,requestId:randomUUID(),...body});
  x.watch = id => {
    x.stop?.();
    x.stop = store.watchRoom(id,(room,meta)=>{
      if (!meta.fromCache) { x.room=room; x.view=JSON.parse(room.viewJson); }
    },error=>{ x.failure=error; });
  };
  accounts.push(x);
  return x;
}
const wait = ms => new Promise(ok=>setTimeout(ok,ms));
async function synced(a,b,min) {
  for (let n=0;n<500;n++) {
    if (a.failure || b.failure) throw a.failure || b.failure;
    if (a.room?.revision>=min && a.room.revision===b.room?.revision) return;
    await wait(15);
  }
  throw Error('Clients did not synchronize revision '+min);
}
function emulatorValue(value) {
  if (Array.isArray(value)) return {arrayValue:{values:value.map(emulatorValue)}};
  if (typeof value==='number') return {integerValue:String(value)};
  if (typeof value==='string') return {stringValue:value};
  return {mapValue:{fields:Object.fromEntries(Object.entries(value).map(([k,v])=>[k,emulatorValue(v)]))}};
}
async function seedHistory(id,events,revision) {
  // Seed legal tie battles locally so the test exercises the costly 257th
  // action, the immutable archive, and reconnects without 256 network turns.
  const path='http://127.0.0.1:'+port+'/v1/projects/'+project+'/databases/(default)/documents/threeFrontsRooms/'+id;
  const fields={events:emulatorValue(events),revision:emulatorValue(revision)};
  const r=await fetch(path+'?updateMask.fieldPaths=events&updateMask.fieldPaths=revision',{
    method:'PATCH',headers:{Authorization:'Bearer owner','content-type':'application/json'},body:JSON.stringify({fields})
  });
  assert.equal(r.status,200,await r.text());
}
async function setEmulatorRules(file) {
  const r=await fetch('http://127.0.0.1:'+port+'/emulator/v1/projects/'+project+':securityRules',{
    method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({
      rules:{files:[{name:'firestore.rules',content:fs.readFileSync(file,'utf8')}]}
    })
  });
  assert.equal(r.status,200,await r.text());
}
const denied = p=>assert.rejects(p,e=>e.code==='permission-denied');
(async()=>{
  const a=seat(randomUUID()),b=seat(randomUUID()),out=seat(randomUUID());
  await Promise.all([a.command('profile'),b.command('profile')]);
  const {roomId:id}=await a.command('create',{mode:'campaign',name:'Host',roomName:'History test',deckId:'vanguard'});
  await b.command('join',{roomId:id,name:'Guest',deckId:'raiders'});
  const roomRef=dbAPI.doc(a.db,'threeFrontsRooms',id);
  const refGame=engine.createGame(['vanguard','raiders'],{mode:'campaign',seed:(await dbAPI.getDocFromServer(roomRef)).data().seed});
  const projected = seat=>JSON.parse(JSON.stringify(engine.viewFor(refGame,seat)));
  const events=[];
  function nextMove() {
    if (refGame.phase==='plan') return {type:'commit',seat:refGame.committed[0]?1:0,option:-1};
    if (refGame.phase==='reward') return {type:'choose',seat:refGame.campaign.picks[0]===null?0:1,option:1};
    return {type:'choose',seat:refGame.prompt.s,option:refGame.prompt.skip?-1:0};
  }
  while (events.length<256) {
    const move=nextMove();
    engine.applyAction(refGame,move.seat,move);
    events.push({...move,orders:[],requestId:randomUUID()});
  }
  await seedHistory(id,events,257);
  a.watch(id); b.watch(id);
  await synced(a,b,257);
  assert.equal(a.room.mode,'campaign');
  assert.ok(a.view.campaign.battle>=10);
  assert.deepEqual(a.view,projected(0));
  assert.deepEqual(a.view.campaign.wins,[0,0]);
  const first={...nextMove(),orders:[],requestId:randomUUID()};
  const writer=first.seat?b:a;
  const writerRef=dbAPI.doc(writer.db,'threeFrontsRooms',id);
  const pageRef=dbAPI.doc(writerRef,'campaignPages','p257');
  const raw=(await dbAPI.getDocFromServer(roomRef)).data();
  function tryForged(events) {
    const batch=dbAPI.writeBatch(writer.db);
    batch.set(pageRef,{previous:'',events});
    batch.update(writerRef,{archive:'p257',events:[first],revision:258,updatedAt:dbAPI.serverTimestamp()});
    return batch.commit();
  }
  await denied(tryForged(raw.events.slice(1)));
  await denied(dbAPI.updateDoc(writerRef,{archive:'p257',events:[first],revision:258,updatedAt:dbAPI.serverTimestamp()}));
  const roll={roomId:id,revision:257,action:first,requestId:first.requestId};
  // Optional migration check against a saved copy of the previously deployed
  // rules. This changes only the loopback emulator, then restores its rules.
  if (process.env.CAMPAIGN_PREVIOUS_RULES) {
    await setEmulatorRules(process.env.CAMPAIGN_PREVIOUS_RULES);
    try {
      await assert.rejects(writer.command('act',roll),e=>e.code==='campaign-history-permission');
      const saved=(await dbAPI.getDocFromServer(roomRef)).data();
      assert.deepEqual(saved.events,raw.events);
      assert.equal(saved.revision,257);
    } finally {
      await setEmulatorRules(path.join(__dirname,'../firestore.rules'));
    }
  }
  await writer.command('act',roll);
  engine.applyAction(refGame,first.seat,first);
  await synced(a,b,258);
  assert.deepEqual(a.view,projected(0));
  assert.equal((await dbAPI.getDocFromServer(pageRef)).data().events.length,256);
  assert.equal((await dbAPI.getDocFromServer(roomRef)).data().events.length,1);
  assert.equal((await writer.command('act',roll)).revision,258);
  await denied(dbAPI.deleteDoc(pageRef));
  await denied(dbAPI.updateDoc(pageRef,{previous:'p999'}));
  await denied(dbAPI.getDocFromServer(dbAPI.doc(out.db,'threeFrontsRooms',id,'campaignPages','p257')));
  await denied(dbAPI.getDocs(dbAPI.collection(out.db,'threeFrontsRooms',id,'campaignPages')));
  // Fresh store has no in-memory history. It must reach the identical position and
  // recognize an old request ID even after that request moves into another document.
  const resumed=seat(b.uid);
  resumed.watch(id);
  await synced(a,resumed,258);
  assert.deepEqual(resumed.view,b.view);
  const past=events.find(e=>e.seat===1);
  assert.equal((await resumed.command('act',{roomId:id,revision:1,requestId:past.requestId,action:{type:'commit'}})).revision,258);
  const next=nextMove();
  await (next.seat?resumed:a).command('act',{roomId:id,revision:258,action:next});
  engine.applyAction(refGame,next.seat,next);
  await synced(a,resumed,259);
  assert.deepEqual(resumed.view,projected(1));
  const secondPage=(await dbAPI.getDocFromServer(roomRef)).data().events;
  while (secondPage.length<256) {
    const move=nextMove();
    engine.applyAction(refGame,move.seat,move);
    secondPage.push({...move,orders:[],requestId:randomUUID()});
  }
  await seedHistory(id,secondPage,513);
  await synced(a,resumed,513);
  const boundary=nextMove();
  await (boundary.seat?resumed:a).command('act',{roomId:id,revision:513,action:boundary});
  engine.applyAction(refGame,boundary.seat,boundary);
  await synced(a,resumed,514);
  const page2=(await dbAPI.getDocFromServer(dbAPI.doc(roomRef,'campaignPages','p513'))).data();
  assert.equal(page2.previous,'p257');
  assert.deepEqual(page2.events,secondPage);
  const cold=seat(a.uid);
  cold.watch(id);
  await synced(cold,resumed,514);
  assert.deepEqual(cold.view,projected(0));
  assert.ok(cold.view.campaign.battle>15);
  const oldest=events.find(e=>e.seat===0);
  assert.equal((await cold.command('act',{roomId:id,revision:1,requestId:oldest.requestId,action:{type:'commit'}})).revision,514);
  const profile=(await dbAPI.getDocFromServer(dbAPI.doc(a.db,'threeFrontsPlayers',a.uid))).data();
  assert.equal(profile.activeRoom,id);
  assert.deepEqual([profile.elo,profile.wins,profile.losses,profile.draws],[1000,0,0,0]);
  console.log('PASS: 513 legal campaign events, accumulated decks, chained rollovers, replay after reconnect, idempotent retries, unchanged Elo, and immutable member-only history.');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
  for (const a of accounts) {a.stop?.();await dbAPI.terminate(a.db);await deleteApp(a.app);}
});
