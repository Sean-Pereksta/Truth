// One catalog for the editor, save migration, host validation and simulation.
export const BASE_HP=150;
export const armorSets=[
  ['Bronze',    '#e09b65','Recover 8 stamina after a successful guard.'],
  ['Iron',      '#b4c6d3','Guards last 0.31s instead of 0.24s.'],
  ['Jade',      '#59d996','Recover 4 extra HP per second while healing.'],
  ['Royal',     '#f2cd75','Bronze guard bonus with a prestige finish.'],
  ['Dune Silk', '#fff0c9','Slide again after 1.05s instead of 1.45s.'],
  ['Tideguard', '#47dfda','Guards cost 6 stamina instead of 12.'],
  ['Cinderplate','#ff8956','Take 12% less damage from hits worth 55 or more.'],
  ['Thornhide', '#a6d67a','Take 12% less damage from melee hits.'],
  ['Moonveil',  '#c8a8ff','Cast noise fades twice as fast.'],
  ['Sunforged', '#ffdd6d','Abilities recharge in 30s instead of 35s.'],
  ['Frostscale','#9cdeff','Chill lasts half as long.'],
  ['Obsidian',  '#a493d3','Take 15% less damage while below half health.']
];
export const armors=armorSets.map(([name])=>name);
export const abilities={
  wind:['Gale','up','Move 22% faster for 6s.'],
  ward:['Ward','team','Take 40% less damage for 6s.'],
  renew:['Renew','heart','Recover 35 HP instantly.'],
  echo:['Echo','compass','Hear movement up to 22 m away for 6s.'],
  flow:['Flow','wave','Refill stamina and move freely for 6s.'],
  haste:['Quickening','sun','Equipment cooldowns are 25% shorter for 6s.'],
  rally:['Rally','star','Restore 22 HP and 30 stamina to yourself and nearby allies within 9 m.'],
  siphon:['Soul Link','scarab','Recover 15% of direct damage dealt for 6s.'],
  frost:['Cold Snap','moon','Chill visible enemies within 7 m for 2s. Bosses thaw faster.'],
  focus:['Stillness','eclipse','Widen the perfect release window for 6s.']
};
export const armorOf=(m,p)=>m.mode==='gun'||m.mode==='race'||m.mode==='lava'||p.isZombie?-1:p.armor;
export const heal=(p,hp)=>{if(p.hp>0)p.hp=Math.min(p.maxHp,p.hp+hp);};
export const replenish=(p,n)=>{p.stamina=Math.min(100,p.stamina+n);};
export const perfectWindow=p=>p.active&&p.ability==='focus'?[.3,.88]:[.48,.64];
export function chill(m,q,duration){
  if(!q.hp||q.shield||q.hidden)return;
  const scale=q.boss?.35:armorOf(m,q)===10?.5:1;
  q.chill=Math.max(q.chill||0,duration*scale);
}
export function activate(m,p){
  const key=p.ability;
  p.abilityTime=armorOf(m,p)===9?30:35;
  p.active=['renew','rally','frost'].includes(key)?.55:6;
  if(key==='renew')heal(p,35);
  if(key==='flow')replenish(p,100);
  if(key!=='rally'&&key!=='frost')return;
  const cold=key==='frost';
  for(const q of cold?m.actors():m.players){
    if(!q.hp||m.isEnemy(p,q)!==cold||Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)>(cold?7:9))continue;
    if(p!==q&&!m.visible(p,q))continue;
    if(cold)chill(m,q,2);
    else {heal(q,22);replenish(q,30);}
  }
}
