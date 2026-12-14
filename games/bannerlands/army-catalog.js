// Campaign menus and the comparison guide use the same roster as Muster.
import {UNIT_DEFS,HOUSE_CONTENT,houseRoster} from './core.js';
import {heroProfile} from './heroes.js';
import {showLeader} from './leader-view.js';

export function armyCatalog(house){
  const {sigil}=house, leader=heroProfile(sigil), specialty=HOUSE_CONTENT[sigil].unit;
  const units=houseRoster(sigil).map(type=>{
    const d=UNIT_DEFS[type];
    return {type,label:d.label,train:!!d.train,role:d.role,
      specialty:type===specialty||!!d.regiment,
      summary:[d.hp+' HP',...(d.damage?[d.damage+' damage',d.range+' range']:[]),d.speed+' speed'].join(' · ')};
  });
  const field=units.filter(u=>!u.train),train=units.filter(u=>u.train);
  const hero={type:'hero',label:leader.name,specialty:true,role:leader.carried.description,summary:'Carrying the standard · '+leader.carried.name};
  return {leader,field:[hero,...field],train,specialty};
}

export function installArmyCatalog({paintTroop,paintHero,escapeHTML}){
  const byId=id=>document.getElementById(id);
  const list=byId('armyRoster'),details=byId('armyRosterDetail'),model=byId('commanderModel');
  let selected,entries;
  function describe(type){
    const entry=entries.get(type);
    if(!entry)return;
    for(const button of list.querySelectorAll('button')){
      button.setAttribute('aria-pressed',String(button.dataset.troop===type));
    }
    details.innerHTML=`<b>${escapeHTML(entry.label)}</b><span>${escapeHTML(entry.role)}</span><small>${escapeHTML(entry.summary)}</small>`;
  }
  list.addEventListener('click',event=>{
    const button=event.target.closest('[data-troop]');
    if(button)describe(button.dataset.troop);
  });
  function group(title,units){
    if(!units.length)return '';
    return `<h3>${title}</h3><div class="army-ranks">${units.map(u=>
      `<button type="button" data-troop="${u.type}" class="${u.specialty?'house-regiment':''}" aria-controls="armyRosterDetail" title="${escapeHTML(u.role)}"><canvas width="96" height="96" aria-hidden="true"></canvas><span>${escapeHTML(u.label)}</span></button>`
    ).join('')}</div>`;
  }
  function select(house){
    if(selected===house)return;
    selected=house;
    const {leader,field,train,specialty}=armyCatalog(house);
    entries=new Map([...field,...train].map(u=>[u.type,u]));
    byId('commanderName').textContent=leader.name;
    model.setAttribute('aria-label',leader.name+' in 3D. Drag or press the left and right arrows to turn.');
    showLeader(model,house);
    byId('armyRosterCount').textContent=entries.size+' unit types';
    list.innerHTML=group('Commander & troops',field)+group('Siege train',train);
    describe(specialty);
  }
  function paint(){
    for(const button of list.querySelectorAll('[data-troop]')){
      const canvas=button.querySelector('canvas'),type=button.dataset.troop;
      if(type==='hero')paintHero(canvas,selected.sigil);
      else paintTroop(canvas,type,selected);
    }
  }
  return {select,paint};
}
