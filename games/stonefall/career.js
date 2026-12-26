import {restoreHonors,recordHonors,bossTitles} from './honors.js';
import {slotWeapon,startSlot,WEAPONS} from './loadouts.js';

export const warriors=['Leon','Darius','Nuru','Kyra'];
import {armors,abilities} from './equipment.js';
export {armors,abilities};
export const talents={
  goat:['Mountain Goat','up','Pull yourself over ledges faster.'],
  feather:['Featherfoot','feather','Make less noise while moving.'],
  acrobat:['Acrobat','star','Recover faster after landing.'],
  marathon:['Marathon','compass','Spend less stamina sprinting.'],
  survivor:['Survivor','heart','Revive teammates faster.'],
  explorer:['Explorer','sun','Pick up distant sounds more easily.'],
  gladiator:['Gladiator','combat','Regain stamina faster.'],
  swift:['Swift Hands','tune','Switch equipment faster.']
};
const titles=['Villager','Recruit','Footman','Warrior','Veteran','Gladiator','Centurion','Commander','Champion','Warlord','Legend'];
export const rewards=['Indigo wrap','Gold etching','Guardian pendant','Spirit flame','Crown of stars'];
export const challenges=[
  ['wins','Win three matches',3],['climbs','Complete ten climbs',10],
  ['captures','Capture five objectives',5],['waves','Survive ten waves',10],
  ['revives','Revive three allies',3],['flawless','Finish without falling',1],
  ['variety','Win with three different loadouts',3]
];
const safe=x=>Number.isFinite(x)&&x>=0?Math.floor(Math.min(1e9,x)):0;
const fields=['matches','kills','deaths','wins','best','shots','hits','objectiveTime','captures','revives','climbs','distance','bosses','highWave','waves'];
const tally=(source,keys)=>Object.fromEntries(keys.map(k=>[k,safe(source?.[k])]));
const vector=(source,n)=>Array.from({length:n},(_,i)=>safe(source?.[i]));
export const rank=p=>Math.min(55,1+Math.floor(p.xp/1000));
export const rankName=p=>titles[Math.floor((rank(p)-1)/5)];
export const masteryLevel=kills=>Math.min(25,Math.floor(safe(kills)/10));
const titleIds=Object.keys(bossTitles);
export function buildFor(profile,index=profile.selected){
  const b=profile.builds[index], code=profile.loadouts[index].code;
  return {...b,pose:profile.honors?.pose||0,victoryTitle:titleIds.indexOf(profile.honors?.title)+1,mastery:masteryLevel(profile.mastery[slotWeapon(code,startSlot(code))])};
}
export function defaultBuild(i){
  return {warrior:i%4,armor:i%3,perk:'',ability:Object.keys(abilities)[i%4]};
}
function restoreRecord(s,maps,levels){
  return {...tally(s,fields),weaponKills:vector(s?.weaponKills,WEAPONS.length),
    visits:tally(s?.visits,maps),difficulties:tally(s?.difficulties,levels)};
}
function daily(old,date){
  const day=date.toDateString();
  const source=old?.day===day?old:null;
  return {...tally(source,challenges.map(([k])=>k)),day,slots:safe(source?.slots)&63};
}
export function restoreCareer(old,maps,levels,date=new Date()){
  const prestige=safe(old?.prestige);
  return {honors:restoreHonors(old?.honors),...restoreRecord(old,maps,levels),undead:restoreRecord(old?.undead,maps,levels),
    xp:safe(old?.xp),prestige,mastery:vector(old?.mastery,WEAPONS.length),daily:daily(old?.daily,date),
    builds:Array.from({length:6},(_,i)=>{
      const b=old?.builds?.[i], init=defaultBuild(i);
      return {
        warrior:[0,1,2,3].includes(b?.warrior)?b.warrior:init.warrior,
        armor:Number.isInteger(b?.armor)&&b.armor>=0&&b.armor<armors.length&&(b.armor!==3||prestige)?b.armor:init.armor,
        ability:typeof b?.ability==='string'&&Object.hasOwn(abilities,b.ability)?b.ability:init.ability,
        perk:typeof b?.perk==='string'&&Object.hasOwn(talents,b.perk)?b.perk:''
      };
    })};
}

export function refreshDay(p,date=new Date()){ p.daily=daily(p.daily,date); }
export function recordMatch(p,match,me,win,date=new Date()){
  const zombies=match.mode==='zombies', s=zombies?p.undead:p;
  const gain=safe(me.kills)*(zombies?8:50)+100+(win?200:0)+safe(me.waves)*50+safe(me.revives)*25;
  s.matches++;
  s.wins+=Number(win);
  s.best=Math.max(s.best,safe(me.bestStreak));
  s.highWave=Math.max(s.highWave,safe(match.zstate?.wave),safe(me.waves));
  for(const k of fields.slice(1)){
    if(!['best','wins','highWave'].includes(k)) s[k]+=safe(me[k]);
  }
  if(Object.hasOwn(s.visits,match.map.id))s.visits[match.map.id]++;
  if(Object.hasOwn(s.difficulties,match.difficulty))s.difficulties[match.difficulty]++;
  const unlocks=[];
  for(let i=0;i<WEAPONS.length;i++){
    const kills=safe(me.weaponKills?.[i]),prev=masteryLevel(p.mastery[i]);
    s.weaponKills[i]+=kills;
    p.mastery[i]+=kills;
    const next=masteryLevel(p.mastery[i]);
    for(let n=prev+1;n<=next;n++)if(n%5===0)unlocks.push(rewards[n/5-1]);
  }
  refreshDay(p,date);
  const d=p.daily, before={...d};
  d.wins+=Number(win);
  for(const key of ['waves','revives','climbs','captures'])d[key]+=safe(me[key]);
  if(!me.deaths)d.flawless++;
  if(win){
    const slot=p.loadouts.findIndex(x=>x.code===me.kit);
    if(slot>=0&&match.mode!=='gun')d.slots|=1<<slot;
    d.variety=d.slots.toString(2).replaceAll('0','').length;
  }
  let bonus=0;
  for(const [key,title,goal] of challenges)if(before[key]<goal&&d[key]>=goal){
    bonus+=250;unlocks.push(title);
  }
  const contracts=recordHonors(p.honors,match,me,win,date);
  bonus+=contracts.xp;
  unlocks.push(...contracts.unlocks);
  p.xp+=gain+bonus;
  return {gain:gain+bonus,bonus,unlocks};
}
export function prestige(p){
  if(rank(p)<55)return false;
  p.xp=0;p.prestige++;return true;
}
