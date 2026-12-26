// A kit contains three family slots, a preferred starting slot and one perk.
// Save only choices locally and on the wire. All effects come from these tables.
export const WEAPONS = [
  {name:'Throwing Stone', damage:31, cooldown:.41, speed:31, range:36, push:.30,
    effect:'Quick casts nudge the target back on impact.'},
  {name:'Sling',          damage:49, cooldown:.77, speed:48, range:58,
    effect:'A perfect hit staggers the target for a tenth of a second.'},
  {name:'Club',           damage:79, cooldown:.49, speed:0,  range:2.6, push:.65,
    effect:'Quick swings with a short shove for close follow-ups.'},
  {name:'Obsidian Shard', damage:26, cooldown:.30, speed:38, range:42,
    effect:'Jagged hits sap 6 stamina from warriors and briefly slow undead.'},
  {name:'Heavy Sling',    damage:70, cooldown:.95, speed:43, range:54, push:.85,
    effect:'Heavy shot knocks enemies back over half a metre.'},
  {name:'War Club',       damage:100,cooldown:.83, speed:0,  range:2.85, push:1.20,
    effect:'Heavy swings push nearly twice as far as the Club and drain 12 stamina.'},
  {name:'Sun Disc',       damage:24, cooldown:.34, speed:35, range:32,
    effect:'Bounces once off a wall for 25% damage. Perfect hits refund half the cooldown.'},
  {name:'Storm Sling',    damage:46, cooldown:.83, speed:64, range:68,
    effect:'Perfect releases deal 40% extra damage.'},
  {name:'Dawn Maul',      damage:79, cooldown:.86, speed:0,  range:2.72, push:.48,
    effect:'Shove the first foe and hit one nearby enemy for half damage.'},
  {name:'Frost Orb',      damage:39, cooldown:.64, speed:26, range:34,
    effect:'A blue aura chills enemies for 1.1s. Slows fighters by 32% and undead by 56%.'},
  {name:'Twin Comets',    damage:30, cooldown:.77, speed:43, range:45,
    effect:'Two shots per cast. Perfect releases tighten the spread.'},
  {name:'Tidebreaker',    damage:75, cooldown:.54, speed:0, range:2.95, push:.42,
    effect:'A hit restores 18 stamina and resets your slide.'},
  {name:'Ember Seed',     damage:24, cooldown:.49, speed:36, range:42,
    effect:'Burns for 9 extra damage over 1.5s. Further hits refresh the burn.'},
  {name:'Whisper Sling',  damage:44, cooldown:.66, speed:56, range:61,
    effect:'Silent casts. Perfect hits restore 20 stamina.'},
  {name:'Thorn Scepter',  damage:53, cooldown:.46, speed:0, range:2.55, push:.22,
    effect:'A hit heals you for up to 9 HP.'},
  {name:'Starfall',       damage:38, cooldown:.65, speed:40, range:48,
    effect:'Perfect releases cast two extra stars for 35% damage each.'},
  {name:'Daybreak Sling', damage:49, cooldown:.84, speed:58, range:72,
    effect:'Gains up to 40% damage over 24 m of flight.'},
  {name:'Eclipse Hammer', damage:77, cooldown:.78, speed:0, range:2.83, push:.56,
    effect:'Deals 35% more damage below half health, yours or theirs.'},
  {name:'Spear',          damage:106,cooldown:.92, speed:0, range:4.15, push:1.45,
    effect:'Straight thrust down the crosshair. Aim low at crouching targets.'},
  {name:'Dual Daggers',slot:2,damage:33,cooldown:.245,speed:0,range:2.12,push:.09,
    effect:'Quick footwork and +55% damage from behind. Hold to lunge. Weak guard.'},
  {name:'Battle Axe',slot:2,damage:96,cooldown:.97,speed:0,range:2.92,push:.57,
    effect:'Crush guards. Hold and release for a shield-splitting overhead strike.'},
  {name:'Halberd',slot:2,damage:73,cooldown:.79,speed:0,range:3.72,push:.49,
    effect:'Sweep up to three foes. Less damage within 1.4 m. Focus for a thrust.'},
  {name:'Throwing Axes',slot:0,damage:74,cooldown:.58,speed:32,range:33,push:.61,
    effect:'Hold for power or tap to cast. Collect each of your two axes where it lands.'},
  {name:'War Hammer',slot:2,damage:109,cooldown:1.16,speed:0,range:2.83,push:1.55,
    effect:'Break through armor. Hold for a ground slam with a 3 m shockwave.'},
  {name:'Bow',slot:1,damage:64,cooldown:.55,speed:61,range:68,
    effect:'Hold to draw. Release just after full draw for peak power. Guard cancels. Automatically nocks another arrow.'},
  {name:'Crossbow',slot:1,damage:102,cooldown:1.65,speed:77,range:78,push:.24,
    effect:'A powerful bolt with minimal drop. Switching away pauses the automatic reload.'},
  {name:'Javelin',slot:2,damage:69,cooldown:.71,speed:0,range:3.38,push:.62,
    effect:'Tap to thrust. Hold and release to throw. You carry one javelin. Walk up to it to recover it.'},
  {name:'Sword and Shield',slot:2,damage:61,cooldown:.53,speed:0,range:2.54,push:.25,
    effect:'Guard against arrows. Attack while guarding to bash. Counter after a parry for +50% damage.'},
  {name:'Flail',slot:2,damage:72,cooldown:.76,speed:0,range:3.03,push:.43,
    effect:'Wrap around guards for partial damage. Hold for a spinning attack.'},
  {name:'Boomerang',slot:0,damage:39,cooldown:.89,speed:38,range:18,
    effect:'Can hit again on return. Move to curve the return path. Retrieve it if the path is blocked.'},
  {name:'Chain Hook',slot:0,damage:24,cooldown:2.65,speed:40,range:20,
    effect:'Drag a warrior off a ledge or pull them in for melee. Can be guarded.'}
];
export const RUNES=[
  {name:'No rune',icon:'empty',color:'#bcc8cb',effect:'Base attributes'},
  {name:'Sunfire',icon:'sun',color:'#ffbd54',effect:'+12% damage, +16% cooldown',power:1.12,time:1.16},
  {name:'Tide',icon:'wave',color:'#5aeaea',effect:'−18% cooldown, −12% damage',time:.82,power:.88},
  {name:'Eclipse',icon:'eclipse',color:'#c3a2ff',effect:'+20% flight speed, +10% cooldown',melee:'+14% reach, +10% cooldown',speed:1.2,reach:1.14,time:1.1}
];
export const CHARMS=[
  {name:'No charm',icon:'empty',color:'#bcc8cb',effect:'Base attributes'},
  {name:'Phoenix feather',icon:'feather',color:'#ff8b71',effect:'−8% cooldown, −6% damage',time:.92,power:.94},
  {name:'Jade scarab',icon:'scarab',color:'#7beab0',effect:'+8% damage, −12% range',power:1.08,range:.88},
  {name:'Moonstone',icon:'moon',color:'#87bcff',effect:'+14% range, +6% cooldown',range:1.14,time:1.06}
];
export const PERKS=[
  {name:'Balanced',icon:'team',effect:'Standard speed and recovery',walk:5,sprint:7,regenDelay:4,regenRate:21},
  {name:'Windrunner',icon:'up',effect:'+15% sprint speed, healing starts 1s later',walk:5,sprint:8.05,regenDelay:5,regenRate:21},
  {name:'Second wind',icon:'heart',effect:'Healing starts 1s sooner, −10% sprint speed',walk:5,sprint:6.3,regenDelay:3,regenRate:21},
  {name:'Pathfinder',icon:'compass',effect:'+10% walk speed, −5 HP per second while healing',walk:5.5,sprint:7,regenDelay:4,regenRate:16}
];

// Keep old item IDs and all saved slot bits stable. Variants are indexed
// within their family, so adding a melee item needs no empty ranged slots.
export const SPEAR=18;
export const weaponSlot=id=>id===SPEAR ? 2 : WEAPONS[id]?.slot??id%3;
export const slotItems=[0,1,2].map(slot=>WEAPONS.flatMap((_,id)=>weaponSlot(id)===slot?[id]:[]));
export const slotWeapon=(code,slot)=>slotItems[slot]?.[
  (code>>(5*slot)&1)+2*(code>>(19+slot)&1)+4*(code>>(22+slot)&1)+8*(code>>(25+slot)&1)];
export const validKit = code => Number.isInteger(code) && code>=0 && code<2**28 &&
  (code>>15&3)<3 && slotWeapon(code,0)!=null &&
  slotWeapon(code,1)!=null && slotWeapon(code,2)!=null;
export const startSlot = code => code>>15&3;
export const perkIndex = code => code>>17&3;
export const traits = code => PERKS[perkIndex(code)];
const pairs=Array.from({length:16},(_,i)=>({rune:i&3,charm:i>>2}));
export const attachments = (code,weapon) => pairs[code>>(5*weaponSlot(weapon)+1)&15];
const round = n => Math.round(n*100)/100;
const stats = WEAPONS.map((base,weapon)=>pairs.map(({rune,charm})=>{
  const r=RUNES[rune], c=CHARMS[charm];
  // Preserve the legacy War Club damage on the fixed Gun Game ladder.
  const damage=weapon===5 ? 84 : base.damage;
  return {...base,
    damage:Math.round(damage*(r.power||1)*(c.power||1)),
    cooldown:round(base.cooldown*(r.time||1)*(c.time||1)),
    range:round(base.range*(base.speed?1:r.reach||1)*(c.range||1)),
    speed:round(base.speed*(r.speed||1))
  };
}));
export const weaponStats = (code,weapon) => !code ? WEAPONS[weapon] : stats[weapon][code>>(5*weaponSlot(weapon)+1)&15];

export function change(code,slot,field,value) {
  const fields={variant:[5*slot,15],rune:[5*slot+1,3],charm:[5*slot+3,3],start:[15,3],perk:[17,3]};
  if(!validKit(code)||!Number.isInteger(slot)||slot<0||slot>2||!Object.hasOwn(fields,field)) return code;
  const [shift,mask]=fields[field];
  if(!Number.isInteger(value)||value<0||value>mask)return code;
  const next=field==='variant'
    ? (code&~((1<<shift)|(1<<(19+slot))|(1<<(22+slot))|(1<<(25+slot))))|
      ((value&1)<<shift)|((value>>1&1)<<(19+slot))|((value>>2&1)<<(22+slot))|((value>>3)<<(25+slot))
    : (code&~(mask<<shift))|(value<<shift);
  return validKit(next)?next:code;
}

function preset(name,start,perk,slots){
  let code=(perk<<17)|(start<<15);
  slots.forEach(([variant,rune,charm],i)=>code|=(variant|rune<<1|charm<<3)<<(5*i));
  return {name,code};
}
export const PRESETS=[
  preset('Vanguard',0,0,[[0,1,1],[0,3,3],[0,2,2]]),
  preset('Dune Runner',0,1,[[1,2,1],[0,2,3],[0,3,1]]),
  preset('Tidecaller',1,3,[[0,2,2],[0,3,1],[1,2,3]]),
  preset('Sun Guard',1,2,[[1,3,1],[1,1,2],[0,2,3]]),
  preset('Nightfall',2,1,[[1,1,2],[1,2,1],[0,3,3]]),
  preset('Gatekeeper',2,2,[[0,3,3],[0,1,2],[1,1,2]])
];
export const presetCode = i => PRESETS[i]?.code??0;
export const activeCode = profile => profile.loadouts[profile.selected].code;
export function cleanLabel(name,fallback) {
  if(typeof name!=='string')return fallback;
  return [...name.replace(/[\p{C}<>&]/gu,'').trim()].slice(0,18).join('')||fallback;
}
export function restoreLoadouts(old){
  const loadouts=PRESETS.map(({name,code},i)=>{
    const saved=old?.loadouts?.[i];
    if(validKit(saved?.code))return {name:cleanLabel(saved.name,name),code:saved.code};
    if(!i && [0,1,2].includes(old?.weapon))code=change(code,0,'start',old.weapon);
    return {name,code};
  });
  const selected=Number.isInteger(old?.selected)&&loadouts[old.selected]?old.selected:0;
  return {loadouts,selected};
}
