import {directionalShieldMultiplier} from './tactical-combat.js';
// Additional regiments share the ordinary infantry/cavalry movement rules,
// while their equipment and recruitment restrictions remain explicit.
export const SHIELD_HOUSES=Object.freeze(['lion']);
export const PIKE_HOUSES=Object.freeze(['wolf','rose']);
export const CHAMPION_HOUSES=Object.freeze(['bear','sun','falcon']);
export const CHAMPION_TRAINING_SECONDS=90;
export const TREBUCHET_TIMES=Object.freeze({setup:10,takedown:5});
export const trebuchetAnchored=u=>!!u?.trebuchetState&&u.trebuchetState!=='packed';
export const trebuchetOrderLocked=u=>trebuchetAnchored(u)||!!u?.order?.setupOnArrival;
export const REGIMENT_UNITS=Object.freeze({
  shield_bearer:{label:'Shield Bearers',class:'infantry',regiment:true,shieldBearer:true,shieldType:'heavy',guardActions:true,cost:250,batch:4,hp:260,damage:9,range:.7,speed:1.12,rate:1.15,radius:.17,role:'Heavy shield infantry · strong front, exposed rear',impactName:'Greatshield Front',impact:'Facing the attacker, blocks 75% of arrows and bolts, 65% of melee damage and 55% of charge damage. A braced shield wall can stop a rider and absorb 90% of the impact. Keep the flanks covered.'},
  winter_pikeman:{label:'Winter Pikemen',class:'infantry',house:'wolf',regiment:true,spearWeapon:true,spearBrace:true,weaponKind:'pike',weaponReach:2.1,interception:.9,cost:250,batch:4,hp:230,damage:23,range:2.1,speed:1.12,rate:1.45,radius:.17,role:'Northern pikes · two-handed · planted frontal cavalry counter',impactName:'Winter Pike Brace',impact:'Long pikes intercept actual frontal horse contact. Settle for half a second to remove 90% of charge momentum. No shield protection.'},
  thornwall_pikeman:{label:'Thornwall Pikemen',class:'infantry',house:'rose',regiment:true,spearWeapon:true,spearBrace:true,weaponKind:'pike',weaponReach:2.1,interception:.9,cost:250,batch:4,hp:220,damage:24,range:2.1,speed:1.18,rate:1.4,radius:.17,role:'Reach pikes · two-handed · disciplined anti-cavalry block',impactName:'Thornwall Brace',impact:'Long pikes intercept actual frontal horse contact. Settle for half a second to remove 90% of charge momentum. No shield protection.'},
  lance_champion:{label:'Lance Champions',class:'cavalry',regiment:true,lanceChampion:true,cost:300,batch:1,hp:440,damage:20,range:1.35,speed:2.05,rate:2.2,radius:.21,withdrawSpeed:1.3,role:'Durable mounted champion · powerful first charge · swift disengage',impactName:'First Lance',impact:'A real charge strikes ahead with a long lance. Its first impact deals 80% extra damage and strong knockback; later impacts and slow follow-up attacks remain weaker. Move orders disengage 30% faster on clear ground. Crowds still slow them, but they escape better than ordinary cavalry. Retreat returns to the champion\'s training rally, falling back to the team rally or castle. Rival champions regroup after charging, then charge again. Braced frontal spears can still stop them.'}
});
export const REGIMENT_BUILDINGS=Object.freeze(Object.fromEntries([
  ['wolf','winter_pike_hall','Winter Pike Hall'],
  ['lion','gilded_guard_hall','Gilded Guard Hall'],
  ['rose','thornwall_pavilion','Thornwall Pike Pavilion'],
  ['bear','bear_lance_lodge','Bear Lance Lodge'],
  ['sun','sun_lance_court','Sun Lance Court'],
  ['falcon','sky_lance_stable','Sky Lance Stable']
].map(([house,type,label])=>{
  const shield=SHIELD_HOUSES.includes(house),pike=PIKE_HOUSES.includes(house),foot=shield||pike,unit=pike?(house==='wolf'?'winter_pikeman':'thornwall_pikeman'):shield?'shield_bearer':'lance_champion';
  return [house,{type,label,house,regimentBuilding:true,cost:foot?360:450,hp:foot?1150:1100,interval:foot?32:45,batch:foot?2:1,unit,trainingFactor:.5,radius:.62,role:pike?'Trains 2 pikemen every 64 seconds before house bonuses':shield?'Trains 2 shield bearers every 64 seconds before house bonuses':'Trains 1 lance champion every 90 seconds before house bonuses'}];
})));
export const CONQUEST_UNITS=Object.freeze({
  dragon:{label:'Dragon',class:'siege',regiment:true,unique:true,ranged:true,fixedBatch:true,automatic:true,supply:50,cost:0,batch:1,hp:3900,damage:195,range:5.5,speed:1.6,rate:3.4,radius:.72,splashRadius:1.65,burnSeconds:5,burnDps:28,role:'A colossal fire-breathing dragon. One per army. Requires 50 supply and 20 Manpower.',impactName:'Dragon Breath',impact:'The widening flame ignites enemies and leaves burning ground for 5 seconds. Foot troops and riders break ranks briefly, then resume orders. The Dragonspire incubates a replacement for 120 seconds after the dragon falls.'},
  trebuchet:{label:'Trebuchets',class:'siege',regiment:true,setupSeconds:15,cost:420,batch:1,hp:320,damage:180,range:10.5,speed:.52,rate:7.5,radius:.3,splashRadius:1.7,role:'Long-range siege · needs setup · slow, devastating stones',impactName:'Prepared Bombardment',impact:'Set up in 10s or take down in 5s. Shift-click Set up to deploy at the move destination. Heavy arcing stones splash enemy troops and deal triple damage to buildings.'},
  giant:{label:'Giants',class:'infantry',regiment:true,fixedBatch:true,musterSeconds:130,cost:600,batch:1,hp:1250,damage:54,range:1.05,speed:1,rate:2.6,radius:.32,splashRadius:1.35,role:'Very tough frontline · sweeping splash and knockback · one giant every 130 seconds',impactName:'Giant Sweep',impact:'Each swing pushes back its surviving target and splashes nearby enemy troops for 65% damage, shoving them away too. Heavy troops, frontal greatshields and defensive abilities resist the push; terrain still blocks displacement. Each Giant Camp can muster only one giant per 130 seconds; paid companies contain one giant and restart that camp\'s training cycle.'},
  sharpshooter:{label:'Sharpshooters',class:'archer',regiment:true,cost:260,batch:3,hp:95,damage:100,range:7.5,speed:1.28,rate:5,radius:.14,crossbow:true,reloadStyle:'windlass',cavalryBonus:2,projectile:'bolt',role:'Tully long-range crossbows · devastating cavalry hits · windlass reload',impactName:'Patient Aim',impact:'Fires 7.5 tiles for 100 base damage and double damage against cavalry. A windlass reload needs 5 seconds of stationary work. Movement preserves completed loading stages. Direct fire still needs a clear line of sight.'}
});
export const CONQUEST_BUILDINGS=Object.freeze({
  dragon:{type:'dragonspire',label:'Dragonspire',house:'dragon',conquestBuilding:true,cost:750,hp:2400,interval:120,batch:1,unit:'dragon',radius:.92,role:'Hatches one dragon in 120 seconds. Requires 50 free supply. Incubation pauses while your dragon lives.'},
  flayed:{type:'dread_siege_yard',label:'Dreadfort Siege Yard',house:'flayed',conquestBuilding:true,cost:600,hp:1100,interval:85,batch:1,unit:'trebuchet',radius:.68,role:'Trains 1 trebuchet every 85 seconds · 10s setup / 5s takedown'},
  beacon:{type:'hightower_siege_yard',label:'Hightower Siege Yard',house:'beacon',conquestBuilding:true,cost:600,hp:1100,interval:85,batch:1,unit:'trebuchet',radius:.68,role:'Trains 1 trebuchet every 85 seconds; 10s setup / 5s takedown'},
  bone:{type:'giant_camp',label:'Giant Camp',house:'bone',conquestBuilding:true,cost:500,hp:1200,interval:130,batch:1,unit:'giant',radius:.68,role:'Very slow mustering: trains 1 giant every 130 seconds'},
  fish:{type:'sharpshooter_lodge',label:'Sharpshooter Lodge',house:'fish',conquestBuilding:true,cost:420,hp:900,interval:48,batch:2,unit:'sharpshooter',radius:.6,role:'Trains 2 long-range sharpshooters every 48 seconds'}
});
export const FRONTIER_UNITS=Object.freeze({"stormbreaker": {"label": "Stormbreakers", "class": "infantry", "regiment": true, "cost": 290, "batch": 3, "hp": 235, "damage": 36, "range": 0.85, "speed": 1.13, "rate": 2.1, "radius": 0.17, "hammer": true, "role": "Heavy hammers · physical knockback · slow and exposed to missiles", "impactName": "Stormhammer Impact", "impact": "Every hammer strike visibly shoves a surviving enemy. Braced spears, frontal shields and heavy troops resist the shove. Deals 25% extra damage to braced spears; slow swings and movement leave them vulnerable to missiles."}, "saltwind_axethrower": {"label": "Saltwind Axethrowers", "class": "archer", "regiment": true, "cost": 230, "batch": 4, "hp": 108, "damage": 29, "range": 2.65, "speed": 1.65, "rate": 2, "radius": 0.14, "projectile": "axe", "role": "Sprint after throwing · faster village raids", "impactName": "Saltwind Sprint", "impact": "Throw an axe to sprint 50% faster for 3 seconds. Triggers once every 60 seconds per thrower. Each Axethrower raiding a village adds 15% to raid progress per second."}, "tollhouse_crossbow": {"label": "Tollhouse Crossbows", "class": "archer", "regiment": true, "cost": 250, "batch": 4, "hp": 125, "damage": 72, "range": 3.95, "speed": 1.1, "rate": 3.6, "radius": 0.15, "projectile": "bolt", "stationaryReload": true, "crossbow": true, "reloadStyle": "lever", "cavalryBonus": 2, "role": "Armor-piercing crossbows · strong cavalry impact · stirrup lever reload", "impactName": "Tollhouse Readiness", "impact": "Fires 3.95 tiles for 72 base damage and double damage against cavalry. A lever reload needs 3.6 seconds of stationary work. Movement preserves completed loading stages. Vulnerable to flanks and siege fire."}, "crannog_spearhand": {"label": "Crannog Spearhands", "class": "infantry", "regiment": true, "cost": 220, "batch": 5, "hp": 142, "damage": 19, "range": 1.15, "speed": 1.55, "rate": 1.2, "radius": 0.14, "spearWeapon": true, "spearBrace": true, "weaponKind": "spear", "weaponReach": 1.35, "interception": .55, "forestBonus": 1.3, "role": "Light forest spears · +30% forest speed on top of Reed bonus", "impactName": "Woodland Spearwork", "impact": "Moves 30% faster in forests in addition to Reed's 20% house bonus. Long spears strike cavalry effectively, with a light frontal brace; light armor remains vulnerable on open ground."}, "hornhill_halberdier": {"label": "Horn Hill Halberdiers", "class": "infantry", "regiment": true, "cost": 260, "batch": 4, "hp": 188, "damage": 24, "range": 1.6, "speed": 1.16, "rate": 1.55, "radius": 0.16, "spearWeapon": true, "spearBrace": true, "weaponKind": "halberd", "weaponReach": 1.6, "interception": .55, "role": "Long halberds · 1.6-tile reach · strikes before swordsmen", "impactName": "Long Halberd Reach", "impact": "Extra-long halberds strike at 1.6 tiles, before ordinary swordsmen reach melee range. Deals strong damage to cavalry and a settled brace removes 55% of contacted charge momentum. Slow movement and exposed flanks reward formation discipline."}, "sun_horse_archer": {"label": "Sun Horse Archers", "class": "cavalry", "regiment": true, "ranged": true, "noCharge": true, "cost": 300, "batch": 3, "hp": 132, "damage": 17, "range": 3.8, "speed": 2.35, "rate": 1.65, "radius": 0.19, "role": "Mounted archery · mobile skirmishing · no impact charge", "impactName": "Sunbow Skirmish", "impact": "Mounted archers fire arrows and back away from nearby melee enemies on Attack orders. Can use Viper Venom. Light armor, poor building damage and no charge impact; Martell cannot build or recruit catapults."}});
export const FRONTIER_BUILDINGS=Object.freeze({"stag": {"type": "stormbreaker_forge", "label": "Stormbreaker Forge", "unit": "stormbreaker", "cost": 430, "hp": 1050, "interval": 48, "batch": 2, "house": "stag", "frontierBuilding": true, "radius": 0.62, "role": "Trains 2 stormbreakers every 48 seconds before house bonuses"}, "kraken": {"type": "saltwind_lodge", "label": "Saltwind Lodge", "unit": "saltwind_axethrower", "cost": 350, "hp": 850, "interval": 36, "batch": 3, "house": "kraken", "frontierBuilding": true, "radius": 0.62, "role": "Trains 3 saltwind axethrowers every 36 seconds before house bonuses"}, "bridge": {"type": "tollhouse_range", "label": "Tollhouse Range", "unit": "tollhouse_crossbow", "cost": 380, "hp": 1000, "interval": 42, "batch": 3, "house": "bridge", "frontierBuilding": true, "radius": 0.62, "role": "Trains 3 tollhouse crossbows every 42 seconds before house bonuses"}, "frog": {"type": "crannog_spear_lodge", "label": "Crannog Spear Lodge", "unit": "crannog_spearhand", "cost": 330, "hp": 750, "interval": 34, "batch": 3, "house": "frog", "frontierBuilding": true, "radius": 0.62, "role": "Trains 3 crannog spearhands every 34 seconds before house bonuses"}, "huntsman": {"type": "hornhill_drill_hall", "label": "Horn Hill Drill Hall", "unit": "hornhill_halberdier", "cost": 390, "hp": 1050, "interval": 42, "batch": 3, "house": "huntsman", "frontierBuilding": true, "radius": 0.62, "role": "Trains 3 horn hill halberdiers every 42 seconds before house bonuses"}, "sun": {"type": "sunbow_corral", "label": "Sunbow Corral", "unit": "sun_horse_archer", "cost": 430, "hp": 850, "interval": 46, "batch": 2, "house": "sun", "frontierBuilding": true, "radius": 0.62, "role": "Trains 2 sun horse archers every 46 seconds before house bonuses"}});
export function registerRegiments(definitions,buildings=null){
  for(const [type,definition]of Object.entries({...REGIMENT_UNITS,...CONQUEST_UNITS,...FRONTIER_UNITS}))definitions[type]={...definition};
  if(buildings)for(const {type,...definition}of [...Object.values(REGIMENT_BUILDINGS),...Object.values(CONQUEST_BUILDINGS),...Object.values(FRONTIER_BUILDINGS)])buildings[type]={...definition};
  // Use the original base values so registration stays safe to repeat in tests
  // and cannot accidentally compound a faction's speed bonus.
  for(const [type,speed]of [['river_ranger',1.52],['ironborn_reaver',1.65]])if(definitions[type])definitions[type].speed=Math.round(speed*1.1*1000)/1000;
}
export function regimentsForHouse(sigil){return [PIKE_HOUSES.includes(sigil)?(sigil==='wolf'?'winter_pikeman':'thornwall_pikeman'):SHIELD_HOUSES.includes(sigil)?'shield_bearer':CHAMPION_HOUSES.includes(sigil)?'lance_champion':CONQUEST_BUILDINGS[sigil]?.unit,FRONTIER_BUILDINGS[sigil]?.unit].filter(Boolean);}
export function regimentForHouse(sigil){return regimentsForHouse(sigil)[0]||null;}
export function regimentAllowed(type,sigil){return !!type&&regimentsForHouse(sigil).includes(type);}
export function regimentBuildingsForHouse(sigil){return [REGIMENT_BUILDINGS[sigil]?.type,CONQUEST_BUILDINGS[sigil]?.type,FRONTIER_BUILDINGS[sigil]?.type].filter(Boolean);}
export function regimentBuildingForHouse(sigil){return regimentBuildingsForHouse(sigil)[0]||null;}
export function regimentRequiredBuilding(type,sigil){return [...Object.values(REGIMENT_BUILDINGS),...Object.values(CONQUEST_BUILDINGS),...Object.values(FRONTIER_BUILDINGS)].find(b=>b.house===sigil&&b.unit===type)?.type||null;}
export const FREE_FOLK=Object.freeze(['freefolk_spear','freefolk_slinger','freefolk_archer','giant']);
export const FREE_FOLK_BUILDINGS=Object.freeze(['spear_camp','range','tower','warband_camp','giant_camp']);
export function houseCanRecruit(type,sigil){
  return sigil==='bone'?FREE_FOLK.includes(type):!(sigil==='sun'&&type==='siege')&&!FREE_FOLK.includes(type);
}
export function houseCanBuild(type,sigil){
  if(type==='range'||type==='tower')return true;
  if(sigil==='bone')return FREE_FOLK_BUILDINGS.includes(type);
  return !(sigil==='sun'&&type==='workshop')&&!FREE_FOLK_BUILDINGS.includes(type);
}
export function shieldFacingMultiplier(target,source,equipment=undefined){
  const shieldType=equipment===undefined?(target?.shieldType||(target?.type==='shield_bearer'?'heavy':null)):equipment;
  return directionalShieldMultiplier(target,source,shieldType);
}

export const REGIMENT_SCHEMA=4;
export function migrateLegacyRegiments(state,definitions,buildings){
  if(!state||!Array.isArray(state.teams))return state;
  for(const u of state.units||[]){
    if(state.teams[u.team]?.sigil==='bone'&&u.type!=='hero'&&!FREE_FOLK.includes(u.type)){
      // Keep IDs, orders, health fraction, armor upgrades and elite health.
      const old=definitions[u.type]?.hp||(u.type==='freefolk_berserker'?194:u.maxHp);
      const type=u.type==='archer'?'freefolk_archer':['siege','cavalry'].includes(u.type)?'freefolk_slinger':'freefolk_spear';
      const d=definitions[type],scale=old>0?d.hp/old:1;
      Object.assign(u,{type,radius:d.radius,hp:u.hp*scale,maxHp:u.maxHp*scale,shieldType:null,shieldGuard:'lowered',braceTime:0,
        charging:false,charge:0,momentum:0,chargeHits:null,spearState:d.spearBrace?'forming':undefined});
      continue;
    }
    if(u.type!=='shield_bearer')continue;
    const sigil=state.teams[u.team]?.sigil;
    if(sigil!=='dragon'&&!PIKE_HOUSES.includes(sigil))continue;
    const ratio=u.maxHp>0?Math.max(0,Math.min(1,u.hp/u.maxHp)):1,armorScale=u.maxHp>0?u.maxHp/260:1;
    u.type=sigil==='dragon'?'infantry':sigil==='wolf'?'winter_pikeman':'thornwall_pikeman';
    const d=definitions[u.type];u.maxHp=d.hp*armorScale;u.hp=u.maxHp*ratio;u.radius=d.radius;
    u.shieldType=d.shieldType;u.shieldGuard='lowered';u.braceTime=0;
    if(d.spearBrace)u.spearState='forming';else delete u.spearState;
  }
  for(const b of state.buildings||[]){
    if(state.teams[b.team]?.sigil==='bone'&&['barracks','stables','workshop'].includes(b.type)){
      const type=b.type==='barracks'?'spear_camp':b.type==='stables'?'range':'warband_camp',d=buildings?.[type];
      if(d){const scale=d.hp/(buildings[b.type]?.hp||b.maxHp);b.hp*=scale;b.maxHp*=scale;b.radius=d.radius;}
      b.type=type;
    }
    if(b.type==='dragonshield_foundry'){
      const spire=CONQUEST_BUILDINGS.dragon,health=b.maxHp>0?Math.max(0,Math.min(1,b.hp/b.maxHp)):1;
      b.type=spire.type;b.maxHp=spire.hp;b.hp=health*spire.hp;b.radius=spire.radius;b.spawnTimer=0;
    }
    if(b.type==='winter_shield_hall')b.type='winter_pike_hall';
    if(b.type==='rose_guard_pavilion')b.type='thornwall_pavilion';
  }
  state.regimentSchemaVersion=REGIMENT_SCHEMA;return state;
}
