import {rotation,poses,poseUnlock,rewardsList,bossTitles} from './honors.js';
import {decorate,icon,weaponIcon} from './icons.js';
import {Armory} from './armory.js';
import {restoreLoadouts, activeCode, startSlot, slotWeapon, WEAPONS} from './loadouts.js';
import {warriors,armors,abilities,talents,rank,rankName,challenges,rewards,restoreCareer,refreshDay,masteryLevel,recordMatch,prestige} from './career.js';
import {playable,selectOperation,restoreSetup,chooseMode,chooseArena,gameSettings,setupIssue,configure,arenas,haunted,variants,levels,arenaModes,crystalSiege,siegeReturns} from './setup.js';
import {armorSets} from './equipment.js';
import {mapController} from './controller.js';
import {getMap} from './maps.js';
import {attackerTeam,CRYSTAL_ROUND_SECONDS} from './siege.js';
import {pollMenu} from './menu-pad.js';
export {validGame,gameSettings} from './setup.js';
export {buildFor} from './career.js';

const $=id=>document.getElementById(id);
const clean=name=>[...String(name).replace(/[\p{C}<>&]/gu,'').trim()].slice(0,18).join('')||'Challenger';
const key='stonefall-profile-1';
export function loadProfile(){
  let old;
  try{old=JSON.parse(localStorage.getItem(key));}catch{}
  return {
    name:clean(old?.name||'Challenger'),
    ...restoreLoadouts(old),...restoreSetup({zombieMap:'forsaken',...old}),
    ...restoreCareer(old,Object.keys({...haunted,...playable({mode:'lava'})}),Object.keys(levels)),
    direction:Number.isFinite(old?.direction)?Math.max(0,Math.min(1,old.direction)):1,
    ambient:old?.ambient!==false,telemetry:old?.telemetry===true,
    bob:Number.isFinite(old?.bob)?Math.max(0,Math.min(1,old.bob)):1,
    motion:Number.isFinite(old?.motion)?Math.max(0,Math.min(1,old.motion)):1,
    announcer:old?.announcer!==false,finishers:old?.finishers!==false,
    sensitivity:Math.min(2.5,Math.max(.35,Number(old?.sensitivity)||1)),
    volume:Number.isFinite(old?.volume)?Math.min(1,Math.max(0,old.volume)):.6,
    shake:Number.isFinite(old?.shake)?Math.max(0,Math.min(1,old.shake)):1,
    quality:['competitive','low','medium','high','ultra'].includes(old?.quality)?old.quality:
      (globalThis.matchMedia?.('(pointer:coarse)').matches?'low':'high')
  };
}
// The glyphs match the distinguishing silhouette of each set.
const armorMarks=[
  'M7 7Q6 1 18 2L15 6M5 20V10Q12 1 19 10V20L14 17V13H10V17ZM6 11L12 13L18 11',
  'M5 4H19L20 18L12 22L4 18ZM4 9H20M8 13H16M10 16V18M14 16V18',
  'M2 6L4 9L12 4L20 9L22 6M4 9H20M6 9L4 17L12 21L20 17L18 9M9 12L12 16L15 12',
  'M3 6L8 11L12 3L16 11L21 6L18 19H6ZM6 15H18',
  'M4 13Q1 6 12 3Q22 4 20 12L8 17L4 14L3 21M4 11L17 5M8 17L16 21L20 12',
  'M2 4L4 15L12 21L20 15L22 4L15 8L12 3L9 8ZM3 9L12 16L21 9M12 10V21',
  'M6 13Q-1 9 5 3L10 7H14L19 3Q25 9 18 13M6 8L7 18L12 22L17 18L18 8M9 12H15M11 16V18M14 16V18',
  'M2 3L4 9L9 12M6 3L7 8H4M22 3L20 9L15 12M18 3L17 8H20M7 13L12 9L17 13L12 22Z',
  'M12 2Q3 5 3 19L12 22L21 19Q21 5 12 2ZM7 16Q12 5 17 16L12 19Z',
  'M12 1V5M4 4L7 7M20 4L17 7M1 12H5M23 12H19M4 20L7 17M20 20L17 17M12 7L17 12L12 22L7 12Z',
  'M2 7L8 11L12 2L16 11L22 7L19 17L12 22L5 17ZM12 2V22M6 13L12 17L18 13',
  'M3 6L8 8L15 2L18 10L22 11L12 22L5 16ZM8 8L12 22L15 2M6 13L11 15L19 12'
];
const armorMark=i=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+armorMarks[i]+'"/></svg>';
function save(p) {
  try {localStorage.setItem(key,JSON.stringify(p));return true;} catch{return false;}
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
    this.tab=profile.mode==='zombies'?'zombies':'play';
    $('backdrop').onclick=()=>{
      this.camp=!this.camp;
      this.refresh();
      if(this.camp)this.action('map');
    };
    this.record='arena';
    this.waiting=false;
    this.armory=new Armory(this);
    for(const el of document.querySelectorAll('[data-tab]')) el.onclick=()=>this.show(el.dataset.tab);
    for(const sign of [-1,1])$(sign===1?'nextMap':'prevMap').onclick=()=>{
      const night=profile.mode==='zombies',keys=Object.keys(playable(profile));
      chooseArena(profile,keys[(keys.indexOf(night?profile.zombieMap:profile.map)+sign+keys.length)%keys.length]);
      this.refresh();action('map');
    };
    $('start').onclick=()=>action('start');
    $('setup').onclick=()=>configure(this);
    $('split').onclick=()=>configure(this,true);
    $('chooseMap').onclick=()=>this.chooseMap();
    $('chooseMode').onclick=()=>this.choose();
    $('settings').onclick=$('rename').onclick=()=>this.settings();
    $('social').onclick=()=>this.friends();
    $('prestige').onclick=()=>this.promote();
    for(const key of ['arena','zombie','mastery'])$(key+'Stats').onclick=()=>{
      this.record=key;this.career();
    };
    const overlay=$('overlay');
    overlay.onclick=e=>{
      if(e.target===overlay&&!this.inspection)this.dismiss();
    };
    overlay.onpointerdown=e=>{
      const turn=this.inspection;
      if(!turn||e.target!==overlay||!e.isPrimary||e.button!==0)return;
      turn.drag={id:e.pointerId,x:e.clientX,from:turn.angle};
      overlay.setPointerCapture(e.pointerId);
    };
    overlay.onpointermove=e=>{
      const turn=this.inspection,d=turn?.drag;
      if(d?.id!==e.pointerId)return;
      turn.angle=d.from+(e.clientX-d.x)*Math.PI/Math.max(170,Math.min(innerWidth,innerHeight)*.51);
    };
    overlay.onlostpointercapture=e=>{
      if(this.inspection?.drag?.id===e.pointerId)this.inspection.drag=null;
    };
    addEventListener('keydown',e=>{
      if(e.code==='Escape' && !$('overlay').hidden) {
        e.preventDefault();this.dismiss();
      }
    });
    this.refresh();
  }
  pollPads(now){pollMenu(this,now);}
  canStart(){
    const issue=setupIssue(this.p,this.party);
    if(issue){this.toast(issue);return false;}
    return !this.waiting;
  }
  choose(){
    const p=this.p,zombie=p.mode==='zombies';
    this.modal('selectMode',zombie?'Zombies':'Choose a mode','<div id="modeList" class="choices"></div>');
    const list=Object.entries(zombie?variants:arenaModes(p.map)).filter(([k])=>k!=='zombies').map(([k,[name,desc,image]])=>[k,name,desc,image]);
    // Make the forest scenario directly selectable from any Arena lobby.
    // Once there, the map's own Siege choice already starts this scenario.
    if(!zombie&&p.map!=='greenwood')list.unshift(['crystals',crystalSiege[0],
      'Switch to Greenwood Bastion. '+crystalSiege[1],crystalSiege[2]]);
    choices('modeList',list,k=>{
      if(zombie)selectOperation(p,k);
      else if(k==='crystals'){
        chooseMode(p,'siege');
        chooseArena(p,'greenwood');
      }else chooseMode(p,k);
      this.close();this.refresh();
      this.action('map');
      $('chooseMode').focus({preventScroll:true});
    });
    selected('modeList',zombie?p.variant:p.mode);
  }
  chooseMap(){
    if(this.waiting)return;
    const p=this.p,zombie=p.mode==='zombies';
    const selectedMap=zombie?p.zombieMap:p.map;
    const palette=['#f6c475','#67dfd2','#a9d87c','#ef9873','#ecb36f','#dbba82','#ff7554','#c2a7ff','#ffbe54','#95d9ff','#6ae5a8'];
    const list=Object.entries(playable(p)).map(([id,name],i)=>{
      const map=getMap(id,p), half=map.size/2;
      // Draw the plan from the same solids used in the match.
      const plan=map.blocks.filter(b=>!b.disabled&&(!map.keep||b.floor===0&&b.kind!=='lintel')).map(b=>
        '<rect x="'+(b.x-b.w/2)+'" y="'+(b.z-b.d/2)+'" width="'+b.w+'" height="'+b.d+'" opacity="'+Math.min(.95,.23+b.h/8)+'"/>').join('');
      const forest=id==='greenwood'&&!zombie;
      const marks=forest?map.crystalSites.map(c=>
        '<path transform="translate('+c.x+' '+c.z+')" fill="#ffe18c" stroke="#112134" d="M0 -5 4 0 0 5 -4 0Z"/>').join(''):
        '<circle r="3.5" fill="none" stroke="currentColor" stroke-width="1"/>';
      return '<button data-arena="'+id+'" aria-pressed="'+(id===selectedMap)+'" style="--ink:'+(zombie&&!i?'#ffbb62':palette[i-Number(zombie)])+'">'+
        '<svg aria-hidden="true" viewBox="-'+half+' -'+half+' '+map.size+' '+map.size+'">'+plan+
        marks+'</svg>'+
        '<span><small>'+String(i+1).padStart(2,'0')+' · '+map.size+' × '+map.size+' m</small><b>'+name+'</b>'+
        (map.tiers?'4 stairways · Falling bridges':map.keep?'4 floors · 34 horde ladders':forest?'Treehouses · Crystal Siege':map.checkpoints.length+' checkpoints')+'</span></button>';
    }).join('');
    this.modal('maps','Select arena','<div class="arena-grid">'+list+'</div>');
    for(const el of $('panel').querySelectorAll('[data-arena]'))el.onclick=()=>{
      const changed=selectedMap!==el.dataset.arena;
      chooseArena(p,el.dataset.arena);
      this.close();this.refresh();if(changed)this.action('map');
      $('chooseMap').focus({preventScroll:true});
    };
    $('panel').querySelector('[aria-pressed=true]')?.focus();
  }
  get heroKit(){return this.tab==='armory'||!['gun','lava'].includes(this.p.mode)||this.waiting ? activeCode(this.p) : 0;}
  get heroWeapon(){
    if(this.tab==='armory')return this.armory.weapon;
    return this.p.mode==='gun'&&!this.waiting?WEAPONS.length-1:slotWeapon(this.heroKit,startSlot(this.heroKit));
  }
  refresh(party=this.party) {
    this.party=party;
    party?.setMode?.(this.p.mode);
    const p=this.p,guest=!!party&&!party.isHost;
    this.waiting=guest;
    const zombie=p.mode==='zombies', s=gameSettings(p,party), current=zombie?variants[p.variant]:arenaModes(p.map)[p.mode];
    this.saved=save(p);
    this.armory.refresh();
    $('menu').classList.toggle('undead',zombie);
    const solo=(this.tab==='play'||this.tab==='zombies')&&p.locals===1&&!party;
    this.painted=solo&&!this.camp&&p.mode!=='lava';
    $('menu').classList.toggle('caldera',p.mode==='lava');
    $('menu').classList.toggle('painted',this.painted);
    $('backdrop').hidden=!solo||p.mode==='lava';
    $('backdrop').textContent=this.camp?'Show artwork':'Show camp';
    $('backdrop').setAttribute('aria-pressed',String(!!this.camp));
    $('chapter').textContent=zombie?'Rise of the Fallen':p.mode==='lava'?'Trial of fire':'Competitive arena';
    const mode=$('chooseMode');
    mode.querySelector('i').innerHTML=icon(current[2]);
    mode.querySelector('small').textContent=guest?'Waiting for host':zombie?'Zombies · Change operation':'Change mode';
    mode.querySelector('strong').textContent=current[0];
    mode.querySelector('span').textContent=s.map==='forsaken'&&p.variant==='siege'?
      'Protect the lower altar against fifteen waves.':current[1];
    $('briefing').textContent=p.mode==='lava'?(p.lavaTeams?'Teams':'Free for all')+' · '+s.duration+'s · '+p.lavaDamage+' HP/s heat · Stone + club · Push rivals into lava':s.map==='forsaken'?'Four floors · Buy armor and weapons · Find Sunbreak beneath the rose window':zombie?p.variant==='siege'?'15 waves · Guard both doors · 1,000 temple HP':'Earn Obols at night. Use shrines for blessings and hold Interact near fallen allies.':
      current===crystalSiege?'Best of 3 · '+CRYSTAL_ROUND_SECONDS/60+' min per round · '+(p.bots[0].team?'Crimson defends first':'Gold attacks first'):
      p.mode==='siege'?p.duration/60+' min · '+(p.bots[0].team?'Crimson defenders · 6s respawn':'Gold attackers · 2.8s respawn')+' · Switch sides in Setup':
      (p.mode==='gun'?'Fixed gear · ':p.restriction!==-1?['Stone','Sling','Melee'][p.restriction]+' only · ':'')+p.duration/60+' min'+
      (['gun','infected','siege'].includes(p.mode)?'':' · Target '+p.limit);
    $('setup').querySelector('span').textContent=guest?'Host chooses the match':'Setup · '+s.count+(zombie?' in party':' fighters')+' · '+levels[p.difficulty];
    $('split').hidden=!!party;
    $('split').querySelector('b').textContent=p.locals>1?p.locals+' players':p.keyboard?'Solo':'1 controller';
    $('mapName').textContent=(playable(p))[s.map];
    const maps=Object.keys(playable(p));
    $('mapIndex').textContent='Maps · '+String(maps.indexOf(s.map)+1).padStart(2,'0')+' / '+maps.length+' ▾';
    mode.disabled=$('chooseMap').disabled=$('setup').disabled=$('start').disabled=$('nextMap').disabled=$('prevMap').disabled=guest;
    $('start').querySelector('span').textContent=guest?'Waiting for host':party?'Start room':zombie?'Begin night':'Start match';
    $('partyBar').hidden=!party;
    $('partyBar').textContent=party?'Room '+party.code+' · '+party.roster.length+' / '+(party.capacity??(zombie?4:p.mode==='duel'?2:8))+' online':'';
    $('socialName').textContent=party?'Room':'Friends';
    if(this.tab==='warriors')this.warriors();
    if(this.tab==='challenges')this.challenges();
    if(this.tab==='career')this.career();
    if(this.dialog==='friends' && party) this.friends();
  }
  show(tab=this.p.mode==='zombies'?'zombies':'play'){
    if(this.waiting&&['play','zombies'].includes(tab))tab=this.p.mode==='zombies'?'zombies':'play';
    const before=this.p.mode;
    if(tab==='zombies')chooseMode(this.p,'zombies');
    else if(tab==='play'&&before==='zombies')chooseMode(this.p,this.p.arenaMode);
    this.tab=tab;
    $('menu').classList.toggle('armory-open',tab==='armory');
    if(tab==='armory')this.armory.open();
    const play=tab==='play'||tab==='zombies';
    for(const el of document.querySelectorAll('nav button')){
      const active=el.dataset.tab===tab;
      el.classList.toggle('active',active);
      el.setAttribute('aria-pressed',active);
    }
    for(const section of document.querySelectorAll('main section'))section.hidden=section.id!==(play?'play':tab);
    $('map').hidden=!play;
    $('menu').scrollTop=0;
    this.refresh();
    if(before!==this.p.mode)this.action('map');
  }
  warriors(){
    const p=this.p,b=p.builds[p.selected], root=$('warriors');
    const pick=(field,list)=>'<div class="'+(field==='armor'?'armor-grid':'kit-tabs')+'">'+list.map((name,i)=>{
      const armor=field==='armor',locked=armor&&i===3&&!p.prestige;
      const finish=armor?' style="--metal:'+armorSets[i][1]+'" title="'+armorSets[i][2]+'"':'';
      return '<button data-'+field+'="'+i+'" aria-pressed="'+(b[field]===i)+'"'+finish+(locked?' disabled':'')+'>'+
        (armor?armorMark(i):'')+name+(locked?' · 55':'')+'</button>';
    }).join('')+'</div>';
    const labels=abilities[b.ability],talent=talents[b.perk];
    root.innerHTML='<div class="report"><small>Equipped loadout</small><h2></h2><h3>Warrior</h3>'+pick('warrior',warriors)+
      '<div class="armor-heading"><h3>Armor</h3><button class="frame" id="inspect">Inspect in 3D '+icon('next')+'</button></div>'+pick('armor',armors)+'<div class="armor-note" aria-live="polite"><b>'+armors[b.armor]+'</b> · '+armorSets[b.armor][2]+'</div>'+
      (['race','gun','lava'].includes(p.mode)?'<p>Armor is cosmetic in Parkour Race, Gun Game and The Floor Is Lava.</p>':'')+(!p.prestige?'<p>Enter prestige at rank 55 to unlock Royal armor.</p>':'')+
      '<div class="row">'+icon(labels[1])+'<b>'+labels[0]+'</b><span>'+labels[2]+'</span></div>'+
      (talent?'<div class="row">'+icon(talent[1])+'<b>'+talent[0]+'</b><span>'+talent[2]+'</span></div>':'')+
      (p.honors.laurels>=10?select('victoryFinish','Podium finish',{default:'Equipped gear',regalia:p.honors.laurels>=12?'Tideglass plate':p.honors.laurels>=11?'Froststeel weapon':'Sunburst aura'}):'')+
      select('bossTitle','Victory title',{'':'Default',...Object.fromEntries(p.honors.titles.map(k=>[k,bossTitles[k]]))})+
      '<label>Victory pose<select id="victoryPose">'+poses.map((name,i)=>'<option value="'+i+'"'+
      (p.honors.laurels<poseUnlock[i]?' disabled':'')+'>'+name+(p.honors.laurels<poseUnlock[i]?' · '+poseUnlock[i]+' laurels':'')+'</option>').join('')+'</select></label>'+
      '</div>'+primary('editBuild','Edit loadout');
    if($('victoryFinish')){
      $('victoryFinish').value=p.honors.regalia?'regalia':'default';
      $('victoryFinish').onchange=()=>{p.honors.regalia=$('victoryFinish').value==='regalia';save(p);};
    }
    $('bossTitle').value=p.honors.title;
    $('bossTitle').onchange=()=>{p.honors.title=$('bossTitle').value;save(p);this.action('kit');};
    $('victoryPose').value=p.honors.pose;
    $('victoryPose').onchange=()=>{
      const id=+$('victoryPose').value;
      if(poseUnlock[id]<=p.honors.laurels){p.honors.pose=id;save(p);this.action('kit');}
      else $('victoryPose').value=p.honors.pose;
    };
    root.querySelector('h2').textContent=p.loadouts[p.selected].name;
    for(const field of ['warrior','armor'])for(const el of root.querySelectorAll('[data-'+field+']'))el.onclick=()=>{
      const i=+el.dataset[field];
      b[field]=i;this.refresh();this.action('kit');
      root.querySelectorAll('[data-'+field+']')[i].focus({preventScroll:true});
    };
    $('inspect').onclick=()=>this.inspectArmor();
    $('editBuild').onclick=()=>{this.show('armory');this.armory.open(true);};
  }
  inspectArmor(){
    const build=this.p.builds[this.p.selected];
    this.modal('inspect',warriors[build.warrior]+' · Armor',
      '<div class="inspection"><div class="set-switch">'+
      '<button class="frame" id="priorSet" aria-label="Previous armor">'+icon('prev')+'</button>'+
      '<strong id="setTitle" aria-live="polite"></strong>'+
      '<button class="frame" id="nextSet" aria-label="Next armor">'+icon('next')+'</button></div>'+
      '<p id="setPower"></p><div class="framing" role="group" aria-label="Camera view">'+
      ['Full','Armor','Head'].map((title,i)=>'<button data-framing="'+i+'" aria-pressed="'+(!i)+'">'+title+'</button>').join('')+
      '</div><div class="set-actions">'+
      '<button class="frame" id="turnSet">'+icon('reset')+' Rotate</button>'+
      '<button class="primary" id="wearSet">Equip</button></div></div>');
    const state=this.inspection={armor:build.armor,angle:-.24,frame:0};
    const views=$('panel').querySelectorAll('[data-framing]');
    for(const el of views)el.onclick=()=>{
      state.frame=Number(el.dataset.framing);
      for(const v of views)v.setAttribute('aria-pressed',String(v===el));
    };
    const show=delta=>{
      state.armor=(state.armor+delta+armors.length)%armors.length;
      const i=state.armor,locked=i===3&&!this.p.prestige;
      $('setTitle').textContent=armors[i];
      $('setTitle').style.color=armorSets[i][1];
      $('setPower').textContent=locked?'Enter prestige at rank 55 to equip Royal.':armorSets[i][2];
      $('wearSet').disabled=locked;
      $('wearSet').textContent=locked?'Locked':build.armor===i?'Done':'Equip';
    };
    $('priorSet').onclick=()=>show(-1);
    $('nextSet').onclick=()=>show(1);
    $('turnSet').onclick=()=>{state.angle+=Math.PI/4;};
    $('wearSet').onclick=()=>{
      build.armor=state.armor;
      this.close();this.refresh();this.action('kit');
      $('inspect').focus({preventScroll:true});
    };
    show(0);$('nextSet').focus();
  }
  challenges(){
    const p=this.p;
    refreshDay(p);
    const h=p.honors;
    $('challenges').innerHTML='<div class="report"><small>'+h.laurels+' laurels</small><h2>Challenges</h2>'+
      '<p>Finish the daily set for 500 XP and a laurel. The weekly set earns 2,500 XP and three laurels.</p>'+
      (rewardsList[h.laurels]?'<p>Next reward · '+rewardsList[h.laurels]+'</p>':'')+
      rotation(h).map(({tasks,progress,end,key})=>'<h3>'+key+' · Resets '+end.toLocaleString([],{
        weekday:'short',hour:'numeric',minute:'2-digit'})+'</h3>'+
        tasks.map(([k,title,goal,xp])=>'<div class="trial'+(progress[k]>=goal?' complete':'')+'">'+
          icon(progress[k]>=goal?'check':'star')+'<b>'+title+' · '+xp+' XP</b><span>'+Math.min(goal,progress[k])+' / '+goal+'</span>'+
          '<progress max="'+goal+'" value="'+progress[k]+'"></progress></div>').join('')).join('')+
      '<details><summary>Training goals · 250 XP each day</summary>'+
      challenges.map(([k,title,goal])=>'<div class="row">'+title+'<b>'+Math.min(goal,p.daily[k])+' / '+goal+'</b></div>').join('')+
      '</details></div>'+primary('trialsPlay','Return to play');
    $('trialsPlay').onclick=()=>this.show();
  }
  career(){
    const p=this.p,z=this.record==='zombie',s=z?p.undead:p;
    for(const key of ['arena','zombie','mastery'])$(key+'Stats').setAttribute('aria-pressed',this.record===key);
    $('rankName').textContent=p.name;
    $('level').textContent=(p.prestige?'Prestige '+p.prestige+' · ':'')+rankName(p)+' '+rank(p)+' · '+(rank(p)===55?'Max rank':p.xp%1000+' / 1,000 XP');
    $('xp').value=rank(p)===55?1000:p.xp%1000;
    $('prestige').hidden=rank(p)!==55;
    if(this.record==='mastery'){
      $('stats').innerHTML='<p>Earn a level every ten eliminations with an item. Arena and Zombies both count.</p>'+
        WEAPONS.map((w,i)=>{
          const kills=p.mastery[i],lv=masteryLevel(kills),d=p.honors.weapons[i];
          return '<div class="trial gear-trial'+(lv===25?' complete':'')+'">'+icon(weaponIcon(i))+'<b>'+w.name+'</b><span>'+lv+' / 25</span>'+
            '<progress aria-label="'+w.name+' mastery" max="250" value="'+Math.min(250,kills)+'"></progress>'+
            '<small>'+kills+' eliminations · '+(lv===25?'Mastered':(10-kills%10)+' to next level')+
            '<br>'+d.dealt+' damage · '+d.heads+' headshots · '+(d.shots?Math.min(100,Math.round(100*d.hits/d.shots))+'% accuracy':'—')+
            '<br>'+d.range+' m longest · '+d.streak+' streak · '+Math.round(d.seconds/60)+' min</small></div>';
        }).join('')+
        '<div class="milestones">'+rewards.map((v,i)=>'<small>'+(i+1)*5+' · '+v+'</small>').join('')+'</div>';
      return;
    }
    const fav=o=>Object.keys(o).filter(k=>o[k]>0).sort((a,b)=>o[b]-o[a])[0];
    const pct=(a,b)=>b?Math.min(100,Math.round(a/b*100))+'%':'—';
    const data=[['Matches',s.matches],['Wins',s.wins],['Win rate',pct(s.wins,s.matches)],['Kills',s.kills],['Deaths',s.deaths],['Best streak',s.best],
      ['Accuracy',pct(s.hits,s.shots)],['Climbs',s.climbs],['Distance',(s.distance/1000).toFixed(1)+' km']];
    if(z)data.push(['Best wave',s.highWave],['Bosses',s.bosses],['Revives',s.revives]);
    else data.push(['K / D',(s.kills/Math.max(1,s.deaths)).toFixed(2)],['Captures',s.captures],['On objective',s.objectiveTime+'s']);
    const e=z?p.honors.zombies:p.honors.arena;
    data.push(['Losses',s.matches-s.wins],['Assists',e.assists],['MVPs',e.mvp],['Damage dealt',e.dealt],['Taken',e.taken],
      ['Headshots',e.heads],['Headshot rate',pct(e.heads,s.hits)],['Blocks',e.blocks],['Parries',e.parries],['Minutes',Math.round(e.seconds/60)]);
    if(z)data.push(['Obols earned',e.earned],['Extractions',e.extractions],['Solo wave',e.solo],['Co-op wave',e.coop]);
    const history=p.honors.recent.filter(m=>(m.mode==='zombies')===z);
    const names=arenaModes(p.map);
    $('stats').innerHTML='<div class="stats">'+stats(data)+'</div>'+
      '<div class="row">Favorite gear <b>'+(WEAPONS[fav(s.weaponKills)]?.name||'—')+'</b></div>'+
      '<div class="row">Favorite arena <b>'+((z?haunted:{...arenas,...playable({mode:'lava'})})[fav(s.visits)]||'—')+'</b></div>'+
      '<details><summary>Recent matches · Last 30</summary>'+
      select('historyMode','Mode',{'':'All',...Object.fromEntries([...new Set(history.map(m=>m.mode))].map(k=>[k,names[k]?.[0]||k]))})+
      select('historyGear','Weapon kills',{'':'Any',...Object.fromEntries(WEAPONS.map((w,i)=>[i,w.name]))})+
      '<div id="recentScores"></div></details>'+
      '<details><summary>Matches by difficulty</summary>'+Object.entries(levels).map(([k,v])=>'<div class="row">'+v+'<b>'+s.difficulties[k]+'</b></div>').join('')+'</details>';
    const filter=()=>{
      const mode=$('historyMode').value,gear=$('historyGear').value;
      $('recentScores').innerHTML=history.filter(m=>(!mode||m.mode===mode)&&(!gear||m.gear[gear])).map(m=>
        '<div class="row">'+new Date(m.stamp).toLocaleDateString()+' · '+(names[m.mode]?.[0]||m.mode)+
        '<b>'+(m.win?'Won':'Lost')+' · '+m.kills+' / '+m.deaths+' / '+m.assists+'</b></div>').join('')||'<p>No matching matches.</p>';
    };
    $('historyMode').onchange=$('historyGear').onchange=filter;
    filter();
  }
  promote(){
    this.modal('promote','Enter prestige','<p>Return to rank 1 and unlock Royal armor. Your results, loadouts and equipment mastery stay with you.</p>'+primary('promoteNow','Enter prestige'));
    $('promoteNow').onclick=()=>{prestige(this.p);this.refresh();this.close();};
  }
  toast(message){
    clearTimeout(this.toaster);
    $('toast').textContent=message;
    $('toast').hidden=false;
    this.toaster=setTimeout(()=>$('toast').hidden=true,3600);
  }
  close(){
    this.inspection=null;
    this.dialog=null;
    $('overlay').hidden=true;
    $('panel').replaceChildren();
  }
  dismiss(){
    if(!this.dialog || this.dialog==='result') return;
    if(this.dialog==='controls'||this.dialog==='inControls'){
      if(this.cancelMapping?.())return;
      return this.settings(this.dialog==='inControls');
    }
    if(this.dialog==='pause'||this.dialog==='scores') this.action('resume');
    else if(this.dialog==='inSettings'||this.dialog==='kitPause') this.action('pause');
    else {
      if(this.dialog==='connecting') this.action('leave');
      this.close();
    }
  }
  modal(id,title,body,canClose=true){
    this.inspection=null;
    this.dialog=id;
    $('overlay').hidden=false;
    $('panel').classList.remove('match-config');
    $('panel').innerHTML='<h2>'+title+'</h2>'+(canClose?'<button class="close" aria-label="Close">'+icon('close')+'</button>':'')+body;
    if(canClose) $('panel').querySelector('.close').onclick=()=>this.dismiss();
    $('panel').scrollTop=0;
  }
  settings(inGame=false){
    const p=this.p;
    this.modal(inGame?'inSettings':'settings','Settings',
      (!inGame&&!this.party?'<label>Fighter name<input id="name" maxlength="18" autocomplete="off"></label>':'')+
      (!inGame?select('quality','Graphics',{low:'Performance',medium:'Balanced',high:'Quality',ultra:'Ultra',competitive:'Competitive'}):'')+
      select('ambient','Ambient effects',{on:'On',off:'Off'})+
      select('telemetry','Performance display',{on:'On',off:'Off'})+
      '<label>Head bob<input id="bob" type="range" min="0" max="1" step=".1"></label>'+
      '<label>Movement effects<input id="motion" type="range" min="0" max="1" step=".1"></label>'+
      '<label>Camera shake<input id="shake" type="range" min="0" max="1" step=".1"></label>'+
      '<label>Look sensitivity<input id="sensitivity" type="range" min=".35" max="2.5" step=".05"></label>'+
      '<label>Sound<input id="volume" type="range" min="0" max="1" step=".05"></label>'+
      '<label>Damage direction<input id="direction" type="range" min="0" max="1" step=".1"></label>'+
      select('announcer','Streak voice',{on:'On',off:'Off'})+
      select('finishers','Melee replay finishers',{on:'Cinematic',off:'First person'})+
      secondary('remap','Map controller')+
      '<details open><summary>Controls</summary>'+
      '<p><b>Default controller</b> · Move with the left stick and look with the right. L3 sprints, A jumps, B crouches or slides, X interacts or revives, Y switches gear. RT attacks, LT focuses, LB defends and RB uses your ability. View shows scores. Start pauses.</p>'+
      '<p><b>Menus</b> · D-pad up and down move focus. Left and right adjust choices. A selects, B returns and the bumpers switch tabs.</p>'+
      '<p><b>Touch</b> · Drag left to move and right to look. Push the stick fully forward to sprint. Hold attack and drag to aim. Tap the crosshair to focus or gear to switch.</p>'+
      '<p><b>Desktop</b> · WASD moves. Mouse or arrows look. Left click or F attacks. Right click or E focuses. Space jumps, Shift sprints, C crouches or slides. Use 1–3 or Q to switch gear, G to defend and V for your ability. Tab shows scores. Esc pauses.</p>'+
      '<p><b>Infected</b> · Tap Use during respawn or spawn protection to cycle available mutations. Power triggers your mutation. Hold forward near a wall during Wall grip.</p>'+
      '<p><b>The Floor Is Lava</b> · One life. Only lava hurts. Follow the gold stairs or jump to mantle. Leave cracked bridges before they fall. When the flood starts, use stones to push rivals and clubs to shove them off ledges. Hold to charge a stronger swing. Switch with Q, Y or the weapon icon. Face attackers and guard to stop a push.</p>'+
      '<p><b>Slide</b> · Tap C, B or Slide while moving. Steer with movement, or sprint first for a longer slide. Hold to crouch. Look for low passages near each base.</p>'+
      '<p><b>Melee</b> · Tap Attack for a quick swing. Hold, then release to land a heavy blow or throw a Javelin. Getting hit interrupts the windup. Strafe to swing from a side or Focus for a quick overhead. Guard just before contact to parry. Hold to block at stamina cost. Attack while guarding with a shield or sprinting in melee to bash.</p>'+
      '<p><b>Timing</b> · For ranged attacks, hold focus and attack together. Release attack on gold. Jump toward a ledge and hold forward to pull up. Walk into a ladder and hold forward to climb. Pull back to drop.</p>'+
      ((inGame?this.crystalRound:p.map==='greenwood'&&p.mode!=='zombies')?
        '<p><b>Crystal Siege</b> · '+crystalSiege[1]+' Reach the fort from the forest floor or cross the canopy bridges. Attack crystals A, B and C in any order. A flashing radar letter marks a crystal under attack.</p>':
        '<p><b>Siege</b> · Gold attacks a door, breaks the inner wall, then occupies the temple. Crimson defends from the firing slits. Hold R, X or Use near a gate inside to build or repair after attacks stop. In Zombies, building costs 75 Obols and repairs cost 30.</p>')+
      ((inGame?this.arenaSiege:p.mode==='siege')?'<p>'+siegeReturns+'</p>':'')+
      '<p><b>Forsaken Citadel</b> · R, X or Use buys gates, armor (A) and weapons (W). Walk or jump into an open ladder and hold forward. Use at the top to descend. Armor heals you and raises max HP for this run. Find the hammer (H) beneath the ballroom rose window. Q, Y or the gear button cycles owned weapons.</p>'+
      '<p><b>Zombies</b> · Press R or X at a station. Blessings cycle at shrines. Call for help when down, or hold Interact beside a teammate to revive.</p></details>'+
      primary('done','Done')+(!inGame?'<a class="secondary" href="https://www.catnmice.com/lobby/lobby.html">Cat’N Mice lobby</a>':''));
    for (const name of ['name','quality','sensitivity','volume','shake','bob','motion']){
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
    for(const name of ['ambient','telemetry']){
      const el=$(name);
      el.value=p[name]?'on':'off';
      el.onchange=()=>{p[name]=el.value==='on';save(p);};
    }
    $('direction').value=p.direction;
    $('direction').oninput=()=>{p.direction=+$('direction').value;save(p);};
    $('finishers').value=p.finishers?'on':'off';
    $('finishers').onchange=()=>{p.finishers=$('finishers').value==='on';save(p);};
    $('announcer').value=p.announcer?'on':'off';
    $('announcer').onchange=()=>{p.announcer=$('announcer').value==='on';save(p);};
    $('remap').onclick=()=>mapController(this,inGame);
    $('done').onclick=()=>this.dismiss();
  }
  friends(){
    const party=this.party;
    const query=new URLSearchParams(location.search);
    if(!party && query.get('server')==='1'){
      this.modal('friends','Join Stonefall',
        '<label>Fighter name<input id="nick" maxlength="18" autocomplete="nickname"></label>'+
        '<p>The first player chooses the map and starts the match. The Game Hub server runs the game.</p>'+
        primary('enterServer','Join server'));
      $('nick').value=clean(query.get('name')||this.p.name);
      $('enterServer').onclick=()=>{
        this.p.name=clean($('nick').value);
        this.modal('connecting','Joining server',secondary('cancel','Cancel'));
        $('cancel').onclick=()=>this.dismiss();
        this.action('joinServer');
      };
      $('nick').onkeydown=e=>{if(e.key==='Enter')$('enterServer').click();};
    } else if(!party){
      this.modal('friends','Multiplayer',
        primary('browseServers','Public servers & 4-digit codes')+
        '<p>Host a public or private server in the Windows Game Hub under Hosting → Stonefall.</p><h3>Private friend room</h3>'+
        '<label>Fighter name<input id="nick" maxlength="18" autocomplete="off"></label>'+
        '<p>Invite up to seven friends in Arena or three in Zombies. Split-screen is local only. The host chooses the arena and runs the match on their device. Open positions go to bots.</p>'+
        primary('host','Create room')+'<br><br><label>Room code<input id="code" placeholder="6 characters" maxlength="8" autocapitalize="characters" autocomplete="off"></label>'+
        secondary('join','Join room')+'<p>Requires internet and a direct peer connection. Keep the host’s tab open throughout the match.</p>');
      $('browseServers').onclick=async()=>{
        try{
          if(!window.CatnmiceServers){
            const script=document.createElement('script');
            script.src=location.hostname==='127.0.0.1'?'./managed-servers.js':
              'https://www.catnmice.com/shared/managed-servers.js?v=magic-servers-4';
            await new Promise((resolve,reject)=>{
              script.onload=resolve;script.onerror=reject;document.head.append(script);
            });
          }
          if(this.dialog==='friends'&&!this.party)window.CatnmiceServers.open('stonefall');
        }catch{this.toast('Could not load servers. Check your connection and try again.');}
      };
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
      this.modal('friends',party.managed?'Stonefall server':'Room '+party.code,'<div id="roster"></div><p>'+
        (party.managed?'Invite players using the listing or code in Game Hub. ':'Share the six-character code with your friends. ')+(party.isHost?'Return to Play when everyone is here.':'The match begins when the host starts it.')+'</p>'+primary('ready','Back to play')+secondary('leave',party.isHost&&!party.managed?'Close room':'Leave room'));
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
  scoreboard(match,me,final=false) {
    const split=!this.party&&this.p.locals>1, s=match.state, race=match.mode==='race';
    const gates=p=>(s.laps[p.id]||0)*s.checkpoints.length+(s.race[p.id]||0);
    const winner=p=>final&&match.winner>=0&&match.winner===(match.teamMode?p.team:p.id);
    const objective={
      race:['Gates',gates],dom:['Captures',p=>p.captures],relic:['Captures',p=>p.captures],
      hill:['Held',p=>Math.floor(p.objectiveTime)+'s'],siege:match.crystals?['Shattered',p=>p.captures]:['On site',p=>Math.floor(p.objectiveTime)+'s'],
      zombies:['Revives',p=>p.revives],last:['Rounds',p=>match.scores[p.team]]
    }[match.mode];
    const details=final&&match.honors;
    const table=$('table');
    table.classList.toggle('objectives',!!objective);
    table.innerHTML='<div class="row"><small>Warrior</small>'+(objective?'<small>'+objective[0]+'</small>':'')+'<small>'+(details?'K / D / A':'K / D')+'</small></div>';
    const rows=[...match.players].sort((a,b)=>Number(winner(b))-Number(winner(a))||
      (race?gates(b)-gates(a):0)||b.kills-a.kills||a.deaths-b.deaths);
    for(const p of rows){
      const row=document.createElement('div');
      row.className='row';
      row.style.color=match.teamMode?(p.team?'var(--red)':'var(--gold)'):
        split&&p.id<this.p.locals?'var(--teal)':match.isEnemy(me,p)?'var(--faint)':'var(--teal)';
      const name=document.createElement('span');
      name.textContent=p.name+(me===p?(split?' · P1':' · You'):'');
      if(winner(p)){
        const badge=document.createElement('small');badge.textContent=details?.mvp===p?'MVP':'Winner';name.append(badge);
      }
      const stat=document.createElement('b');stat.textContent=p.kills+' / '+p.deaths+(details?' / '+details.stats[p.id].assists:'');
      row.append(name);
      if(objective){
        const total=document.createElement('b');total.textContent=objective[1](p)??0;row.append(total);
      }
      row.append(stat);table.append(row);
    }
  }
  pause(match,me,scores,online){
    this.padKey='start';
    this.crystalRound=!!match.crystals;
    this.arenaSiege=match.mode==='siege';
    this.modal(scores?'scores':'pause',scores?'Scoreboard':online?'Match live':'Paused',
      '<p>'+arenaModes(match.map.id)[match.mode][0]+'  ·  '+(playable(match))[match.map.id]+'</p>'+
      (match.crystals?'<p>Round '+match.state.round+' of 3 · Gold '+match.scores[0]+' – '+match.scores[1]+' Crimson · '+
        (attackerTeam(match)?'Crimson':'Gold')+' attacks</p>':'')+
      (this.arenaSiege&&!scores?'<p>'+siegeReturns+'</p>':'')+
      (match.crystals?'<p>'+match.crystals.map((c,i)=>'ABC'[i]+' · '+c.name+' '+(c.hp?Math.ceil(100*c.hp/c.maxHp)+'%':'shattered')).join('   /   ')+'</p>':'')+
      (scores?'<div id="table"></div>':online?'<p>The match continues while this menu is open.</p>':'')+
      primary('resume','Resume')+(['gun','lava'].includes(match.mode)?'':secondary('chooseKit','Change loadout'))+secondary('options','Settings')+secondary('exit',this.waiting?'Leave room':'Return to lobby'));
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
    const split=!this.party&&p.locals>1;
    const teams=match.mode==='zombies'?['Warriors','The Fallen']:match.mode==='infected'?['Survivors','Infected']:['Gold','Crimson'];
    const victor=match.teamMode?teams[match.winner]:match.players[match.winner]?.name;
    const title=match.winner<0?'Draw':split?'Winner · '+victor:win?'Victory':'Defeat';
    const {gain,unlocks}=recordMatch(p,match,me,win);
    save(p);
    const summary=match.crystals?victor+' wins the series '+match.scores[match.winner]+' – '+match.scores[1-match.winner]:
      match.mode==='zombies'?'Wave '+(match.zstate?.wave||1):
      match.teamMode?teams[0]+' '+match.scores[0]+' – '+match.scores[1]+' '+teams[1]:
      match.mode==='lava'?'Last standing':match.mode==='race'?match.limit+(match.limit===1?' lap':' laps'):'Target '+match.limit;
    this.modal('result','',
      '<small>'+arenaModes(match.map.id)[match.mode][0]+'   ·   '+summary+'</small><div class="stats">'+stats([['Kills',me.kills],['Streak',me.bestStreak],['XP','+'+gain]].map(([label,n])=>[split?'P1 '+label:label,n]))+'</div>'+
      (unlocks.length?'<p>'+unlocks.join(' · ')+'</p>':'')+
      (this.waiting?'<p>Waiting for the host to start a rematch or return to the lobby.</p>':primary('again','Play again'))+
      secondary('exit',this.waiting?'Leave room':'Return to lobby')+'<div id="table"></div>',false);
    $('panel').querySelector('h2').textContent=title;
    this.scoreboard(match,me,true);
    if(match.honors){
      const awards=document.createElement('details');
      awards.innerHTML='<summary>Match awards</summary>';
      for(const [id,titles] of match.honors.awards){
        const line=document.createElement('p');
        line.textContent=match.players[id].name+' · '+titles.join(' · ');
        awards.append(line);
      }
      $('table').after(awards);
    }
    if($('again'))$('again').onclick=()=>this.action('start');
    $('exit').onclick=()=>this.action('exit');
    return win;
  }
}
