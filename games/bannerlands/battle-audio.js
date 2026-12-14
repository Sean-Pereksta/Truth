import {worldToScreen,screenToWorld} from './render.js';
import {worldClimate} from './living-world.js';
import {readSoundSettings} from './sound-settings.js';
import {CrownScore} from './battle-score.js';
import {SOUNDBANK} from './soundbank.js';

// Bank offsets are seconds, independent of the device's output sample rate.
const bankFor=new Map();
for(const [name,bank] of Object.entries(SOUNDBANK))for(const cue of Object.keys(bank.clips)){
  bankFor.set(cue,name);
}
const clamp=n=>Math.max(0,Math.min(1,n));
const effects={
  blockImpact:'block',boltImpact:'steel',hit:'steel',braceImpact:'block',chargeImpact:'heavy',
  hammerImpact:'heavy',breach:'collapse',collapse:'collapse',wallBreak:'collapse',
  ramImpact:'heavy',specialHit:'steel'
};
// Priority order, gain and cooldown in milliseconds. The resulting mix is
// bounded by the density of the soundfield, not the population of the realm.
const combat={
  recall:[.29,3400],collapse:[.63,750],dragon:[.43,1500],siege:[.53,300],heavy:[.41,220],
  block:[.36,190],launch:[.34,440],bolt:[.36,265],volley:[.27,265],steel:[.29,215],
  cry:[.27,5200],hooves:[.32,340],march:[.23,480],mail:[.16,1360],
  wheels:[.22,1120],wing:[.23,1420],cheer:[.31,5400]
};
const field={
  thunder:[.47,5200],bells:[.12,31000],horse:[.14,18600],smith:[.135,7600],
  build:[.19,2420],birds:[.085,5600]
};
function ease(param,value,at,time=.047){
  if(param.setTargetAtTime)param.setTargetAtTime(value,at,time);
  else param.value=value;
}

export class BattleAudio {
  constructor(context,mix=readSoundSettings()){
    this.context=context;
    this.master=context.createGain();
    // Catch the rare instant when a breach, orders and percussion all peak.
    if(context.createDynamicsCompressor){
      const limiter=context.createDynamicsCompressor();
      limiter.threshold.value=-8;limiter.knee.value=7;limiter.ratio.value=12;
      this.master.connect(limiter).connect(context.destination);
    }else this.master.connect(context.destination);
    this.buses={};
    for(const key of ['music','ambient','combat','command']){
      const bus=context.createGain();bus.connect(this.master);this.buses[key]=bus;
    }
    this.voices=new Set();this.notes=new Set();this.environment=new Set();
    this.loops=new Map();this.buffers={};this.indices={};
    this.score=new CrownScore();
    this.setMix(mix);
    this.resetBattle();
    this.ready=this.load();
  }

  async load(){
    if(!this.context.decodeAudioData)return;
    // Decode lazily after a gesture, one sprite at a time. At the bank's
    // native rate the four mono PCM buffers together take about 15 MB.
    let decoder=this.context;
    try{decoder=new OfflineAudioContext(1,1,24000);}catch{}
    for(const name of ['bugle','battle','score','field']){
      try{
        const encoded=SOUNDBANK[name].data;
        const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(encoded):
          Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
        this.buffers[name]=await decoder.decodeAudioData(bytes.buffer);
      }catch{
        // A codec failure must never stop the game. Retain tonal feedback.
      }
    }
  }

  detach(){
    this.quiet(true);this.game=null;this.resetBattle();
  }

  resetBattle(){
    this.seen=new WeakSet();this.strikes=new WeakMap();this.last={};
    this.lastMarch=-Infinity;this.lastLandscape=-Infinity;this.heat=0;
    this.march=0;this.siege=0;this.routeTimes=new Map();
    this.score.step=0;this.score.next=0;
  }

  setMix(mix){
    this.mix={...mix};
    for(const key of Object.keys(this.buses))ease(this.buses[key].gain,clamp(mix[key]/100),this.context.currentTime);
    this.mute(mix.muted);
    if(!mix.bugles||!mix.command){
      this.nextCall=null;
      if(this.bugle)this.stop(this.bugle);
    }
  }

  mute(muted){
    this.muted=!!muted;
    ease(this.master.gain,muted?0:1,this.context.currentTime,.018);
    if(muted)this.quiet(true);
  }

  stop(source){
    if(source._stopping)return;
    source._stopping=true;
    const now=this.context.currentTime;
    source._gain.gain.cancelScheduledValues?.(now);
    ease(source._gain.gain,0,now,.012);
    source.stop(now+.06);
  }

  quiet(includeOrders=false){
    if(includeOrders)this.nextCall=null;
    for(const pool of [this.voices,this.notes,this.environment]){
      for(const source of pool)if(includeOrders||source._bus!=='command')this.stop(source);
    }
    for(const loop of this.loops.values())this.stop(loop);
    this.loops.clear();
  }

  // All one-shots, music notes and ambience use the same reusable buffers.
  // Six foreground slots (four battle plus two reserved for the player).
  // Background music and environmental sounds have their own small budgets.
  sample(cue,bus,{pan=0,level=1,rate=1,at=this.context.currentTime,duration,loop=false}={}){
    if(this.muted||!this.mix[bus]||this.context.state!=='running'||level<=0)return null;
    const pool=bus==='music'?this.notes:bus==='ambient'?this.environment:this.voices;
    const cap=bus==='music'?10:bus==='ambient'?4:bus==='combat'?4:6;
    if(!loop&&pool.size>=cap)return null;
    const name=bankFor.get(cue),buffer=this.buffers[name];
    if(!buffer)return null;
    const variants=SOUNDBANK[name].clips[cue];
    const index=this.indices[cue]??0;
    this.indices[cue]=(index+1)%variants.length;
    const [offset,len]=variants[index];
    const source=this.context.createBufferSource();
    source.buffer=buffer;source.playbackRate.value=rate;
    const gain=this.connect(source,bus,pan,loop?null:pool);
    if(loop){
      source.loop=true;
      source.loopStart=offset;source.loopEnd=offset+len;
      gain.setValueAtTime(0,at);ease(gain,level,at,.23);
      source.start(at,offset);
    }else{
      const length=Math.min(len/rate,duration??Infinity);
      gain.setValueAtTime(level,at);
      if(duration){
        gain.setValueAtTime(level,at+length*.78);
        gain.linearRampToValueAtTime(0,at+length);
      }
      source.start(at,offset,len);source.stop(at+length);
    }
    return source;
  }

  connect(source,bus,pan,pool){
    const ctx=this.context,gain=ctx.createGain(),stereo=ctx.createStereoPanner?.();
    source._bus=bus;source._gain=gain;source._stereo=stereo;
    source.connect(gain);
    if(stereo){
      stereo.pan.value=pan;gain.connect(stereo).connect(this.buses[bus]);
    }else gain.connect(this.buses[bus]);
    pool?.add(source);
    source.onended=()=>{
      pool?.delete(source);source.disconnect();gain.disconnect();stereo?.disconnect();
      if(this.bugle===source)this.bugle=null;
      if(this.nextCall&&pool===this.voices)this.startCall();
    };
    return gain.gain;
  }

  // Click feedback is available even before asynchronous sample decoding.
  click(bus,pan,hz,level){
    const ctx=this.context;
    if(!this.mix[bus]||this.voices.size>=(bus==='command'?6:4))return false;
    const source=ctx.createOscillator(),at=ctx.currentTime;
    const gain=this.connect(source,bus,pan,this.voices);
    source.type='triangle';
    source.frequency.setValueAtTime(hz,at);
    source.frequency.exponentialRampToValueAtTime(hz*.58,at+.09);
    gain.setValueAtTime(.0001,at);
    gain.linearRampToValueAtTime(Math.max(.0002,level),at+.005);
    gain.exponentialRampToValueAtTime(.0001,at+.14);
    source.start(at);source.stop(at+.15);
    return true;
  }

  startCall(){
    if(this.bugle||this.voices.size>=6)return;
    const kind=this.nextCall;
    this.nextCall=null;
    const result=kind==='victory'||kind==='defeat';
    this.bugle=this.sample(kind,'command',{level:result ? .44 : .36});
    if(this.bugle)this.bugle._call=kind;
  }

  order(kind,hz=240,gain=.025){
    if(!this.mix.command||this.muted||this.context.state!=='running')return false;
    if(kind==='click')return this.click('command',0,hz,gain*1.7);
    const result=kind==='victory'||kind==='defeat';
    if(result){
      // Reserve the outcome even with a full combat pool.
      this.quiet(true);this.voices.clear();this.bugle=null;
    }
    if(kind==='victory')this.sample('cheer','combat',{level:.3,at:this.context.currentTime+.52});
    if(!this.mix.bugles||!this.buffers.bugle||!Object.hasOwn(SOUNDBANK.bugle.clips,kind))
      return this.click('command',0,hz,gain*1.7);

    // A repeat leaves the phrase intact. On a change fade it out, keeping
    // just the latest order until its slot frees up (usually within 60 ms).
    if(this.bugle?._call===kind&&!this.bugle._stopping)return true;
    this.nextCall=kind;
    if(this.bugle)this.stop(this.bugle);
    else this.startCall();
    return true;
  }

  play(kind,pan=0,level=1,clickHz=240,clickGain=.025){
    if(this.context.state!=='running'||this.muted)return false;
    if(kind==='lay')kind='siegeOrder';
    if(kind==='click'||Object.hasOwn(SOUNDBANK.bugle.clips,kind))return this.order(kind,clickHz,clickGain);
    const def=combat[kind]||field[kind];
    if(!def)return false;
    const bus=field[kind]?'ambient':'combat';
    if(!this.buffers[bankFor.get(kind)]){
      return bus==='combat'&&this.click('combat',pan,kind==='block'?930:kind==='volley'?1460:126,level*.04);
    }
    return !!this.sample(kind,bus,{pan,level:level*def[0],rate:.91+Math.random()*.18});
  }

  bed(name,level,pan=0,rate=1){
    const source=this.loops.get(name);
    if(level<.005||!this.mix.ambient){
      if(source){this.stop(source);this.loops.delete(name);}
    }else if(source){
      const at=this.context.currentTime;
      ease(source._gain.gain,level,at,.21);
      if(source._stereo)ease(source._stereo.pan,pan,at,.19);
    }else{
      const active=this.sample(name,'ambient',{loop:true,level,pan,rate});
      if(active)this.loops.set(name,active);
    }
  }

  landscape(g,view,climate,locate,consider,now){
    const {night,rain,wind,snow}=climate;
    const hills=['highlands','mountain-crown'].includes(g.landscape?.id);
    const coast=g.landscape?.id==='coast';
    const space=1-.58*this.heat;
    this.bed('wind',(.032+wind*.091+(hills?.045:0)+snow*.021)*space,0,hills?.81:1);
    this.bed('rain',rain*.18*space);
    // A constant sample grid avoids walking the map or the tile array.
    let water,forest,fire,town;
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const p=screenToWorld(view.w*(.5+i*.142),view.h*(.5+j*.142),view);
      const tile=g.tileAt?.(p.x,p.y);
      if(!tile||tile.terrain!=='water'&&tile.terrain!=='forest')continue;
      const pos=locate(p.x,p.y);
      if(!pos)continue;
      if(tile.terrain==='water'&&(!water||water.level<pos.level))water=pos;
      if(tile.terrain==='forest'&&(!forest||forest.level<pos.level))forest=pos;
    }
    const level=1-.72*night;
    if(forest&&rain<.4&&night<.68&&now>2500)consider('birds',forest);
    this.bed('water',(water?.level||0)*space*(coast?.21:.15),water?.pan,coast?.73:1);
    for(const b of g.buildings||[]){
      if(b.hp<=0||b.remembered)continue;
      const pos=locate(b.x,b.y);
      if(!pos)continue;
      if(b.type==='keep'){
        const activity=pos.level*(.55+.19*(b.stage||1));
        if(!town||town.level<activity)town={pan:pos.pan,level:activity};
        if(now>3400&&night<.6)consider('bells',pos);
      }
      if(b.type==='stables'&&now>5300)consider('horse',pos);
      if((b.type==='workshop'||b.type==='dragonfire_foundry'||b.type==='smithy'||b.type==='repair_yard')&&night<.72)consider('smith',pos);
      if(b.progress<1||b.repairing||b.upgrading)consider('build',pos);
      if((b.hp<b.maxHp*.31||b.dragonBurnUntil>g.time)&&(!fire||fire.level<pos.level))fire=pos;
    }
    for(const f of g.fireZones||[]){
      const pos=locate(f.x,f.y);
      if(pos&&(!fire||fire.level<pos.level))fire=pos;
    }
    this.bed('crowd',(town?.level||0)*.137*level*space,town?.pan);
    this.bed('fire',(fire?.level||0)*.18,fire?.pan);
  }

  update(g,view,now){
    if(g.paused||g.winner!=null||this.muted||this.context.state!=='running'){
      this.quiet();return;
    }
    if(this.game!==g){
      if(this.game)this.quiet(true);
      this.game=g;this.resetBattle();
    }
    const zoom=.2+.8*clamp(view.zoom),candidates=new Map();
    const locate=(x,y)=>{
      if(!Number.isFinite(x)||!Number.isFinite(y))return null;
      const pos=worldToScreen(x,y,view),pan=2*pos.x/view.w-1,vertical=2*pos.y/view.h-1;
      // Check just the coordinates. A friendly source or a remembered enemy
      // building must not reveal a hidden destination with audio or music.
      if(Math.abs(pan)>1||Math.abs(vertical)>1||g.config?.fogOfWar&&!g.isVisibleTo(g.playerTeam??0,{x,y}))return null;
      return {pan,level:zoom*(1-Math.min(.86,Math.hypot(pan,vertical)*.6))};
    };
    let contacts=0;
    const consider=(kind,pos)=>{
      if(!pos)return;
      const old=candidates.get(kind);
      if(!old)candidates.set(kind,{...pos,count:1});
      else{
        old.count++;
        if(old.level<pos.level){old.pan=pos.pan;old.level=pos.level;}
      }
      if(['block','steel','heavy','volley','bolt','siege','dragon','collapse','launch'].includes(kind))contacts++;
    };
    for(let i=g.effects.length-1;i>=Math.max(0,g.effects.length-64);i--){
      const e=g.effects[i];
      if(this.seen.has(e)||e.maxLife-e.life>.23)continue;
      this.seen.add(e);
      let kind=effects[e.type];
      if(e.type==='explosion')kind=e.maxLife===1.1&&!e.radius?'collapse':'siege';
      if(e.type==='capture'&&e.maxLife>1){
        kind='cheer';
        // A short victory phrase leaves orders and the match-ending call intact.
        if(e.gold!=null&&this.mix.bugles&&!this.bugle&&g.teams?.[e.team]?.alliance===g.teams?.[g.playerTeam??0]?.alliance){
          const pos=locate(e.x,e.y);
          if(pos)this.bugle=this.sample('victory','command',{pan:pos.pan,level:.28*pos.level,duration:1.15});
        }
      }
      if(kind)consider(kind,locate(e.x,e.y));
    }
    for(let i=g.projectiles.length-1;i>=Math.max(0,g.projectiles.length-48);i--){
      const p=g.projectiles[i];
      if(p.t>.17||this.seen.has(p))continue;
      this.seen.add(p);
      const cue=p.type==='arrow'||p.type==='sling'?'volley':p.type==='bolt'?'bolt':'launch';
      consider(cue,locate(p.sx,p.sy));
    }
    // Only the viewer's companies can sound a retreat. Consume the signal
    // even off screen so panning back or receiving the next snapshot cannot
    // replay a failed morale check.
    const companies=g.teams?.[g.playerTeam??0]?.companies;
    if(companies?.length)for(const c of companies){
      if(!c.routing||!Number.isFinite(c.routedAt)||this.routeTimes.get(c.id)===c.routedAt)continue;
      this.routeTimes.set(c.id,c.routedAt);
      if(!this.bugle&&g.time-c.routedAt<.65)consider('recall',locate(c.x,c.y));
    }
    if(this.routeTimes.size>64){
      for(const [id,at] of this.routeTimes)if(g.time-at>1)this.routeTimes.delete(id);
    }
    if(now-this.lastMarch>=290){
      this.lastMarch=now;
      const center=screenToWorld(view.w/2,view.h/2,view);
      g.hash?.visit(center.x,center.y,6,u=>{
        if(u.hp<=0)return;
        const moving=u.charging||u.momentum>.35||Math.hypot(u.motionVX??u.vx??0,u.motionVY??u.vy??0)>.14;
        const swing=u.attackVisual;
        const fresh=swing&&(swing.elapsed??g.time-swing.at)<.3&&this.strikes.get(u)!==swing.at;
        if(!moving&&!fresh)return;
        if(fresh)this.strikes.set(u,swing.at);
        const pos=locate(u.x,u.y);
        if(!pos)return;
        const role=g.unitClass?.(u)??u.type;
        if(fresh){
          if(swing.action==='dragonBreath')consider('dragon',pos);
          else if(u.type==='ram'||u.type==='giant')consider('heavy',pos);
          else if(swing.action!=='fire'&&role!=='siege')consider('steel',pos);
        }
        if(!moving)return;
        if(u.type==='dragon')consider('wing',pos);
        else if(role==='cavalry'||u.charging||u.momentum>.35)consider('hooves',pos);
        else if(role==='siege'||['ram','siege_tower','supply_wagon','mantlet'].includes(u.type))consider('wheels',pos);
        else{consider('march',pos);consider('mail',pos);}
      });
    }
    // Marching companies bring in a distant pulse. A visible siege brings
    // in the full rhythm section even when its heavy shots are infrequent.
    const foot=candidates.get('march')?.count||0;
    const riders=candidates.get('hooves')?.count||0;
    this.march=Math.max(this.march*.92,.25*clamp((foot+2*riders)/18));
    this.siege=Math.max(this.siege*.971,candidates.has('collapse')?.9:
      candidates.has('siege')||candidates.has('launch')?.66:0);
    this.heat=clamp(this.heat*.953+Math.min(.35,contacts*.045));
    if(contacts>=5||contacts>0&&this.heat>.57){
      const front=candidates.get('steel')||candidates.get('heavy')||candidates.get('block')||candidates.get('siege');
      if(front)consider('cry',front);
    }
    const climate=worldClimate(g);
    if(climate.thunder>.025)consider('thunder',{pan:.43*Math.sin(g.time),level:.9});
    if(now-this.lastLandscape>=450){
      this.lastLandscape=now;
      this.landscape(g,view,climate,locate,consider,now);
    }
    for(const group of [combat,field])for(const kind of Object.keys(group)){
      const point=candidates.get(kind);
      if(!point||now-(this.last[kind]??-Infinity)<group[kind][1])continue;
      const level=point.level*Math.min(1.55,.83+.18*Math.log2(point.count+1));
      if(this.play(kind,point.pan,level))this.last[kind]=now;
    }
    this.score.schedule(this,Math.max(this.heat,this.march,this.siege),climate.night);
  }
}
