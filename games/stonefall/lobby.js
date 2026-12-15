import {decorate,icon} from './icons.js';
import {Armory} from './armory.js';
import {restoreLoadouts, activeCode, startSlot, slotWeapon} from './loadouts.js';

const $=id=>document.getElementById(id);
const clean=name=>[...String(name).replace(/[\p{C}<>&]/gu,'').trim()].slice(0,18).join('')||'Challenger';
const modes={
  team:['Team Deathmatch','Two teams. First to 30 eliminations wins.'],
  ffa:['Deathmatch','Every fighter for themselves. First to 15 wins.'],
  gun:['Gun Game','Earn a new weapon with each elimination. Win on the sixth.'],
  hill:['King of the Hill','Hold the central ring for 90 seconds as a team.']
};
const arenas={citadel:'Sunspire Citadel',harbor:'Tyrian Harbor'};
const levels={easy:'Easy',normal:'Standard',hard:'Veteran'};
const key='stonefall-profile-1';
export function loadProfile(){
  let old;
  try{old=JSON.parse(localStorage.getItem(key));}catch{}
  const p={
    name:clean(old?.name||'Challenger'),
    difficulty:Object.hasOwn(levels,old?.difficulty)?old.difficulty:'normal',
    mode:Object.hasOwn(modes,old?.mode)?old.mode:'team',
    map:old?.map==='harbor'?'harbor':'citadel',
    count:[4,6,8,10].includes(old?.count)?old.count:8,
    ...restoreLoadouts(old),
    sensitivity:Math.min(2.5,Math.max(.35,Number(old?.sensitivity)||1)),
    volume:Number.isFinite(old?.volume)?Math.min(1,Math.max(0,old.volume)):.6,
    quality:old?.quality|| (matchMedia('(pointer:coarse)').matches?'low':'high')
  };
  for(const k of ['matches','kills','deaths','wins','best','xp']) p[k]=Number.isSafeInteger(old?.[k])?old[k]:0;
  return p;
}
function save(p) {
  try {localStorage.setItem(key,JSON.stringify(p));return true;} catch{return false;}
}
export function validGame(s){
  return s && Object.hasOwn(modes,s.mode) && Object.hasOwn(arenas,s.map) && Object.hasOwn(levels,s.difficulty)
    && [4,6,8,10].includes(s.count) && Number.isInteger(s.seed);
}
function choices(id,list,change){
  $(id).innerHTML=list.map(([value,title,description,image])=>
    '<button data-value="'+value+'">'+icon(image)+'<div><strong>'+title+'</strong><span>'+description+'</span></div></button>').join('');
  for(const b of $(id).children) b.onclick=()=>change(b.dataset.value);
}
function selected(id,value,disabled=false) {
  for(const el of $(id).children) {
    el.setAttribute('aria-pressed',el.dataset.value===String(value));
    el.disabled=disabled;
  }
}
function stats(pairs){
  return pairs.map(([label,value])=>'<div><b>'+value+'</b><small>'+label+'</small></div>').join('');
}
function select(id,label,options){
  return '<label>'+label+'<select id="'+id+'">'+Object.entries(options).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>';
}
const primary=(id,title)=>'<button class="primary" id="'+id+'">'+title+'</button>';
const secondary=(id,title)=>'<button class="secondary" id="'+id+'">'+title+'</button>';
export class Lobby {
  constructor(profile,action){
    decorate();
    this.p=profile;
    this.action=action;
    this.tab='play';
    this.waiting=false;
    choices('modes',Object.entries(modes).map(([k,[title,desc]])=>[k,title,desc,k]),k=>{
      profile.mode=k; this.refresh();
    });
    this.armory=new Armory(this);
    for(const el of document.querySelectorAll('[data-tab]')) el.onclick=()=>this.show(el.dataset.tab);
    $('prevMap').onclick=$('nextMap').onclick=()=>{
      profile.map=profile.map==='citadel'?'harbor':'citadel';
      this.refresh();
      action('map');
    };
    $('start').onclick=()=>action('start');
    $('setup').onclick=()=>this.setup();
    $('settings').onclick=$('rename').onclick=()=>this.settings();
    $('social').onclick=()=>this.friends();
    $('overlay').onclick=e=>{if(e.target===$('overlay')) this.dismiss();};
    addEventListener('keydown',e=>{
      if(e.code==='Escape' && !$('overlay').hidden) {
        e.preventDefault();this.dismiss();
      }
    });
    this.refresh();
  }
  get heroKit(){return this.tab==='armory'||this.p.mode!=='gun'||this.waiting ? activeCode(this.p) : 0;}
  get heroWeapon(){
    if(this.tab==='armory')return this.armory.weapon;
    return this.p.mode==='gun'&&!this.waiting?5:slotWeapon(this.heroKit,startSlot(this.heroKit));
  }
  refresh(party=this.party) {
    this.party=party;
    const p=this.p,guest=!!party&&!party.isHost;
    this.waiting=guest;
    selected('modes',p.mode,guest);
    this.saved=save(p);
    this.armory.refresh();
    $('setup').querySelector('span').textContent=guest?'Host chooses the match':p.count+' fighters  ·  '+levels[p.difficulty]+' bots';
    $('mapName').textContent=arenas[p.map];
    $('mapIndex').textContent='Arena   0'+(p.map==='harbor'?2:1)+'   /   02';
    $('setup').disabled=$('start').disabled=$('nextMap').disabled=$('prevMap').disabled=guest;
    $('start').querySelector('span').textContent=guest?'Waiting for host':party?'Start room':'Start match';
    $('partyBar').hidden=!party;
    $('partyBar').textContent=party?'Room '+party.code+'   ·   '+party.roster.length+' / 8 online':'';
    $('socialName').textContent=party?'Room':'Friends';
    $('rankName').textContent=p.name;
    $('level').textContent='Rank '+(1+Math.floor(p.xp/1000))+'   ·   '+(p.xp%1000)+' / 1,000 XP';
    $('xp').value=p.xp%1000;
    $('stats').innerHTML=stats([['Matches',p.matches],['Wins',p.wins],['Best streak',p.best],['Kills',p.kills],['Deaths',p.deaths],['K / D',(p.kills/Math.max(1,p.deaths)).toFixed(2)]]);
    if(this.dialog==='friends' && party) this.friends();
  }
  show(tab='play'){
    this.tab=tab;
    $('menu').classList.toggle('armory-open',tab==='armory');
    if(tab==='armory')this.armory.open();
    for(const el of document.querySelectorAll('nav button')) {
      const active=el.dataset.tab===tab;
      el.classList.toggle('active',active);
      $(el.dataset.tab).hidden=!active;
    }
    $('map').style.visibility=tab==='play'?'visible':'hidden';
    $('menu').scrollTop=0;
    this.refresh();
  }
  toast(message){
    clearTimeout(this.toaster);
    $('toast').textContent=message;
    $('toast').hidden=false;
    this.toaster=setTimeout(()=>$('toast').hidden=true,3600);
  }
  close(){
    this.dialog=null;
    $('overlay').hidden=true;
    $('panel').replaceChildren();
  }
  dismiss(){
    if(!this.dialog || this.dialog==='result') return;
    if(this.dialog==='pause'||this.dialog==='scores') this.action('resume');
    else if(this.dialog==='inSettings'||this.dialog==='kitPause') this.action('pause');
    else {
      if(this.dialog==='connecting') this.action('leave');
      this.close();
    }
  }
  modal(id,title,body,canClose=true){
    this.dialog=id;
    $('overlay').hidden=false;
    $('panel').innerHTML='<h2>'+title+'</h2>'+(canClose?'<button class="close" aria-label="Close">'+icon('close')+'</button>':'')+body;
    if(canClose) $('panel').querySelector('.close').onclick=()=>this.dismiss();
    $('panel').scrollTop=0;
  }
  setup(){
    const p=this.p;
    this.modal('setup','Match setup',select('size','Fighters',{4:'4 fighters',6:'6 fighters',8:'8 fighters',10:'10 fighters'})+
      select('difficulty','Bot difficulty',levels)+'<p>Open positions go to bots. Team modes split the fighters evenly. Each round lasts up to five minutes.</p>'+primary('ready','Done'));
    $('size').value=p.count; $('difficulty').value=p.difficulty;
    $('ready').onclick=()=>{
      if(this.party && +$('size').value<this.party.roster.length) return this.toast('Choose enough slots for everyone in the room.');
      p.count=+$('size').value; p.difficulty=$('difficulty').value;
      this.refresh();this.close();
    };
  }
  settings(inGame=false){
    const p=this.p;
    this.modal(inGame?'inSettings':'settings','Settings',
      (!inGame&&!this.party?'<label>Fighter name<input id="name" maxlength="18" autocomplete="off"></label>':'')+
      (!inGame?select('quality','Graphics',{low:'Performance',high:'High detail'}):'')+
      '<label>Look sensitivity<input id="sensitivity" type="range" min=".35" max="2.5" step=".05"></label>'+
      '<label>Sound<input id="volume" type="range" min="0" max="1" step=".05"></label>'+
      '<details open><summary>Controls</summary><p><b>Touch</b> · Drag left to move and right to look. Hold attack and slide to aim. Tap the crosshair to focus. Tap gear to switch. Push the stick fully forward to sprint.</p><p><b>Desktop</b> · WASD moves, mouse looks, left click attacks, right click focuses. Space jumps, Shift sprints, 1–3 or Q switches gear. Tab shows scores. Esc pauses. Arrow keys, F and E also work for looking, attacking and focusing.</p></details>'+
      primary('done','Done')+(!inGame?'<a class="secondary" href="https://www.catnmice.com/lobby/lobby.html">Cat’N Mice lobby</a>':''));
    for (const name of ['name','quality','sensitivity','volume']){
      const el=$(name); if(!el)continue;
      el.value=p[name];
      el.oninput=()=>{
        if(name==='name')p.name=clean(el.value);
        else if(name==='quality') {p.quality=el.value; this.action('map');}
        else p[name]=+el.value;
        if(name==='volume')this.action('volume');
        this.refresh();
      };
    }
    $('done').onclick=()=>this.dismiss();
  }
  friends(){
    const party=this.party;
    if(!party){
      this.modal('friends','Private room',
        '<label>Fighter name<input id="nick" maxlength="18" autocomplete="off"></label>'+
        '<p>Invite up to seven friends. The host chooses the arena and runs the match on their device. Open positions go to bots.</p>'+
        primary('host','Create room')+'<br><br><label>Room code<input id="code" placeholder="6 characters" maxlength="8" autocapitalize="characters" autocomplete="off"></label>'+
        secondary('join','Join room')+'<p>Requires internet and a direct peer connection. Keep the host’s tab open throughout the match.</p>');
      $('nick').value=this.p.name;
      const connect=how=>{
        const code=$('code').value.trim();
        this.p.name=clean($('nick').value);
        this.modal('connecting','Connecting','<p>Opening a private connection…</p>'+secondary('cancel','Cancel'));
        $('cancel').onclick=()=>this.dismiss();
        this.action(how,code);
      };
      $('host').onclick=()=>connect('host');$('join').onclick=()=>connect('join');
      $('code').onkeydown=e=>{if(e.code==='Enter')connect('join');};
    } else {
      this.modal('friends','Room '+party.code,'<div id="roster"></div><p>Share the six-character code with your friends. '+(party.isHost?'Return to Play when everyone is here.':'The match begins when the host starts it.')+'</p>'+primary('ready','Back to play')+secondary('leave',party.isHost?'Close room':'Leave room'));
      for(const member of party.roster){
        const line=document.createElement('div');
        line.className='row';
        line.textContent=member.name+(member.id===party.id?'  ·  You':'')+(member.id===0?'  ·  Host':'');
        $('roster').append(line);
      }
      $('ready').onclick=()=>{this.close();this.show();};
      $('leave').onclick=()=>{this.action('leave');this.close();};
    }
  }
  scoreboard(match,me) {
    const rows=[...match.players].sort((a,b)=>b.kills-a.kills || a.deaths-b.deaths);
    for(const p of rows){
      const row=document.createElement('div');
      row.className='row';row.style.color=match.isEnemy(me,p)?'var(--red)':'var(--teal)';
      const name=document.createElement('span');name.textContent=p.name+(me===p?'  ·  You':'');
      const stat=document.createElement('b');stat.textContent=p.kills+' / '+p.deaths;
      row.append(name,stat);$('table').append(row);
    }
  }
  pause(match,me,scores,online){
    this.modal(scores?'scores':'pause',scores?'Scoreboard':online?'Match live':'Paused',
      '<p>'+modes[match.mode][0]+'  ·  '+arenas[match.map.id]+'</p>'+
      (scores?'<small>Fighter  /  Kills and deaths</small><div id="table"></div>':online?'<p>The match continues while this menu is open.</p>':'')+
      primary('resume','Resume')+(match.mode==='gun'?'':secondary('chooseKit','Change loadout'))+secondary('options','Settings')+secondary('exit',this.waiting?'Leave room':'Return to lobby'));
    if(scores) this.scoreboard(match,me);
    if($('chooseKit')) {
      $('chooseKit').textContent=(me.kit===activeCode(this.p)?'Loadout':'Next spawn')+' · '+this.p.loadouts[this.p.selected].name;
      $('chooseKit').onclick=()=>this.armory.duringMatch(me);
    }
    $('resume').onclick=()=>this.action('resume');
    $('options').onclick=()=>this.settings(true);
    $('exit').onclick=()=>this.action('exit');
  }
  end(match,me){
    const p=this.p;
    const win=match.winner===(match.teamMode?me.team:me.id);
    const title=match.winner<0?'Draw':win?'Victory':'Defeat';
    const gain=100+me.kills*50+(win?200:0);
    p.kills+=me.kills; p.deaths+=me.deaths; p.wins+=Number(win);p.matches++;
    p.best=Math.max(p.best,me.bestStreak);p.xp+=gain;
    save(p);
    const summary=match.teamMode?match.scores[me.team]+' – '+match.scores[1-me.team]:'First to '+match.limit;
    this.modal('result',title,
      '<small>'+modes[match.mode][0]+'   ·   '+summary+'</small><div class="stats">'+stats([['Kills',me.kills],['Streak',me.bestStreak],['XP','+'+gain]])+'</div>'+
      (this.waiting?'<p>Waiting for the host to start a rematch or return to the lobby.</p>':primary('again','Play again'))+
      secondary('exit',this.waiting?'Leave room':'Return to lobby')+'<br><small>Fighter  /  Kills and deaths</small><div id="table"></div>',false);
    this.scoreboard(match,me);
    if($('again'))$('again').onclick=()=>this.action('start');
    $('exit').onclick=()=>this.action('exit');
    return win;
  }
}
