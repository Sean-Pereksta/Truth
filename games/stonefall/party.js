import {encode,expand} from './wire.js';
// Private, host-authoritative rooms. The solo game never loads the signaling client.
import {cleanBuild} from './build.js';
import {validKit} from './loadouts.js';

// Room IDs isolate incompatible snapshot layouts before a guest joins.
// Version 18 shares the open lava bed, collapsing bridges and updated movement.
const PREFIX = 'stonefall-v18-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const OFFLINE = 'Could not reach the room service. Check your connection or play solo.';
const TIMEOUT = 'Could not connect to the room. Check the code and network, then try again.';
const LOST = 'Lost connection to the host.';
let loading;
const peerClient = () => globalThis.peerjs?.Peer || globalThis.Peer;

function loadPeer() {
  if (peerClient()) return Promise.resolve(peerClient());
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
    script.referrerPolicy = 'no-referrer';
    const timer = setTimeout(finish, 10000);
    function finish() {
      clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      if (peerClient()) resolve(peerClient());
      else {
        loading = null;
        reject(new Error(OFFLINE));
      }
    }
    script.onload = script.onerror = finish;
    document.head.appendChild(script);
  });
  return loading;
}

export function cleanName(value) {
  const name = typeof value === 'string' ? value.replace(/[\p{C}<>&]/gu, '').trim() : '';
  return [...name].slice(0, 18).join('') || 'Guest';
}

export function cleanInput(data) {
  const axis = (n, limit = 1) => Number.isFinite(n) ? Math.min(limit, Math.max(-limit, n)) : 0;
  return {
    ...(Number.isSafeInteger(data.ack)&&data.ack>0?{ack:data.ack}:{}),
    forward: axis(data.forward), right: axis(data.right),
    yaw: Number.isFinite(data.yaw) ? data.yaw % (2 * Math.PI) : 0,
    pitch: axis(data.pitch, Math.PI / 2),
    fire: data.fire === true, aim: data.aim === true, sprint: data.sprint === true,
    jump: data.jump === true,
    ...Object.fromEntries(['crouch','use','ability','guard','charge','cycle','select'].filter(k=>data[k]===true).map(k=>[k,true])),
    ...(data.build?{build:cleanBuild(data.build)}:{}),
    // Inputs select a family slot. Only the host resolves it to a weapon ID.
    weapon: [0, 1, 2].includes(data.weapon) ? data.weapon : 0,
    // An omitted or invalid choice must leave the current selection intact.
    ...(validKit(data.kit) ? {kit: data.kit} : {}),
  };
}

// Control messages are reliable. Skip replaceable samples while the channel drains.
function send(link, message, replaceable = false) {
  if (!link?.open) return;
  if (replaceable && (link.bufferSize || link.dataChannel?.bufferedAmount > 4096)) return;
  try { link.send(message); }
  catch { link.close(); }
}

export class Party {
  constructor(onEvent) {
    this.emit = onEvent;
    this.id = -1;
    this.isHost = false;
    this.code = '';
    this.kit = 0;
    this.roster = [];
    this.inputs = {};
    this.clients = new Map();
    this.round = 0;
    this.playing = false;
    this.closed = false;
  }

  // The reliable roster stores each player's next-round choice. During a
  // round the simulation decides when the requested kit actually takes effect.
  setKit(code,build=this.build) {
    if(this.closed||!validKit(code))return;
    const next=build?cleanBuild(build):null;
    if(code===this.kit&&JSON.stringify(next)===JSON.stringify(this.build??null))return;
    this.build=next;
    this.kit = code;
    if (this.isHost && this.roster.length) {
      this.publishRoster();
    } else if (this.link?.open) {
      send(this.link, {type: 'kit', kit: code, build: this.build});
    }
  }

  async host(name) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    this.code = Array.from(bytes, b => LETTERS[b % LETTERS.length]).join('');
    this.isHost = true;
    this.id = 0;
    return this.connect(cleanName(name));
  }

  async join(name, code) {
    this.code = String(code).toUpperCase().replace(/[\s-]/g, '');
    if (this.code.length !== 6 || [...this.code].some(c => !LETTERS.includes(c))) {
      throw new Error('Enter the six characters shown by the host.');
    }
    return this.connect(cleanName(name));
  }

  async connect(name) {
    const Peer = await loadPeer();
    if (this.closed) throw new Error('Connection cancelled.');
    const room = PREFIX + this.code;
    return new Promise((resolve, reject) => {
      this.reject = reject;
      this.timeout = setTimeout(() => this.fail(TIMEOUT), 18000);
      const ready = () => {
        clearTimeout(this.timeout);
        this.reject = null;
        resolve(this.code);
      };
      let peer;
      try {
        peer = this.peer = new Peer(this.isHost ? room : undefined, {secure: true, debug: 0});
      } catch { this.fail(OFFLINE); return; }
      peer.on('error', err => {
        if (this.closed) return;
        if (err.type === 'peer-unavailable') this.fail('Room not found. Check the code and make sure you and your host have the same game version.');
        else if (err.type === 'unavailable-id') this.fail('Room code unavailable. Please try again.');
        else if (this.reject || peer.destroyed) this.fail(OFFLINE);
      });
      peer.on('close', () => this.fail(OFFLINE));
      peer.on('disconnected', () => {
        // Existing data channels survive a signaling outage.
        if (this.closed || !this.isHost) return;
        clearTimeout(this.retry);
        this.retry = setTimeout(() => {
          if (!this.closed && peer.disconnected && !peer.destroyed) peer.reconnect();
        }, 2000);
      });
      peer.on('connection', link => {
        if (this.isHost && !this.closed) this.accept(link);
        else link.close();
      });
      peer.on('open', () => {
        if (this.closed || !this.reject) return;
        if (this.isHost) {
          this.roster = [{id: 0, name, kit: this.kit}];
          ready();
          this.publishRoster();
          return;
        }
        try {
          const link = this.link = peer.connect(room, {
            serialization: 'binary', reliable: true, metadata: {name, kit: this.kit, build:this.build},
          });
          link.on('error', () => this.fail(LOST));
          link.on('close', () => this.fail(LOST));
          link.on('data', msg => this.receive(msg, ready));
        } catch { this.fail(TIMEOUT); }
      });
    });
  }

  accept(link) {
    const drop = () => {
      const member = this.clients.get(link);
      if (!member || this.closed) return;
      this.clients.delete(link);
      clearTimeout(member.expire);
      delete this.inputs[member.id];
      this.publishRoster();
    };
    link.on('error', () => { drop(); link.close(); });
    link.on('close', drop);
    link.on('open', () => {
      if (this.closed) return;
      if (this.playing || this.clients.size >= 7) {
        send(link, {type: 'refused', busy: this.playing});
        link.close({flush: true});
        return;
      }
      const kit = link.metadata?.kit;
      this.clients.set(link, {name: cleanName(link.metadata?.name), kit: validKit(kit) ? kit : 0,build:link.metadata?.build?cleanBuild(link.metadata.build):null});
      this.publishRoster();
    });
    link.on('data', msg => {
      const member = this.clients.get(link);
      if (!member) return;
      if (msg?.type === 'kit') {
        const build=msg.build?cleanBuild(msg.build):member.build;
        if (validKit(msg.kit) && (msg.kit !== member.kit||JSON.stringify(build)!==JSON.stringify(member.build))) {
          member.build=build;
          member.kit = msg.kit;
          this.publishRoster();
        }
        return;
      }
      if (!this.playing || msg?.type !== 'input' || msg.round !== this.round ||
          !msg.input || typeof msg.input !== 'object') return;
      // Identity always comes from the connection. Silent guests revert to bots.
      const id = member.id;
      this.inputs[id] = cleanInput(msg.input);
      clearTimeout(member.expire);
      member.expire = setTimeout(() => { delete this.inputs[id]; }, 450);
    });
  }

  publishRoster() {
    // Never shift player IDs when someone leaves a match.
    this.roster = [{...this.roster[0], kit: this.kit,...(this.build?{build:this.build}:{})}];
    for (const client of this.clients.values()) {
      if (!this.playing) client.id = this.roster.length;
      this.roster.push({id: client.id, name: client.name, kit: client.kit,...(client.build?{build:client.build}:{})});
    }
    for (const [link, client] of this.clients) {
      send(link, {type: 'roster', roster: this.roster, id: client.id});
    }
    this.emit({type: 'roster', roster: this.roster});
  }

  receive(msg, ready) {
    if (this.closed || !msg) return;
    if (msg.type === 'refused') {
      this.fail(msg.busy ? 'Match in progress. Join when the host returns to the lobby.' : 'Room full. Eight players have joined.');
    } else if (msg.type === 'roster') {
      const list = msg.roster;
      if (!Array.isArray(list) || list.length < 2 || list.length > 8 ||
          !list.every((p, i) => Number.isInteger(p?.id) && p.id < 8 && validKit(p.kit) &&
            (i ? p.id > list[i-1].id : p.id === 0)) ||
          !(msg.id > 0 && list.some(p => p.id === msg.id))) return;
      this.id = msg.id;
      this.roster = list.map(({id, name, kit, build}) => ({id, name: cleanName(name), kit,...(build?{build:cleanBuild(build)}:{})}));
      if (this.reject) {
        // A selection might have changed while the initial connection opened.
        if (this.roster.find(p => p.id === this.id).kit !== this.kit)
          send(this.link, {type: 'kit', kit: this.kit, build:this.build});
        ready();
      }
      this.emit({type: 'roster', roster: this.roster});
    } else if (this.reject) return;
    else if (msg.type === 'start' && msg.settings && Number.isInteger(msg.round) && msg.round > this.round) {
      this.round = msg.round;
      this.playing = true;
      this.emit({type: 'start', settings: msg.settings});
    } else if (this.playing && msg.round === this.round) {
      if(msg.type==='frame'&&msg.snapshot){
        const f=msg.snapshot;
        if(f.base==null)this.keyframe=f;
        const snapshot=f.base==null?f:expand(f,this.keyframe);
        if(snapshot)this.emit({type:'frame',snapshot});
      }
      if (msg.type === 'menu') {
        this.playing = false;
        this.emit({type: 'menu'});
      }
    }
  }

  clearInputs() {
    for (const client of this.clients.values()) clearTimeout(client.expire);
    this.inputs = {};
  }

  start(settings) {
    if (!this.isHost || this.closed) return;
    if (settings.count < this.roster.length) throw new Error('Choose enough slots for the room.');
    if(this.roster.some((p,i)=>p.id!==i)){
      // Compact disconnected seats only between rounds, before the start packet.
      this.playing=false;
      this.publishRoster();
    }
    this.clearInputs();
    this.playing = true;
    this.round++;
    this.keyframe=null;
    this.siegePhase=0;
    for (const link of this.clients.keys()) send(link, {type: 'start', round: this.round, settings});
  }

  sendFrame(snapshot) {
    if (!this.playing || !this.isHost) return;
    const packet=encode(snapshot,this.keyframe);
    const message = {type:'frame',round:this.round,snapshot:packet};
    // Deliver the first frame of each break and side swap even if ordinary
    // motion samples are being skipped. Keep the room and seat IDs intact.
    let replaceable=!snapshot.over;
    if(snapshot.crystals){
      const phase=snapshot.state.round*2+Number(snapshot.state.intermission>0);
      if(phase!==this.siegePhase){
        if(this.siegePhase)this.clearInputs();
        this.siegePhase=phase;
        replaceable=false;
      }
    }
    if(snapshot.extra&&packet===snapshot){
      this.keyframe=snapshot;
      replaceable=false;
    }
    if(snapshot.events?.some(e=>e[0]==='kill'||e[0]==='spawn'))replaceable=false;
    for (const link of this.clients.keys()) send(link, message, replaceable);
  }

  sendInput(input) {
    if (!this.playing || this.isHost) return;
    send(this.link, {type: 'input', round: this.round, input: cleanInput(input)}, true);
  }

  menu() {
    if (!this.isHost || this.closed) return;
    this.playing = false;
    this.clearInputs();
    this.publishRoster();
    for (const link of this.clients.keys()) send(link, {type: 'menu', round: this.round});
  }

  fail(message) {
    if (this.closed) return;
    const wasConnecting = !!this.reject;
    this.close(message);
    if (!wasConnecting) this.emit({type: 'closed', message});
  }

  close(message = 'Connection cancelled.') {
    if (this.closed) return;
    this.closed = true;
    this.playing = false;
    clearTimeout(this.timeout);
    clearTimeout(this.retry);
    this.reject?.(new Error(message));
    this.reject = null;
    this.clearInputs();
    this.clients.clear();
    this.roster = [];
    this.peer?.destroy();
  }
}
