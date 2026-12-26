import {calderas} from './caldera.js';
import {botConfig,PERSONALITIES} from './bots.js';
import {CRYSTAL_HP,CRYSTAL_ROUND_SECONDS,CRYSTAL_WINS} from './siege.js';
import {WEAPONS} from './loadouts.js';

import {ARENAS,canRain,arenaWeather} from './maps.js';
export const arenas=ARENAS;
export const haunted={forsaken:'The Forsaken Citadel',...arenas,citadel:'The Cursed Citadel',harbor:'Harbor of the Damned',
  greenwood:'The Blighted Canopy',gardens:'Hanging Graves',valley:'Valley of the Restless',
  colosseum:'Arena of Ash',village:'Silent Village',forge:'Furnace of Souls',oracle:'Oracle of the Hollow Moon',bazaar:'Midnight Bazaar',frost:'The Frozen Watch'};
const subset=(all,keys)=>Object.fromEntries(keys.map(k=>[k,all[k]]));
const expeditions=subset(haunted,['forsaken','citadel','harbor','oracle','forge']);
const defenses=subset(haunted,['forsaken','citadel','greenwood','forge','frost']);
const outbreaks=subset(arenas,['greenwood','harbor','gardens','village','bazaar','citadel']);
export function playable({mode,variant}){
  if(mode==='lava')return calderas;
  if(mode==='infected')return outbreaks;
  if(mode!=='zombies')return arenas;
  return variant==='expedition'?expeditions:variant==='siege'?defenses:haunted;
}
export function selectOperation(p,variant){
  p.variant=variant;
  if(!is(playable(p),p.zombieMap))p.zombieMap='forsaken';
}
export const levels={recruit:'Recruit',easy:'Easy',normal:'Regular',hard:'Hardened',veteran:'Veteran',legendary:'Legendary'};
export const modes={
  team:['Team Deathmatch','Work together to reach the elimination target.','team',30],
  ffa:['Deathmatch','Every warrior for themselves. Reach the target first.','ffa',15],
  gun:['Gun Game','Earn one elimination with each of '+WEAPONS.length+' weapons. Finish with '+WEAPONS.at(-1).name+'.','gun',WEAPONS.length],
  hill:['King of the Hill','Hold the central ring while keeping opponents out.','hill',90],
  dom:['Domination','Control three points to earn points for your team.','compass',150],
  relic:['Capture the Relic','Bring the opposing relic back to your base.','moon',3],
  last:['Last Warrior','One life per round. Be the last team standing.','heart',3],
  duel:['Gladiator Duel','A one-on-one contest in the arena.','combat',10],
  lava:['The Floor Is Lava','Nudge with stones. Shove with clubs. Only lava hurts. Be the last fighter or team standing.','up',55],
  infected:['Infected','Use to choose a mutation on respawn. Survive the final 35 seconds alone or convert the last warrior.','scarab',1],
  race:['Parkour Race','Climb through each checkpoint in order.','up',1],
  siege:['Siege','Gold breaks the gates to capture the temple. Crimson holds Use inside to raise walls and repair.','star',1],
  zombies:['Zombies','Face the dead together with up to four warriors.','ffa',1]
};
// The host still sends the standard Siege mode. Only the arena changes
// its rules, so switching maps never replaces a player's chosen mode.
export const crystalSiege=['Crystal Siege',`Gold attacks first. Destroy all three crystals (${CRYSTAL_HP.toLocaleString('en-US')} HP each) or defend one for ${CRYSTAL_ROUND_SECONDS/60} minutes. Switch sides each round. First to two wins.`,'shard',CRYSTAL_WINS];
const crystalMatch=p=>p.mode==='siege'&&p.map==='greenwood';
export const arenaModes=map=>map==='greenwood'?{...modes,siege:crystalSiege}:modes;
export const siegeReturns='Attackers respawn in 2.8s. Defenders respawn in 6s on the upper floor and drop through the opening into the sanctum.';
export const variants={
  survival:['Survival','Hold out against endless waves.','heart'],
  last:['Last Stand','Survive fifteen waves and defeat the final boss.','combat'],
  expedition:['Expedition','Open the district and complete the expedition objectives.','compass'],
  nightmare:['Nightmare','Face faster enemies with limited recovery.','eclipse'],
  siege:['Siege','Defend the temple for 15 waves. Hold Use inside either gate to build and repair with Obols.','hill']
};
const times={day:'Day',sunset:'Sunset',night:'Night'};
const dryWeather={clear:'Clear',fog:'Fog',sand:'Sandstorm'};
const weather={...dryWeather,rain:'Rain'};
export const weatherChoices=id=>canRain(id)?weather:dryWeather;
function savedWeather(id,preferences){
  const choice=preferences[id];
  return arenaWeather(id,is(weather,choice)?choice:canRain(id)?'rain':'clear');
}
export function chooseArena(p,id){
  if(p.mode==='zombies'){
    if(is(playable(p),id))p.zombieMap=id;
    return;
  }
  if(!is(playable(p),id)||p.map===id)return;
  p.weatherByMap[p.map]=arenaWeather(p.map,p.weather);
  p.map=id;
  p.weather=savedWeather(id,p.weatherByMap);
}
const presets={practice:'Beginner practice',balanced:'Balanced teams',mixed:'Mixed difficulty',elite:'Elite opposition',legend:'One legendary enemy',random:'Randomized warriors',custom:'Custom match'};
const personalities=Object.fromEntries(PERSONALITIES.map(k=>[k,k[0].toUpperCase()+k.slice(1)]));
const teams={0:'Gold',1:'Crimson'};
const equipment={'-1':'All gear',0:'Stone only',1:'Sling only',2:'Melee only'};
const is=(o,x)=>typeof x==='string'&&Object.hasOwn(o,x);
const pick=(o,x,fallback)=>is(o,x)?x:fallback;
const int=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const number=(x,min,max,fallback)=>int(x,min,max)?x:fallback;
const botValid=b=>is(levels,b?.difficulty)&&is(personalities,b?.personality)&&int(b?.team,0,1);
const teamMode=m=>['team','hill','relic','dom','last','siege'].includes(m);
const capacity=m=>m==='duel'?2:m==='zombies'?4:12;
export function restoreSetup(old={}){
  old=old||{};
  const mode=pick(modes,old.mode,'team'),difficulty=pick(levels,old.difficulty,'normal');
  const variant=pick(variants,old.variant,'survival');
  const map=mode==='lava'?'caldera':pick(mode==='infected'?outbreaks:arenas,old.map,'harbor');
  const weatherByMap={};
  for(const id of Object.keys(arenas)){
    const value=old.weatherByMap?.[id];
    if(is(weather,value))weatherByMap[id]=arenaWeather(id,value);
  }
  const arenaMode=mode!=='zombies'?mode:pick(modes,old.arenaMode,'team');
  const bots=Array.from({length:12},(_,i)=>{
    const b=old.bots?.[i];
    if(!botValid(b))return botConfig('balanced',difficulty,Math.max(0,i-1),i%2);
    return {team:b.team,personality:b.personality,difficulty:b.difficulty};
  });
  return {
    priorArena:pick(arenas,old.priorArena,'harbor'),
    lavaTime:[105,150,210].includes(old.lavaTime)?old.lavaTime:150,
    lavaDamage:[35,55,85].includes(old.lavaDamage)?old.lavaDamage:55,lavaTeams:!!old.lavaTeams,
    zombieMap:pick(playable({mode:'zombies',variant}),old.zombieMap??(mode==='zombies'?old.map:null),'forsaken'),
    mode,variant:pick(variants,old.variant,'survival'),map,difficulty,
    timeOfDay:pick(times,old.timeOfDay,'day'),weather:arenaWeather(map,pick(weather,old.weather,savedWeather(map,weatherByMap))),weatherByMap,
    arenaMode:arenaMode==='zombies'?'team':arenaMode,
    arenaLimit:number(old.arenaLimit,1,999,modes[arenaMode][3]),
    duration:number(old.duration,60,3600,300),limit:mode==='gun'?WEAPONS.length:number(old.limit,1,999,modes[mode][3]),
    restriction:number(old.restriction,-1,2,-1),
    count:number(old.count,2,12,8),companions:number(old.companions,0,3,0),
    preset:pick(presets,old.preset,'balanced'),bots,
    locals:number(old.locals,1,4,1),keyboard:old.keyboard!==false,
    layout:old.layout==='horizontal'?'horizontal':'vertical',
    localSlots:[1,2,3].map(i=>number(old.localSlots?.[i-1],0,5,i))
  };
}
export function chooseMode(p,mode){
  if(p.mode===mode)return;
  if(mode==='zombies')p.arenaLimit=p.limit;
  p.limit=mode!=='gun'&&p.mode==='zombies'&&mode===p.arenaMode?p.arenaLimit:modes[mode][3];
  if(p.mode==='lava')p.map=p.priorArena;
  if(mode==='lava'){p.priorArena=p.map;p.map='caldera';}
  p.mode=mode;
  if(mode==='zombies')selectOperation(p,p.variant);
  else if(!is(playable(p),p.map))chooseArena(p,Object.keys(playable(p))[0]);
  if(mode!=='zombies')p.arenaMode=mode;
}
export function gameSettings(p,party){
  const {mode,difficulty,variant,limit,duration}=p;
  const lava=mode==='lava',maps=playable(p);
  const map=pick(maps,mode==='zombies'?p.zombieMap:p.map,Object.keys(maps)[0]);
  const weather=map==='forsaken'?'fog':arenaWeather(map,p.weather);
  const humans=party?.roster.length||p.locals, zombie=mode==='zombies';
  const count=Math.min(capacity(mode),zombie?humans+p.companions:Math.max(humans,p.count));
  // Keep the saved time limit available when switching back to another mode.
  const series=crystalMatch(p);
  const target=mode==='gun'?WEAPONS.length:series?crystalSiege[3]:limit;
  return {map,mode,difficulty,variant,limit:lava?p.lavaDamage+(p.lavaTeams?100:0):target,weather:lava?'clear':weather,duration:lava?p.lavaTime:series?CRYSTAL_ROUND_SECONDS:duration,count,humans,
    timeOfDay:zombie?'night':p.timeOfDay,restriction:lava||mode==='gun'||map==='forsaken'?-1:p.restriction,
    bots:p.bots.slice(0,count).map(b=>({...b}))};
}
export function validGame(s){
  return !!s&&is(modes,s.mode)&&is(playable(s),s.map)&&is(levels,s.difficulty)&&is(variants,s.variant)
    &&is(times,s.timeOfDay)&&is(weather,s.weather)&&int(s.seed,0,0xffffffff)
    &&int(s.count,s.mode==='zombies'?1:2,capacity(s.mode))&&int(s.humans,1,s.count)
    &&int(s.limit,1,999)&&int(s.duration,60,3600)&&int(s.restriction,-1,2)
    &&(s.mode!=='lava'||[105,150,210].includes(s.duration)&&[35,55,85,135,155,185].includes(s.limit))
    &&(!crystalMatch(s)||s.limit===CRYSTAL_WINS&&s.duration===CRYSTAL_ROUND_SECONDS)
    &&Array.isArray(s.bots)&&s.bots.length===s.count&&Array.from(s.bots).every(botValid)
    &&!(s.mode==='lava'&&s.limit>100&&s.bots.every(b=>b.team===s.bots[0].team));
}
export function setupIssue(p,party){
  const {mode,bots,humans}=gameSettings(p,party);
  if(humans>capacity(mode))return modes[mode][0]+' allows up to '+capacity(mode)+' players.';
  if((teamMode(mode)||mode==='lava'&&p.lavaTeams)&&bots.every(b=>b.team===bots[0].team))return 'Assign at least one fighter to each team.';
  return '';
}
const options=(list,selected)=>Object.entries(list).map(([k,v])=>
  '<option value="'+k+'"'+(String(selected)===k?' selected':'')+'>'+v+'</option>').join('');
const range=(a,b,unit='')=>Object.fromEntries(Array.from({length:b-a+1},(_,i)=>[i+a,(i+a)+unit]));
const titles=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v[0]]));
const numeric=['lavaTime','lavaDamage','count','companions','locals','duration','limit','restriction','team'];
export function configure(lobby,split=false){
  // Edits stay in the draft until Apply. Closing the overlay discards them.
  const p=restoreSetup(lobby.p), $=id=>document.getElementById(id);
  const select=(field,title,list)=>'<label>'+title+'<select id="set-'+field+'" data-rule="'+field+'">'+options(list,p[field])+'</select></label>';
  const party=lobby.party;
  function render(restore){
    const {humans,count,mode}=gameSettings(p,party),zombie=mode==='zombies';
    const keep=zombie&&p.zombieMap==='forsaken';
    const choices=arenaModes(p.map);
    const lava=mode==='lava',useTeam=teamMode(mode)||lava&&p.lavaTeams, duel=mode==='duel';
    const columns=useTeam?'with-team':'';
    const rule=(field,id,list)=>'<select aria-label="Player '+(id+1)+' '+field+'" id="set-'+field+id+'" data-player="'+id+'" data-rule="'+field+'">'+options(list,p.bots[id][field])+'</select>';
    let rows='';
    for(let i=0;i<count;i++){
      const human=i<humans;
      const kit=human&&!party&&i>0&&!keep&&!lava&&mode!=='gun';
      rows+='<div class="config-row '+columns+'"><b data-member="'+i+'"></b>'+
        (useTeam?rule('team',i,teams):'')+(human?
          (kit?'<select class="wide-slot" id="set-slot'+i+'" aria-label="Player '+(i+1)+' loadout" data-player="'+i+'" data-rule="slot">'+options(lobby.p.loadouts.map(l=>l.name),p.localSlots[i-1])+'</select>':
          '<span class="wide-slot">'+(party?'Online':i===0&&p.keyboard?'Keyboard / touch':'Controller '+(i+1-Number(p.keyboard)))+'</span>'):
          rule('difficulty',i,levels)+rule('personality',i,personalities))+'</div>';
    }
    const limits=Object.fromEntries([...new Set([1,2,3,5,10,15,20,25,30,45,60,90,100,120,150,200,250,300,500,999,p.limit])].map(n=>[n,n]));
    const minutes=Object.fromEntries([...new Set([60,120,180,300,600,900,1200,1800,2700,3600,p.duration])].map(n=>[n,n/60+' min']));
    const panel=$('panel');
    const top=panel.scrollTop;
    const local=party?'<p>Online room · One player per device. Leave the room for local split-screen.</p>':
      '<h3 id="splitHead">Local players</h3><div class="rule-grid">'+
      select('locals','Seats',{1:'Single player',2:'2 · Split-screen',3:'3 · Split-screen',4:'4 · Split-screen'})+
      select('keyboard','Player 1',{true:'Keyboard / touch',false:'Controller'})+
      (p.locals===2?select('layout','Split',{vertical:'Side by side',horizontal:'Top and bottom'}):'')+
      '</div><p id="padCount"></p>';
    const basic='<h3>Battlefield</h3><div class="rule-grid">'+
      select(zombie?'zombieMap':'map','Arena',playable(p))+(zombie?select('variant','Operation',titles(variants)):select('mode','Mode',titles(Object.fromEntries(Object.entries(choices).filter(([k])=>k!=='zombies')))))+
      (zombie?select('companions','AI allies',range(0,Math.max(0,4-humans))):duel?'':select('count','Total fighters',range(Math.max(2,humans),12)))+
      (lava?select('lavaTeams','Battle',{false:'Free for all',true:'Teams'})+
       select('lavaTime','Rise speed',{210:'Slow · 210 s',150:'Normal · 150 s',105:'Fast · 105 s'})+
       select('lavaDamage','Heat damage',{35:'35 HP/s',55:'55 HP/s',85:'85 HP/s'}):zombie?'':crystalMatch(p)?'<label>Round format<select disabled><option>'+CRYSTAL_ROUND_SECONDS/60+' min · Best of 3</option></select></label>':select('duration','Time limit',minutes))+
      (['lava','gun','infected','siege','zombies'].includes(mode)?'':select('limit',mode==='race'?'Laps':mode==='last'?'Rounds to win':'Score limit',limits))+
      (zombie||lava?'':select('timeOfDay','Time of day',times))+(keep||lava?'':select('weather','Weather',weatherChoices(zombie?p.zombieMap:p.map)))+
      (lava||mode==='gun'||keep?'':select('restriction','Equipment',equipment))+'</div>'+
      (keep?'<p>Start with a Throwing Stone. Spend Obols at wall racks and shared gates. Use the ladder inside each gate to climb.</p>':'')+
      (mode==='siege'?'<p><b>'+choices.siege[0]+'</b> · '+choices.siege[1]+' '+siegeReturns+' Choose sides under Warriors.</p>':'');
    lobby.modal('setup',split?'Split-screen':'Match setup',local+basic+
      '<h3>Warriors</h3><div class="rule-grid">'+select('difficulty',zombie?'Horde difficulty':'Difficulty',levels)+
      (count>humans?select('preset','Bot preset',presets):'')+'</div>'+
      '<div id="warriorRows">'+rows+'</div>'+
      '<div class="config-actions"><span id="issue"></span><button class="primary" id="ready">Apply</button></div>');
    panel.classList.add('match-config');
    for(const node of panel.querySelectorAll('[data-member]')){
      const i=+node.dataset.member;
      node.textContent=i<humans?(party?.roster[i]?.name||(i?'Player '+(i+1):lobby.p.name)):(zombie?'Ally ':'Bot ')+(i+1-humans);
    }
    $('issue').textContent=setupIssue(p,party);
    const pads=$('padCount');
    if(pads){
      pads.dataset.needed=p.locals-Number(p.keyboard);
      pads.textContent='Press any button on each connected controller.';
    }
    for(const el of panel.querySelectorAll('[data-rule]'))el.onchange=()=>{
      const key=el.dataset.rule,index=el.dataset.player;
      const value=numeric.includes(key)?Number(el.value):el.value;
      if(index!=null){
        if(key==='slot')p.localSlots[index-1]=+value;
        else {p.bots[index][key]=value;p.preset='custom';}
      } else if(key==='mode') chooseMode(p,value);
      else if(key==='map') chooseArena(p,value);
      else if(key==='variant')selectOperation(p,value);
      else p[key]=key==='keyboard'||key==='lavaTeams'?value==='true':value;
      const n=party?.roster.length||p.locals;
      if(index==null&&(key==='difficulty'||key==='preset'||key==='locals')){
        if(key==='difficulty'&&p.preset==='custom'&&!zombie)p.preset='balanced';
        if(p.preset!=='custom')for(let i=n;i<12;i++){
          const team=p.preset==='legend'?(i-n+1-p.bots[0].team)%2:i%2;
          p.bots[i]=botConfig(p.preset,p.difficulty,i-n,team);
        }
      }
      p.count=Math.max(n,p.count);
      p.companions=Math.min(p.companions,Math.max(0,4-n));
      render(el.id);
    };
    $('ready').onclick=()=>{
      const issue=setupIssue(p,lobby.party);
      if(issue)return lobby.toast(issue);
      Object.assign(lobby.p,p);
      lobby.close();lobby.show(zombie?'zombies':'play');lobby.action('map');
    };
    if(restore){
      panel.scrollTop=top;
      $(restore)?.focus({preventScroll:true});
    }
  }
  render();
}
