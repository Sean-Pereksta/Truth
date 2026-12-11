/* Triple Frontier's two-seat Firestore transport. Each device replays the same
 * seeded rules engine. Uncommitted orders stay in that device's local draft. */
(function (scope, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../engine'));
  else scope.ThreeFrontsStore = factory(scope.TripleFrontierEngine);
})(globalThis, function (engine) {
  'use strict';

  const codeChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const noVote = -2;
  const maxEvents = 256;
  const tiers = [[0,'Recruit','◇'],[900,'Corporal','❯'],[1100,'Sergeant','❯❯'],
    [1300,'Lieutenant','✦'],[1500,'Captain','✦✦'],[1700,'Colonel','✪'],[1900,'Marshal','♜']];
  function rank(elo) {
    const [, name, badge] = tiers.slice().reverse().find(([low]) => elo >= low);
    return {rank:name, badge};
  }
  function ratings(r, winner) {
    const expected = Math.round(32 / (1 + 10 ** ((r.guestElo - r.hostElo) / 400)));
    const actual = winner === 0 ? 32 : winner === 1 ? 0 : 16;
    const delta = Math.max(-Math.min(r.hostElo,10000-r.guestElo), Math.min(Math.min(r.guestElo,10000-r.hostElo),actual-expected));
    return [r.hostElo,r.guestElo].map((before, seat) => {
      const after = before + (seat === 0 ? delta : -delta);
      return {before,after,delta:after-before,...rank(after)};
    });
  }
  const blankProfile = () => ({elo:1000,wins:0,losses:0,draws:0,activeRoom:'',lastRoom:''});
  const decorate = p => ({...p,...rank(p.elo)});
  function fail(code, message) { throw Object.assign(new Error(message), {code}); }
  function textLabel(value, max, label) {
    const s = typeof value === 'string' ? value.trim().normalize('NFC') : '';
    if (!s || s.length > max || /[<>\p{Cc}\p{Cf}]/u.test(s)) fail('invalid-argument','Enter a valid '+label+'.');
    return s;
  }
  function checkId(id) {
    if (!/^[A-HJ-NP-Z2-9]{7}$/.test(id || '')) fail('invalid-argument','Enter a seven-character room code.');
  }
  function randomSeed() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2,'0')).join('');
  }
  async function codeFor(uid, requestId) {
    // Stable after a lost acknowledgement, including retry in another tab.
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid+'|'+requestId)));
    return Array.from(bytes.slice(0,7), n=>codeChars[n % codeChars.length]).join('');
  }
  const asMillis = t => typeof t?.toMillis === 'function' ? t.toMillis() : new Date(t).getTime();
  const response = r => ({roomId:r.roomId,status:r.status,revision:r.revision});
  function seatOf(r, uid) {
    if (r.host === uid) return 0;
    if (r.guest === uid) return 1;
    fail('permission-denied','You do not have a seat at this table.');
  }
  function applyEvent(state, event) {
    if (event.type === 'commit') {
      if (state.phase !== 'plan' || state.committed[event.seat]) throw Error('Orders are already locked.');
      for (const order of event.orders) engine.applyAction(state,event.seat,{type:'place',unit:order.unit,lane:order.lane});
      engine.applyAction(state,event.seat,{type:'commit'});
    } else if (event.type === 'choose') {
      engine.applyAction(state,event.seat,{type:'choose',option:event.option});
    } else throw Error('Unknown event.');
  }
  function replay(r) {
    let state = engine.createGame([r.hostDeck,r.guestDeck],{seed:r.seed});
    for (const event of r.events) {
      // Partial placement from an invalid event must never affect the position.
      const next = structuredClone(state);
      try { applyEvent(next,event); state = next; } catch { /* Ignore illegal orders on both devices. */ }
    }
    return state;
  }

  function create({db,dbAPI,uid}) {
    const {doc,collection,runTransaction,query,where,orderBy,limit,onSnapshot,serverTimestamp,increment,arrayUnion,getDocFromServer} = dbAPI;
    const player = id => doc(db,'threeFrontsPlayers',id);
    const roomRef = id => doc(db,'threeFrontsRooms',id);
    const lobby = id => doc(db,'threeFrontsLobbies',id);
    const drafts = new Map();
    const active = new Map();
    const observers = new Map();
    const settling = new Set();
    const recheckAgreement = new Set();
    function draftKey(id) { return 'threefronts.orders.v1.'+uid+'.'+id; }
    function getDraft(id) {
      if (!drafts.has(id)) {
        try { drafts.set(id, JSON.parse(globalThis.localStorage?.getItem(draftKey(id)) || 'null')); }
        catch { drafts.set(id,null); }
      }
      return drafts.get(id);
    }
    function storeDraft(id, draft) {
      drafts.set(id,draft);
      try {
        if (draft) globalThis.localStorage?.setItem(draftKey(id),JSON.stringify(draft));
        else globalThis.localStorage?.removeItem(draftKey(id));
      } catch { /* In-memory drafts also work when device storage is unavailable. */ }
    }
    function withDraft(r, g, seat) {
      const draft = getDraft(r.roomId);
      if (r.status !== 'playing' || g.phase !== 'plan' || g.committed[seat] || draft?.round !== g.round) return [];
      const orders = Array.isArray(draft.orders) ? draft.orders.slice(0,12) : [];
      const applied = [];
      for (const order of orders) {
        try {
          engine.applyAction(g,seat,{type:'place',unit:order.unit,lane:order.lane});
          applied.push(order);
        } catch { break; }
      }
      return applied;
    }
    function render(r) {
      const seat = seatOf(r,uid);
      const players = [{name:r.hostName,deckId:r.hostDeck,elo:r.hostElo,...rank(r.hostElo)}];
      if (r.guest) players.push({name:r.guestName,deckId:r.guestDeck,elo:r.guestElo,...rank(r.guestElo)});
      let view = null;
      if (r.guest) {
        const g = replay(r);
        if (r.status === 'finished' && r.reason === 'forfeit' && g.phase !== 'finished') {
          engine.applyAction(g,1-r.winner,{type:'resign'});
        }
        withDraft(r,g,seat);
        view = engine.viewFor(g,seat);
      }
      const result = r.status === 'finished' ? {
        winner:r.winner === -1 ? null : r.winner, reason:r.reason, ratings:ratings(r,r.winner),
      } : null;
      return {
        ...response(r),roomName:r.roomName,updatedAt:r.updatedAt,seat,players,result,
        viewJson:view ? JSON.stringify(view) : null,
        awaitingAgreement:r.status === 'playing' && view?.phase === 'finished',
      };
    }
    function emit(id) {
      const obs = observers.get(id), cached = active.get(id);
      if (obs && cached) obs.next(render(cached.data),{fromCache:cached.fromCache});
    }
    async function profile() {
      return runTransaction(db,async tx => {
        const ref = player(uid), snap = await tx.get(ref);
        if (snap.exists()) return decorate(snap.data());
        const fresh = blankProfile();
        tx.set(ref,fresh);
        return decorate(fresh);
      });
    }
    function finish(tx, r, winner, reason) {
      const updated = {...r,status:'finished',winner,reason,revision:r.revision+1};
      tx.update(roomRef(r.roomId), {status:'finished',winner,reason,revision:updated.revision,updatedAt:serverTimestamp()});
      ratings(r,winner).forEach((rating,seat) => {
        const counter = winner === -1 ? 'draws' : winner === seat ? 'wins' : 'losses';
        tx.update(player(seat ? r.guest : r.host),{activeRoom:'',lastRoom:r.roomId,elo:rating.after,[counter]:increment(1)});
      });
      return updated;
    }
    async function agree(id) {
      if (settling.has(id)) {
        recheckAgreement.add(id);
        return;
      }
      settling.add(id);
      try {
        // A peer can have recorded their agreement while this browser was away.
        // Each pass advances at most one legal transition: our vote, then settlement.
        for (let pass=0;pass<2;pass++) {
          const voted = await runTransaction(db,async tx => {
            const ref = roomRef(id), snap = await tx.get(ref);
            if (!snap.exists()) return false;
            const r=snap.data(), seat=seatOf(r,uid);
            if (r.status !== 'playing') return false;
            const outcome=engine.resultOf(replay(r));
            if (!outcome) return false;
            const winner=outcome.winner ?? -1;
            const field=seat===0?'hostVote':'guestVote';
            if (r[field] !== winner) {
              tx.update(ref,{[field]:winner,revision:increment(1),updatedAt:serverTimestamp()});
              return true;
            }
            if (r.hostVote === winner && r.guestVote === winner) finish(tx,r,winner,'battle');
            return false;
          });
          if (!voted) break;
        }
      } catch (err) {
        if (err.code !== 'permission-denied') throw err;
        // The other peer may finish the same atomic settlement before our
        // transaction's precondition is evaluated against the terminal room.
        const latest = await getDocFromServer(roomRef(id));
        if (!latest.exists() || latest.data().status !== 'finished') throw err;
      } finally {
        settling.delete(id);
        if (recheckAgreement.delete(id) && observers.has(id) && active.get(id)?.data.status === 'playing') {
          // A snapshot can arrive between our last transaction read and its completion.
          await agree(id);
        }
      }
    }
    function watchRoom(id,next,error) {
      checkId(id);
      const marker={next,error};
      observers.set(id,marker);
      const stop=onSnapshot(roomRef(id),{includeMetadataChanges:true},snap=>{
        try {
          if (!snap.exists()) {
            if (!snap.metadata.fromCache) fail('not-found','This room could not be found.');
            return;
          }
          const data=snap.data();
          active.set(id,{data,fromCache:snap.metadata.fromCache});
          const projection=render(data);
          next(projection,{fromCache:snap.metadata.fromCache});
          if (data.status==='finished' || data.status==='cancelled') storeDraft(id,null);
          if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites && projection.awaitingAgreement) {
            agree(id).catch(error);
          }
        } catch (err) { error(err); }
      },error);
      return () => {
        stop();
        if (observers.get(id)===marker) { observers.delete(id); active.delete(id); }
      };
    }
    function watchProfile(next,error) {
      return onSnapshot(player(uid),snap=>{if (snap.exists()) next(decorate(snap.data()),snap.metadata);},error);
    }
    function watchLobbies(next,error) {
      return onSnapshot(query(collection(db,'threeFrontsLobbies'),where('expiresAt','>',new Date()),
        orderBy('expiresAt','desc'),limit(50)),snap=>{
        next(snap.docs.map(d=>{const r=d.data();return {...r,roomId:d.id,hostRank:rank(r.hostElo).rank};}),snap.metadata);
      },error);
    }
    async function enter(cmd) {
      if (!engine.DECKS.some(d=>d.id===cmd.deckId)) fail('invalid-argument','Select a premade deck.');
      const name=textLabel(cmd.name,28,'commander name');
      const creating=cmd.op==='create';
      const id=creating ? await codeFor(uid,cmd.requestId) : cmd.roomId;
      checkId(id);
      const seed=creating ? randomSeed() : null;
      return runTransaction(db,async tx=>{
        const me=player(uid), pSnap=await tx.get(me);
        if (!pSnap.exists()) fail('failed-precondition','Reconnect to initialize your commander profile.');
        const p=pSnap.data(), ref=roomRef(id);
        if (p.activeRoom===id || (!p.activeRoom && p.lastRoom===id)) {
          const resume=await tx.get(ref);
          if (resume.exists() && (resume.data().host===uid || resume.data().guest===uid)) return response(resume.data());
        }
        if (p.activeRoom) fail('failed-precondition','Resume or leave your current room first.');
        let r;
        if (creating) {
          const roomName=cmd.roomName ? textLabel(cmd.roomName,40,'room name') : name+'’s table';
          r={roomId:id,roomName,status:'open',host:uid,guest:'',hostName:name,guestName:'',
            hostDeck:cmd.deckId,guestDeck:'',hostElo:p.elo,guestElo:1000,seed,revision:0,
            events:[],hostVote:noVote,guestVote:noVote,winner:noVote,reason:'',
            createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
          tx.set(ref,r);
          tx.set(lobby(id),{roomId:id,roomName,hostName:name,hostElo:p.elo,status:'open',
            createdAt:serverTimestamp(),expiresAt:new Date(Date.now()+24*60*60*1000)});
        } else {
          const match=await tx.get(ref), listing=await tx.get(lobby(id));
          if (!match.exists() || !listing.exists() || asMillis(listing.data().expiresAt)<=Date.now()) {
            fail('failed-precondition','This room has closed or expired.');
          }
          r=match.data();
          if (r.status!=='open' || r.host===uid) fail('failed-precondition','This seat is unavailable.');
          const changes={guest:uid,guestName:name,guestDeck:cmd.deckId,guestElo:p.elo,status:'playing',
            revision:r.revision+1,updatedAt:serverTimestamp()};
          tx.update(ref,changes); tx.delete(lobby(id));
          r={...r,...changes};
        }
        tx.update(me,{activeRoom:id,lastRoom:id});
        return response(r);
      });
    }
    async function localOrder(cmd,cached) {
      const r=cached?.data;
      if (!r || r.status!=='playing' || r.revision!==cmd.revision) fail('aborted','Check the latest battlefield and try again.');
      const seat=seatOf(r,uid), g=replay(r), orders=withDraft(r,g,seat);
      if (cmd.action.type==='place' && orders.length>=12) fail('failed-precondition','You can queue twelve units per turn.');
      engine.applyAction(g,seat,cmd.action);
      if (cmd.action.type==='undo') orders.pop();
      else orders.push({unit:cmd.action.unit,lane:cmd.action.lane});
      storeDraft(r.roomId,{round:g.round,orders});
      emit(r.roomId);
      return response(r);
    }
    async function write(cmd) {
      const id=cmd.roomId;
      checkId(id);
      const cached=active.get(id);
      if (cmd.op==='act' && ['place','undo'].includes(cmd.action?.type)) return localOrder(cmd,cached);
      const ref=roomRef(id);
      const expectedRound=cached?.data.guest && cached.data.revision === cmd.revision ? replay(cached.data).round : null;
      const committedDraft=getDraft(id);
      return runTransaction(db,async tx=>{
        const snap=await tx.get(ref);
        if (!snap.exists()) fail('not-found','This room could not be found.');
        const r=snap.data(), seat=seatOf(r,uid);
        if (cmd.op==='cancel') {
          if (r.status==='cancelled' && seat===0) return response(r);
          if (r.status!=='open' || seat!==0) fail('failed-precondition','Only the waiting host can close this room.');
          tx.update(ref,{status:'cancelled',revision:r.revision+1,updatedAt:serverTimestamp()});
          tx.delete(lobby(id));
          tx.update(player(uid),{activeRoom:'',lastRoom:id});
          return response({...r,status:'cancelled',revision:r.revision+1});
        }
        if (cmd.op==='forfeit') {
          if (r.status==='finished' && r.reason==='forfeit' && r.winner===1-seat) return response(r);
          if (r.status!=='playing') fail('failed-precondition','This match is already over.');
          return response(finish(tx,r,1-seat,'forfeit'));
        }
        if (r.events.some(e=>e.seat===seat && e.requestId===cmd.requestId)) return response(r);
        if (r.status!=='playing') fail('failed-precondition','This match is already over.');
        if (r.events.length>=maxEvents) fail('resource-exhausted','This room has reached its order limit.');
        const state=replay(r);
        const committing=cmd.action?.type==='commit';
        if (!committing && cmd.action?.type!=='choose') fail('invalid-argument','Unknown battle order.');
        // A simultaneous opposing commit does not invalidate our own prepared turn.
        if (r.revision!==cmd.revision && !(committing && expectedRound===state.round && state.phase==='plan' && !state.committed[seat])) {
          fail('aborted','The battlefield has changed. Check the current orders and try again.');
        }
        const event={seat,requestId:cmd.requestId,type:committing?'commit':'choose',
          orders:committing && committedDraft?.round===state.round ? committedDraft.orders : [],
          option:committing?-1:cmd.action.option};
        applyEvent(state,event);
        tx.update(ref,{events:arrayUnion(event),revision:increment(1),updatedAt:serverTimestamp()});
        return response({...r,revision:r.revision+1});
      });
    }
    async function call(cmd) {
      if (cmd?.op==='profile') return profile();
      if (!/^[A-Za-z0-9_-]{12,80}$/.test(cmd?.requestId || '')) fail('invalid-argument','Invalid request identifier.');
      if (cmd.op==='create' || cmd.op==='join') return enter(cmd);
      if (['act','cancel','forfeit'].includes(cmd.op)) return write(cmd);
      fail('invalid-argument','Unknown command.');
    }
    return {call,watchProfile,watchLobbies,watchRoom};
  }
  return {create};
});
