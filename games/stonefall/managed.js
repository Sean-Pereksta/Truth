// The Game Hub server owns the simulation. Even the room leader is a replica.
import {cleanName, cleanInput} from './party.js';
import {validKit} from './loadouts.js';
import {cleanBuild} from './build.js';

export class ManagedRoom {
  managed = true;
  roster = [];
  isHost = false;
  kit = 0;
  round = 0;
  capacity = 8;

  constructor(emit) { this.emit = emit; }

  send(message) {
    if (!this.closed && this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  setKit(kit, build) {
    if (!validKit(kit)) return;
    this.kit = kit;
    this.build = cleanBuild(build);
    this.send({type:'kit', kit, build:this.build});
  }

  setMode(mode) {
    if (!this.isHost || this.playing || this.mode === mode) return;
    if (this.roster.length > (mode === 'duel' ? 2 : mode === 'zombies' ? 4 : 8)) { this.mode = null; return; }
    this.mode = mode;
    this.send({type:'mode', mode});
  }

  joinServer(name, origin = location.origin) {
    const url = new URL('/api/stonefall', origin);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    return new Promise((resolve, reject) => {
      const ws = this.socket = new WebSocket(url.href);
      this.reject = reject;
      this.timer = setTimeout(() => this.close('Server connection timed out.'), 15000);
      ws.onopen = () => this.send({type:'join', name:cleanName(name), kit:this.kit, build:this.build});
      ws.onclose = ws.onerror = () => this.close('Lost connection to the Stonefall server.');
      ws.onmessage = event => {
        if (this.closed) return;
        let msg;
        try { msg = JSON.parse(event.data); } catch { return; }
        if (msg?.type === 'refused') return this.close('Server full or match in progress. Try again after the round.');
        if (msg?.type === 'roster') {
          const seats = msg.roster;
          if (!Array.isArray(seats) || ![2,4,8].includes(msg.capacity) || seats.length > msg.capacity ||
              !seats.some(p => p?.id === msg.id) || !seats.every((p,i) => Number.isInteger(p?.id) &&
                p.id >= 0 && p.id < 8 && (!i || p.id > seats[i-1].id) && validKit(p.kit))) return;
          this.id = msg.id;
          this.capacity = msg.capacity;
          this.isHost = this.id === seats[0].id;
          this.code = cleanName(msg.name);
          this.roster = seats.map(p => ({id:p.id, name:cleanName(p.name), kit:p.kit, build:cleanBuild(p.build)}));
          clearTimeout(this.timer);
          this.reject = null;
          resolve();
          this.emit({type:'roster'});
        } else if (this.reject) return;
        else if (msg?.type === 'notice') this.emit(msg);
        else if (msg?.type === 'start' && Number.isInteger(msg.round) && msg.round > this.round) {
          this.round = msg.round;
          this.playing = true;
          this.emit(msg);
        } else if (this.playing && msg?.round === this.round) {
          if (msg.type === 'frame') this.emit(msg);
          if (msg.type === 'menu') {
            this.playing = false;
            this.mode = null;
            this.emit(msg);
          }
        }
      };
    });
  }

  start(settings) { if (this.isHost) this.send({type:'start', settings}); }
  menu() { if (this.isHost) this.send({type:'menu', round:this.round}); }
  sendInput(input) {
    if (this.playing && this.socket.bufferedAmount < 8192)
      this.send({type:'input', round:this.round, input:cleanInput(input)});
  }

  close(message) {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    this.socket?.close();
    if (this.reject) this.reject(new Error(message || 'Connection cancelled.'));
    else if (message) this.emit({type:'closed', message});
  }
}
