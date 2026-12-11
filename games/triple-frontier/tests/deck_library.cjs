/* Run with Firebase Auth + Firestore emulators and the Firebase JS SDK installed. */
'use strict';
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {initializeApp,deleteApp} = require('firebase/app');
const authAPI = require('firebase/auth');
const dbAPI = require('firebase/firestore');
const transport = require('../client/firestore-game');
const {DECKS} = require('../engine/catalog');

async function guest() {
  const app = initializeApp({projectId:'magic-servers-1ca0c',apiKey:'local'},randomUUID());
  const auth = authAPI.getAuth(app);
  authAPI.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  const db = dbAPI.getFirestore(app);
  dbAPI.connectFirestoreEmulator(db,'127.0.0.1',8080);
  const {user:{uid}} = await authAPI.signInAnonymously(auth);
  return {app,db,store:transport.create({db,dbAPI,uid})};
}

(async () => {
  const owner=await guest(), visitor=await guest();
  try {
    const published=[];
    for (let i=0;i<23;i++) {
      const draft={id:owner.store.newDeckId(),name:'Reserve River '+i,cards:DECKS.find(d=>d.id==='vanguard').cards,version:0};
      const saved=await owner.store.publishDeck(draft,'Captain');
      published.push(saved.id);
      if (i===0) assert.equal((await owner.store.publishDeck(draft,'Captain')).version,1);
    }
    for (const search of ['', 'Riv']) {
      const a=await visitor.store.listDecks({search});
      assert.equal(a.decks.length,20);
      const b=await visitor.store.listDecks({search,after:a.after});
      assert.equal(b.after,null);
      assert.deepEqual([...a.decks,...b.decks].map(d=>d.id).sort(),[...published].sort());
    }
    assert.equal((await visitor.store.listDecks({mine:true})).decks.length,0);
    const ref=dbAPI.doc(visitor.db,'threeFrontsDecks',published[0]);
    const denied=e=>e.code==='permission-denied';
    await assert.rejects(dbAPI.updateDoc(ref,{version:2,updatedAt:dbAPI.serverTimestamp()}),denied);
    const own=dbAPI.doc(owner.db,'threeFrontsDecks',published[0]);
    await assert.rejects(dbAPI.updateDoc(own,{cards:['infantry'],version:2,updatedAt:dbAPI.serverTimestamp()}),denied);
    const atBudget=DECKS.find(d=>d.id==='siege').cards;
    const oneOver=atBudget.map(id=>id==='infantry' ? 'firefly' : id);
    const threeCopies=[...DECKS[0].cards];
    threeCopies[15]='infantry';
    for (const cards of [oneOver,threeCopies,atBudget.map(id=>id==='mine' ? 'unknown' : id)]) {
      await assert.rejects(dbAPI.updateDoc(own,{cards,version:2,updatedAt:dbAPI.serverTimestamp()}),denied);
      await assert.rejects(owner.store.publishDeck({id:published[0],name:'Reserve',cards,version:1},'Captain'),
        e=>e.code==='invalid-argument');
    }
    const revision={id:published[0],name:'South Air Wing',cards:DECKS.find(d=>d.id==='siege').cards,version:1};
    assert.equal((await owner.store.publishDeck(revision,'Captain')).version,2);
    assert.deepEqual((await visitor.store.listDecks({search:'wing'})).decks.map(d=>d.id),[revision.id]);
    await assert.rejects(owner.store.publishDeck({...revision,name:'Outdated edit'},'Captain'),e=>e.code==='failed-precondition');
    console.log('PASS: bounded pagination, partial-name search, author-only changes, validated cards, save retries and stale edits.');
  } finally { await Promise.all([owner,visitor].map(p=>deleteApp(p.app))); }
})().catch(error=>{console.error(error);process.exitCode=1;});
