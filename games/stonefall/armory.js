import {icon,weaponIcon} from './icons.js';
import {WEAPONS,weaponSlot,slotItems,PRESETS,RUNES,CHARMS,PERKS,attachments,activeCode,startSlot,slotWeapon,weaponStats,traits,change,cleanLabel} from './loadouts.js';

import {abilities,talents,defaultBuild,warriors,armors,masteryLevel} from './career.js';
const extra=list=>Object.entries(list).map(([key,[name,icon,effect]])=>({key,name,icon,effect}));
const passives=[...PERKS,...extra(talents)], actives=extra(abilities);
const $=id=>document.getElementById(id);
const families=['Throw','Ranged','Melee'];
const familyItems=slot=>slotItems[slot].map(id=>WEAPONS[id]);
const displayDamage=(w,a)=>(w===10?'2×':'')+a.damage;
const fields={rune:['Rune',RUNES],charm:['Charm',CHARMS],perk:['Passive',passives],ability:['Ability',actives]};
const crest=(item)=>`<i style="color:${item.color||'var(--gold)'}">${icon(item.icon)}</i>`;
const badge=(code,weapon)=> {
  const {rune,charm}=attachments(code,weapon);
  return [RUNES[rune],CHARMS[charm]].map(crest).join('');
};
const effect=(item,w)=>weaponSlot(w)===2 && item.melee ? item.melee : item.effect;
const openWeapon=code=>slotWeapon(code,startSlot(code));
const weaponTitle=code=>WEAPONS[openWeapon(code)].name;

function statsLine(code,w) {
  const a=weaponStats(code,w);
  // Use unitless game damage and seconds. Keep the same metrics in the comparison panel.
  return `<span>${displayDamage(w,a)} DMG</span> · <span>${a.cooldown.toFixed(2)}s</span> · <span>${a.range}m</span>`;
}

function meters(code,w){
  const a=weaponStats(code,w);
  const stats=[['Damage',a.damage*(w===10?2:1),120,displayDamage(w,a)],['Cooldown',a.cooldown,1.4,a.cooldown.toFixed(2)+'s'],['Range',a.range,a.speed?95:5.5,a.range+'m']];
  if(a.speed){
    stats.push(['Speed',a.speed,95,a.speed]);
    // All shots follow the aim ray. Express precision as vertical drop
    // after ten metres instead of inventing a random accuracy stat.
    const drop=500*(w===29?0:w===25?3:10)/a.speed**2;
    stats.push(['Drop / 10m',drop,80,drop.toFixed(1)+' cm']);
  }
  return stats.map(([k,v,max,label])=>`<div><small>${k}</small><b>${label}</b><div><i style="width:${Math.min(100,100*v/max)}%"></i></div></div>`).join('');
}

// Names are restored through cleanLabel, which removes markup delimiters.
// Keep all user-supplied text in text nodes.
function nameRows(root,profile){
  for(const node of root.querySelectorAll('[data-kit-name]'))
    node.textContent=profile.loadouts[Number(node.dataset.kitName)].name;
}
function kitCards(profile) {
  return profile.loadouts.map(({code},i)=>{
    const w=openWeapon(code), {rune}=attachments(code,w);
    return `<button class="kit-card" data-kit="${i}" aria-pressed="${i===profile.selected}" style="--sigil:${RUNES[rune].color}">
      <i>${icon(weaponIcon(w))}</i><div><strong data-kit-name="${i}"></strong><span>${WEAPONS[w].name}</span></div>
      ${i===profile.selected?icon('check'):''}</button>`;
  }).join('');
}

export class Armory {
  constructor(lobby) {
    this.lobby=lobby;
    this.profile=lobby.p;
    this.root=$('armory');
    this.slot=startSlot(this.code);
    this.editing=false;
    $('kitShortcut').onclick=()=>lobby.show('armory');
    this.root.addEventListener('click',e=>{
      const button=e.target.closest('button');
      if(!button)return;
      const {kit,slot,field,action}=button.dataset;
      if(kit!==undefined)this.choose(Number(kit));
      else if(slot!==undefined){this.slot=Number(slot);this.draw();}
      else if(field)this.picker(field);
      else if(action==='edit'||action==='list')this.open(action==='edit');
      else if(action==='play')lobby.show();
      else if(action==='warrior')lobby.show('warriors');
      else if(action==='start')this.apply('start',this.slot);
      else if(action==='name')this.name();
      else if(action==='reset')this.reset();
    });
  }
  get code(){return activeCode(this.profile);}
  get build(){return this.profile.builds[this.profile.selected];}
  get passive(){return passives.find(item=>item.key===this.build.perk)||traits(this.code);}
  get active(){return actives.find(item=>item.key===this.build.ability);}
  get weapon(){return slotWeapon(this.code,this.slot);}
  open(editing=false) {
    this.editing=editing;
    this.slot=startSlot(this.code);
    this.draw();
    $('menu').scrollTop=0;
  }
  changed(){
    this.lobby.refresh();
    this.lobby.action('kit');
  }
  choose(index){
    this.profile.selected=index;
    this.slot=startSlot(this.code);
    this.changed();
  }
  apply(field,value){
    if(field==='ability'){
      this.build.ability=actives[value].key;
      this.changed();return;
    }
    if(field==='perk'){
      this.build.perk=passives[value].key||'';
      if(this.build.perk)value=0;
    }
    this.profile.loadouts[this.profile.selected].code=change(this.code,this.slot,field,value);
    this.changed();
  }
  refresh(){
    const btn=$('kitShortcut'), p=this.profile, code=this.code;
    const fixed=p.mode==='gun'&&!this.lobby.waiting;
    btn.innerHTML=icon(fixed?'gun':weaponIcon(openWeapon(code)))+'<b></b><span></span>'+icon('next');
    btn.querySelector('b').textContent=fixed?'Gun Game':p.loadouts[p.selected].name;
    btn.querySelector('span').textContent=fixed?'Fixed gear':weaponTitle(code);
    btn.setAttribute('aria-label','Loadouts · '+btn.querySelector('b').textContent);
    if(this.lobby.tab==='armory')this.draw();
  }
  draw(){
    const p=this.profile, code=this.code, slot=this.slot, w=this.weapon, active=startSlot(code);
    this.root.classList.toggle('editing',this.editing);
    const restriction=p.mode==='gun'&&!this.lobby.waiting?'<div class="fixed-note">Gun Game uses fixed gear. Your loadout applies in the other modes.</div>':'';
    if(!this.editing){
      this.root.innerHTML=`<div class="kit-heading"><h2>Loadouts</h2><small>${icon('check')} Equipped</small></div>
        <div class="kit-grid">${kitCards(p)}</div>
        <div class="kit-summary">
          <div class="kit-kitline">${crest(this.passive)}<b>${this.passive.name}</b><span>${this.passive.effect}</span></div>
          <div class="kit-kitline">${crest(this.active)}<b>${this.active.name}</b><span>${this.active.effect}</span></div>
          ${families.map((_,i)=>{
            const id=slotWeapon(code,i);
            return `<div class="kit-item">${icon(weaponIcon(id))}<b>${WEAPONS[id].name}</b>${i===active?'<small>Start</small>':''}<div>${badge(code,id)}</div></div>`;
          }).join('')}
        </div>${restriction}
        <div class="kit-buttons"><button class="frame" data-action="play">Play ${icon('arrow')}</button>
        <button class="primary" data-action="edit">Customize ${icon('tune')}</button></div>`;
    }else{
      const {rune,charm}=attachments(code,w);
      this.root.innerHTML=`<div class="kit-heading">
        <button data-action="list" class="frame" aria-label="Back to loadouts">${icon('prev')}</button>
        <h2 data-kit-name="${p.selected}"></h2>
        <button class="frame" data-action="name" aria-label="Rename loadout">${icon('edit')}</button>
        <button class="frame" data-action="reset" aria-label="Restore preset">${icon('reset')}</button>
      </div>
      <div class="kit-tabs">${families.map((f,i)=>`<button data-slot="${i}" aria-pressed="${i===slot}">${icon(weaponIcon(slotWeapon(code,i)))} ${f}${i===active?icon('star'):''}</button>`).join('')}</div>
      <div class="kit-detail">
        <div class="kit-variant"><button data-field="variant" aria-haspopup="dialog"><span><small>Choose from ${familyItems(slot).length}</small>${WEAPONS[w].name}</span> ${icon('next')}</button>
        <button data-action="start" aria-pressed="${active===slot}">${icon('star')} ${active===slot?'Starter':'Start with'}</button></div>
        <div class="gear-note"><small>Mastery ${masteryLevel(p.mastery[w])} / 25</small>${WEAPONS[w].effect||''}</div>
        <div class="kit-meters">${meters(code,w)}</div>
      </div>
      <div class="fittings">${[['rune',RUNES[rune]],['charm',CHARMS[charm]],['perk',this.passive],['ability',this.active]].map(([field,item])=>`<button data-field="${field}">${crest(item)}<div><small>${fields[field][0]}</small> <b>${item.name}</b><span>${effect(item,w)}</span></div>${icon('next')}</button>`).join('')}</div>
      <button class="frame warrior-link" data-action="warrior">${icon("team")} ${warriors[this.build.warrior]} · ${armors[this.build.armor]} ${icon("next")}</button>
      <div class="kit-footer"><small>${this.lobby.saved?icon('check')+' Auto-saved':'Session only'}</small><button data-action="list" class="primary">Done ${icon('check')}</button></div>`;
    }
    nameRows(this.root,p);
  }
  picker(field){
    const code=this.code,w=this.weapon,s=this.slot,swap=field==='variant';
    const [label,items]=swap ? ['Choose '+families[s],familyItems(s)] : fields[field];
    const ability=field==='ability', global=field==='perk'||ability;
    const current=swap?slotItems[s].indexOf(w):ability?actives.indexOf(this.active):field==='perk'?passives.indexOf(this.passive):attachments(code,w)[field];
    const options=items.map((item,i)=>{
      const next=change(code,s,field,i), gear=slotWeapon(next,s);
      return `<button data-option="${i}" aria-pressed="${current===i}">
        ${swap?icon(weaponIcon(gear)):crest(item)}
        <div><b>${item.name}</b>${swap?'<small class="item-level">Lv '+masteryLevel(this.profile.mastery[gear])+'</small>':''}${effect(item,w)?'<span>'+effect(item,w)+'</span>':''}
          ${global?'':'<div class="compare">'+statsLine(next,gear)+(weaponSlot(gear)===2?'':' · '+weaponStats(next,gear).speed+' speed')+'</div>'}
        </div>${current===i?icon('check'):''}</button>`;
    }).join('');
    this.lobby.modal('customize',label,`<div class="kit-caption">${global?'Applies to every slot':swap?'Your attachments carry over.':WEAPONS[w].name+'  ·  With current attachments'}</div><div class="kit-pick">${options}</div>`);
    for(const btn of $('panel').querySelectorAll('[data-option]'))btn.onclick=()=>{
      this.apply(field,Number(btn.dataset.option));
      this.lobby.close();
    };
  }
  name(){
    const p=this.profile,kit=p.loadouts[p.selected];
    this.lobby.modal('customize','Rename loadout','<form id="renameKit"><input aria-label="Loadout name" maxlength="18" autocomplete="off" required><button class="primary">Save name</button></form>');
    const input=$('renameKit').querySelector('input');
    input.value=kit.name;
    input.select();
    $('renameKit').onsubmit=e=>{
      e.preventDefault();
      kit.name=cleanLabel(input.value,kit.name);
      this.changed();this.lobby.close();
    };
  }
  reset(){
    const p=this.profile;
    this.lobby.modal('customize','Restore preset',`<p>Replace this loadout with the original ${PRESETS[p.selected].name} setup?</p>
      <button id="confirmReset" class="primary">Restore preset</button><button id="cancelReset" class="secondary">Cancel</button>`);
    $('confirmReset').onclick=()=>{
      p.loadouts[p.selected]={...PRESETS[p.selected]};
      p.builds[p.selected]=defaultBuild(p.selected);
      this.choose(p.selected);this.lobby.close();
    };
    $('cancelReset').onclick=()=>this.lobby.close();
  }
  duringMatch(me) {
    const p=this.profile;
    this.lobby.modal('kitPause','Change loadout',`<p>Choose a saved loadout for your next respawn.</p><div class="kit-grid">${kitCards(p)}</div>
      <button class="secondary" id="returnPause">Back</button>`);
    nameRows($('panel'),p);
    for(const btn of $('panel').querySelectorAll('[data-kit]'))btn.onclick=()=>{
      this.choose(+btn.dataset.kit);
      const next=me.kit===this.code?'Equipped':'Next respawn';
      this.lobby.action('resume');
      this.lobby.toast(next+' · '+p.loadouts[p.selected].name);
    };
    $('returnPause').onclick=()=>this.lobby.action('pause');
  }
}
