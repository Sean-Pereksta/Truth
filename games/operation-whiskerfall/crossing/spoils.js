'use strict';
// Stable drop identities, shared by the journal and the combat resolver.
// A hunt cannot accidentally become a purchase when the roster grows.
const bossDrops=rewardIds.concat([
 'cinder_pistol','winter_halo','armor_recon_breakwater',
 'redfoundry','stormcall','armor_seabeast',
 'wasp_swarm','phoenix_coil','armor_rimeheart',
 'starlight','forgeheart','armor_venomskin',
 'anvil','triplethunder','armor_cinderproof',
 'liberator','turnkey','armor_phaseweave',
 'dawnpiercer','thundercoil','helmet_6','accessory_29',
 'whiskerfall','rat_kings_rattle','melee_16','cap_6',
 'freedoms_echo','owlet_guided','melee_17','armor_7'
]);
const stock=[
 'field_pistol peakwatch wrenwheel melee_0 melee_9 armor_0 cap_1 accessory_5 boots0',
 'woodland_carbine stonewall melee_1 vest_0 cap_3 accessory_6 boots1',
 'trench_scattergun leafsaber melee_2 coat_0 vest_2 accessory_7 boots2',
 'swift_paw snowshoe melee_3 helmet_0 coat_2 accessory_8 boots3',
 'longtail sparrow_burst latchhammer melee_4 cap_0 helmet_2 accessory_0 boots4',
 'copper_revolver badger_slug melee_5 armor_1 cap_2 accessory_1 boots5',
 'foxguard saber melee_6 vest_1 cap_4 accessory_2 boots6',
 'briar_smg skyneedle melee_7 spade coat_1 accessory_3 boots7',
 'barkbreaker lanternline melee_8 helmet_1 coat_3 accessory_4 boots8'
].flatMap(line=>line.split(' '));
const shopPool=stock.map(id=>items[id]);
const bossOwner=id=>id==='coat_6'?4:bossDrops.indexOf(id);
const elitePool=Array.from({length:9},(_,r)=>all.filter(i=>i.region===r&&bossOwner(i.id)<0&&!starter.includes(i.id)&&!stock.includes(i.id)));
const vaultRoster=Array.from({length:18},(_,v)=>Array.from({length:3},(_,j)=>elitePool[floor(v/2)].filter((_,n)=>n%6===j*2+v%2)));
const eliteNames=['Powder Jack','Blackglass','The Signalman','Old Thorn','The Quartermaster','White Ember','The Tinker','Hawkeye','Nightwatch'];
function originFor(id){
 const b=bossOwner(id);
 if(b>=0)return {boss:bosses[b],text:'Defeat '+bosses[b].name+' in '+regionNames[bosses[b].r]+'.'};
 for(let v=0;v<vaultRoster.length;v++){
  let depth=vaultRoster[v].findIndex(a=>a.some(i=>i.id===id));
  if(depth<0)continue;
  const entry=vaultEntrance(v),r=floor(v/2);
  return {entry,v,depth,text:regionNames[r]+' • '+entry.title+' • Level '+(depth+1)+'. Win against '+eliteName(v,depth)+'. Return for any remaining drops.'}
 }
 return {text:id==='smoke'?'Issued at the start of the campaign.':'Found in ordinary supplies or at a market in '+regionNames[items[id].region]+'.'}
}
function vaultEntrance(v){
 return sites.find(s=>s.action==='vault'&&zone(s.x,s.y)===floor(v/2)&&Number(s.title==='Hillside bunker')===v%2)
}
function eliteName(v,depth){return eliteNames[(v*3+floor(v/2)+depth)%eliteNames.length]}
function vaultLoot(v,depth){
 let list=vaultRoster[v][depth];
 return list.find(i=>!S.found.includes(i.id))||list.find(i=>!S.bag.includes(i.id))||list[S.clears[v]%list.length]
}
function unclaimed(v){return vaultRoster[v].flat().filter(i=>!S.found.includes(i.id)).length}
function huntButton(i){
 const {entry,boss,v}=originFor(i.id);
 if(boss)return btn('boss:'+boss.id,'Track '+boss.name,'primary',S.dead.includes(boss.id));
 if(entry)return btn('vaultPin:'+v,'Track entrance','primary');
 return btn('resource:'+i.region,'Track market')
}
