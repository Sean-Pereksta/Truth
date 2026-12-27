import {orderRiverCrossing,updateRiverCrossing,riverSpeed,isOpenWater,isSailing} from './river-crossing.js';
import {flagSite,hasFlagPerk,updateFlag,chooseFlag} from './flag-economy.js';
import {farmFootprint,placeFarms,updateFarms,recountManpower,trainingFactor,improveFarm,refreshManpowerRate} from './farms.js';
import {sendForagers,manageDistricts,castleHarvest,scoutedDistricts} from './farm-strategy.js';
import {CASTLE_RECRUITS,CASTLE_RECRUIT_COOLDOWN} from './settlement.js';
import * as Companies from './companies.js';
import {manpowerCost,refreshRecruitment,queueCompany,trainQueuedCompanies,MAX_RESERVE,RECRUIT_POLICIES} from './recruitment.js';
import {registerSiege,siegeCommand,updateSieges,siegeFacility,SIEGE_TRAIN} from './siege.js';
import {checkpointReload,advanceReload,sweptWeaponContact} from './tactical-combat.js';
import {projectileFlightDuration} from './projectile-flight.js';
import {heroProfile} from './heroes.js';
import {heroMovementMultiplier,heroActionRate,heroSettleDuration,heroKnockbackMultiplier,heroCaptureMultiplier,heroWeaponMultiplier,heroRangeBonus,heroDamageTakenMultiplier,heroBurnMultiplier,heroTrainingMultiplier,heroRecruitmentMultiplier,heroKillReward} from './hero-benefits.js';
import * as BattleStandards from './battle-standards.js';
import * as Forts from './fortifications.js';
// Bannerlands simulation. World coordinates are measured in grid cells.
import {generateLands,isPassableTile,tileTravelCost} from './lands.js';
import {LandsNavigation} from './navigation.js';
import {CombatTerrain} from './cover.js';
import {WarVision} from './vision.js';
import {evaluateRivals,observedStrength,campaignRoute,terrainSurvey} from './rival-intelligence.js';
import {scoutingRules,scoutLeads,scoutVantage,isolatedWatch,raidApproach,dispatchRaid,advanceRaid,raidOvermatched} from './raid-planning.js';
import {BattleAftermath} from './aftermath.js';
import {startFormationAdvance,updateFormationAdvances} from './formation-advance.js';

import {accessibleSlot,assignFormationSlots,marchColumns,marchSlot,marchSpacing} from './formation-placement.js';
import {registerRegiments,regimentForHouse,regimentAllowed,regimentRequiredBuilding,regimentBuildingForHouse,regimentsForHouse,regimentBuildingsForHouse,houseCanRecruit,houseCanBuild,shieldFacingMultiplier,migrateLegacyRegiments,REGIMENT_SCHEMA,FREE_FOLK,FREE_FOLK_BUILDINGS,TREBUCHET_TIMES,trebuchetAnchored,trebuchetOrderLocked} from './regiments.js';
export const HOUSES = [
  {name:'House Stark',motto:'Winter is coming',sigil:'wolf',color:'#8ac9e8',dark:'#234c61',trait:'Steadfast in the North'},
  {name:'House Lannister',motto:'Hear me roar',sigil:'lion',color:'#ef7165',dark:'#672e31',trait:'The pride of the West'},
  {name:'House Targaryen',motto:'Fire and blood',sigil:'dragon',color:'#bc98ed',dark:'#493264',trait:'Born to conquer'},
  {name:'House Baratheon',motto:'Ours is the fury',sigil:'stag',color:'#e9bf58',dark:'#665127',trait:'Thunder of the Stormlands'},
  {name:'House Tyrell',motto:'Growing strong',sigil:'rose',color:'#95cb75',dark:'#3a5e35',trait:'The strength of the Reach'},
  {name:'House Martell',motto:'Unbowed, unbent, unbroken',sigil:'sun',color:'#f4a361',dark:'#734b2c',trait:'The spears of Dorne'},
  {name:'House Greyjoy',motto:'We do not sow',sigil:'kraken',color:'#73d3c4',dark:'#285852',trait:'Reavers of the Iron Islands'},
  {name:'House Arryn',motto:'As high as honor',sigil:'falcon',color:'#a5b7ef',dark:'#3e4a72',trait:'Guardians of the Vale'},
  {name:'House Bolton',motto:'Our blades are sharp',sigil:'flayed',color:'#df8f9d',dark:'#703c4b',trait:'Relentless close assaults'},
  {name:'House Frey',motto:'We stand together',sigil:'bridge',color:'#b6c4d1',dark:'#465763',trait:'Two fronts, one banner'},
  {name:'House Mormont',motto:'Here we stand',sigil:'bear',color:'#89ba8d',dark:'#37533e',trait:'An unyielding guard'},
  {name:'House Tully',motto:'Family, duty, honor',sigil:'fish',color:'#6daedc',dark:'#304e70',trait:'A network of strongholds'},
  {name:'House Reed',motto:'Through the hidden paths',sigil:'frog',color:'#b2c365',dark:'#4d5b2e',trait:'Masters of the greenwood'},
  {name:'House Hightower',motto:'We light the way',sigil:'beacon',color:'#c6c6df',dark:'#50536e',trait:'Engineers of conquest'},
  {name:'House Tarly',motto:'First in battle',sigil:'huntsman',color:'#b88d68',dark:'#64432f',trait:'Discipline wins battles'},
  {name:'Free Folk',motto:'We do not kneel',sigil:'bone',color:'#ded2b4',dark:'#655d48',trait:'Swift hunters of the highlands'}
];

const HOUSE_IDENTITIES={
 wolf:{playstyle:'Defensive battle lines',advantages:['Held infantry resists charge knockback by an extra 45%.','Troops holding owned ground recover health 2.5× faster.'],power:{name:'Northern Resolve',description:'Heal your selected soldiers by 16% and strengthen their resolve and recovery for 8 seconds. With no selection, affects your army.',cooldown:45,cost:0}},
 lion:{playstyle:'Forward mercenary warfare',advantages:['Paid companies muster at the owned building closest to your rally point.','Hire a mixed sellsword company at your forward recruitment post.'],power:{name:'Sellsword Contract',description:'Spend 150 gold and 6 Manpower for 8 swordsmen and 4 archers at the building closest to your rally. Requires 12 free supply.',cooldown:45,cost:150,manpowerCost:6}},
 dragon:{playstyle:'Siege and area denial',advantages:['Catapult impacts leave burning ground for 3 seconds.','Fire zones damage enemies only; overlapping flames do not stack damage.','Dragonspire hatches one dragon in 120 seconds. It needs 50 free supply and 20 Manpower, and incubates again after your dragon falls.'],power:{name:'Firestorm',description:'Burn an enemy position within 8 cells of your selected force for 5 seconds. Select a frontline force to aim the fire.',cooldown:55,cost:0}},
 stag:{playstyle:'Cavalry shock assaults',advantages:['Cavalry loses 25% less momentum on collision.','Charges push enemies 20% farther.'],power:{name:'Storm Charge',description:'For 10 seconds, selected cavalry builds its charge faster and retains more momentum on impact. A real run-up is still required.',cooldown:45,cost:0}},
 rose:{playstyle:'Territory and rapid mustering',advantages:['Each completed Bannerland speeds automatic training by 2%, up to 20%.','Muster extra companies across your production network.'],power:{name:'Rapid Muster',description:'Spend 5 Manpower to immediately train one company at up to 4 active production buildings, within your supply limit.',cooldown:60,cost:0,manpowerCost:5}},
 sun:{playstyle:'Mobile archer skirmishing',advantages:['Attack-ordered archers back away from nearby melee troops while firing.','Venom arrows apply a non-stacking poison and a light slow.'],power:{name:'Viper Venom',description:'For 10 seconds, selected archers poison enemies hit by their arrows for 4 seconds.',cooldown:45,cost:0}},
 kraken:{playstyle:'Raiding and mobile conquest',advantages:['First capture of each enemy-held tile pays 6 gold; recaptures cannot farm the reward.','Use raiding speed to seize ground without stopping to claim each tile.','Saltwind Axethrowers sprint after throwing and add 15% village raid speed each.'],power:{name:'Reaver\'s Rush',description:'Selected soldiers move 15% faster and keep marching while capturing for 10 seconds.',cooldown:45,cost:0}},
 falcon:{playstyle:'Watchtower garrisons',advantages:['New watchtowers deploy 3 archers, subject to supply.','Watchtowers fire 0.7 cells farther.'],power:{name:'Falcon Guard',description:'For 10 seconds, your watchtowers gain another 1.2 cells of range and fire 40% faster. Requires a watchtower.',cooldown:50,cost:0}},
 flayed:{playstyle:'Sustained infantry assaults',advantages:['Swordsmen recover 8 health when they finish an enemy soldier.','Feed a successful close assault with temporary life-stealing strikes.'],power:{name:'Dread Harvest',description:'For 10 seconds, selected swordsmen recover 25% of the melee damage they inflict.',cooldown:50,cost:0}},
 bridge:{playstyle:'Two-front reinforcement',advantages:['Paid companies split between two recruitment posts nearest the rally.','Muster twin garrisons to reinforce separated fronts.'],power:{name:'Twin Garrisons',description:'Spend 200 gold and 8 Manpower to raise 4 swordsmen and 4 archers at each of two owned buildings. Requires two posts and 16 free supply.',cooldown:60,cost:200,manpowerCost:8}},
 bear:{playstyle:'Commander-led infantry',advantages:['The Bearmother’s carried standard gives nearby infantry 6% marching speed.','Her planted standard accelerates eligible infantry recovery by 20%.'],power:{name:'Bear Guard',description:'For 10 seconds, selected infantry takes 30% less damage and strongly resists knockback.',cooldown:50,cost:0}},
 fish:{playstyle:'Interlocking strongholds',advantages:['Idle soldiers near friendly towers and keeps recover health faster.','River Rangers move 25% faster beside water. Right-click or tap open river water to build canoes and cross.','Repair and resupply a network of forts in one rally.'],power:{name:'River Renewal',description:'Repair all owned buildings by 18% and heal nearby friendly soldiers by 12%.',cooldown:60,cost:0}},
 frog:{playstyle:'Forest ambushes',advantages:['Archers in forests gain 1 extra cell of range and fire 15% faster.','Use woodland paths for fast, uninterrupted flanking marches.'],power:{name:'Hidden Paths',description:'For 12 seconds, selected troops ignore forest penalties, gain 30% forest movement speed, and march through forest capture points without stopping.',cooldown:45,cost:0}},
 beacon:{playstyle:'A siege production network',advantages:['Siege workshops train catapults 25% faster.','Call engineers to repair workshops and deploy an extra siege company.'],power:{name:'Engineering Corps',description:'Spend 120 gold and 5 Manpower to deploy 2 catapults at a siege workshop and repair your workshops by 20%. Requires 2 free supply.',cooldown:65,cost:120,manpowerCost:5}},
 huntsman:{playstyle:'Disciplined infantry advances',advantages:['Swordsmen in Line formation attack 15% faster.','Advance and strike without breaking the march.'],power:{name:'Disciplined Advance',description:'For 10 seconds, selected infantry attacks while advancing along its order and captures without stopping.',cooldown:45,cost:0}},
 bone:{playstyle:'Fast foot raids',advantages:['Spearmen, slingers and archers move 12% faster on move orders and deal 15% extra damage from the side or rear.','Paid spear, sling and bow companies bring 2 extra warriors.','Farms and villages produce 25% more Manpower.'],power:{name:'Wild Muster',description:'Spend 150 gold and 10 Manpower to muster 20 Hide Spearmen at your main recruitment post. Requires 20 free supply.',cooldown:60,cost:150,manpowerCost:10}}
};
const HOUSE_WEAKNESSES={wolf:['Cavalry needs 25% more time to prepare a charge.'],lion:['Automatic recruitment runs 10% slower.'],dragon:['Paid catapult companies cost 25% more.'],stag:['Paid cavalry companies cost 15% more.'],rose:['Automatic catapult training runs 25% slower.'],sun:['Paid infantry companies cost 15% more.','Cannot build siege works or recruit catapults; horse archers are poor against fortifications.'],kraken:['Passive recovery on owned ground is 50% slower.'],falcon:['Paid catapult companies cost 20% more.'],flayed:['Paid archer companies cost 20% more.'],bridge:['Paid cavalry companies cost 20% more.'],bear:['All paid reinforcement companies cost 10% more.'],fish:['Weapons upgrades cost 15% more.'],frog:['Automatic catapult training runs 20% slower.'],beacon:['Paid cavalry companies cost 20% more.'],huntsman:['Automatic archer training runs 15% slower.'],bone:['Armor upgrades cost 20% more.']};
HOUSE_WEAKNESSES.bone.push('Lightly protected. No cavalry or siege engines. Send giants against strongholds.');
for(const h of HOUSES)Object.assign(h,HOUSE_IDENTITIES[h.sigil],{weaknesses:HOUSE_WEAKNESSES[h.sigil]});

export const UNIT_DEFS = {
  infantry:{label:'Swordsmen',cost:100,batch:8,hp:132,damage:13,range:.64,speed:1.42,rate:.83,radius:.145,role:'Armored frontline · vulnerable to full charges'},
  archer:{label:'Archers',cost:130,batch:8,hp:80,damage:16,range:4.65,speed:1.38,rate:1.4,radius:.13,role:'High volleys over allies · strong against light troops'},
  cavalry:{label:'Cavalry',cost:180,batch:6,hp:175,damage:24,range:.73,speed:2.25,rate:1.15,radius:.195,role:'Fast flanks · counters archers'},
  siege:{label:'Catapults',cost:240,batch:2,hp:194,damage:82,range:5.4,speed:.88,rate:3.1,radius:.24,role:'Area bombardment · destroys buildings'},
  hero:{label:'Commander',cost:0,batch:1,hp:800,damage:28,range:.85,speed:1.72,rate:.7,radius:.2,role:'A resilient rallying champion'}
};

export const BUILD_DEFS = {
  keep:{label:'Keep',cost:0,hp:2500,range:5.5,damage:24,rate:1.1,interval:18,batch:3,unit:'infantry',radius:.8,role:'Castle realm · +60 supply · trains 3 swordsmen every 18 seconds'},
  barracks:{label:'Barracks',cost:220,hp:850,interval:18,batch:4,unit:'infantry',radius:.52,role:'Trains 4 swordsmen every 18 seconds'},
  range:{label:'Archery range',cost:260,hp:660,interval:24,batch:4,unit:'archer',radius:.5,role:'Trains 4 archers every 24 seconds'},
  stables:{label:'Stables',cost:320,hp:900,interval:30,batch:3,unit:'cavalry',radius:.58,role:'Trains 3 riders every 30 seconds'},
  tower:{label:'Watchtower',cost:200,hp:1150,range:4.6,damage:25,rate:1.25,radius:.38,role:'Defends a frontier with arrow fire'},
  workshop:{label:'Siege works',cost:400,hp:880,interval:50,batch:1,unit:'siege',radius:.58,role:'Builds a catapult every 50 seconds'}
};

export const HOUSE_CONTENT = {
  wolf:{"unit":"winter_guard","building":"winter_hall","castleName":"Winterfell","movement":"Infantry moves 12% faster on owned land.","recruitment":"Winter Halls within 6 tiles of your keep train 15% faster."},
  lion:{"unit":"gilded_crossbow","building":"mercenary_guild","castleName":"Casterly Rock","movement":"Move orders march 12% faster.","recruitment":"Paid Gilded Crossbow companies cost 15% less and muster at the guild nearest your rally."},
  dragon:{"unit":"dragonfire_acolyte","building":"dragonfire_foundry","castleName":"Dragonstone","movement":"The Ashen Warden escorts nearby siege and Dragonfire Acolytes 6% faster under Move orders.","recruitment":"Dragonfire Foundries train 15% faster after your first weapons upgrade."},
  stag:{"unit":"storm_rider","building":"storm_paddock","castleName":"Storm’s End","movement":"Cavalry moves 12% faster outside forests.","recruitment":"Paid Storm Rider companies gain 1 rider while you own a regular stables."},
  rose:{"unit":"thorn_lancer","building":"garden_stables","castleName":"Highgarden","movement":"Troops move 10% faster on owned land.","recruitment":"Paid Thorn Lancer companies gain 1 rider at 3 completed Bannerlands."},
  sun:{"unit":"dune_skirmisher","building":"sunspear_yard","castleName":"Sunspear","movement":"Troops move 15% faster on open grassland.","recruitment":"Paid Dune Skirmisher companies cost 15% less once you own 100 tiles."},
  kraken:{"unit":"ironborn_reaver","building":"raider_longhall","castleName":"Pyke","movement":"Troops move 15% faster on enemy territory.","recruitment":"Paid Ironborn Reavers earn a 1% discount per house kill, up to 20%."},
  falcon:{"unit":"vale_sentinel","building":"falcon_roost","castleName":"The Eyrie","movement":"Troops move 18% faster on hills.","recruitment":"Falcon Roosts train 15% faster while at least 2 watchtowers survive."},
  flayed:{"unit":"dread_pike","building":"dreadfort_yard","castleName":"The Dreadfort","movement":"Attack-ordered troops above half health move 10% faster.","recruitment":"Paid Dread Pike companies gain 1 soldier while your army is below half supply."},
  bridge:{"unit":"bridge_warden","building":"twin_guardhouse","castleName":"The Twins","movement":"Troops within 4 tiles of a production building move 12% faster.","recruitment":"Paid Bridge Wardens split between the 2 nearest Twin Guardhouses when both survive."},
  bear:{"unit":"bear_mauler","building":"bear_lodge","castleName":"Bear Island","movement":"The Bearmother leads nearby infantry 6% faster while carrying her standard.","recruitment":"Bear Lodges use their normal automatic training times; the hero has no hidden training aura."},
  fish:{"unit":"river_ranger","building":"riverside_lodge","castleName":"Riverrun","movement":"Troops within 4 tiles of a keep or watchtower move 12% faster.","recruitment":"Riverside Lodges within 4 tiles of a keep or watchtower train 15% faster."},
  frog:{"unit":"crannog_hunter","building":"marsh_hideout","castleName":"Greywater Watch","movement":"Troops move 20% faster in forests.","recruitment":"Marsh Hideouts built in forests train 20% faster."},
  beacon:{"unit":"beacon_engineer","building":"engineers_college","castleName":"The Hightower","movement":"Siege troops move 14% faster.","recruitment":"Paid Beacon Engineer companies cost 15% less while 2 regular siege workshops survive."},
  huntsman:{"unit":"hill_huntsman","building":"huntsman_lodge","castleName":"Horn Hill","movement":"Infantry and archers in Line formation move 12% faster.","recruitment":"Huntsman Lodges train 15% faster after both weapons and armor reach level 1."},
  bone:{unit:'freefolk_slinger',building:'warband_camp',castleName:'Free Folk Stronghold',movement:'Troops move 15% faster in forests and hills.',recruitment:'Spear Camps and strongholds train Hide Spearmen. Warband Camps train slingers and ranges train archers.'},
};
for(const h of HOUSES){const c=HOUSE_CONTENT[h.sigil];h.advantages=[...h.advantages,c.movement,c.recruitment];h.specialist=c.unit;h.production=c.building;h.castleName=c.castleName;}

UNIT_DEFS.winter_guard={"label":"Winter Guard","class":"infantry","house":"wolf","cost":240,"batch":4,"hp":212,"damage":20,"range":0.78,"speed":1.25,"rate":0.95,"radius":0.15,"role":"House elite frontline · counters cavalry"};
BUILD_DEFS.winter_hall={"label":"Winter Hall","house":"wolf","cost":360,"hp":1000,"interval":34,"batch":3,"unit":"winter_guard","radius":0.58,"role":"Trains 3 winter guard every 34 seconds before house bonuses"};
UNIT_DEFS.gilded_crossbow={"label":"Gilded Crossbows","class":"archer","house":"lion","cost":240,"batch":4,"hp":118,"damage":60,"range":3.85,"speed":1.12,"rate":3,"radius":0.15,"crossbow":true,"reloadStyle":"belt","cavalryBonus":1.8,"projectile":"bolt","role":"Armor-piercing bolts · strong cavalry impact · stationary belt reload"};
BUILD_DEFS.mercenary_guild={"label":"Mercenary Guild","house":"lion","cost":380,"hp":1000,"interval":36,"batch":3,"unit":"gilded_crossbow","radius":0.58,"role":"Trains 3 gilded crossbows every 36 seconds before house bonuses"};
UNIT_DEFS.dragonfire_acolyte={"label":"Dragonfire Acolytes","class":"siege","house":"dragon","cost":300,"batch":2,"hp":170,"damage":48,"range":4.25,"speed":1.22,"rate":3.15,"radius":0.23,"role":"House elite bombardment · destroys buildings"};
BUILD_DEFS.dragonfire_foundry={"label":"Dragonfire Foundry","house":"dragon","cost":440,"hp":1000,"interval":48,"batch":1,"unit":"dragonfire_acolyte","radius":0.58,"role":"Trains 1 dragonfire acolytes every 48 seconds before house bonuses"};
UNIT_DEFS.storm_rider={"label":"Storm Riders","class":"cavalry","house":"stag","cost":280,"batch":3,"hp":235,"damage":31,"range":0.84,"speed":2.45,"rate":1.3,"radius":0.2,"role":"House elite riders · counters archers"};
BUILD_DEFS.storm_paddock={"label":"Storm Paddock","house":"stag","cost":420,"hp":1000,"interval":42,"batch":2,"unit":"storm_rider","radius":0.58,"role":"Trains 2 storm riders every 42 seconds before house bonuses"};
UNIT_DEFS.thorn_lancer={"label":"Thorn Lancers","class":"cavalry","house":"rose","cost":250,"batch":4,"hp":205,"damage":26,"range":0.88,"speed":2.3,"rate":1.22,"radius":0.2,"role":"House elite riders · counters archers"};
BUILD_DEFS.garden_stables={"label":"Garden Stables","house":"rose","cost":390,"hp":1000,"interval":38,"batch":2,"unit":"thorn_lancer","radius":0.58,"role":"Trains 2 thorn lancers every 38 seconds before house bonuses"};
UNIT_DEFS.dune_skirmisher={"label":"Dune Skirmishers","class":"archer","house":"sun","cost":220,"batch":5,"hp":122,"damage":21,"range":3.25,"speed":1.72,"rate":1.25,"radius":0.15,"role":"House elite ranged troops · counters infantry"};
BUILD_DEFS.sunspear_yard={"label":"Sunspear Yard","house":"sun","cost":350,"hp":1000,"interval":32,"batch":3,"unit":"dune_skirmisher","radius":0.58,"role":"Trains 3 dune skirmishers every 32 seconds before house bonuses"};
UNIT_DEFS.ironborn_reaver={"label":"Ironborn Reavers","class":"infantry","house":"kraken","cost":230,"batch":5,"hp":178,"damage":25,"range":0.75,"speed":1.815,"rate":1,"radius":0.15,"role":"House elite frontline · counters cavalry"};
BUILD_DEFS.raider_longhall={"label":"Raider Longhall","house":"kraken","cost":360,"hp":1000,"interval":34,"batch":3,"unit":"ironborn_reaver","radius":0.58,"role":"Trains 3 ironborn reavers every 34 seconds before house bonuses"};
UNIT_DEFS.vale_sentinel={"label":"Vale Sentinels","class":"archer","house":"falcon","cost":250,"batch":4,"hp":145,"damage":64,"range":3.8,"speed":1.15,"rate":3.2,"crossbow":true,"reloadStyle":"compact-lever","cavalryBonus":1.9,"projectile":"bolt","radius":0.15,"role":"House elite ranged troops · counters infantry"};
BUILD_DEFS.falcon_roost={"label":"Falcon Roost","house":"falcon","cost":400,"hp":1000,"interval":39,"batch":3,"unit":"vale_sentinel","radius":0.58,"role":"Trains 3 vale sentinels every 39 seconds before house bonuses"};
UNIT_DEFS.dread_pike={"label":"Dread Pikes","class":"infantry","house":"flayed","cost":230,"batch":5,"hp":198,"damage":25,"range":1,"speed":1.35,"rate":1.1,"radius":0.15,"role":"House elite frontline · counters cavalry"};
BUILD_DEFS.dreadfort_yard={"label":"Dreadfort Yard","house":"flayed","cost":370,"hp":1000,"interval":35,"batch":3,"unit":"dread_pike","radius":0.58,"role":"Trains 3 dread pikes every 35 seconds before house bonuses"};
UNIT_DEFS.bridge_warden={"label":"Bridge Wardens","class":"infantry","house":"bridge","cost":220,"batch":5,"hp":192,"damage":21,"range":0.95,"speed":1.42,"rate":1,"radius":0.15,"role":"House elite frontline · counters cavalry"};
BUILD_DEFS.twin_guardhouse={"label":"Twin Guardhouse","house":"bridge","cost":350,"hp":1000,"interval":34,"batch":3,"unit":"bridge_warden","radius":0.58,"role":"Trains 3 bridge wardens every 34 seconds before house bonuses"};
UNIT_DEFS.bear_mauler={"label":"Bear Maulers","class":"infantry","house":"bear","cost":270,"batch":3,"hp":248,"damage":30,"range":0.84,"speed":1.18,"rate":1.35,"radius":0.15,"role":"House elite frontline · counters cavalry"};
BUILD_DEFS.bear_lodge={"label":"Bear Lodge","house":"bear","cost":390,"hp":1000,"interval":40,"batch":2,"unit":"bear_mauler","radius":0.58,"role":"Trains 2 bear maulers every 40 seconds before house bonuses"};
UNIT_DEFS.river_ranger={"label":"River Rangers","class":"archer","house":"fish","cost":235,"batch":4,"hp":128,"damage":21,"range":4.4,"speed":1.672,"rate":1.5,"radius":0.15,"role":"House elite ranged troops · counters infantry"};
BUILD_DEFS.riverside_lodge={"label":"Riverside Lodge","house":"fish","cost":370,"hp":1000,"interval":35,"batch":3,"unit":"river_ranger","radius":0.58,"role":"Trains 3 river rangers every 35 seconds before house bonuses"};
UNIT_DEFS.crannog_hunter={"label":"Crannog Hunters","class":"archer","house":"frog","cost":210,"batch":5,"hp":106,"damage":18,"range":3.9,"speed":1.75,"rate":1.3,"radius":0.15,"role":"House elite ranged troops · counters infantry"};
BUILD_DEFS.marsh_hideout={"label":"Marsh Hideout","house":"frog","cost":330,"hp":1000,"interval":32,"batch":3,"unit":"crannog_hunter","radius":0.58,"role":"Trains 3 crannog hunters every 32 seconds before house bonuses"};
UNIT_DEFS.beacon_engineer={"label":"Beacon Engineers","class":"siege","house":"beacon","cost":310,"batch":2,"hp":245,"damage":74,"range":5.7,"speed":1.03,"rate":3.7,"radius":0.23,"role":"House elite bombardment · destroys buildings"};
BUILD_DEFS.engineers_college={"label":"Engineers College","house":"beacon","cost":460,"hp":1000,"interval":50,"batch":1,"unit":"beacon_engineer","radius":0.58,"role":"Trains 1 beacon engineers every 50 seconds before house bonuses"};
UNIT_DEFS.hill_huntsman={"label":"Hill Huntsmen","class":"archer","house":"huntsman","cost":250,"batch":4,"hp":132,"damage":27,"range":4.7,"speed":1.48,"rate":1.7,"radius":0.15,"role":"House elite ranged troops · counters infantry"};
BUILD_DEFS.huntsman_lodge={"label":"Huntsman Lodge","house":"huntsman","cost":390,"hp":1000,"interval":38,"batch":3,"unit":"hill_huntsman","radius":0.58,"role":"Trains 3 hill huntsmen every 38 seconds before house bonuses"};
UNIT_DEFS.freefolk_spear={label:'Hide Spearmen',class:'infantry',house:'bone',levy:true,cost:90,batch:8,hp:94,damage:11,range:1.08,speed:1.91,rate:.9,radius:.135,spearWeapon:true,spearBrace:true,weaponKind:'spear',weaponReach:1.08,interception:.4,role:'Wooden spears · light hide armor · fast front line',impactName:'Hunting Spears',impact:'Double damage against cavalry. A settled frontal brace takes 40% of the force out of a charge.'};
UNIT_DEFS.freefolk_slinger={label:'Stone Slingers',class:'archer',house:'bone',cost:105,batch:7,hp:68,damage:12,range:3.1,speed:1.97,rate:.95,radius:.13,projectile:'sling',role:'Fast skirmishers · short range'};
UNIT_DEFS.freefolk_archer={label:'Hunter Archers',class:'archer',house:'bone',levy:true,cost:135,batch:6,hp:72,damage:15,range:4.85,speed:1.74,rate:1.4,radius:.13,role:'Hunting bows · long-range volleys from behind the spears'};
BUILD_DEFS.spear_camp={label:'Spear Camp',house:'bone',cost:180,hp:740,interval:18,batch:4,unit:'freefolk_spear',radius:.52,role:'Trains 4 Hide Spearmen every 18 seconds at full training speed'};
BUILD_DEFS.warband_camp={label:'Warband Camp',house:'bone',cost:210,hp:760,interval:22,batch:4,unit:'freefolk_slinger',radius:.58,role:'Trains 4 stone slingers every 22 seconds before house bonuses'};

const SPECIALIST_IMPACTS={
 wolf:['Winter Bulwark','While holding, protects other allies within 1.6 tiles from 20% of melee and charge damage. Guard auras do not stack.'],
 lion:['Gilded Bolts','Crossbow hits deal 35% more damage to troops whose house has armor upgrades.'],
 dragon:['Dragonfire Pots','Impacts leave a larger 1.2-tile fire zone for 4 seconds, dealing 8 weapon-scaled damage per second. Overlapping fire never stacks.'],
 stag:['Storm Shock','A genuine charge impact shocks surviving enemies for 0.65 seconds, briefly stopping attacks and nearly stopping movement.'],
 rose:['Thorn Breakthrough','Charges hit 20% harder, throw unbraced troops 30% farther and retain more momentum through multiple ranks. Held infantry takes 25% extra impact damage. Living, braced spears still stop a frontal charge.'],
 sun:['Hamstring Javelins','Javelin hits slow surviving enemy troops by 25% for 2 seconds. Repeated hits refresh the duration without stacking.'],
 kraken:['Pillage','Melee attacks deal 50% more building damage. Destroying an enemy building awards 15 gold once per building.'],
 falcon:['Falcon Overwatch','While holding, gains 1 tile of range. Precise crossbow bolts deal 64 damage, or 121.6 against cavalry, with a 3.2-second compact-lever reload.'],
 flayed:['Hooked Pike Brace','After facing and settling for 0.5 seconds, living Dread Pikes stop frontal cavalry charges, retaliate and snare riders for 0.9 seconds. Pike strikes deal 2.5× damage to cavalry. Flank, rear and moving pikes cannot brace.'],
 bridge:['Spearwall','After facing and settling for 0.5 seconds, living Bridge Wardens stop frontal cavalry charges and retaliate. Spear strikes deal 2.15× damage to cavalry. While holding, protect nearby allies from 15% of direct hit damage; only the strongest guard aura applies. Flank their spears.'],
 bear:['Mauling Sweep','Deals 35% more damage to infantry. Every third swing also hits up to two nearby enemies for 40% damage and knocks them aside.'],
 fish:['River Mending & Canoes','Heal a wounded ally within 3 cells for 6% every 4 seconds. Move 25% faster beside water. Right-click or tap open water to reach the near bank, build for 10 seconds and paddle across. Bridges and fords use normal movement.'],
 frog:['Crannog Toxins','Arrow hits poison troops for 3 seconds, dealing 5 weapon-scaled damage per second. Poison does not stack and weaker toxins cannot replace stronger ones.'],
 beacon:['Piercing Ballista','Heavy bolts pierce up to three targets, losing 30% damage each time. They hit infantry 50% harder and knock survivors back. Buildings take triple damage.'],
 huntsman:['Hunter’s Finish','Arrow hits deal 40% more damage to enemy troops below 35% health.'],
 bone:['Sling Barrage','Fling a stone every 0.95 seconds within 3.1 tiles. Use speed to close on bows or circle the shield line.']
};
for(const h of HOUSES){const c=HOUSE_CONTENT[h.sigil],[impactName,impact]=SPECIALIST_IMPACTS[h.sigil];Object.assign(c,{impactName,impact});Object.assign(UNIT_DEFS[c.unit],{impactName,impact,role:UNIT_DEFS[c.unit].role.split(' · ')[0]+' · '+impactName});h.specialistImpact=impactName+': '+impact;}
for(const type of ['dread_pike','bridge_warden']){UNIT_DEFS[type].spearBrace=true;UNIT_DEFS[type].role=type==='dread_pike'?'House pikemen · fixed frontal charge counter':'House spearmen · fixed frontal charge counter';}
registerRegiments(UNIT_DEFS,BUILD_DEFS);
Object.assign(BUILD_DEFS,Forts.FORTS);
registerSiege(UNIT_DEFS,BUILD_DEFS);
// The house guide, paid recruitment and build controls must agree with the simulation.
export function houseRoster(sigil){
  if(sigil==='bone')return [...FREE_FOLK];
  const special=HOUSE_CONTENT[sigil]?.unit;
  return ['infantry','archer','cavalry',sigil==='sun'?'sun_horse_archer':'siege',special,
    ...regimentsForHouse(sigil).filter(type=>type!=='sun_horse_archer'),...Object.keys(SIEGE_TRAIN)]
    .filter(type=>type&&houseCanRecruit(type,sigil));
}
export function houseBuildings(sigil){
  if(sigil==='bone')return [...FREE_FOLK_BUILDINGS];
  return ['barracks','range','stables','tower',siegeFacility(sigil),HOUSE_CONTENT[sigil]?.building,
    ...regimentBuildingsForHouse(sigil).filter(type=>type!=='sunbow_corral')]
    .filter(type=>type&&houseCanBuild(type,sigil));
}
for(const type of ['infantry','cavalry','winter_guard','storm_rider','thorn_lancer','bridge_warden','lance_champion'])Object.assign(UNIT_DEFS[type],{shieldType:'small',authoredGuard:true});
UNIT_DEFS.shield_bearer.authoredGuard=true;
Object.assign(UNIT_DEFS.dread_pike,{spearWeapon:true,weaponKind:'pike',weaponReach:2.1,range:2.1,interception:.9});
Object.assign(UNIT_DEFS.bridge_warden,{spearWeapon:true,weaponKind:'spear',weaponReach:1.65,range:1.65,interception:.8});
for(const type of ['cavalry','storm_rider','thorn_lancer','lance_champion'])UNIT_DEFS[type].weaponKind='lance';
UNIT_DEFS.dune_skirmisher.projectile='javelin';
UNIT_DEFS.gilded_crossbow.impact='Bolts hit for 60 damage, or 108 against cavalry. Reload for 3 seconds while stationary. Completed stages survive movement.';

for(const d of Object.values(UNIT_DEFS)){
  if(!d.crossbow)continue;
  d.impact+=' Clear lanes improve accuracy. Bolts pierce 55% of armor upgrades and push survivors back slightly.';
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ds=(a,b)=> (a.x-b.x)**2+(a.y-b.y)**2;
const MAX_UNIT_RADIUS=Math.max(...Object.values(UNIT_DEFS).map(unit=>unit.radius||0));
const REGULAR_UNIT_RADIUS=Math.max(...Object.values(UNIT_DEFS).filter(unit=>!unit.unique).map(unit=>unit.radius||0));
const isRaider=type=>type==='freefolk_spear'||type==='freefolk_slinger'||type==='freefolk_archer';
const ALLY_CLEARANCE=.57;
const ALLY_BODY_CLEARANCE=.46;
const ALLY_BODY_GAP=.10;
const meleeApproachAngles=[1.1,1.55].map(angle=>({back:Math.cos(angle),side:Math.sin(angle),cost:angle*.01}));
const cavalryApproachAngles=[.42,.66].map(angle=>({back:Math.cos(angle),side:Math.sin(angle),cost:angle*.01}));
// The same nearby files are evaluated for each possible approach. Keep the
// exact floating-point accumulation order and stop when no route can win.
function crowdCost(crowd,count,x,y,limit=Infinity){
  const length2=x*x+y*y;
  let cost=0;
  for(let i=0;i<count;i+=3){
    const ax=crowd[i],ay=crowd[i+1],clearance=crowd[i+2];
    const along=clamp((ax*x+ay*y)/length2,0,1);
    const gap2=(ax-x*along)**2+(ay-y*along)**2;
    if(gap2<clearance**2){
      cost+=clearance-Math.sqrt(gap2);
      if(cost>=limit)return cost;
    }
  }
  return cost;
}
function keepingAssignedSpacing(u,other){
  const a=u.order,b=other.order;
  if(a?.mode==='hold'&&b?.mode==='hold')return a.formation!=='spread'&&b.formation!=='spread';
  return a?.marchTogether&&b?.marchTogether&&a.groupX===b.groupX&&a.groupY===b.groupY&&
    (a.mode==='move'||a.mode==='idle')&&(b.mode==='move'||b.mode==='idle')&&
    ds(u,a)<2.25&&ds(other,b)<2.25;
}
const sameFormation=(a,b)=>a&&b&&(a.advanceId!=null&&a.advanceId===b.advanceId||a.placementId!=null&&a.placementId===b.placementId);
function tightFormationGround(g,u){
  if(u.order?.advanceStatus==='Crossing')return true;
  const feature=g.tileAt(u.x,u.y)?.feature;
  return feature==='bridge'||feature==='ford'||feature==='pass';
}
const result=(ok,message)=>({ok,message});
const packTrebuchetsMessage='Take down the trebuchets before moving them.';
const MAP_SIZES={standard:{width:112,height:96,name:'Standard'},epic:{width:160,height:128,name:'Epic'},continent:{width:224,height:176,name:'Continent'}};
export const GAME_MODES={
  conquest:{id:'conquest',label:'Castle Conquest',teams:false,objectiveGoal:0},
  bannerfall:{id:'bannerfall',label:'Bannerfall',teams:false,objectiveGoal:5},
  dominion:{id:'dominion',label:'Dominion',teams:false,objectiveGoal:0},
  'team-conquest':{id:'team-conquest',label:'Team Castle Conquest',teams:true,objectiveGoal:0},
  'team-bannerfall':{id:'team-bannerfall',label:'Team Bannerfall',teams:true,objectiveGoal:5},
  'team-dominion':{id:'team-dominion',label:'Team Dominion',teams:true,objectiveGoal:0},
  'defend-king':{id:'defend-king',label:'Defend the King',teams:false,objectiveGoal:0,kingSurvival:true,fixedArmies:4,flagWaves:true,flagRequired:12,flagReinforcements:12,flagInterval:45},
  'crown-control':{id:'crown-control',label:'Crown Control',teams:false,objectiveGoal:0,controlGoal:120,flagPriority:true},
  'blitz-flags':{id:'blitz-flags',label:'Blitz Flags',teams:false,objectiveGoal:3,flagRequired:10,flagCooldown:12,flagPriority:true}
};
const HALL_LEVELS=[null,{label:'Town Hall',hp:2500,damage:24,range:5.5,radius:.8,cost:0},{label:'Fortified Keep',hp:4500,damage:36,range:6.2,radius:1.05,cost:500},{label:'Royal Citadel',hp:7500,damage:52,range:7,radius:1.3,cost:950}];
const TOWER_LEVELS=[null,{label:'Watchtower',hp:1150,damage:25,range:4.6,radius:.38,cost:0},{label:'Guard Tower',hp:2000,damage:38,range:5.2,radius:.48,cost:250},{label:'Royal Bastion',hp:3200,damage:55,range:5.9,radius:.58,cost:450}];
const ALLIANCE_COLORS=['#69c5ff','#ff7d7b','#95df87','#e1a0ff','#ffd172','#64ded0','#ffa4c6','#c6cce0'];
function terrainNoise(x,y,seed){
  const sample=(xx,yy)=>{let n=Math.imul(xx,374761393)^Math.imul(yy,668265263)^seed;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;};
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const top=sample(ix,iy)*(1-sx)+sample(ix+1,iy)*sx,bottom=sample(ix,iy+1)*(1-sx)+sample(ix+1,iy+1)*sx;
  return top*(1-sy)+bottom*sy;
}
// Difficulty changes strategic pressure; economy, health and damage stay shared.
export const AI_DIFFICULTIES={
  relaxed:{decision:4.6,opening:12,firstAssault:65,assaultEvery:40,force:.48,minArmy:72,squad:10,danger:1.15,frontiers:50,review:12,commitment:38,threatThreshold:65,opportunityThreshold:76,fronts:1,recovery:32},
  standard:{decision:2.5,opening:7,firstAssault:38,assaultEvery:24,force:.62,minArmy:60,squad:12,danger:.7,frontiers:80,review:8,commitment:30,threatThreshold:57,opportunityThreshold:65,fronts:1,recovery:24},
  veteran:{decision:1.4,opening:4.5,firstAssault:30,assaultEvery:20,force:.7,minArmy:52,squad:14,danger:.5,frontiers:100,review:5,commitment:26,threatThreshold:49,opportunityThreshold:57,fronts:1,recovery:18},
  warlord:{decision:.9,opening:2.5,firstAssault:22,assaultEvery:15,force:.78,minArmy:48,squad:16,danger:.4,frontiers:120,review:3.5,commitment:24,threatThreshold:43,opportunityThreshold:53,fronts:2,recovery:14},
  conqueror:{decision:.75,opening:1.5,firstAssault:16,assaultEvery:11,force:.84,minArmy:42,squad:18,danger:.35,frontiers:132,review:3,commitment:20,threatThreshold:38,opportunityThreshold:48,fronts:2,recovery:11}
};

// A tap of A may compare a thousand selected troops with thousands of
// known enemies. Partition that one intelligence snapshot, never the live
// map. Small selections keep a flat scan. Tied distances still use ID.
class AttackTargets {
  constructor(foes,split=true){
    if(!split||foes.length<=16){this.foes=foes;return;}
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const e of foes){
      left=Math.min(left,e.x);right=Math.max(right,e.x);
      top=Math.min(top,e.y);bottom=Math.max(bottom,e.y);
    }
    this.left=left;this.right=right;this.top=top;this.bottom=bottom;
    const vertical=this.vertical=right-left>=bottom-top,mid=foes.length>>1;
    foes.sort(vertical?(a,b)=>a.x-b.x:(a,b)=>a.y-b.y);
    this.cut=vertical?foes[mid].x:foes[mid].y;
    this.low=new AttackTargets(foes.slice(0,mid));
    this.high=new AttackTargets(foes.slice(mid));
  }
  nearest(unit,best=null){
    let distance=best?ds(unit,best):Infinity;
    if(this.foes){
      for(const e of this.foes){
        const d=ds(unit,e);
        if(d<distance||d===distance&&best&&e.id<best.id){best=e;distance=d;}
      }
      return best;
    }
    const dx=Math.max(0,this.left-unit.x,unit.x-this.right);
    const dy=Math.max(0,this.top-unit.y,unit.y-this.bottom);
    if(dx*dx+dy*dy>distance)return best;
    const delta=(this.vertical?unit.x:unit.y)-this.cut;
    const first=delta<0?this.low:this.high,second=delta<0?this.high:this.low;
    best=first.nearest(unit,best);
    return best&&delta*delta>ds(unit,best)?best:second.nearest(unit,best);
  }
}

class SpatialHash {
  constructor(w,h){
    this.size=1.25;this.w=Math.ceil(w/this.size)+2;this.h=Math.ceil(h/this.size)+2;
    this.buckets=Array.from({length:this.w*this.h},()=>[]);this.occupied=[];
    // Each army has a bit. Empty and friendly-only cells can be skipped
    // without following the array and unit pointers. The high bits mark
    // the two specialized sweeps used during a cavalry charge.
    this.flags=new Uint32Array(this.buckets.length);
  }
  rebuild(units){
    // Large worlds are mostly empty. Reset only buckets populated on the last
    // pass, preserving insertion order for identical combat and separation.
    for(const b of this.occupied){
      // Most occupied cells hold one or two soldiers. Empty these short
      // lists in place and keep their storage for the second sweep.
      this.flags[b.cell]=0;
      while(b.length)b.pop();
      if(b.riders)while(b.riders.length)b.riders.pop();
      if(b.guards)while(b.guards.length)b.guards.pop();
    }
    this.occupied.length=0;this.hasRiders=false;
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
    for(const u of units)if(u.hp>0){
      const x=clamp(Math.floor(u.x/this.size),0,this.w-1),y=clamp(Math.floor(u.y/this.size),0,this.h-1);
      const index=y*this.w+x,bucket=this.buckets[index];
      if(!bucket.length){
        this.occupied.push(bucket);
        // Give occupied bins one layout, regardless of which class arrives first.
        if(bucket.cell===undefined){bucket.cell=index;bucket.riders=null;bucket.guards=null;}
      }
      bucket.push(u);
      const kit=UNIT_DEFS[u.type];
      let flags=1<<u.team;
      // Spear ranks check for charging cavalry each tick. Index riders in
      // the same order as the full query, checking their live orders later.
      if(u.type==='cavalry'||kit?.class==='cavalry'){
        flags|=0x10000;
        this.hasRiders=true;(bucket.riders??=[]).push(u);
      }
      // Only spears and infantry shields can intercept a rider. Retain bucket order.
      if(kit?.spearBrace||kit?.shieldType){
        flags|=0x20000;(bucket.guards??=[]).push(u);
      }
      this.flags[index]|=flags;
      if(u.radius>REGULAR_UNIT_RADIUS){
        minX=Math.min(minX,u.x);maxX=Math.max(maxX,u.x);
        minY=Math.min(minY,u.y);maxY=Math.max(maxY,u.y);
      }
    }
    // Bounds use the same positions as the hash. Include the entire outer
    // bucket so normal army spacing still visits every potential large body.
    const margin=MAX_UNIT_RADIUS*2+ALLY_BODY_GAP+this.size;
    this.largeLeft=minX-margin;this.largeRight=maxX+margin;
    this.largeTop=minY-margin;this.largeBottom=maxY+margin;
  }
  bodyRadiusNear(x,y){
    return x>=this.largeLeft&&x<=this.largeRight&&y>=this.largeTop&&y<=this.largeBottom?MAX_UNIT_RADIUS:REGULAR_UNIT_RADIUS;
  }
  // One scan for both steering and final positional relaxation. Dispatch
  // direct contacts only after filtering. Avoid allocating two capturing
  // callbacks per soldier on every fixed step.
  visitBodies(game,u,radius,spacing,pairsOnly,order=u.order,anchored=false,pulling=false,tight=false){
    this.pushX=0;this.pushY=0;
    if(u.onWall)return;
    const r=Math.max(spacing,radius+this.bodyRadiusNear(u.x,u.y)+ALLY_BODY_GAP);
    // The large-body bounds include entire edge buckets, so this query's
    // own radius already bounds every possible contact in its buckets.
    const maxContact2=r*r;
    const x0=clamp(Math.floor((u.x-r)/this.size),0,this.w-1),x1=clamp(Math.floor((u.x+r)/this.size),0,this.w-1);
    const y0=clamp(Math.floor((u.y-r)/this.size),0,this.h-1),y1=clamp(Math.floor((u.y+r)/this.size),0,this.h-1);
    const {buckets,w,flags}=this,ux=u.x,uy=u.y,uid=u.id;
    let pushX=0,pushY=0;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const idx=y*w+x;
      if(!flags[idx])continue;
      const bucket=buckets[idx];
      for(let i=0;i<bucket.length;i++){
        const o=bucket[i];
        if(pairsOnly?o.id<=uid:o===u)continue;
        // An earlier contact can move either body during relaxation.
        let dx=(pairsOnly?u.x:ux)-o.x,dy=(pairsOnly?u.y:uy)-o.y,dd=dx*dx+dy*dy;
        if(dd>=maxContact2||o.hp<=0||o.onWall)continue;
        const body=radius+o.radius,clearance=Math.max(spacing,body+ALLY_BODY_GAP);
        if(dd>=clearance*clearance)continue;
        const shared=sameFormation(order,o.order);
        const minimum=pairsOnly?body*.92:body+.055;
        if(dd>=minimum*minimum&&shared||isSailing(o))continue;
        const allied=o.team===u.team||game.allied(o.team,u.team);
        const room=!shared&&allied&&!(pairsOnly?tightFormationGround(game,u):tight)&&!tightFormationGround(game,o);
        const widen=room&&!keepingAssignedSpacing(u,o);
        if(pairsOnly){
          const min=widen?clearance:room?body+.055:minimum;
          if(dd<min*min)game.relaxContact(u,o,dx,dy,dd,min);
          continue;
        }
        const min=widen?clearance:room?Math.max(.48,minimum):minimum;
        if(dd>=min*min)continue;
        if(dd<.000001){
          const angle=Math.min(uid,o.id)*2.399963+Math.max(uid,o.id),side=uid<o.id?1:-1;
          dx=Math.cos(angle)*side*.001;dy=Math.sin(angle)*side*.001;dd=.000001;
        }
        const distance=Math.sqrt(dd);
        const force=(min-distance)/min*(widen?4.5:room?4.1:2.6)*
          (u.charging&&game.hostile(o.team,u.team)?.12:pulling?.4:anchored?.3:1);
        pushX+=dx/distance*force;pushY+=dy/distance*force;
      }
    }
    this.pushX=pushX;this.pushY=pushY;
  }
  // Targeting and melee approach loop over the actual buckets so the inner
  // distance tests need no callback. Each owns a reusable list, separate
  // from visit() callbacks which may themselves initiate other searches.
  queryBuckets(x,y,r,output,excludedTeam=-1){
    const {w,h,size,flags,buckets}=this;
    const x0=clamp(Math.floor((x-r)/size),0,w-1),x1=clamp(Math.floor((x+r)/size),0,w-1);
    const y0=clamp(Math.floor((y-r)/size),0,h-1),y1=clamp(Math.floor((y+r)/size),0,h-1);
    const mask=excludedTeam<0?0xffff:0xffff^(1<<excludedTeam);
    let count=0;
    for(let row=y0*w;row<=y1*w;row+=w){
      const end=row+x1;
      for(let i=row+x0;i<=end;i++)if(flags[i]&mask)output[count++]=buckets[i];
    }
    return count;
  }
  visit(x,y,r,fn,excludedTeam=-1,ridersOnly=false,guardsOnly=false){
    if(ridersOnly&&!this.hasRiders)return;
    const x0=clamp(Math.floor((x-r)/this.size),0,this.w-1),x1=clamp(Math.floor((x+r)/this.size),0,this.w-1);
    const y0=clamp(Math.floor((y-r)/this.size),0,this.h-1),y1=clamp(Math.floor((y+r)/this.size),0,this.h-1);
    const teams=excludedTeam<0?0xffff:0xffff^(1<<excludedTeam);
    const required=ridersOnly?0x10000:guardsOnly?0x20000:0;
    const {flags,buckets,w}=this;
    for(let yy=y0;yy<=y1;yy++){
      const end=yy*w+x1;
      for(let at=yy*w+x0;at<=end;at++){
        const mask=flags[at];
        if(!(mask&teams)||(mask&required)!==required)continue;
        const bucket=buckets[at];
        const list=ridersOnly?bucket.riders:guardsOnly?bucket.guards:bucket;
        for(let i=0;i<list.length;i++)fn(list[i]);
      }
    }
  }
}

export class Game {
  fortify(order,team=this.playerTeam??0){return Forts.fortify(this,order,team);}
  constructor(config={},runtime={}){
    this.config={house:0,enemies:3,difficulty:'standard',scale:'epic',seed:44277,mode:'conquest',landscape:'crownlands',fogOfWar:false,...config};
    if(!GAME_MODES[this.config.mode])this.config.mode='conquest';
    this.mode={...GAME_MODES[this.config.mode]};this.teamOrders=[];this.nextTeamOrder=1;this.objectives=[];this.objectiveScores=[];this.castles=[];this.victoryReason='';
    if(!Object.hasOwn(AI_DIFFICULTIES,this.config.difficulty))this.config.difficulty='standard';
    this.aiRules=AI_DIFFICULTIES[this.config.difficulty];
    this.config.enemies=clamp(Math.floor(+this.config.enemies||3),1,15);
    if(this.mode.fixedArmies)this.config.enemies=this.mode.fixedArmies-1;
    if(this.mode.teams)this.config.enemies=clamp(this.config.enemies%2?this.config.enemies:this.config.enemies+1,3,15);
    if(!MAP_SIZES[this.config.scale])this.config.scale='epic';
    const map=MAP_SIZES[this.config.scale];this.W=map.width;this.H=map.height;this.mapName=map.name;
    this.seed=(Number(this.config.seed)||44277)>>>0;this.time=0;this.paused=false;this.winner=null;this.units=[];this.buildings=[];this.projectiles=[];this.effects=[];this.events=[];this.tiles=[];this.teams=[];this.nextId=1;this.eventId=0;this.captureClock=0;this.economyClock=0;this.cleanClock=0;this.byId=new Map();this.stats={battles:0,captured:0,dead:0,chargeImpacts:0};
    this.standards=[];this.standardRemains=[];this.regimentSchemaVersion=REGIMENT_SCHEMA;
    this.aftermath=new BattleAftermath();this.controlScores=[];this.nextFlagWaveAt=this.mode.flagWaves?15:null;this.flagWave=0;this.nextFlagId=1000000;
    this.hash=new SpatialHash(this.W,this.H);this.capturePower=new Float32Array(this.W*this.H*(this.config.enemies+1));this.captureTouched=[];this.playable=0;
    const terrainSeed=this.seed;
    for(let y=0;y<this.H;y++)for(let x=0;x<this.W;x++){
      const border=x===0||y===0||x===this.W-1||y===this.H-1;
      // Smooth fields create actual forests and rocky uplands, rather than confetti.
      const forest=terrainNoise(x/8,y/8,terrainSeed)*.78+terrainNoise(x/3,y/3,terrainSeed^0x6d2b79f5)*.22;
      const upland=terrainNoise(x/12,y/12,terrainSeed^0x3c6ef372)*.8+terrainNoise(x/4,y/4,terrainSeed^0x1b873593)*.2;
      const terrain=border?'water':forest>.6?'forest':upland>.65?'hill':'grass';
      this.tiles.push({x,y,terrain,owner:-1,claim:-1,capture:0,value:terrain==='hill'?2:1,variation:this.random(),height:terrain==='hill'?.12:0});if(!border)this.playable++;
    }
    const n=this.config.enemies+1,house=clamp(+this.config.house||0,0,HOUSES.length-1);
    const requestedHouses=Array.isArray(this.config.houses)?this.config.houses.filter(id=>Number.isInteger(id)&&id>=0&&id<HOUSES.length):[];
    const houseIds=[...new Set([...requestedHouses,house,...HOUSES.map((_,i)=>i)])];
    this.humanTeams=new Set(Array.isArray(this.config.humanTeams)?this.config.humanTeams.filter(id=>Number.isInteger(id)&&id>=0&&id<n):[0]);
    this.config.humanTeams=[...this.humanTeams];
    // Twenty widely spaced reservations support sixteen factions without
    // crowding starting armies, even on the smallest battlefield.
    const xs=Array.from({length:5},(_,i)=>Math.round(8+(this.W-16)*i/4)+.5),ys=Array.from({length:4},(_,i)=>Math.round(8+(this.H-16)*i/3)+.5),candidates=[];
    for(const y of ys)for(const x of xs)candidates.push({x,y});
    for(let i=candidates.length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[candidates[i],candidates[j]]=[candidates[j],candidates[i]];}
    const homes=this.mode.kingSurvival?[{x:xs[0],y:ys[0]},{x:xs[4],y:ys[3]},{x:xs[4],y:ys[0]},{x:xs[0],y:ys[3]}]:[candidates.shift()];
    while(homes.length<n){let best=0,bestGap=-1;for(let i=0;i<candidates.length;i++){const gap=Math.min(...homes.map(p=>ds(p,candidates[i])));if(gap>bestGap){best=i;bestGap=gap;}}homes.push(candidates.splice(best,1)[0]);}
    let minCapitalDistance=Infinity;for(let i=0;i<homes.length;i++)for(let j=i+1;j<homes.length;j++)minCapitalDistance=Math.min(minCapitalDistance,Math.sqrt(ds(homes[i],homes[j])));
    // Pair nearby starting reservations so allies share a defensible front.
    if(this.mode.teams)for(let i=0;i+1<homes.length;i+=2){let nearest=i+1;for(let j=i+2;j<homes.length;j++)if(ds(homes[i],homes[j])<ds(homes[i],homes[nearest]))nearest=j;[homes[i+1],homes[nearest]]=[homes[nearest],homes[i+1]];}
    generateLands(this,homes);
    if(this.config.multiplayer&&runtime.homePermutation!==undefined){
      const order=runtime.homePermutation;
      if(!Array.isArray(order)||order.length!==n||new Set(order).size!==n||order.some(index=>!Number.isInteger(index)||index<0||index>=n)||this.mode.teams&&order.some((index,team)=>Math.floor(index/2)!==Math.floor(order[team-team%2]/2)))throw new Error('Invalid private starting-house assignment.');
      // Public terrain and scenery retain their original generation and exact
      // artwork. The trusted host separately assigns houses to those sites.
      // This secret runtime input never enters campaign config or replication.
      const sites=[...homes];for(let team=0;team<n;team++)homes[team]=sites[order[team]];
    }
    this.navigation=new LandsNavigation(this);this.combatTerrain=new CombatTerrain(this);
    this.spawnSafety={minCapitalDistance,armyRadius:6,minimumArmyGap:minCapitalDistance-12};
    for(let t=0;t<n;t++){
      const home=homes[t];
      const h=HOUSES[houseIds[t]],alliance=this.mode.teams?Math.floor(t/2):t,teamColor=ALLIANCE_COLORS[alliance%ALLIANCE_COLORS.length],team={id:t,...h,houseColor:h.color,alliance,teamColor:this.mode.teams?teamColor:h.color,teamName:this.mode.teams?`Alliance ${alliance+1}`:h.name,house:houseIds[t],gold:700,income:0,count:0,cap:280,tiles:0,alive:true,kills:0,upgrades:{weapons:0,armor:0,economy:0},home,rally:this.isHuman(t)?null:{...home},aiClock:this.aiRules.opening+t*.28,heroTimer:0,assault:0,lastThreat:0};
      if(this.mode.teams){team.color=t%2?this.tintColor(teamColor,.24):teamColor;team.dark=this.tintColor(teamColor,-.65);}
      this.teams.push(team);this.objectiveScores[alliance]=0;
      // Every opening army has a clear, equally valued mustering field.
      for(let yy=Math.floor(home.y)-7;yy<=Math.floor(home.y)+7;yy++)for(let xx=Math.floor(home.x)-7;xx<=Math.floor(home.x)+7;xx++){
        const tile=this.tileAt(xx+.5,yy+.5);if(isPassableTile(tile)&&ds({x:xx+.5,y:yy+.5},home)<6.75**2){tile.terrain='grass';tile.feature=null;tile.height=0;tile.value=1;}
      }
      for(let yy=Math.floor(home.y)-3;yy<=Math.floor(home.y)+3;yy++)for(let xx=Math.floor(home.x)-3;xx<=Math.floor(home.x)+3;xx++){const tile=this.tileAt(xx+.5,yy+.5);if(isPassableTile(tile)){tile.owner=t;tile.value=1;}}
      this.addBuilding(t,'keep',home.x,home.y);
      // Opposite corners keep both garrison yards clear of the entrance.
      // Stay inside the same three-tile perimeter and home reservation.
      this.addBuilding(t,team.sigil==='bone'?'warband_camp':'barracks',home.x+1.82,home.y-1.76);
      this.addBuilding(t,'range',home.x-1.76,home.y+1.82);
      if(team.sigil==='bone')this.addBuilding(t,'spear_camp',home.x+1.65,home.y+1.82);
    }
    // All buildings exist before any soldiers are placed, so a later house can
    // never put a new structure underneath a previously mustered army.
    for(let t=0;t<n;t++){
      const home=homes[t];
      const composition=this.teams[t].sigil==='bone'
        ? ['hero',...Array(38).fill('freefolk_spear'),...Array(16).fill('freefolk_slinger'),...Array(15).fill('freefolk_archer')]
        : ['hero',...Array(40).fill('infantry'),...Array(8).fill('cavalry'),...Array(20).fill('archer'),this.teams[t].sigil==='sun'?'sun_horse_archer':'siege'];
      const heading=Math.atan2(this.H/2-home.y,this.W/2-home.x),fx=Math.cos(heading),fy=Math.sin(heading),sideX=-fy,sideY=fx;
      const slots=[];
      // A broad, center-facing mustering field keeps troops outside the capital.
      // Every point stays inside a six-cell reservation; adjacent enemy
      // reservations have at least twelve completely empty cells between them.
      const yards=this.buildings.filter(b=>b.team===t);
      const accept=slot=>{
        if(slot.x<1.4||slot.y<1.4||slot.x>this.W-1.4||slot.y>this.H-1.4||ds(slot,home)>36||!this.isWalkable(slot.x,slot.y))return;
        if(this.buildings.some(b=>ds(b,slot)<(this.buildingRadius(b)+.46)**2))return;
        if(this.units.some(u=>ds(u,slot)<(u.team===t?.5:12)**2))return;
        // Leave the gate and the doorways readable. In the isometric
        // projection even a unit outside the building can stand in front
        // of its entrance, or disappear behind a roof.
        if(slot.forward!=null&&yards.some(b=>{
          const x=slot.x-b.x,y=slot.y-b.y,keep=b.type==='keep';
          return Math.abs(x-y)<(keep?1.3:.88)&&x+y>(keep?-3.55:-2.55)&&x+y<(keep?4.05:2.95);
        }))return;
        if(slots.some(p=>ds(p,slot)<.48**2))return;slots.push(slot);
      };
      // Offset alternate ranks by half a file. Units in the second rank
      // show between the front soldiers at the isometric camera angle.
      for(let row=0;row<16&&slots.length<composition.length;row++)for(let col=0;col<17&&slots.length<composition.length;col++){
        const file=row%2?Math.floor(col/2)+.5:Math.ceil(col/2);
        const lateral=file*.81*(col%2===0?1:-1),forward=5.56-row*.9;
        accept({x:home.x+fx*forward+sideX*lateral,y:home.y+fy*forward+sideY*lateral,lateral,forward});
      }
      // Deterministic fallback makes malformed or future placement changes safe.
      if(slots.length<composition.length)for(let yy=-11;yy<=11;yy++)for(let xx=-11;xx<=11;xx++)accept({x:home.x+xx*.5,y:home.y+yy*.5});
      if(slots.length<composition.length)throw new Error('The map could not reserve a safe opening army field.');
      // Mounts need a clear run-up. Give them four files on each flank
      // while preserving recruitment order and the seeded troop roster.
      if(composition.includes('cavalry')){
        const field=slots.slice(1,composition.length),wings=[];
        for(const side of [-1,1]){
          const outboard=field.filter(p=>p.lateral*side>0&&p.forward>0);
          outboard.sort((a,b)=>side*(b.lateral-a.lateral)||b.forward-a.forward);
          wings.push(...outboard.slice(0,4));
        }
        if(wings.length===8){
          const riders=new Set(wings),foot=field.filter(p=>!riders.has(p));
          for(let i=1;i<composition.length;i++)slots[i]=composition[i]==='cavalry'?wings.shift():foot.shift();
        }
      }
      for(let i=0;i<composition.length;i++){
        const slot=slots[i],u=this.addUnit(t,composition[i],slot.x,slot.y);this.idle([u.id]);
        if(this.mode.kingSurvival&&u.type==='hero'){u.isKing=true;u.maxHp*=1.5;u.hp=u.maxHp;this.teams[t].kingId=u.id;this.hold([u.id]);}
      }
    }
    this.fireZones=[];this.stats.housePowerUses=0;this.stats.siegeImpacts=0;
    for(const team of this.teams){team.powerReadyAt=0;team.buffs={};}
    this.controlScores=Array(this.objectiveScores.length).fill(0);
    this.navigation.invalidate();this.createObjectives();this.createCastleRuins();this.farms=placeFarms(this);this.recount();this.hash.rebuild(this.units);this.vision=new WarVision(this);this.vision.update(true);this.event(`${this.landscape.label}: ${this.mode.label}. `+(this.mode.kingSurvival?'Protect your king. Central flags bring reinforcements; the first wave arrives in 15 seconds.':'Start with 280 troop capacity. Hold castle ruins for 60 seconds; each additional castle adds 60.'),this.config.multiplayer?-1:0);
  }

  isHuman(team){return this.humanTeams?.has(team)??team===0;}
  tintColor(hex,amount){const n=parseInt(hex.slice(1),16),mix=v=>Math.round(amount>=0?v+(255-v)*amount:v*(1+amount));return '#'+[n>>16,(n>>8)&255,n&255].map(v=>mix(v).toString(16).padStart(2,'0')).join('');}
  allied(a,b){return a>=0&&b>=0&&!!this.teams[a]&&!!this.teams[b]&&this.teams[a].alliance===this.teams[b].alliance;}
  hostile(a,b){return a>=0&&b>=0&&!!this.teams[a]&&!!this.teams[b]&&!this.allied(a,b);}
  isVisibleTo(team,point){return !this.config.fogOfWar||this.allied(team,point?.team)||!!point&&!!this.vision?.isVisible(team,point.x,point.y);}
  knownUnits(team){return this.config.fogOfWar&&this.vision?this.vision.knownUnits(team):this.units.filter(u=>u.hp>0);}
  knownBuildings(team){return this.config.fogOfWar&&this.vision?this.vision.knownBuildings(team):this.buildings.filter(b=>b.hp>0);}
  knownCastleSites(team){return this.config.fogOfWar&&this.vision?this.vision.knownCastleSites(team):this.castles;}
  knownObjectives(team){return this.config.fogOfWar&&this.vision?this.vision.knownObjectives(team):this.objectives;}
  buildingRadius(b){return b?.radius||BUILD_DEFS[b?.type]?.radius||.5;}
  castleDetails(id,team=this.playerTeam??0){return Forts.castleDetails(this,id,team);}
  upgradeFarm(id,kind,team=this.playerTeam??0){return improveFarm(this,id,kind,team);}
  townHallDetails(team=0){
    const hall=this.buildings.find(b=>b.team===team&&b.type==='keep'&&b.hp>0),level=hall?.level||1,d=HALL_LEVELS[level],next=HALL_LEVELS[level+1];
    return {level,max:3,label:d.label,hp:hall?.hp||0,maxHp:hall?.maxHp||d.hp,damage:Forts.defensiveDamage(hall,d.damage),range:Forts.defensiveRange(hall,d.range),radius:d.radius,cost:next?.cost||0,nextLevel:next?level+1:null,nextHp:Forts.defensiveHP(hall,next?.hp||d.hp),maxed:!next,alive:!!hall&&this.teams[team]?.alive};
  }
  upgradeTownHall(team=0){
    const s=this.teams[team],d=this.townHallDetails(team);if(!d.alive)return result(false,'Your town hall has fallen.');if(d.maxed)return result(false,'Your Royal Citadel is already level 3.');if(s.gold<d.cost)return result(false,`You need ${d.cost} gold.`);
    const hall=this.buildings.find(b=>b.team===team&&b.type==='keep'&&b.hp>0),next=HALL_LEVELS[d.nextLevel],fraction=hall.hp/hall.maxHp;s.gold-=d.cost;hall.level=d.nextLevel;hall.maxHp=Forts.defensiveHP(hall,next.hp);hall.hp=hall.maxHp*fraction;hall.radius=next.radius;
    this.recountCastles();
    this.event(`${s.name} upgraded to a level ${hall.level} ${next.label}.`,team);return result(true,`${next.label} complete: level ${hall.level}, ${hall.maxHp.toLocaleString()} maximum health.`);
  }
  towerDetails(id,team=0){
    const entity=this.byId.get(id),tower=entity?.type==='tower'?entity:null,level=clamp(tower?.level||1,1,3),d=TOWER_LEVELS[level],next=TOWER_LEVELS[level+1];
    return {id:tower?.id??id,level,max:3,label:d.label,hp:tower?.hp||0,maxHp:tower?.maxHp||d.hp,radius:d.radius,damage:Forts.defensiveDamage(tower,d.damage),range:Forts.defensiveRange(tower,d.range),cost:next?.cost||0,nextLevel:next?level+1:null,nextHp:Forts.defensiveHP(tower,next?.hp||d.hp),maxed:!next,alive:!!tower&&tower.team===team&&tower.hp>0&&!!this.teams[team]?.alive};
  }
  upgradeTower(id,team=0){
    const details=this.towerDetails(id,team),s=this.teams[team];if(!details.alive)return result(false,'Select one of your living watchtowers.');if(details.maxed)return result(false,'This Royal Bastion is already level 3.');if(s.gold<details.cost)return result(false,`You need ${details.cost} gold.`);
    const tower=this.byId.get(id),next=TOWER_LEVELS[details.nextLevel],fraction=clamp(tower.hp/tower.maxHp,0,1);s.gold-=details.cost;tower.level=details.nextLevel;tower.maxHp=Forts.defensiveHP(tower,next.hp);tower.hp=tower.maxHp*fraction;tower.radius=next.radius;
    this.event(`${s.name} upgraded a tower to a level ${tower.level} ${next.label}.`,team);return result(true,`${next.label} complete: level ${tower.level}, ${tower.maxHp.toLocaleString()} maximum health.`);
  }
  callTeamOrder(kind,x,y,team=0){
    const s=this.teams[team],tile=this.tileAt(x,y);if(!s?.alive||!this.mode.teams)return result(false,'Coordinated orders require a living house in a team campaign.');if(!['assault','defend'].includes(kind)||!Number.isFinite(x)||!Number.isFinite(y)||!isPassableTile(tile))return result(false,'Choose open ground, a bridge or a mountain pass for your allies.');
    if(!this.teams.some(t=>t.id!==team&&t.alive&&this.allied(team,t.id)))return result(false,'No allied houses remain to answer your call.');
    const existing=this.teamOrders.find(o=>o.alliance===s.alliance&&o.expiresAt>this.time&&o.kind===kind);
    // Bot calls cannot move the player's live coordination marker.
    if(existing&&this.isHuman(existing.issuer)&&!this.isHuman(team))return result(false,'Your alliance is following its commander’s order.');
    this.teamOrders=this.teamOrders.filter(o=>!(o.alliance===s.alliance&&o.kind===kind));
    const order={id:this.nextTeamOrder++,alliance:s.alliance,kind,x,y,issuer:team,createdAt:this.time,launchAt:this.time+(kind==='assault'?8:0),expiresAt:this.time+(kind==='assault'?100:45)};
    this.teamOrders.push(order);for(const ally of this.teams)if(!this.isHuman(ally.id)&&ally.alive&&this.allied(team,ally.id))ally.aiClock=0;
    this.event(`${s.teamName}: ${kind==='assault'?'joint assault gathers for 8 seconds':'allied defense requested'}.`,team);return result(true,kind==='assault'?'Allied bots are gathering. Joint assault launches in 8 seconds.':'Allied bots are responding to defend this position.');
  }
  createObjectives(){
    if(this.mode.flagWaves)return;
    const count=this.objectiveScores.length,spots=this.mode.controlGoal?[[.5,.5]]:[[.5,.5],[.34,.34],[.66,.66]];
    for(let i=0;i<spots.length;i++){
      const anchor={x:Math.floor(this.W*spots[i][0])+.5,y:Math.floor(this.H*spots[i][1])+.5};let p=null,best=Infinity;
      // Validate the final location: snapping away from water must never move a flag into a starting army.
      for(const tile of this.tiles){
        if(!isPassableTile(tile))continue;const candidate={x:tile.x+.5,y:tile.y+.5},score=ds(candidate,anchor);
        if(score>=best||this.teams.some(s=>ds(s.home,candidate)<121)||this.objectives.some(o=>ds(o,candidate)<100))continue;
        let room=0;for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)if(x*x+y*y<=9&&this.isWalkable(candidate.x+x,candidate.y+y))room++;
        if(room<21)continue;p=candidate;best=score;
      }
      p=p||this.navigation.nearestPassable(anchor);
      const site=flagSite(this.config.seed,i);
      this.objectives.push({id:i,...site,name:this.mode.controlGoal?'Crown Standard':site.label,...p,radius:this.mode.controlGoal?5:4,required:this.mode.controlGoal||this.mode.flagRequired||30,progress:Array(count).fill(0),controller:null,contested:false,cooldownUntil:0,captures:0});
    }
  }
  kingFor(team){const king=this.byId.get(this.teams[team]?.kingId);return king?.hp>0&&king.isKing?king:null;}
  spawnRoyalFlags(){
    this.objectives=[];this.flagWave++;const radius=Math.min(this.W,this.H)*.1;
    for(let i=0;i<3;i++){
      const angle=i*Math.PI*2/3+this.flagWave*Math.PI/6,anchor={x:this.W/2+Math.cos(angle)*radius,y:this.H/2+Math.sin(angle)*radius};let point=null,best=Infinity;
      for(const tile of this.tiles){if(!isPassableTile(tile))continue;const p={x:tile.x+.5,y:tile.y+.5},score=ds(p,anchor);if(score>=best||Math.abs(p.x-this.W/2)>this.W*.22||Math.abs(p.y-this.H/2)>this.H*.22||this.teams.some(s=>ds(s.home,p)<14**2)||this.farms.some(f=>ds(f,p)<49)||this.objectives.some(o=>ds(o,p)<8**2)||this.buildings.some(b=>b.hp>0&&ds(b,p)<5**2))continue;
        let room=0;for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++)if(x*x+y*y<=9&&this.isWalkable(p.x+x,p.y+y))room++;if(room<21)continue;point=p;best=score;
      }
      if(!point)continue;
      this.objectives.push({id:this.nextFlagId++,...flagSite(this.config.seed,i,true),name:`Crown Reinforcement ${i+1}`,...point,radius:4,required:this.mode.flagRequired,progress:Array(this.objectiveScores.length).fill(0),controller:null,contested:false,cooldownUntil:0,captures:0,expiresAt:this.time+this.mode.flagInterval,wave:this.flagWave});
    }
    this.nextFlagWaveAt=this.time+this.mode.flagInterval;this.event(`Central flag wave ${this.flagWave}: capture a standard for ${this.mode.flagReinforcements} reinforcements at your king.`,this.config.multiplayer?-1:0);
  }
  updateObjectives(dt){
    if(this.mode.flagWaves){if(this.time>=this.nextFlagWaveAt)this.spawnRoyalFlags();this.objectives=this.objectives.filter(flag=>flag.expiresAt>this.time&&!flag.consumed);}
    for(const team of this.teams)team.flagIncome=0;
    for(const flag of this.objectives){
      const dominant=updateFlag(this,flag,dt);
      if(this.time<flag.cooldownUntil){flag.controller=null;continue;}
      flag.controller=dominant<0?null:dominant;
      if(dominant<0)continue;
      if(this.mode.controlGoal){this.controlScores[dominant]=Math.min(this.mode.controlGoal,this.controlScores[dominant]+dt);flag.progress[dominant]=this.controlScores[dominant];if(this.controlScores[dominant]>=this.mode.controlGoal-1e-7){this.winner=this.teams.find(s=>s.alive&&s.alliance===dominant).id;this.victoryReason=`Held the Crown Standard for ${this.mode.controlGoal} seconds`;this.event(`${this.teams[this.winner].name} controls the crown.`,this.winner);return;}continue;}
      flag.progress[dominant]=Math.min(flag.required,flag.progress[dominant]+dt);
      if(flag.progress[dominant]>=flag.required-1e-7){this.awardObjective(flag,dominant);if(this.winner!==null)return;}
    }
    if(this.mode.flagWaves)this.objectives=this.objectives.filter(flag=>!flag.consumed);
  }
  awardObjective(flag,alliance){
    const members=this.teams.filter(s=>s.alive&&s.alliance===alliance);if(!members.length)return;
    if(this.mode.kingSurvival){
      const team=members[0],king=this.kingFor(team.id);if(!king||flag.consumed)return;flag.consumed=true;this.objectiveScores[alliance]++;
      const types=team.sigil==='bone'?['freefolk_spear','freefolk_spear','freefolk_archer','freefolk_slinger']:['infantry','infantry','archer','cavalry'];
      for(let i=0;i<this.mode.flagReinforcements;i++){const angle=i*2.399963,goal=this.navigation.nearestPassable(this.bound({x:king.x+Math.cos(angle)*(1+i%3*.35),y:king.y+Math.sin(angle)*(1+i%3*.35)}));if(!goal)continue;const u=this.addUnit(team.id,types[i%types.length],goal.x,goal.y);u.royalReinforcement=true;this.idle([u.id]);}
      this.event(`${team.name} secured ${flag.name}: ${this.mode.flagReinforcements} reinforcements join its king!`,team.id);return;
    }
    this.objectiveScores[alliance]++;flag.captures++;flag.progress[alliance]=0;flag.cooldownUntil=this.time+(this.mode.flagCooldown||20);flag.controller=null;
    for(let i=0;i<8;i++){const s=members[i%members.length],hall=this.buildings.find(b=>b.team===s.id&&b.type==='keep'&&b.hp>0);if(!hall)continue;const a=i*2.399963,u=this.addUnit(s.id,this.houseContent(s.id).unit,hall.x+Math.cos(a)*(this.buildingRadius(hall)+.65),hall.y+Math.sin(a)*(this.buildingRadius(hall)+.65));u.elite=true;u.maxHp*=1.5;u.hp=u.maxHp;this.idle([u.id]);}
    this.event(`${members[0].teamName} secured ${flag.name}: 8 Royal Guard reinforcements!`,members[0].id);
    if(this.mode.objectiveGoal&&this.objectiveScores[alliance]>=this.mode.objectiveGoal){this.winner=members.find(s=>s.id===0)?.id??members[0].id;this.victoryReason=`Secured ${this.mode.objectiveGoal} standards`;}
  }
  createCastleSite(point,team=-1,buildingId=null){
    const site={id:this.nextId++,name:team>=0?this.teams[team].castleName:`Ruined Castle ${this.castles.filter(c=>c.ruined).length+1}`,x:point.x,y:point.y,radius:4,required:60,progress:Array(this.objectiveScores.length).fill(0),controller:null,contested:false,team,buildingId,ruined:team<0,captures:0};
    this.castles.push(site);return site;
  }
  createCastleRuins(){
    for(const site of this.castles)site.progress=Array(this.objectiveScores.length).fill(0);
    if(this.mode.kingSurvival)return;
    const count={standard:3,epic:5,continent:6}[this.config.scale]||3;
    const candidates=[],center={x:this.W/2,y:this.H/2};
    for(const tile of this.tiles){
      if(!isPassableTile(tile)||tile.x<8||tile.y<8||tile.x>this.W-9||tile.y>this.H-9)continue;
      const p={x:tile.x+.5,y:tile.y+.5};
      let homeGap=Infinity;for(const team of this.teams)homeGap=Math.min(homeGap,ds(team.home,p));
      if(homeGap<14**2||this.objectives.some(o=>ds(o,p)<9**2)||this.buildings.some(b=>ds(b,p)<6**2))continue;
      let room=0;for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)if(this.isWalkable(p.x+x,p.y+y))room++;
      if(room<21||!this.navigation.isClearPoint(p.x,p.y,BUILD_DEFS.keep.radius))continue;
      let castleGap=Infinity;for(const site of this.castles)if(site.ruined)castleGap=Math.min(castleGap,ds(site,p));
      candidates.push({...p,homeGap,castleGap,centerCost:ds(p,center)*.08,variation:tile.variation*.01});
    }
    for(let i=0;i<count;i++){
      let best=null,bestScore=-Infinity;
      for(const p of candidates){
        if(p.castleGap<18**2)continue;
        const score=Math.min(p.homeGap,p.castleGap*.8)-p.centerCost+p.variation;
        if(score>bestScore){best=p;bestScore=score;}
      }
      if(!best)break;
      this.createCastleSite(best);
      for(const p of candidates)p.castleGap=Math.min(p.castleGap,ds(best,p));
    }
  }
  updateCastles(dt){
    for(const site of this.castles){
      if(!site.ruined)continue;
      const counts=Array(this.objectiveScores.length).fill(0),houses=Array(this.teams.length).fill(0);let total=0;
      this.hash.visit(site.x,site.y,site.radius,u=>{if(u.hp>0&&this.teams[u.team].alive&&ds(u,site)<=site.radius**2){counts[this.teams[u.team].alliance]++;houses[u.team]++;total++;}});
      const dominant=total?counts.findIndex(n=>n>0&&n/total>=.9):-1;site.controller=dominant<0?null:dominant;site.contested=total>0&&dominant<0;
      if(dominant<0)continue;
      site.progress[dominant]=Math.min(site.required,(site.progress[dominant]||0)+dt);
      if(site.progress[dominant]>=site.required-1e-7){
        const owner=this.teams.filter(s=>s.alive&&s.alliance===dominant&&houses[s.id]>0).sort((a,b)=>houses[b.id]-houses[a.id]||a.id-b.id)[0];
        if(owner)this.captureCastle(site,owner.id);
      }
    }
  }
  captureCastle(site,team){
    if(!site?.ruined||!this.teams[team]?.alive)return false;
    const keep=this.addBuilding(team,'keep',site.x,site.y);keep.restoredCastle=true;
    site.captures++;site.progress.fill(0);site.controller=null;site.contested=false;
    for(const tile of this.tiles){if(!isPassableTile(tile)||ds({x:tile.x+.5,y:tile.y+.5},site)>8**2||this.allied(tile.owner,team)&&tile.owner!==team)continue;tile.owner=team;tile.claim=-1;tile.capture=0;}
    this.recount();
    const owner=this.teams[team];
    let recruits=0;
    // Only hostile changes of control pay. The timer belongs to the site,
    // which survives the loss of the keep, so quick recaptures cannot farm it.
    if(site.previousRuler!=null&&this.hostile(team,site.previousRuler)&&this.time>=(site.recruitsAt||0)){
      recruits=Math.min(CASTLE_RECRUITS,owner.manpowerCap-owner.manpower);
      owner.manpower+=recruits;
      site.recruitsAt=this.time+CASTLE_RECRUIT_COOLDOWN;
      refreshManpowerRate(owner);
    }
    this.event(owner.name+' restored '+site.name+' and claimed its lands.'+(recruits?' +'+Number(recruits.toFixed(1))+' Manpower.':''),team,site);
    this.effects.push({x:site.x,y:site.y,type:'capture',life:1.6,maxLife:1.6,team});return true;
  }
  ruinCastle(keep){
    const site=this.castles.find(c=>c.id===keep.castleId)||this.createCastleSite(keep,keep.team,keep.id);
    site.previousRuler=keep.team;
    site.team=-1;site.buildingId=null;site.ruined=true;site.progress.fill(0);site.controller=null;site.contested=false;
    const s=this.teams[keep.team],remaining=this.buildings.filter(b=>b.team===keep.team&&b.type==='keep'&&b.hp>0);
    if(remaining.length){
      if(ds(s.home,keep)<1){const home=[...remaining].sort((a,b)=>b.hp-a.hp||a.id-b.id)[0];s.home={x:home.x,y:home.y};if(s.rally&&ds(s.rally,keep)<4)s.rally={...s.home};}
      this.recount();this.event(`${s.name} still holds ${remaining.length} castle${remaining.length===1?'':'s'}. ${site.name} is now a recapturable ruin.`,s.id);
    }else if(this.mode.kingSurvival&&this.kingFor(keep.team)){this.recount();this.event(`${s.name}'s castle fell, but its king still commands the army.`,s.id);}
    else this.eliminate(keep.team,'castle',keep);
  }
  eliminate(team,reason='castle',location=null){
    const s=this.teams[team];if(!s?.alive)return;s.alive=false;s.count=0;s.tiles=0;s.value=0;s.banners=0;s.keeps=0;s.cityIncome=0;s.citySupply=0;s.income=0;s.heroTimer=0;s.rally=null;
    s.manpower=s.manpowerCap=s.manpowerRate=s.castleUpgrades=0;
    delete s.dragonId;
    if(this.dragonBurns)for(const [id,burn] of this.dragonBurns)if(burn.team===team||this.byId.get(id)?.team===team){
      const foe=this.byId.get(id);if(foe&&burn.flight)foe.dragonPanicUntil=0;
      this.dragonBurns.delete(id);
    }
    BattleStandards.eliminateStandards(this,team);
    for(const b of this.buildings)if(b.type==='keep'&&b.team===team)Forts.destroyFort(this,b);
    for(const u of this.units)if(u.team===team){u.hp=0;u.target=null;u.order=null;}
    for(const b of this.buildings)if(b.team===team)b.hp=0;
    // Keep persistent map sites consistent even when a scenario eliminates a
    // faction directly, rather than damaging each of its keeps first.
    for(const site of this.castles)if(site.team===team){site.previousRuler=team;site.team=-1;site.buildingId=null;site.ruined=true;site.progress.fill(0);site.controller=null;site.contested=false;}
    for(const tile of this.tiles){if(tile.owner===team)tile.owner=-1;if(tile.claim===team){tile.claim=-1;tile.capture=0;}}
    this.recountCastles();
    this.projectiles=this.projectiles.filter(p=>p.team!==team);this.fireZones=this.fireZones.filter(z=>z.team!==team);this.event(reason==='king'?`${s.name}'s king has fallen. Its army is eliminated.`:`${s.name}'s last castle has fallen. Its faction is wiped out.`,team,location);
    this.checkVictory();
  }

  houseContent(team=0){return HOUSE_CONTENT[this.teams[team]?.sigil]||null;}
  heroFor(team=0){return BattleStandards.heroFor(this,team);}
  standardFor(team=0){return BattleStandards.standardFor(this,team);}
  validateStandardPlacement(id,x,y){return BattleStandards.validatePlacement(this,id,x,y);}
  plantStandard(id,x,y){return BattleStandards.plantStandard(this,id,x,y);}
  retrieveStandard(id){return BattleStandards.retrieveStandard(this,id);}
  refitStandard(id){return BattleStandards.refitStandard(this,id);}
  reforgeStandard(id){return BattleStandards.reforgeStandard(this,id);}
  cancelStandard(id){return BattleStandards.cancelStandard(this,id);}
  standardStatus(id){return BattleStandards.standardStatus(this,id);}
  updateStandards(dt){return BattleStandards.updateStandards(this,dt);}
  exportStandards(){return BattleStandards.exportStandards(this);}
  importStandards(snapshot){return BattleStandards.importStandards(this,snapshot);}
  unitDefinition(value){const type=typeof value==='string'?value:value?.type,base=UNIT_DEFS[type];if(type!=='hero'||typeof value==='string')return base;const profile=heroProfile(this.teams[value.team]);return {...base,label:profile.name,speed:profile.speed,...(value.heroMode==='signature'?profile.signature:profile.sidearm)};}
  unitClass(value){const type=typeof value==='string'?value:value?.type;return UNIT_DEFS[type]?.class||type;}
  isRanged(value){return this.unitClass(value)==='archer'||!!this.unitDefinition(value)?.ranged;}
  nearCommander(point,team,radius){let nearby=false;this.hash.visit(point.x,point.y,radius,u=>{if(u.team===team&&this.unitClass(u)==='hero'&&u.hp>0&&ds(u,point)<radius*radius)nearby=true;});return nearby;}
  nearBuilding(point,team,radius,predicate){return this.buildings.some(b=>b.team===team&&b.hp>0&&ds(b,point)<radius*radius&&predicate(b));}
  movementMultiplier(u){return this.houseMovementMultiplier(u)*heroMovementMultiplier(this,u)*Companies.movement(u)*(u.type==='river_ranger'?riverSpeed(this,u):1);}
  houseMovementMultiplier(u){
    const s=this.teams[u.team],tile=this.tileAt(u.x,u.y),kind=this.unitClass(u),mode=u.order?.mode;
    switch(s.sigil){
      case 'wolf':return kind==='infantry'&&tile?.owner===u.team?1.12:1;
      case 'lion':return mode==='move'?1.12:1;
      case 'dragon':return 1;
      case 'stag':return kind==='cavalry'&&tile?.terrain!=='forest'?1.12:1;
      case 'rose':return tile?.owner===u.team?1.1:1;
      case 'sun':return tile?.terrain==='grass'?1.15:1;
      case 'kraken':return tile&&tile.owner>=0&&this.hostile(tile.owner,u.team)?1.15:1;
      case 'falcon':return tile?.terrain==='hill'?1.18:1;
      case 'flayed':return mode==='attack'&&u.hp>u.maxHp*.5?1.1:1;
      case 'bridge':return this.nearBuilding(u,u.team,4,b=>!!BUILD_DEFS[b.type].unit)?1.12:1;
      case 'bear':return 1;
      case 'fish':return this.nearBuilding(u,u.team,4,b=>b.type==='keep'||b.type==='tower')?1.12:1;
      case 'frog':return tile?.terrain==='forest'?1.2*(UNIT_DEFS[u.type].forestBonus||1):1;
      case 'beacon':return kind==='siege'?1.14:1;
      case 'huntsman':return ['infantry','archer'].includes(kind)&&u.order?.formation==='line'?1.12:1;
      case 'bone':{
        const terrain=tile?.terrain==='forest'||tile?.terrain==='hill'?1.15:1;
        return mode==='move'&&isRaider(u.type)?terrain*1.12:terrain;
      }
      default:return 1;
    }
  }
  trainingRate(b){
    if(b.type==='dragonspire')return 1;
    const s=this.teams[b.team];let rate=(s.sigil==='rose'?1+Math.min(.2,s.banners*.02):s.sigil==='lion'?.9:1)*(BUILD_DEFS[b.type]?.trainingFactor||1)*heroTrainingMultiplier(this,b,BUILD_DEFS);
    rate*=trainingFactor(s)*(1+.1*((b.cityLevel||b.districtLevel||1)-1))*(b.hallBonus?1.2:1);
    if(b.type==='workshop')rate*=s.sigil==='beacon'?1.25:s.sigil==='rose'?.75:s.sigil==='frog'?.8:1;
    if(b.type==='range'&&s.sigil==='huntsman')rate*=.85;
    if(this.unitClass(BUILD_DEFS[b.type]?.unit)==='cavalry'&&hasFlagPerk(this,b.team,'stables'))rate*=1.2;
    if(b.type!==this.houseContent(b.team)?.building)return rate;
    if(s.sigil==='wolf'&&this.nearBuilding(b,b.team,6,p=>p.type==='keep'))rate*=1.15;
    if(s.sigil==='dragon'&&s.upgrades.weapons>=1)rate*=1.15;
    if(s.sigil==='falcon'&&this.buildings.filter(p=>p.team===b.team&&p.hp>0&&p.type==='tower').length>=2)rate*=1.15;
    if(s.sigil==='fish'&&this.nearBuilding(b,b.team,4,p=>p.type==='keep'||p.type==='tower'))rate*=1.15;
    if(s.sigil==='frog'&&this.tileAt(b.x,b.y)?.terrain==='forest')rate*=1.2;
    if(s.sigil==='huntsman'&&s.upgrades.weapons>=1&&s.upgrades.armor>=1)rate*=1.15;
    return rate;
  }

  random(){this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;return this.seed/4294967296;}
  tileAt(x,y){const xx=Math.floor(x),yy=Math.floor(y);return xx<0||yy<0||xx>=this.W||yy>=this.H?null:this.tiles[yy*this.W+xx];}
  isWalkable(x,y){return Number.isFinite(x)&&Number.isFinite(y)&&isPassableTile(this.tileAt(x,y));}
  buildingGround(type,x,y){if(farmFootprint(this,x,y))return false;const radius=(BUILD_DEFS[type]?.radius||.5)+.12;for(const [dx,dy]of [[0,0],[-radius,0],[radius,0],[0,-radius],[0,radius],[-radius,-radius],[radius,radius],[-radius,radius],[radius,-radius]]){const tile=this.tileAt(x+dx,y+dy);if(!isPassableTile(tile)||['bridge','ford','pass','road'].includes(tile.feature))return false;}return true;}
  bound(p){p.x=clamp(p.x,1.22,this.W-1.22);p.y=clamp(p.y,1.22,this.H-1.22);return p;}
  event(text,team=-1,location=null){
    const event={id:++this.eventId,text,team,time:this.time};
    if(location){event.x=location.x;event.y=location.y;}
    this.events.push(event);if(this.events.length>35)this.events.shift();}
  addUnit(team,type,x,y){
    if(type==='hero'){const existing=this.heroFor(team);if(existing)return existing;}
    if(type==='dragon'){
      const s=this.teams[team],existing=this.byId.get(s.dragonId);
      if(existing?.hp>0)return existing;
      if(!s.alive||s.sigil!=='dragon'||s.count+UNIT_DEFS.dragon.supply>s.cap)return null;
    }
    const d=UNIT_DEFS[type],s=this.teams[team],armor=this.upgradeMultiplier('armor',s.upgrades.armor),angle=Math.atan2(this.H/2-y,this.W/2-x);
    // Keep a consistent layout across a whole formation. Otherwise hits,
    // orders, fatigue and first movement each add properties in a different
    // order and make the hottest collision loops polymorphic mid-battle.
    // Unset values remain absent from JSON and retain the original defaults.
    const u={id:this.nextId++,team,type,x,y,radius:d.radius,hp:d.hp*armor,maxHp:d.hp*armor,vx:0,vy:0,facingX:Math.cos(angle),facingY:Math.sin(angle),backpedaling:false,attackAnim:0,phase:this.random()*6.28,cooldown:this.random()*d.rate,seek:this.random()*.2,target:null,order:null,charge:0,momentum:0,charging:false,chargeSpeed:0,chargeDir:{x:1,y:0},chargeRunup:0,chargeTravel:0,chargeCooldown:0,chargeElapsed:0,chargeHits:this.unitClass(type)==='cavalry'?new Map():null,knockT:0,knockVX:0,knockVY:0,alive:true,spawn:this.time,hit:0,shieldType:d.shieldType,shieldGuard:'lowered',shieldGuardTime:0,spearState:d.spearBrace?'moving':undefined,
      aggroAnchor:undefined,lastCombat:undefined,hitVisual:undefined,stamina:undefined,experience:undefined,grade:undefined,
      attackVisual:undefined,riskyShots:undefined,sweepWait:undefined,readinessX:undefined,readinessY:undefined,
      motionBraking:undefined,motionVX:undefined,motionVY:undefined,motionSpeed:undefined,
      tacticalFlank:undefined,tacticalApproachAt:undefined,tacticalApproachTarget:undefined,braceDir:undefined,braceTime:undefined,
      championRegroup:undefined,championCyclePending:undefined,shieldBraceUntil:undefined,crossbowAim:undefined,
      previousRenderX:undefined,previousRenderY:undefined,previousRenderPhase:undefined,knockDuration:undefined,
      companyId:undefined,pennant:undefined,spirit:undefined,integrity:undefined,previousBannerOrder:undefined,
      shieldLowerUntil:undefined,championChargeHit:undefined,chargeEnd:undefined,spearContacts:undefined,
      // The first crossbow volley and house powers otherwise fragment the
      // common layout again as soon as several different houses make contact.
      reload:undefined,reloading:undefined,crossbowState:undefined,reloadX:undefined,reloadY:undefined,
      boltRecoil:undefined,boltRecoilUntil:undefined,stationaryTime:undefined,onWall:undefined,
      heroProfile:undefined,standardId:undefined,heroMode:undefined,standardAction:undefined,standardVisual:undefined,
      nextStandardAI:undefined,standardBlocked:undefined,standardResumeOrder:undefined,standardRetreatAt:undefined,
      harvestUntil:undefined,resolveUntil:undefined,pathsUntil:undefined,venomUntil:undefined,bearUntil:undefined,
      auraAt:undefined,houseAura:undefined,stormUntil:undefined,poisonUntil:undefined,poisonTeam:undefined,
      disciplineUntil:undefined,rushUntil:undefined,shockUntil:undefined,snaredUntil:undefined,
      spearThreatAt:undefined,spearResumeOrder:undefined,spawnOriginId:undefined,weaponSwings:undefined
    };
    this.bound(u);if(!this.isWalkable(u.x,u.y))Object.assign(u,this.navigation.nearestPassable(u));this.units.push(u);this.byId.set(u.id,u);s.count+=d.supply||1;if(d.setupSeconds){
      if(this.isHuman(team))u.trebuchetState='packed';
      else{u.setupProgress=0;u.setupX=u.x;u.setupY=u.y;}
    }if(type==='hero')BattleStandards.attachHero(this,u);
    if(!['dragon','hero','siege'].includes(this.unitClass(u))&&hasFlagPerk(this,team,'forge'))u.forgedArmor=true;
    if(type==='dragon'){
      s.dragonId=u.id;
      for(const b of this.buildings)if(b.team===team&&b.type==='dragonspire')b.spawnTimer=0;
    }
    return u;
  }
  addBuilding(team,type,x,y){const d=BUILD_DEFS[type],rally=this.teams[team]?.rally,b={id:this.nextId++,team,type,x,y,hp:d.hp,maxHp:d.hp,level:type==='keep'||type==='tower'?1:undefined,radius:d.radius,spawnTimer:0,cooldown:this.random(),hit:0,progress:1,rally:rally?{...rally}:null};this.bound(b);this.buildings.push(b);this.byId.set(b.id,b);if(type==='keep'){const site=this.castles.find(c=>c.ruined&&ds(c,b)<.01)||this.createCastleSite(b,team,b.id);Object.assign(site,{team,buildingId:b.id,ruined:false});b.castleId=site.id;b.stage=1;b.cityLevel=1;b.defenseLevel=1;b.breaches=[];b.appearance={stage:1,city:1,defense:1,at:this.time};}
    else if(type==='tower'||d.unit)Forts.localBenefits(b,this.buildings.filter(p=>p.type==='keep'&&p.hp>0),d.hp);
    if(d.unit&&this.farms)refreshRecruitment(this);
    return b;
  }
  group(team){return this.units.filter(u=>u.team===team&&u.hp>0);}
  beginTrebuchetTransition(u,deploy){
    this.interruptAction(u);
    u.target=null;u.aggroAnchor=null;u.seek=0;
    u.trebuchetState=deploy?'settingUp':'takingDown';
    u.trebuchetRemaining=TREBUCHET_TIMES[deploy?'setup':'takedown'];
    u.order={x:u.x,y:u.y,mode:'hold',formation:'spread'};
    u.vx=u.vy=u.knockT=u.knockVX=u.knockVY=0;
  }
  setTrebuchetDeployment(ids,deploy,queue=false){
    if(typeof deploy!=='boolean'||typeof queue!=='boolean')return result(false,'Choose Set up or Take down.');
    let count=0,queued=0;
    for(const id of new Set(ids||[])){
      const u=this.byId.get(id);
      if(u?.type!=='trebuchet'||u.hp<=0||!this.teams[u.team]?.alive)continue;
      if(deploy){
        if(u.trebuchetState!=='packed'||u.order?.setupOnArrival)continue;
        if(queue&&u.order?.mode==='move'&&Math.hypot(u.x-u.order.x,u.y-u.order.y)>.16){
          u.order.setupOnArrival=true;
          queued++;
        }else this.beginTrebuchetTransition(u,true);
      }else if(u.order?.setupOnArrival){
        delete u.order.setupOnArrival;
      }else if(['settingUp','deployed'].includes(u.trebuchetState)){
        this.beginTrebuchetTransition(u,false);
      }else continue;
      count++;
    }
    if(!count)return result(false,'No selected trebuchet can take that order.');
    return {...result(true,queued?'Set up queued at destination.':deploy?'Setting up trebuchets.':'Deployment withdrawn.'),count};
  }
  idle(ids){
    for(const id of ids){const u=this.byId.get(id);if(!u||u.hp<=0||!UNIT_DEFS[u.type])continue;
      if(trebuchetOrderLocked(u))continue;
      if(this.unitClass(u)==='cavalry')this.stopCharge(u);
      this.interruptAction(u);u.order={x:u.x,y:u.y,mode:'idle',formation:u.order?.formation||'line'};u.target=null;u.seek=0;u.aggroAnchor=null;u.braceDir=null;u.braceTime=0;u.championRegroup=null;u.championCyclePending=false;
    }
  }
  autonomousAggro(u){return !u.standardAction&&!this.hasFacingOrder(u)&&(['idle','patrol'].includes(u.order?.mode||'idle')||u.order?.mode==='expand'&&u.order.defending);}
  aggroRange(u){return Math.max(8,this.unitRange(u)+1.5);}
  canAggro(u,target,anchor=u.aggroAnchor||u.order||u){
    const leash=this.aggroRange(u)+2;
    if(target.hp<=0||!this.hostile(u.team,target.team)||!this.teams[target.team]?.alive||!this.isVisibleTo(u.team,target)||ds(anchor,target)>leash*leash)return false;
    const kind=this.unitClass(u),direct=this.isRanged(u)||u.type==='beacon_engineer'||UNIT_DEFS[u.type].lanceChampion;
    if(direct&&!this.combatTerrain.canShoot(u,target))return false;
    if((direct||kind==='siege')&&ds(u,target)<=(this.unitRange(u)+.07)**2)return true;
    if(this.navigation.clearSegment(u,target,u.radius))return true;
    // Share the existing bounded navigation work; an enemy across an impassable
    // bank must not pin an idle company or send it on a map-wide detour.
    const origin=this.navigation.index(u),field=this.navigation.field(target,this.unitClass(u),origin);
    return !!field&&field.distance[origin]<=leash*1.5;
  }
  hasFacingOrder(u){return Number.isFinite(u.order?.facingX)&&Number.isFinite(u.order?.facingY);}
  formationSettled(u){return !!u.order&&!u.order.slotBlocked&&(u.order.mode==='hold'||this.hasFacingOrder(u))&&ds(u,u.order)<.35**2;}
  turnFacing(u,dx,dy,dt){
    const length=Math.hypot(dx,dy);if(length<.001)return;dx/=length;dy/=length;
    const dot=(u.facingX??dx)*dx+(u.facingY??dy)*dy;if(dot>.9999){u.facingX=dx;u.facingY=dy;return;}
    const angle=Math.atan2(u.facingY??dy,u.facingX??dx),delta=Math.atan2(Math.sin(Math.atan2(dy,dx)-angle),Math.cos(Math.atan2(dy,dx)-angle));
    const rate=(this.hasFacingOrder(u)&&this.unitClass(u)==='infantry'?1.8:4.5)*heroActionRate(this,u,'turn'),next=angle+clamp(delta,-rate*dt,rate*dt);u.facingX=Math.cos(next);u.facingY=Math.sin(next);
  }
  canAttackFacing(u,target){
    if(!this.hasFacingOrder(u))return true;const dx=target.x-u.x,dy=target.y-u.y,length=Math.hypot(dx,dy)||1;
    return (dx*u.facingX+dy*u.facingY)/length>(UNIT_DEFS[u.type].spearBrace?.35:0);
  }
  facingDamageMultiplier(target,source){
    const shield=this.unitDefinition(target)?.shieldType;
    const raider=isRaider(source.type)&&this.teams[source.team]?.sigil==='bone';
    if(shield&&!raider)return 1;
    if(!UNIT_DEFS[target.type]||source.secondary||source.impactKind!=='weapon'||!Number.isFinite(source.originX)||!Number.isFinite(source.originY))return 1;
    const dx=Number.isFinite(source.travelX)?-source.travelX:source.originX-target.x;
    const dy=Number.isFinite(source.travelY)?-source.travelY:source.originY-target.y;
    const length=Math.hypot(dx,dy);if(length<.001)return 1;
    const facing=target.braceDir||{x:target.facingX||0,y:target.facingY||0};if(Math.hypot(facing.x,facing.y)<.5)return 1;const dot=(dx*facing.x+dy*facing.y)/length,kind=this.unitClass(source),missile=source.projectileType==='arrow'||source.projectileType==='bolt'||source.projectileType==='axe'||source.projectileType==='sling';
    // Shield defense resolves separately. Crossing the front arc removes the raid bonus.
    const raid=raider&&dot<.35?1.15:1;
    if(shield)return raid;
    if(!missile&&['infantry','cavalry','hero'].includes(kind)){
      if(dot<-.5)return 1.3*raid;
      if(Math.abs(dot)<.35)return 1.12*raid;
    }
    if(dot<.35)return raid;
    const guarded=this.unitClass(target)==='infantry'&&target.order?.formation!=='spread'&&(target.order?.mode==='hold'||this.hasFacingOrder(target))&&this.formationSettled(target)&&!(target.knockT>0)&&!UNIT_DEFS[target.type].spearBrace;
    if(guarded&&dot>.5&&!UNIT_DEFS[target.type].shieldBearer)return missile?.65:.7;
    return 1;
  }

  command(ids,x,y,mode='attack',formation='line',facing=null){
    // A route is a normal attack-move with a forward targeting constraint.
    // Do not lock facing: each soldier still needs to approach a contact.
    const directed=mode==='attackRoute';
    if(directed){mode='attack';facing=null;}
    const troops=[...new Set(ids||[])].map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&UNIT_DEFS[u.type]);
    const arr=troops.filter(u=>!trebuchetOrderLocked(u));
    if(!arr.length)return troops.length?result(false,packTrebuchetsMessage):undefined;
    if(!Number.isFinite(x)||!Number.isFinite(y))return;
    // Keep the original water target until Rangers have chosen both banks.
    if(mode==='move'&&isOpenWater(this.tileAt(x,y))){
      const crossing=orderRiverCrossing(this,arr.map(u=>u.id),x,y,arr[0].team);
      if(crossing)return crossing;
    }
    x=clamp(x,1.4,this.W-1.4);y=clamp(y,1.4,this.H-1.4);
    const nav=this.navigation.forTeam(arr[0].team);
    const destination=nav.nearestPassable({x,y});
    if(!destination)return result(false,'No reachable destination.');
    x=destination.x;y=destination.y;
    const center=arr.reduce((o,u)=>({x:o.x+u.x/arr.length,y:o.y+u.y/arr.length}),{x:0,y:0});
    const facingLength=Math.hypot(facing?.x||0,facing?.y||0),locked=Number.isFinite(facing?.x)&&Number.isFinite(facing?.y)&&facingLength>.001;
    const angle=locked?Math.atan2(facing.y,facing.x):Math.atan2(y-center.y,x-center.x),fx=Math.cos(angle),fy=Math.sin(angle),sideX=-fy,sideY=fx;
    // Keep ranged fighters at the rear instead of collapsing the whole army onto one point.
    const rank=u=>this.unitClass(u)==='siege'?4:this.unitClass(u)==='archer'?3:UNIT_DEFS[u.type].spearBrace?0:UNIT_DEFS[u.type].shieldBearer?.5:1;
    arr.sort((a,b)=>rank(a)-rank(b)||a.id-b.id);
    const cols=marchColumns(arr.length,formation),spacing=marchSpacing(formation,arr);
    const slots=arr.map((_,i)=>marchSlot(i,arr.length,cols,formation,spacing));
    // Keep nearby soldiers in nearby files so a fresh order does not send
    // both sides of the line through one another as they get underway.
    const ordered=arr.length>1&&(mode==='move'||mode==='attack')?assignFormationSlots(this,arr,slots,center,angle,UNIT_DEFS):arr;
    const attackLane=mode==='attack'&&formation!=='spread'&&arr.length>1?{attackSideX:sideX,attackSideY:sideY}:null;
    const marchTogether=mode==='move'&&arr.length>1;
    // A tap beside a settlement can put several destination files inside
    // its buildings. Resolve those slots once, before the soldiers set out.
    // Explicit placement supplies its own terrain-checked footprint.
    const posts=mode==='move'&&!locked?this.buildings.filter(b=>b.hp>0&&!b.fort&&this.allied(arr[0].team,b.team))
      .map(b=>({x:b.x,y:b.y,radius:this.buildingRadius(b)})):[];
    ordered.forEach((u,i)=>{const {side,back}=slots[i];
      let goal=this.bound({x:x+sideX*side-fx*back,y:y+sideY*side-fy*back});
      if(!nav.isOpen(goal.x,goal.y))goal=nav.nearestPassable(goal)||destination;
      if(!nav.isClearPoint(goal.x,goal.y,u.radius))goal={x:Math.floor(goal.x)+.5,y:Math.floor(goal.y)+.5};
      if(posts.length&&u.type!=='dragon'){
        const safe=accessibleSlot(nav,u,goal,posts,destination);
        if(safe!==goal&&safe!==u)goal={x:safe.x,y:safe.y};
      }
      if(this.unitClass(u)==='cavalry'&&(mode!=='attack'||u.charging&&((goal.x-u.x)*u.chargeDir.x+(goal.y-u.y)*u.chargeDir.y)<0||locked&&fx*u.chargeDir.x+fy*u.chargeDir.y<.5))this.stopCharge(u);u.championRegroup=null;u.championCyclePending=false;this.interruptAction(u);u.order={...goal,mode,formation,groupX:x,groupY:y,...attackLane,...(locked?{facingX:fx,facingY:fy}:{})};u.braceTime=0;u.braceDir=null;u.target=null;u.aggroAnchor=null;u.seek=0;u.sweepWait=0;if(UNIT_DEFS[u.type].setupSeconds&&Math.hypot(goal.x-u.x,goal.y-u.y)>.16)u.setupProgress=0;
      if(directed){
        const dx=goal.x-u.x,dy=goal.y-u.y,length=Math.hypot(dx,dy);
        u.order.routeX=length>.01?dx/length:fx;
        u.order.routeY=length>.01?dy/length:fy;
      }
      if(marchTogether)u.order.marchTogether=true;
    });
  }
  bannerCommand(ids,action,data={},team=this.playerTeam??0){
    return Companies.command(this,ids,action,data,team,UNIT_DEFS);
  }
  advance(ids,formation='line',options={},point){return startFormationAdvance(this,ids,formation,UNIT_DEFS,options,point);}
  setFacingLock(ids,locked){
    if(typeof locked!=='boolean')return result(false,'Choose a facing lock setting.');
    let count=0;
    for(const id of new Set(ids||[])){
      const u=this.byId.get(id);if(!u||u.hp<=0||!UNIT_DEFS[u.type]||!u.order||trebuchetOrderLocked(u))continue;
      u.order.lockFacing=locked;const cohort=this.formationAdvances?.get(u.order.advanceId)||this.placedFormations?.get(u.order.placementId);if(cohort)cohort.lockFacing=locked;
      if(locked){u.order.facingX=u.order.facingX??u.facingX??1;u.order.facingY=u.order.facingY??u.facingY??0;}else if(!u.order.advanceId){delete u.order.facingX;delete u.order.facingY;}count++;
    }
    return {...result(!!count,locked?'Facing locked.':'Facing released.'),count};
  }
  attackNearest(ids,formation='line'){
    const troops=[...new Set(ids||[])].map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&UNIT_DEFS[u.type]&&this.teams[u.team]?.alive&&!trebuchetOrderLocked(u));
    if(!troops.length)return {...result(false,'Select soldiers first.'),count:0};
    const candidates=new Map();let count=0,structures=0;
    for(const u of troops){
      let targets=candidates.get(u.team);
      if(!targets){
        const foes=[...this.knownUnits(u.team),...this.knownBuildings(u.team)].filter(e=>e.hp>0&&this.hostile(u.team,e.team)&&(this.config.fogOfWar||this.teams[e.team]?.alive));
        targets=new AttackTargets(foes,troops.length>=48&&foes.length>=96);
        candidates.set(u.team,targets);
      }
      const target=targets.nearest(u);
      if(!target)continue;
      // Independent normal attack orders preserve local combat and bounded path planning.
      this.command([u.id],target.x,target.y,'attack','spread');
      u.target=target.remembered?null:target;u.seek=.2+(u.id%7)*.018;count++;if(BUILD_DEFS[target.type])structures++;
    }
    return {...result(count>0,count?(structures===count?'Each selected troop attacks its nearest enemy structure.':structures?'Each selected troop attacks its nearest enemy unit or structure.':'Each selected troop attacks its nearest enemy unit.'):'No enemy remains to attack.'),count};
  }
  attackTarget(ids,targetId,formation='line'){
    const target=this.byId.get(targetId),troops=[...new Set(ids||[])].map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&UNIT_DEFS[u.type]&&this.teams[u.team]?.alive);
    if(!target||target.hp<=0||!this.teams[target.team]?.alive||!UNIT_DEFS[target.type]&&!BUILD_DEFS[target.type]&&!BattleStandards.standardGround(target))return {...result(false,'Choose a living enemy target.'),count:0};
    const attackers=troops.filter(u=>this.hostile(u.team,target.team)&&this.isVisibleTo(u.team,target)&&
      (!trebuchetOrderLocked(u)||u.trebuchetState==='deployed'&&this.trebuchetTargetInRange(u,target)));
    if(!attackers.length)return {...result(false,'Select troops and a visible enemy target.'),count:0};
    this.command(attackers.filter(u=>!trebuchetOrderLocked(u)).map(u=>u.id),target.x,target.y,'attack',formation);
    for(const u of attackers){u.order.targetId=target.id;u.target=target;}
    return {...result(true,`Attack the enemy ${target.type==='standard'?'battle standard':BUILD_DEFS[target.type]?.label.toLowerCase()||'troop'}.`),count:attackers.length};
  }
  hold(ids){
    const stopped=new Set(),placements=new Set();
    for(const id of ids){
      const u=this.byId.get(id);if(!u||u.hp<=0||!UNIT_DEFS[u.type])continue;
      if(u.standardAction)BattleStandards.cancelStandard(this,u.id);
      const previous=u.order||{},locked=this.hasFacingOrder(u),facing=locked?{facingX:previous.facingX,facingY:previous.facingY}:{};
      if(this.unitClass(u)==='cavalry')this.stopCharge(u);
      u.championRegroup=null;u.championCyclePending=false;
      if(UNIT_DEFS[u.type].spearBrace){
        const dx=locked?u.facingX:u.target?u.target.x-u.x:u.vx||u.facingX||0,dy=locked?u.facingY:u.target?u.target.y-u.y:u.vy||u.facingY||0,length=Math.hypot(dx,dy);
        u.braceDir=length>.01?{x:dx/length,y:dy/length}:null;u.braceTime=0;
      }
      // H stops travel without discarding the stable lane, preset or facing
      // preference of a placed formation. Explicit attack targets are cancelled.
      u.order={...previous,x:u.x,y:u.y,mode:'hold',formation:previous.formation||'line',...facing};delete u.order.targetId;delete u.order.siegeKeep;delete u.order.siegeObjective;delete u.order.siegeAction;if(previous.bannerOrder)u.order.bannerOrder='hold';
      if(previous.advanceId!=null){
        delete u.order.advanceId;delete u.order.advanceIndex;delete u.order.advanceStatus;
        delete u.order.advancePace;delete u.order.advanceSpeed;delete u.order.marchSide;delete u.order.marchBack;
      }
      u.target=null;u.aggroAnchor=null;u.seek=0;stopped.add(id);
      if(previous.placementId!=null)placements.add(previous.placementId);
    }
    for(const id of placements){
      const c=this.placedFormations?.get(id);if(!c)continue;
      const living=c.members.map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&u.order?.placementId===id);
      const allStopped=living.every(u=>u.order.mode==='hold');
      if(allStopped&&living.length){
        const x=living.reduce((n,u)=>n+u.x/living.length,0),y=living.reduce((n,u)=>n+u.y/living.length,0),dx=x-c.x,dy=y-c.y;
        c.x=x;c.y=y;
        for(const u of living){u.order.groupX=x;u.order.groupY=y;}
        for(const slot of c.slots){slot.x+=dx;slot.y+=dy;}
      }
      for(const slot of c.slots){const u=this.byId.get(slot.unitId);if(u?.hp>0&&stopped.has(u.id)){slot.x=u.x;slot.y=u.y;}}
    }
  }
  championRally(u){
    const team=this.teams[u.team],type=regimentRequiredBuilding(u.type,team.sigil),posts=this.buildings.filter(b=>b.hp>0&&b.team===u.team&&b.type===type).sort((a,b)=>(b.id===u.spawnOriginId)-(a.id===u.spawnOriginId)||ds(a,u)-ds(b,u));
    const valid=p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y)&&this.isWalkable(p.x,p.y)&&this.navigation.route(u,p,'cavalry').reachable;
    for(const post of posts)if(valid(post.rally))return {...post.rally};
    if(valid(team.rally))return {...team.rally};
    return this.navigation.nearestPassable(team.home)||{x:u.x,y:u.y};
  }
  regroupChampion(u){
    if(!UNIT_DEFS[u.type].lanceChampion||this.isHuman(u.team)||u.hp<=0||u.order?.mode!=='attack')return;
    const resumeOrder={...u.order},rally=this.championRally(u);this.command([u.id],rally.x,rally.y,'move','spread');
    u.order.aiTask=resumeOrder.aiTask;u.order.championWithdraw=true;u.order.retreat=true;u.championRegroup={resumeOrder,rally};
  }
  retreat(ids){
    const teams=new Map();let locked=false,moving=false;
    for(const id of new Set(ids||[])){
      const u=this.byId.get(id);if(!u||u.hp<=0||!UNIT_DEFS[u.type])continue;
      if(trebuchetOrderLocked(u)){locked=true;continue;}
      moving=true;
      if(UNIT_DEFS[u.type].lanceChampion){
        const rally=this.championRally(u);this.command([id],rally.x,rally.y,'move','spread');u.order.championWithdraw=true;
      }else{
        if(!teams.has(u.team))teams.set(u.team,[]);
        teams.get(u.team).push(id);
      }
    }
    if(locked&&!moving)return result(false,packTrebuchetsMessage);
    for(const [team,list]of teams){
      const h=this.teams[team].home;this.command(list,h.x,h.y,'move','spread');
      for(const id of list){const u=this.byId.get(id);if(u?.order)u.order.retreat=true;}
    }
  }
  patrol(ids,team=0){
    const troops=[...new Set(ids||[])].map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&u.team===team&&this.teams[team]?.alive&&this.unitClass(u)==='cavalry');
    if(!troops.length)return {...result(false,'Select cavalry to patrol the edges of your territory.'),count:0};
    for(const u of troops){this.stopCharge(u);u.championRegroup=null;u.championCyclePending=false;u.target=null;u.aggroAnchor=null;u.seek=0;u.order={x:u.x,y:u.y,mode:'patrol',formation:'spread',patrolTile:null,patrolDirection:u.id%2?1:-1,patrolBlocked:0};}
    this.patrolPlanAt=0;this.updatePatrolOrders();
    return {...result(true,`${troops.length} cavalry ${troops.length===1?'unit is':'units are'} scouting your territory's edges. Patrols engage nearby enemies, then resume scouting.`),count:troops.length};
  }
  patrolRegions(){
    if(this.patrolRegionVersion===this.navigation.version&&this.patrolRegionGrid?.length===this.tiles.length)return this.patrolRegionGrid;
    const regions=new Int32Array(this.tiles.length),queue=new Int32Array(this.tiles.length);regions.fill(-1);let region=0;
    for(let start=0;start<regions.length;start++)if(this.navigation.walkable[start]&&regions[start]<0){let first=0,last=1;queue[0]=start;regions[start]=region;while(first<last){const index=queue[first++],offset=index*8;for(let d=0;d<8;d++){const next=this.navigation.neighbors[offset+d];if(next>=0&&regions[next]<0){regions[next]=region;queue[last++]=next;}}}region++;}
    this.patrolRegionVersion=this.navigation.version;this.patrolRegionGrid=regions;return regions;
  }
  planningOwners(team){return this.config.fogOfWar?this.vision?.ownersFor(team):null;}
  isPatrolEdge(index,team,owners=this.planningOwners(team)){
    const tile=this.tiles[index];if(!tile||(owners?owners[index]:tile.owner)!==team||!isPassableTile(tile))return false;
    const x=index%this.W,y=Math.floor(index/this.W);if(x===0||y===0||x===this.W-1||y===this.H-1)return true;
    return owners?owners[index-1]!==team||owners[index+1]!==team||owners[index-this.W]!==team||owners[index+this.W]!==team:this.tiles[index-1].owner!==team||this.tiles[index+1].owner!==team||this.tiles[index-this.W].owner!==team||this.tiles[index+this.W].owner!==team;
  }
  patrolEdges(team,owners=this.planningOwners(team)){
    this.patrolRouteCache??=new Map();const old=this.patrolRouteCache.get(team),s=this.teams[team],owned=owners?null:s.tiles;
    // Hidden land losses cannot invalidate scouting routes. The shared timed
    // refresh will incorporate ownership when the alliance actually observes it.
    if(old&&old.at+3>this.time&&old.terrain===this.navigation.version&&old.owned===owned)return old;
    const regions=this.patrolRegions(),groups=new Map(),home=s.home,posts=this.buildings.filter(b=>b.hp>0&&this.allied(team,b.team));
    for(let index=0;index<this.tiles.length;index++)if(this.isPatrolEdge(index,team,owners)){
      const tile=this.tiles[index],point={index,x:tile.x+.5,y:tile.y+.5,region:regions[index]};if(point.x<1.4||point.y<1.4||point.x>this.W-1.4||point.y>this.H-1.4||!this.navigation.isClearPoint(point.x,point.y,.25)||posts.some(b=>ds(b,point)<(this.buildingRadius(b)+.4)**2))continue;
      if(!groups.has(point.region))groups.set(point.region,[]);groups.get(point.region).push(point);
    }
    const points=[];for(const group of groups.values()){
      group.sort((a,b)=>Math.atan2(a.y-home.y,a.x-home.x)-Math.atan2(b.y-home.y,b.x-home.x)||ds(a,home)-ds(b,home)||a.index-b.index);
      const count=Math.min(32,group.length);for(let i=0;i<count;i++)points.push(group[Math.floor(i*group.length/count)]);
    }
    const route={points,at:this.time,terrain:this.navigation.version,owned};this.patrolRouteCache.set(team,route);this.patrolScans=(this.patrolScans||0)+1;return route;
  }
  updatePatrolOrders(){
    if((this.patrolPlanAt||0)>this.time)return;this.patrolPlanAt=this.time+.5;
    const groups=new Map();for(const u of this.units)if(u.hp>0&&u.order?.mode==='patrol'){if(!groups.has(u.team))groups.set(u.team,[]);groups.get(u.team).push(u);}
    if(!groups.size)return;const regions=this.patrolRegions();
    for(const [team,troops]of groups){
      const owners=this.planningOwners(team),route=this.patrolEdges(team,owners),reserved=new Map();for(const u of troops)if(u.order.patrolTile!=null)reserved.set(u.order.patrolTile,(reserved.get(u.order.patrolTile)||0)+1);
      for(const u of troops){const order=u.order,region=regions[this.navigation.index(u)],points=route.points.filter(p=>p.region===region),distance=Math.hypot(u.x-order.x,u.y-order.y),moved=order.patrolLast?Math.hypot(u.x-order.patrolLast.x,u.y-order.patrolLast.y):1;
        if(u.target||u.aggroAnchor){order.patrolBlocked=0;order.patrolLast={x:u.x,y:u.y};continue;}
        order.patrolBlocked=moved<.05&&distance>.8?(order.patrolBlocked||0)+.5:0;order.patrolLast={x:u.x,y:u.y};
        if(this.isPatrolEdge(order.patrolTile,team,owners)&&distance>.7&&order.patrolBlocked<6)continue;
        let next=null;const current=points.findIndex(p=>p.index===order.patrolTile);
        if(current>=0&&distance<=.7&&points.length>1)next=points[(current+order.patrolDirection+points.length)%points.length];
        else{let best=Infinity;for(const p of points){const score=ds(u,p)+(reserved.get(p.index)||0)*100+(p.index===order.patrolTile&&points.length>1?1000:0);if(score<best){best=score;next=p;}}}
        if(order.patrolTile!=null)reserved.set(order.patrolTile,Math.max(0,(reserved.get(order.patrolTile)||0)-1));
        order.x=next?.x??u.x;order.y=next?.y??u.y;order.patrolTile=next?.index??null;order.patrolBlocked=0;if(next)reserved.set(next.index,(reserved.get(next.index)||0)+1);u.target=null;
      }
    }
  }
  expand(ids){
    const troops=[...new Set(ids)].map(id=>this.byId.get(id)).filter(u=>u&&u.hp>0&&UNIT_DEFS[u.type]&&this.teams[u.team]?.alive&&!trebuchetOrderLocked(u));
    if(!troops.length)return result(false,'Select troops to expand your territory.');
    const cohorts=new Map();for(const u of troops){if(!cohorts.has(u.team))cohorts.set(u.team,this.nextExpansionId=(this.nextExpansionId||0)+1);if(this.unitClass(u)==='cavalry')this.stopCharge(u);u.championRegroup=null;u.championCyclePending=false;this.interruptAction(u);u.target=null;u.aggroAnchor=null;u.seek=0;u.order={x:u.x,y:u.y,mode:'expand',formation:'spread',expandId:cohorts.get(u.team),expandTile:null};}
    this.expansionPlanAt=0;this.updateExpansionOrders();
    return result(true,'Expand nearby: troops keep claiming connected land, defend nearby attacks and resume until given another order.');
  }
  expansionFrontier(team,owners){
    // Only the four neighbors of known allied land can be captured. Read
    // the alliance's fog memory directly, never the real owner behind it.
    const tiles=this.tiles,w=this.W,len=tiles.length,frontier=[];
    const marked=this.expansionMarks??=new Uint8Array(len);
    const consider=i=>{
      if(marked[i]||this.allied(owners?owners[i]:tiles[i].owner,team)||!isPassableTile(tiles[i]))return;
      marked[i]=1;frontier.push({index:i,x:tiles[i].x+.5,y:tiles[i].y+.5});
    };
    for(let i=0;i<len;i++){
      const owner=owners?owners[i]:tiles[i].owner;
      if(owner<0||!this.allied(owner,team))continue;
      if(i>=w)consider(i-w);
      if(i%w)consider(i-1);
      if(i%w<w-1)consider(i+1);
      if(i+w<len)consider(i+w);
    }
    // Equal scores used to resolve in row-major order.
    for(const p of frontier)marked[p.index]=0;
    return frontier.sort((a,b)=>a.index-b.index);
  }
  updateExpansionOrders(){
    if((this.expansionPlanAt||0)>this.time)return;this.expansionPlanAt=this.time+.75;
    const teams=new Map();for(const u of this.units)if(u.hp>0&&u.order?.mode==='expand'){if(!teams.has(u.team))teams.set(u.team,[]);teams.get(u.team).push(u);}
    for(const [team,troops]of teams){
      const owners=this.planningOwners(team),reserved=new Map(),unassigned=[];
      const valid=u=>{const index=u.order.expandTile,tile=this.tiles[index];return index!==null&&isPassableTile(tile)&&(owners?owners[index]:tile.owner)!==team&&this.canPlanCapture(tile,team,owners);};
      // Finish a contested tile before choosing another; reservations keep companies spread out.
      for(const u of troops){
        if(valid(u)){const index=u.order.expandTile;reserved.set(index,(reserved.get(index)||0)+1);}
        else if(!u.order.defending)unassigned.push(u);
      }
      if(!unassigned.length)continue;
      const frontier=this.expansionFrontier(team,owners);
      for(const u of unassigned){
        let best=null,bestScore=Infinity;
        for(const candidate of frontier){const score=ds(u,candidate)+(reserved.get(candidate.index)||0)*9;if(score<bestScore){best=candidate;bestScore=score;}}
        if(best){u.order.x=best.x;u.order.y=best.y;u.order.expandTile=best.index;reserved.set(best.index,(reserved.get(best.index)||0)+1);}
        else{u.order.x=u.x;u.order.y=u.y;u.order.expandTile=null;}
      }
    }
  }
  interruptExpansion(target,source={},responses=null){
    if(target.order?.mode!=='expand')return;
    const attacker=this.byId.get(source.sourceId??source.id),origin=attacker?.hp>0&&this.isVisibleTo(target.team,attacker)?attacker:Number.isFinite(source.originX)&&Number.isFinite(source.originY)?{x:source.originX,y:source.originY}:target;
    // Keep every frontier assignment. A hit recruits local expanders only.
    let engaged=false;
    const respond=u=>{
      if(u.hp<=0||u.team!==target.team||u.order?.mode!=='expand'||u.order.defending||ds(u,origin)>this.aggroRange(u)**2)return;
      u.order.defending=true;u.aggroAnchor={x:u.x,y:u.y};u.seek=0;engaged=true;
    };
    if(!responses){
      for(const u of this.units)respond(u);
    }else{
      // The cone and each lingering patch tend to hit the same few cells.
      // Index expanders once per damage pass, even for separate fire fronts.
      // Exact ranges and live status still decide each individual response.
      const stride=Math.ceil(this.W/8)+2;
      let index=responses.get(target.team);
      if(!index){
        index={regions:new Map(),radius:0};
        for(const u of this.units){
          if(u.team!==target.team||u.hp<=0||u.order?.mode!=='expand'||u.order.defending)continue;
          const key=Math.floor(u.x/8)+Math.floor(u.y/8)*stride;
          let cell=index.regions.get(key);
          if(!cell)index.regions.set(key,cell=[]);
          const range=this.aggroRange(u);
          index.radius=Math.max(index.radius,range);
          cell.push({u,range2:range*range});
        }
        responses.set(target.team,index);
      }
      const {regions,radius}=index;
      const x0=Math.max(0,Math.floor((origin.x-radius)/8)),x1=Math.min(stride-1,Math.floor((origin.x+radius)/8));
      const y0=Math.max(0,Math.floor((origin.y-radius)/8)),y1=Math.floor((origin.y+radius)/8);
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const near=regions.get(y*stride+x);
        if(!near?.length)continue;
        let remaining=0;
        for(const candidate of near){
          const {u,range2}=candidate;
          if(u.order?.defending||u.hp<=0)continue;
          if(ds(u,origin)<=range2)respond(u);
          if(!u.order?.defending)near[remaining++]=candidate;
        }
        near.length=remaining;
      }
    }
    if(engaged)this.event('Nearby expanding troops defend the attack, then resume claiming land.',target.team);
  }
  setRally(x,y,team=0,buildingIds=null){
    const s=this.teams[team],tile=Number.isFinite(x)&&Number.isFinite(y)?this.tileAt(x,y):null;
    if(!s?.alive)return result(false,'Your house has fallen.');
    if(!isPassableTile(tile))return result(false,'Choose open ground, a bridge or a pass for your rally point.');
    const ids=buildingIds===null?null:new Set(buildingIds),posts=this.buildings.filter(b=>b.team===team&&b.hp>0&&(!ids||ids.has(b.id)));
    if(!posts.length)return result(false,'Select one of your buildings first.');
    const point=this.bound({x,y});
    if(ids===null)s.rally={...point};
    for(const b of posts)b.rally={...point};
    return result(true,`Rally point set for ${posts.length===1?'this building':posts.length+' buildings'}.`);
  }
  clearRally(team=0,buildingIds=null){
    const s=this.teams[team];if(!s?.alive)return result(false,'Your house has fallen.');
    const ids=buildingIds===null?null:new Set(buildingIds),posts=this.buildings.filter(b=>b.team===team&&b.hp>0&&(!ids||ids.has(b.id)));
    if(!posts.length)return result(false,'Select one of your buildings first.');
    if(ids===null)s.rally=null;
    for(const b of posts)b.rally=null;
    return result(true,'Rally cleared. New troops will defend their recruitment building.');
  }

  siegeCommand(ids,action,keepId,objectiveId=null,team=this.playerTeam??0){
    return siegeCommand(this,ids,action,keepId,objectiveId,team);
  }
  recruitDetails(type,team=0){
    const d=UNIT_DEFS[type],s=this.teams[team];if(!d||!s)return null;const kind=this.unitClass(type),special=!!d.house&&!d.levy;let multiplier=1;
    if(s.sigil==='bear')multiplier=1.1;else if(s.sigil==='dragon'&&kind==='siege')multiplier=1.25;else if(s.sigil==='stag'&&kind==='cavalry')multiplier=1.15;else if(s.sigil==='sun'&&kind==='infantry')multiplier=1.15;else if(s.sigil==='falcon'&&kind==='siege'||s.sigil==='flayed'&&kind==='archer'||s.sigil==='bridge'&&kind==='cavalry'||s.sigil==='beacon'&&kind==='cavalry')multiplier=1.2;
    let batch=d.batch+(!d.fixedBatch&&s.sigil==='bone'&&['infantry','archer'].includes(kind)?2:0);
    if(special){
      if(s.sigil==='lion')multiplier*=.85;
      if(s.sigil==='stag'&&this.buildings.some(b=>b.team===team&&b.hp>0&&b.type==='stables'))batch++;
      if(s.sigil==='rose'&&s.banners>=3)batch++;
      if(s.sigil==='sun'&&s.tiles>=100)multiplier*=.85;
      if(s.sigil==='kraken')multiplier*=1-Math.min(.2,s.kills*.01);
      if(s.sigil==='flayed'&&s.count<s.cap*.5)batch++;
      if(s.sigil==='beacon'&&this.buildings.filter(b=>b.team===team&&b.hp>0&&b.type==='workshop').length>=2)multiplier*=.85;
    }
    const requiredBuilding=d.train?siegeFacility(s.sigil):d.regiment?regimentRequiredBuilding(type,s.sigil):special?HOUSE_CONTENT[d.house]?.building:null,unlocked=houseCanRecruit(type,s.sigil)&&(!d.regiment||regimentAllowed(type,s.sigil))&&(!special||d.house===s.sigil)&&(!requiredBuilding||this.buildings.some(b=>b.team===team&&(b.type===requiredBuilding||special&&!d.regiment&&b.type==='keep'&&b.cityLevel>=4)&&b.hp>0));
    const origin=this.recruitmentOrigin(team,type),incubation=type==='dragon'&&origin?this.productionStatus(origin):null;
    const remaining=incubation?.remaining??(d.musterSeconds?Math.max(0,origin?.musterCooldown||0):0);
    multiplier*=heroRecruitmentMultiplier(this,team,origin);
    const field=type==='engineers'&&['beacon','bridge'].includes(s.sigil);
    return {...d,...(field?{label:'Field Engineers',role:'Repair and build barricades · L then Shift-click · '+BUILD_DEFS.barricade.cost+' gold each'}:{}),cost:Math.max(0,Math.ceil(d.cost*multiplier-1e-9)),batch,requiredBuilding,unlocked,remaining,manpowerCost:batch*manpowerCost(type),supplyRequired:batch*(d.supply||1),blocked:incubation?.blocked||''};
  }
  recruit(type,team=0){
    const s=this.teams[team],d=this.recruitDetails(type,team);if(!s||!s.alive||!d||this.unitClass(type)==='hero')return result(false,'Choose a regiment to recruit.');
    if(!houseCanRecruit(type,s.sigil))return result(false,s.sigil==='bone'?'The Free Folk recruit spearmen, slingers, archers and giants.':'Martell replaces catapults with Sun Horse Archers. Build a Sunbow Corral.');
    if(d.house&&d.house!==s.sigil)return result(false,'Only this house can recruit its own specialist troops.');
    if(d.regiment&&!regimentAllowed(type,s.sigil))return result(false,'This regiment is not available to your house.');
    if(!d.unlocked)return result(false,`Build a ${BUILD_DEFS[d.requiredBuilding].label} to recruit ${d.label.toLowerCase()}.`);
    if(d.blocked==='unique')return result(false,'Your army already fields a dragon.');
    if(d.remaining>0)return result(false,type==='dragon'?`Dragon hatches in ${Math.ceil(d.remaining)} seconds.`:`${d.label} need ${Math.ceil(d.remaining)} more seconds to muster at their camp.`);
    const origin=this.recruitmentOrigin(team,type);if(!origin)return result(false,'A recruitment building is required.');
    if(s.count+d.supplyRequired>s.cap)return result(false,type==='dragon'?'A dragon requires 50 free supply.':'Supply limit. Upgrade a farm, village or city, or capture a castle.');
    if(s.gold<d.cost)return result(false,`You need ${d.cost} gold.`);
    if(s.manpower<d.manpowerCost)return result(false,`You need ${d.manpowerCost} Manpower. Protect your farms to replenish it.`);
    const anchor=s.rally||s.home,twins=!d.train&&s.sigil==='bridge'?this.buildings.filter(b=>b.team===team&&b.hp>0&&!b.fort&&(!d.house&&!d.regiment||b.type===d.requiredBuilding||d.house&&!d.regiment&&b.type==='keep'&&b.cityLevel>=4)).sort((a,b)=>ds(a,anchor)-ds(b,anchor)).slice(0,2):[];
    const joined=twins.length===2?this.spawnBatch(twins[0],type,Math.ceil(d.batch/2))+this.spawnBatch(twins[1],type,Math.floor(d.batch/2)):this.spawnBatch(origin,type,d.batch);
    if(!joined)return result(false,'No troops could muster here.');
    s.gold-=d.cost;
    s.manpower-=joined*manpowerCost(type);
    return result(true,`${joined} ${d.label.toLowerCase()} join your banner.`);
  }
  spawnBatch(origin,type,n){
    const team=this.teams[origin.team],spawned=[],definition=UNIT_DEFS[type];
    if(!team.alive||origin.hp<=0||!houseCanRecruit(type,team.sigil)||definition.regiment&&!regimentAllowed(type,team.sigil)||definition.musterSeconds&&(origin.musterCooldown||0)>0)return 0;
    if(type==='dragon'){
      if(origin.type!=='dragonspire'||!this.productionStatus(origin)?.ready)return 0;
      n=Math.min(n,1);
    }
    const nav=this.fortObstacles&&this.navigation.forTeam(origin.team);
    for(let i=0;i<n&&team.count+(definition.supply||1)<=team.cap;i++){
      const angle=this.random()*Math.PI*2,r=Math.max(.85,this.buildingRadius(origin)+definition.radius+.3)+this.random()*.45;
      let x=origin.x+Math.cos(angle)*r,y=origin.y+Math.sin(angle)*r;
      // A newly completed curtain can cover a recruitment post's spawn ring.
      // Rotate around the same post without drawing more match random numbers.
      if(nav){
        const margin=Math.min(.44,definition.radius);
        for(let j=1;j<16&&!nav.clearSegmentXY(origin.x,origin.y,x,y,margin);j++){
          x=origin.x+Math.cos(angle+j*2.399963)*r;
          y=origin.y+Math.sin(angle+j*2.399963)*r;
        }
        if(!nav.clearSegmentXY(origin.x,origin.y,x,y,margin)){
          const p=nav.nearestPassable(origin);
          if(p){x=p.x;y=p.y;}
        }
      }
      const u=this.addUnit(origin.team,type,x,y);
      if(definition.lanceChampion)u.spawnOriginId=origin.id;
      spawned.push(u.id);
    }
    if(spawned.length){if(definition.musterSeconds){origin.musterCooldown=definition.musterSeconds;origin.spawnTimer=0;origin.readySince=null;}const rally=this.isHuman(origin.team)?origin.rally:team.rally;if(rally&&(this.isHuman(origin.team)||ds(origin,rally)>2.5))this.command(spawned,rally.x,rally.y,'attack','spread');else this.idle(spawned);}
    if(spawned.length)Companies.reinforce(this,team,spawned,origin);
    return spawned.length;
  }
  productionUnit(b){
    if(this.teams[b?.team]?.sigil==='bone'){
      if(b.type==='keep')return 'freefolk_spear';
      if(b.type==='range')return 'freefolk_archer';
    }
    return BUILD_DEFS[b?.type]?.unit;
  }
  setRecruitment(id,policy,team=0){
    const b=this.byId.get(id),s=this.teams[team];
    if(!s?.alive||!b||b.hp<=0||b.team!==team||!this.productionUnit(b))return result(false,'Choose one of your recruitment buildings.');
    if(b.type==='keep'){
      if(!RECRUIT_POLICIES.includes(policy))return result(false,'Choose a castle recruitment policy.');
      b.recruitPolicy=policy;
    }else{
      if(policy!=='stop'&&policy!=='normal')return result(false,'Set priorities at the nearest castle.');
      b.trainingStopped=policy==='stop';
    }
    refreshRecruitment(this);
    s.manpowerDemand=this.trainingDemand(team);
    if(b.type==='keep')return result(true,policy==='stop'?'Castle recruitment stopped.':'Castle recruitment set to '+policy+'.');
    return result(true,b.trainingStopped?'Automatic training stopped.':b.recruitPriority==='stop'?'Enabled. Castle recruitment is still stopped.':'Automatic training resumed.');
  }
  setReserve(amount,team=0){
    const s=this.teams[team];
    if(!s?.alive)return result(false,'Your house has fallen.');
    const limit=Math.min(MAX_RESERVE,s.manpowerCap);
    if(!Number.isInteger(amount)||amount<0||amount>limit)return result(false,'Reserve a whole number from 0 to '+limit+'.');
    s.manpowerReserve=amount;
    return result(true,amount?amount+' Manpower reserved for manual recruitment.':'Manpower reserve cleared.');
  }
  productionStatus(b){
    const d=b&&BUILD_DEFS[b.type],team=b&&this.teams[b.team];
    const unit=this.productionUnit(b);
    if(!unit||!team?.alive||b.hp<=0||!houseCanRecruit(unit,team.sigil))return null;
    if(unit==='dragon'&&this.byId.get(team.dragonId)?.hp>0)return {unit,remaining:d.interval,ready:false,blocked:'unique'};
    const remaining=Math.max(0,(d.interval-(b.spawnTimer||0))/this.trainingRate(b),b.musterCooldown||0),ready=remaining<=1e-7;
    const status={unit,remaining:ready?0:remaining,ready,blocked:''};
    if(b.recruitPriority==='stop')status.blocked='stopped';
    else if(ready){
      const cost=this.trainingCost(b,d,unit);
      if(!cost)status.blocked='supply';
      else if(team.manpower-(team.manpowerReserve||0)<cost){
        status.blocked=team.manpower<cost?'manpower':'reserve';
        status.manpowerCost=cost;
      }
    }
    return status;
  }
  buildingStatus(team=0){
    const tiles=this.teams[team]?.tiles||0;
    return {count:this.buildings.filter(b=>b.hp>0&&b.team===team&&!b.fort).length,cap:16+Math.floor(tiles/8),nextTiles:8-tiles%8};
  }
  barricadeSite(x,y,team=this.playerTeam??0,commit=false){
    x=Math.floor(x)+.5;y=Math.floor(y)+.5;
    const t=this.tileAt(x,y);
    if(!isPassableTile(t)||farmFootprint(this,x,y)||!this.isVisibleTo(team,{x,y}))return result(false,'Choose visible, solid ground outside a farm.');
    return Forts.fieldBarricade(this,team,x,y,commit);
  }
  build(type,x,y,team=this.playerTeam??0){
    if(type==='barricade')return this.barricadeSite(x,y,team,true);
    const s=this.teams[team],d=BUILD_DEFS[type],tile=this.tileAt(x,y);if(d?.fortification)return result(false,'Select a keep and open Fortifications.');if(!s?.alive||!d||type==='keep')return result(false,'Choose a building.');
    if(type==='siege_camp')return result(false,'Select an army near a hostile castle and choose Lay siege.');
    if(d.house&&d.house!==s.sigil)return result(false,'Only this house can build its specialist production structure.');
    if(!houseCanBuild(type,s.sigil))return result(false,s.sigil==='bone'?'The Free Folk build Spear Camps, ranges, watchtowers, Warband Camps and Giant Camps.':'Martell cannot build siege works. Build a Sunbow Corral for horse archers.');
    if(!tile||tile.owner!==team)return result(false,'Build on territory owned by your house.');
    if(!this.buildingGround(type,x,y))return result(false,'Leave roads, crossings and passes open. Buildings need clear, solid ground.');
    if(s.gold<d.cost)return result(false,`You need ${d.cost} gold.`);
    if(this.buildings.some(b=>b.hp>0&&ds(b,{x,y})<(this.buildingRadius(b)+d.radius+.45)**2))return result(false,'Leave more room between buildings.');
    if(this.castles.some(c=>c.ruined&&ds(c,{x,y})<(BUILD_DEFS.keep.radius+d.radius+.45)**2))return result(false,'Leave castle ruins clear so an army can restore them.');
    const slots=this.buildingStatus(team);
    if(slots.count>=slots.cap)return result(false,`Structure limit (${slots.count}/${slots.cap}). Capture more land: every 8 owned tiles adds a slot. Existing structures remain if land is lost.`);
    s.gold-=d.cost;const built=this.addBuilding(team,type,x,y);if(s.sigil==='falcon'&&type==='tower')this.spawnBatch(built,'archer',3);return result(true,`${d.label} established. ${slots.count+1}/${slots.cap} structure slots used.`);
  }
  upgradeMultiplier(kind,level=0){const bounded=clamp(Number.isFinite(level)?level:0,0,500);return 1+(kind==='economy'?.12*Math.sqrt(bounded):bounded*.02);}
  incomeFor(team=0){const s=this.teams[team];if(!s)return 0;return (4+1.1*Math.log2(1+Math.max(0,s.value)/49)+.18*Math.log2(1+Math.max(0,s.banners)))*this.upgradeMultiplier('economy',s.upgrades.economy)+(s.cityIncome||0)+(s.marketIncome||0);}
  upgradeDetails(kind,team=0){
    const s=this.teams[team],valid=['weapons','armor','economy'].includes(kind),level=s?.upgrades[kind]||0,max=500,currentBonus=this.upgradeMultiplier(kind,level)-1,nextBonus=this.upgradeMultiplier(kind,Math.min(max,level+1))-1,bonusPerLevel=kind==='economy'?nextBonus-currentBonus:.02;
    const penalty=s?.sigil==='fish'&&kind==='weapons'?1.15:s?.sigil==='bone'&&kind==='armor'?1.2:1,cost=valid?Math.ceil((200+level*160+level*level*8)*penalty-1e-9):Infinity;
    return {level,max,cost,bonusPerLevel,currentBonus,nextBonus,diminishing:kind==='economy'};
  }
  upgrade(kind,team=0){
    const s=this.teams[team];if(!s?.alive||!['weapons','armor','economy'].includes(kind))return result(false,'Choose an upgrade.');const {level,cost,max}=this.upgradeDetails(kind,team);if(level>=max)return result(false,`Already at this house's maximum level (${max}).`);if(s.gold<cost)return result(false,`You need ${cost} gold.`);s.gold-=cost;s.upgrades[kind]++;
    if(kind==='armor')for(const u of this.units)if(u.team===team&&u.hp>0){const fraction=clamp(u.hp/u.maxHp,0,1);u.maxHp=UNIT_DEFS[u.type].hp*this.upgradeMultiplier('armor',s.upgrades.armor)*(u.elite?1.5:1);u.hp=u.maxHp*fraction;}
    if(kind==='economy')s.income=this.incomeFor(team);
    return result(true,`${kind[0].toUpperCase()+kind.slice(1)} upgraded to level ${level+1}.`);
  }

  recruitmentOrigin(team=0,type=null){
    const s=this.teams[team],buildings=this.buildings.filter(b=>b.team===team&&b.hp>0&&!b.fort);if(!s||!buildings.length)return null;const anchor=s.rally||s.home;
    if(UNIT_DEFS[type]?.train)return buildings.find(b=>b.type===siegeFacility(s.sigil))||null;
    // A camp can field paid levies near the front. Keep stronghold recruitment
    // available when all camps fall or an older campaign has none yet.
    if(type==='freefolk_spear'&&s.sigil==='bone'){
      let camp=null;
      for(const b of buildings)if(b.type==='spear_camp'&&(!camp||ds(b,anchor)<ds(camp,anchor)))camp=b;
      if(camp)return camp;
    }
    if(UNIT_DEFS[type]?.house&&!UNIT_DEFS[type]?.regiment&&!UNIT_DEFS[type].levy){const required=HOUSE_CONTENT[UNIT_DEFS[type].house].building;return buildings.filter(b=>b.type===required||b.type==='keep'&&b.cityLevel>=4).sort((a,b)=>ds(a,anchor)-ds(b,anchor))[0]||null;}
    if(UNIT_DEFS[type]?.regiment){const required=regimentRequiredBuilding(type,s.sigil);return buildings.filter(b=>b.type===required).sort((a,b)=>(type==='dragon'?(b.spawnTimer||0)-(a.spawnTimer||0):UNIT_DEFS[type].musterSeconds?Math.max(0,a.musterCooldown||0)-Math.max(0,b.musterCooldown||0):0)||ds(a,anchor)-ds(b,anchor))[0]||null;}
    return s.sigil==='lion'?buildings.sort((a,b)=>ds(a,anchor)-ds(b,anchor))[0]:buildings.find(b=>b.type==='keep')||buildings[0];
  }
  powerStatus(team=0){const s=this.teams[team],p=s?.power;if(!p)return {name:'House power',description:'',cooldown:0,remaining:0,ready:false,cost:0};const remaining=Math.max(0,(s.powerReadyAt||0)-this.time);return {...p,remaining,ready:s.alive&&remaining<=0};}
  useHousePower(ids=[],team=0){
    const s=this.teams[team],status=this.powerStatus(team);if(!s?.alive)return result(false,'Your house has fallen.');if(!status.ready)return result(false,`${status.name} is ready in ${Math.ceil(status.remaining)} seconds.`);
    if(s.gold<status.cost)return result(false,`You need ${status.cost} gold.`);
    if(s.manpower<(status.manpowerCost||0))return result(false,`You need ${status.manpowerCost} Manpower.`);
    const wanted=ids instanceof Set?[...ids]:ids;let units=wanted.length?wanted.map(id=>this.byId.get(id)).filter(u=>u&&u.team===team&&u.hp>0&&UNIT_DEFS[u.type]):this.group(team);
    const center=units.length?units.reduce((p,u)=>({x:p.x+u.x/units.length,y:p.y+u.y/units.length}),{x:0,y:0}):s.home;
    if(s.sigil==='wolf'){
      if(!units.length)return result(false,'Select soldiers to rally.');for(const u of units){u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.16);u.resolveUntil=this.time+8;}
    }else if(s.sigil==='lion'){
      const origin=this.recruitmentOrigin(team);if(!origin)return result(false,'Build a recruitment post first.');if(s.cap-s.count<12)return result(false,'The contract needs 12 free supply.');
      this.spawnBatch(origin,'infantry',8);this.spawnBatch(origin,'archer',4);
    }else if(s.sigil==='dragon'){
      const targets=[...this.units,...this.buildings].filter(u=>this.hostile(u.team,team)&&u.hp>0&&this.isVisibleTo(team,u)&&ds(u,center)<=64).sort((a,b)=>ds(a,center)-ds(b,center));if(!targets.length)return result(false,'Move a selected force within 8 cells of a visible enemy position.');
      let target=targets[0],score=-Infinity;for(const e of targets.slice(0,20)){let count=0;this.hash.visit(e.x,e.y,1.6,u=>{if(this.hostile(u.team,team)&&u.hp>0&&this.isVisibleTo(team,u)&&ds(u,e)<2.56)count++;});const value=count*4-ds(e,center)*.05;if(value>score){score=value;target=e;}}
      this.addFireZone(team,target.x,target.y,1.6,5,9);
    }else if(s.sigil==='stag'){
      units=units.filter(u=>this.unitClass(u)==='cavalry');if(!units.length)return result(false,'Select cavalry for Storm Charge.');for(const u of units)u.stormUntil=this.time+10;
    }else if(s.sigil==='rose'){
      const posts=this.buildings.filter(b=>b.team===team&&b.hp>0&&b.recruitPriority!=='stop'&&!(b.musterCooldown>0)&&BUILD_DEFS[b.type].unit).slice(0,4);if(!posts.length||s.count>=s.cap)return result(false,'A production building and free supply are required.');
      for(const b of posts){
        const d=BUILD_DEFS[b.type];
        if(this.spawnBatch(b,d.unit,d.batch)){b.spawnTimer=0;b.readySince=null;}
      }
    }else if(s.sigil==='sun'){
      units=units.filter(u=>this.isRanged(u));if(!units.length)return result(false,'Select archers for Viper Venom.');for(const u of units)u.venomUntil=this.time+10;
    }else if(s.sigil==='kraken'){
      if(!units.length)return result(false,'Select a raiding force.');for(const u of units)u.rushUntil=this.time+10;
    }else if(s.sigil==='falcon'){
      if(!this.buildings.some(b=>b.team===team&&b.type==='tower'&&b.hp>0))return result(false,'Build a watchtower for Falcon Guard.');s.buffs.falconUntil=this.time+10;
    }else if(s.sigil==='flayed'){
      units=units.filter(u=>this.unitClass(u)==='infantry');if(!units.length)return result(false,'Select swordsmen for Dread Harvest.');for(const u of units)u.harvestUntil=this.time+10;
    }else if(s.sigil==='bridge'){
      const anchor=s.rally||s.home,posts=this.buildings.filter(b=>b.team===team&&b.hp>0&&!b.fort).sort((a,b)=>ds(a,anchor)-ds(b,anchor)).slice(0,2);if(posts.length<2||s.cap-s.count<16)return result(false,'Twin Garrisons needs two posts and 16 free supply.');for(const post of posts){this.spawnBatch(post,'infantry',4);this.spawnBatch(post,'archer',4);}
    }else if(s.sigil==='bear'){
      units=units.filter(u=>this.unitClass(u)==='infantry'||this.unitClass(u)==='hero');if(!units.length)return result(false,'Select infantry for Bear Guard.');for(const u of units)u.bearUntil=this.time+10;
    }else if(s.sigil==='fish'){
      const forts=this.buildings.filter(b=>b.team===team&&b.hp>0);if(!forts.length)return result(false,'You need a stronghold to rally.');for(const b of forts)b.hp=Math.min(b.maxHp,b.hp+b.maxHp*.18);for(const u of this.units)if(u.team===team&&u.hp>0&&forts.some(b=>ds(b,u)<16))u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.12);
    }else if(s.sigil==='frog'){
      if(!units.length)return result(false,'Select a woodland force.');for(const u of units)u.pathsUntil=this.time+12;
    }else if(s.sigil==='beacon'){
      const anchor=s.rally||s.home,workshop=this.buildings.filter(b=>b.team===team&&b.type==='workshop'&&b.hp>0).sort((a,b)=>ds(a,anchor)-ds(b,anchor))[0];if(!workshop||s.cap-s.count<2)return result(false,'Engineering Corps needs a siege workshop and 2 free supply.');this.spawnBatch(workshop,'siege',2);for(const b of this.buildings)if(b.team===team&&b.type==='workshop'&&b.hp>0)b.hp=Math.min(b.maxHp,b.hp+b.maxHp*.2);
    }else if(s.sigil==='huntsman'){
      units=units.filter(u=>this.unitClass(u)==='infantry');if(!units.length)return result(false,'Select infantry for Disciplined Advance.');for(const u of units)u.disciplineUntil=this.time+10;
    }else if(s.sigil==='bone'){
      const origin=this.recruitmentOrigin(team);if(!origin||s.cap-s.count<20)return result(false,'Wild Muster needs a recruitment post and 20 free supply.');this.spawnBatch(origin,'freefolk_spear',20);
    }
    s.gold-=status.cost;s.manpower-=status.manpowerCost||0;s.powerReadyAt=this.time+status.cooldown;this.stats.housePowerUses++;this.event(`${s.name}: ${status.name}!`,team);return result(true,`${status.name} activated.`);
  }
  unitSource(u,impactKind='weapon'){
    return {team:u.team,type:u.type,id:u.id,sourceId:u.id,impactKind,held:u.order?.mode==='hold',weaponScale:this.upgradeMultiplier('weapons',this.teams[u.team].upgrades.weapons),originX:u.x,originY:u.y};
  }
  sourceUnit(source){const u=this.byId.get(source.sourceId??source.id);return u&&UNIT_DEFS[u.type]&&u.team===source.team&&u.type===source.type?u:null;}
  specialCue(kind,point,team){if(this.effects.length<220)this.effects.push({type:'specialHit',kind,x:point.x,y:point.y,team,life:.55,maxLife:.55});this.stats.specialistProcs=(this.stats.specialistProcs||0)+1;}
  specialistSpeed(u){let factor=u.saltwindSprintUntil>this.time?1.5:1;if(u.crippledUntil>this.time)factor*=.75;if(u.snaredUntil>this.time)factor*=.15;if(u.shockUntil>this.time)factor*=.1;return factor;}
  specialistGuard(target,source){
    if(!UNIT_DEFS[target.type]||this.allied(target.team,source.team)||!source.impactKind||source.secondary)return 0;
    const melee=['infantry','cavalry','hero'].includes(this.unitClass(source)),r=1.8;let guard=0;
    this.hash.visit(target.x,target.y,r,u=>{if(u===target||u.team!==target.team||u.hp<=0||u.order?.mode!=='hold')return;const distance=ds(u,target);if(u.type==='winter_guard'&&melee&&distance<1.6**2)guard=Math.max(guard,.2);if(u.type==='bridge_warden'&&distance<r*r)guard=Math.max(guard,.15);});
    if(guard){target.specialGuardUntil=this.time+.35;this.specialCue('guard',target,target.team);}return guard;
  }
  specialistDamage(target,amount,source){
    if(this.allied(target.team,source.team)||!source.impactKind||source.secondary)return amount;
    const troop=!!UNIT_DEFS[target.type];
    if(source.projectileType==='bolt'&&(source.crossbow||UNIT_DEFS[source.type]?.crossbow)){
      if(this.unitClass(target)==='cavalry')amount*=source.cavalryBonus||UNIT_DEFS[source.type]?.cavalryBonus||1;
      if(target.type==='dragon')amount*=1.1;
    }
    if(source.type==='bear_mauler'&&this.unitClass(target)==='infantry')amount*=1.35;
    if(source.type==='gilded_crossbow'&&troop&&this.teams[target.team].upgrades.armor>0)amount*=1.35;
    if(source.type==='ironborn_reaver'&&BUILD_DEFS[target.type])amount*=1.5;
    // All crossbow cavalry bonuses are applied once above, including Vale bolts.
    if(source.type==='hill_huntsman'&&troop&&target.hp<target.maxHp*.35){amount*=1.4;this.specialCue('finish',target,source.team);}
    const attacker=this.sourceUnit(source);
    return amount;
  }
  specialistHit(target,amount,source){
    if(this.allied(target.team,source.team)||!source.impactKind||source.secondary)return;const troop=!!UNIT_DEFS[target.type],attacker=this.sourceUnit(source),alive=attacker?.hp>0;
    if(troop&&target.hp>0){
      if(source.type==='dune_skirmisher'){target.crippledUntil=this.time+2;this.specialCue('cripple',target,source.team);}
      if(source.type==='crannog_hunter'){
        const poison=target.crannogPoison,dps=5*(source.weaponScale||1);if(!poison||poison.until<=this.time||dps>=poison.dps)target.crannogPoison={until:this.time+3,dps,team:source.team,sourceId:source.sourceId,sourceType:source.type};
        this.specialCue('poison',target,source.team);
      }
    }
    if(source.type==='bear_mauler'&&source.cleaveReady&&alive){
      // Resolve the troop bonus per victim. A cleave into another infantry
      // rank must not compound the primary target's infantry multiplier.
      const sweep=amount*.4/(this.unitClass(target)==='infantry'?1.35:1);
      const foes=[];this.hash.visit(target.x,target.y,1.1,u=>{if(u!==target&&this.hostile(u.team,source.team)&&u.hp>0&&ds(u,target)<1.1**2)foes.push(u);});foes.sort((a,b)=>ds(a,target)-ds(b,target)||a.id-b.id);
      for(const foe of foes.slice(0,2)){
        this.damage(foe,sweep*(this.unitClass(foe)==='infantry'?1.35:1),{...source,secondary:true,impactKind:'cleave'});if(foe.hp>0){let dx=foe.x-(attacker.x||source.originX),dy=foe.y-(attacker.y||source.originY),length=Math.hypot(dx,dy)||1;foe.knockVX=dx/length*1.5;foe.knockVY=dy/length*1.5;foe.knockT=.2;foe.knockDuration=.2;}
        this.specialCue('cleave',foe,source.team);
      }
    }
    if(target.hp<=0&&source.type==='ironborn_reaver'&&BUILD_DEFS[target.type]&&!target.reaverLootPaid){target.reaverLootPaid=true;this.teams[source.team].gold+=15;this.specialCue('loot',target,source.team);}
  }
  updateSpecialists(dt){
    for(const u of this.units){if(u.hp<=0)continue;const poison=u.crannogPoison;
      if(poison&&poison.until>this.time&&this.hostile(poison.team,u.team)){this.damage(u,poison.dps*dt,{team:poison.team,type:poison.sourceType,sourceId:poison.sourceId,secondary:true});if(u.hp<=0)continue;}
      if(u.type!=='river_ranger'||u.dragonPanicUntil>this.time||(u.riverMendAt||0)>this.time)continue;u.riverMendAt=this.time+4;
      let target=null,wounded=0;this.hash.visit(u.x,u.y,3,v=>{if(v===u||v.team!==u.team||v.hp<=0||(v.riverMendedUntil||0)>this.time||ds(u,v)>=9)return;const missing=1-v.hp/v.maxHp;if(missing>wounded){wounded=missing;target=v;}});
      if(target){target.hp=Math.min(target.maxHp,target.hp+target.maxHp*.06);target.riverMendedUntil=this.time+4;u.supportVisual={at:this.time,targetId:target.id};this.specialCue('heal',target,u.team);}
    }
  }
  ballistaImpact(p){
    const dx=p.tx-p.sx,dy=p.ty-p.sy,length=Math.hypot(dx,dy)||1,end={x:p.tx+dx/length*1.4,y:p.ty+dy/length*1.4},ex=end.x-p.sx,ey=end.y-p.sy,length2=ex*ex+ey*ey,candidates=[];
    for(const target of [...this.units,...this.buildings]){if(!this.hostile(target.team,p.team)||target.hp<=0)continue;const along=length2?((target.x-p.sx)*ex+(target.y-p.sy)*ey)/length2:0;if(along<0||along>1)continue;const radius=(UNIT_DEFS[target.type]?.radius||this.buildingRadius(target))+.16,px=p.sx+along*ex,py=p.sy+along*ey;if((target.x-px)**2+(target.y-py)**2<radius*radius)candidates.push({target,along});}
    candidates.sort((a,b)=>a.along-b.along||a.target.id-b.target.id);
    const source={team:p.team,type:p.sourceType,sourceId:p.sourceId,impactKind:'bolt',projectileType:'bolt',weaponScale:p.weaponScale,held:p.held,originX:p.sx,originY:p.sy,travelX:p.tx-p.sx,travelY:p.ty-p.sy};
    candidates.filter(({target})=>this.combatTerrain.canShoot({x:p.sx,y:p.sy},target)).slice(0,3).forEach(({target},index)=>{
      const infantry=this.unitClass(target)==='infantry';
      const amount=p.siegeBaseDamage*(BUILD_DEFS[target.type]?3:infantry?1.5:1)*.7**index;
      this.damage(target,amount,source);
      this.specialCue('pierce',target,p.team);
      if(!UNIT_DEFS[target.type]||isSailing(target)||target.onWall||target.order?.postId||trebuchetAnchored(target)||target.type==='dragon')return;
      this.heavyImpact({x:p.sx,y:p.sy,team:p.team},target,(infantry?1.55:1)*.8**index);
    });
  }
  addFireZone(team,x,y,radius,life,dps){
    const near=this.fireZones.find(z=>z.team===team&&(z.x-x)**2+(z.y-y)**2<.16);if(near){near.life=Math.max(near.life,life);near.maxLife=Math.max(near.maxLife,life);near.radius=Math.max(near.radius,radius);near.dps=Math.max(near.dps,dps);return near;}
    if(this.fireZones.length>=24)this.fireZones.shift();
    const zone={team,x,y,radius,life,maxLife:life,dps};this.fireZones.push(zone);return zone;
  }
  dragonCanScatter(u){
    if(u.onWall||u.order?.postId||u.type==='giant'||UNIT_DEFS[u.type]?.train)return false;
    const kind=this.unitClass(u);
    return kind==='infantry'||kind==='archer'||kind==='cavalry';
  }
  scatterFromFire(foe,burn,dx,dy){
    // A stable, splayed heading per soldier. No new campaign RNG calls, orders,
    // path fields or changes to the formation's assigned slots.
    const seed=(Math.imul(foe.id,0x9e3779b1)>>>0)/4294967296;
    const angle=Math.atan2(dy,dx)+(seed-.5)*1.13;
    const duration=Math.min(burn.until-this.time,1.22+.46*seed);
    burn.flight={x:Math.cos(angle),y:Math.sin(angle)};
    foe.dragonPanicUntil=this.time+duration;
    this.interruptAction(foe);
    foe.target=null;foe.seek=0;
    if(this.unitClass(foe)==='cavalry')this.stopCharge(foe);
  }
  breatheFire(u,target,baseDamage){
    const d=UNIT_DEFS.dragon,breath=u.attackVisual;
    breath.action='dragonBreath';
    const length=Math.hypot(target.x-u.x,target.y-u.y),radius=d.splashRadius;
    const dx=length>0?(target.x-u.x)/length:u.facingX,dy=length>0?(target.y-u.y)/length:u.facingY;
    breath.faceX=breath.dx=u.facingX=dx;breath.faceY=breath.dy=u.facingY=dy;breath.distance=length;
    const team=u.team,source={team,type:u.type,sourceId:u.id,impactKind:'fire'};
    const weaponScale=this.upgradeMultiplier('weapons',this.teams[team].upgrades.weapons);
    const responses=new Map();
    const scorch=(foe,damage)=>{
      if(foe.hp<=0||!this.hostile(team,foe.team))return;
      const previous=this.dragonBurns?.get(foe.id);
      const old=previous?.until>this.time?previous:null;
      const scatter=!old&&this.dragonCanScatter(foe);
      // A full hit exceeds many soldiers' entire health bar. Split that same
      // hit across the flash and a short surge of heat so the ranks can break.
      const heat=scatter?{source,at:this.time,damage:0,paid:0}:null;
      this.damage(foe,damage*(BUILD_DEFS[foe.type]?1.65:1),source,heat,responses);
      if(foe.hp<=0||foe.type==='standard')return;
      this.dragonBurns??=new Map();
      const burn=old||{},dps=d.burnDps*weaponScale;
      if(!old||burn.dps<=dps){burn.team=team;burn.dps=dps;}
      burn.until=this.time+d.burnSeconds;
      this.dragonBurns.set(foe.id,burn);
      if(scatter){
        if(heat.damage>0)burn.heat=heat;
        // The two sides of a formation peel away from the center of the cone.
        const lateral=(foe.y-u.y)*dx-(foe.x-u.x)*dy;
        const side=Math.abs(lateral)>.1?Math.sign(lateral):foe.id%2?1:-1;
        this.scatterFromFire(foe,burn,dx*.56-dy*side,dy*.56+dx*side);
      }
    };
    const splash=foe=>{
      if(foe===target||foe.hp<=0||!this.hostile(team,foe.team))return;
      const rx=foe.x-u.x,ry=foe.y-u.y,along=rx*dx+ry*dy;
      if(along<=0)return;
      const width=.25+radius*Math.min(1,along/Math.max(length,.01));
      if(along<=length?Math.abs(rx*dy-ry*dx)>width:ds(foe,target)>radius*radius)return;
      scorch(foe,baseDamage*.76);
    };
    scorch(target,baseDamage);
    this.hash.visit((u.x+target.x)/2,(u.y+target.y)/2,length/2+radius+.25,splash);
    for(const building of this.buildings)splash(building);
    const zone=this.addFireZone(team,target.x,target.y,radius,d.burnSeconds,d.burnDps*weaponScale);
    zone.dragonUntil=this.time+d.burnSeconds;
    zone.dragonDps=d.burnDps*weaponScale;
  }
  updateHouseEffects(dt){
    if(!this.fireZones.length&&!this.dragonBurns?.size)return;
    const burning=new Map();
    for(const z of this.fireZones){
      z.life-=dt;if(z.life<=0)continue;
      this.hash.visit(z.x,z.y,z.radius,u=>{
        if(u.hp<=0||!this.hostile(u.team,z.team)||ds(u,z)>=z.radius*z.radius)return;
        // Reuse the strongest source, with one entry per victim even where
        // several blasts overlap. No new damage record per soldier per tick.
        const old=burning.get(u);if(!old||old.dps<z.dps)burning.set(u,z);
        // Crossing the scorch can ignite a new soldier once. No contagion or
        // extra time from normal fire pots, even when the two zones merge.
        if(z.dragonUntil>this.time&&!this.dragonBurns?.has(u.id)&&this.dragonCanScatter(u)){
          const burn={team:z.team,dps:z.dragonDps,until:z.dragonUntil};
          this.dragonBurns??=new Map();this.dragonBurns.set(u.id,burn);
          this.scatterFromFire(u,burn,u.x-z.x,u.y-z.y);
        }
      });
    }
    if(this.dragonBurns)for(const [id,burn] of this.dragonBurns){
      const u=this.byId.get(id);
      if(!u||u.hp<=0||!this.teams[burn.team]?.alive||!this.hostile(u.team,burn.team)){
        this.dragonBurns.delete(id);continue;
      }
      if(burn.heat){
        const h=burn.heat;
        // Integrate from elapsed time, even if a tick spans the end of the
        // surge. The outstanding hit is separate from strongest-only burn DPS.
        const fraction=clamp((this.time-h.at)/1.7,0,1)**3;
        if(fraction>h.paid&&this.teams[h.source.team]?.alive&&this.hostile(u.team,h.source.team)){
          this.applyResolvedDamage(u,h.damage*(fraction-h.paid),h.source);
        }
        h.paid=fraction;
        if(fraction===1)burn.heat=null;
      }
      if(u.hp<=0||burn.until<=this.time){this.dragonBurns.delete(id);continue;}
      if((burning.get(u)?.dps||0)<burn.dps)burning.set(u,burn);
    }
    const responses=new Map(),sources=[];
    for(const [u,{dps,team}] of burning){
      this.damage(u,dps*dt*heroBurnMultiplier(this,team,u),sources[team]??={team},null,responses);
    }
    if(this.fireZones.some(z=>z.life<=0))this.fireZones=this.fireZones.filter(z=>z.life>0);
  }
  houseProjectileImpact(p){
    if(p.type==='rock'&&this.teams[p.team]?.sigil==='dragon'){const special=p.sourceType==='dragonfire_acolyte';this.addFireZone(p.team,p.tx,p.ty,special?1.2:.95,special?4:3,special?8*(p.weaponScale||1):6);}
    if(p.venom){const target=this.byId.get(p.target);if(target&&this.hostile(target.team,p.team)&&target.hp>0&&UNIT_DEFS[target.type]){target.poisonUntil=this.time+4;target.poisonTeam=p.team;}}
  }
  unitRange(u,d=this.unitDefinition(u),kind=this.unitClass(u)){return d.range+(u.onWall?(this.isRanged(u)?1.25:.46):0)+this.combatTerrain.hillRange(u,kind)+(this.teams[u.team].sigil==='frog'&&kind==='archer'&&this.tileAt(u.x,u.y)?.terrain==='forest'?1:0)+(u.type==='vale_sentinel'&&u.order?.mode==='hold'?1:0)+heroRangeBonus(this,u);}
  recoveryRate(u,mode){
    const s=this.teams[u.team];let rate=.0035;if(s.sigil==='wolf'&&mode==='hold')rate*=2.5;if(s.sigil==='kraken')rate*=.5;
    if(s.sigil==='fish'){
      if((u.auraAt||0)<=this.time){u.auraAt=this.time+.5;u.houseAura=this.buildings.some(b=>b.team===u.team&&b.hp>0&&(b.type==='keep'||b.type==='tower')&&ds(u,b)<16);}
      if(u.houseAura)rate+=.006;
    }return rate*(u.onWall&&this.byId.get(u.onWall)?.type==='guardhouse'?3:1)*heroActionRate(this,u,'recovery');
  }
  knockbackFactor(u,frontal=true){const s=this.teams[u.team];let factor=1;if(frontal&&this.unitClass(u)==='infantry'&&u.order?.formation!=='spread'&&this.formationSettled(u))factor*=.65;if(s.sigil==='wolf'&&this.unitClass(u)==='infantry'&&u.order?.mode==='hold')factor*=.55;if(u.resolveUntil>this.time)factor*=.65;if(u.bearUntil>this.time)factor*=.35;return factor*heroKnockbackMultiplier(this,u,frontal);}
  siegeImpact(p){
    const radius=p.splash||1.3,base=p.siegeBaseDamage??p.damage,point={x:p.tx,y:p.ty};this.stats.siegeImpacts=(this.stats.siegeImpacts||0)+1;
    this.hash.visit(p.tx,p.ty,radius,u=>{if(!this.hostile(u.team,p.team)||u.hp<=0)return;const distance=Math.sqrt(ds(u,point));if(distance>radius)return;const falloff=1-.62*distance/radius;this.damage(u,base*.62*falloff,{team:p.team,type:p.sourceType,sourceId:p.sourceId,impactKind:'siege',projectileType:'rock'});if(u.hp<=0)return;
      let dx=u.x-p.tx,dy=u.y-p.ty,len=Math.hypot(dx,dy);if(len<.00001){const angle=u.id*2.399963;dx=Math.cos(angle);dy=Math.sin(angle);len=1;}
      const mass=this.unitClass(u)==='hero'?.48:this.unitClass(u)==='siege'?.4:this.unitClass(u)==='cavalry'?.68:this.unitClass(u)==='infantry'?.8:1,travel=Math.min(1.15,(.35+.8*falloff)*mass*this.knockbackFactor(u)),duration=.36,kick=travel*2/duration;
      u.knockVX=dx/len*kick;u.knockVY=dy/len*kick;u.knockT=duration;u.knockDuration=duration;if(this.unitClass(u)==='cavalry')this.stopCharge(u);
    });
    for(const b of this.buildings){if(!this.hostile(b.team,p.team)||b.hp<=0)continue;const distance=Math.sqrt(ds(b,point));if(distance<radius+this.buildingRadius(b)*.35)this.damage(b,base*3*Math.max(.45,1-.4*distance/radius),{team:p.team,type:p.sourceType,sourceId:p.sourceId,impactKind:'siege',projectileType:'rock'});}
    if(this.effects.length<230){
      const kind=p.sourceType==='trebuchet'?'trebuchet':p.sourceType==='siege'?'catapult':undefined;
      const life=kind==='trebuchet'?1.2:kind==='catapult'?.95:.7;
      this.effects.push({x:p.tx,y:p.ty,type:'explosion',kind,life,maxLife:life,team:p.team,radius,strength:1.25});
    }
  }
  aiHousePower(s,army){
    const status=this.powerStatus(s.id);if(!status.ready||this.time<12)return;const economic=['lion','bridge','rose','beacon','bone'].includes(s.sigil);if(economic){if(s.manpower-(s.manpowerReserve||0)<(status.manpowerCost||0))return;if(!status.cost||s.gold-status.cost>=(s.aiPlan?.economyReserve??s.aiPlan?.production?.reserved??0))this.useHousePower([],s.id);return;}
    if(s.sigil==='fish'&&this.buildings.some(b=>b.team===s.id&&b.hp>0&&b.hp<b.maxHp*.8)){this.useHousePower([],s.id);return;}
    if(s.sigil==='falcon'){let threatened=false;for(const b of this.buildings)if(b.team===s.id&&b.type==='tower'&&b.hp>0)this.hash.visit(b.x,b.y,7,u=>{if(this.hostile(s.id,u.team)&&u.hp>0&&ds(b,u)<49&&(!this.config.fogOfWar||this.isVisibleTo(s.id,u)))threatened=true;});if(threatened){this.useHousePower([],s.id);return;}}
    const lead=army.find(u=>u.target&&u.target.hp>0&&this.hostile(s.id,u.target.team)&&(!this.config.fogOfWar||this.isVisibleTo(s.id,u.target)))||army.find(u=>u.hp<u.maxHp*.75);if(!lead)return;const local=army.filter(u=>ds(u,lead)<36);this.useHousePower(local.map(u=>u.id),s.id);
  }
  armorFactor(target,source){
    // Armor upgrades grant extra HP. Discount only that extra health, never
    // the base body, shield facing, cover or company cohesion.
    const bolt=source.projectileType==='bolt'&&(source.crossbow||UNIT_DEFS[source.type]?.crossbow);
    const pierce=bolt?.55:source.projectileType==='arrow'?.1:0;
    const forged=target.forgedArmor?1-.06*(1-pierce):1;
    if(!pierce)return forged;
    const extra=this.upgradeMultiplier('armor',this.teams[target.team].upgrades.armor)-1;
    return forged*(1+extra)/(1+extra*(1-pierce));
  }
  damage(target,amount,source,heat=null,responses=null){
    if(target.hp<=0||!Number.isFinite(amount)||amount<=0)return;source=source||{team:-1};if(this.allied(source.team,target.team)||source.team>=0&&!this.teams[source.team]?.alive)return;if(target.type==='standard'){BattleStandards.damageStandard(this,target,amount,source);return;}if(target.screenUntil>this.time&&source.projectileType)amount*=.56;
    if(target.escortedUntil>this.time)amount*=.74;
    if(target.chargeBlockedUntil>this.time&&source.impactKind==='weapon'&&!source.secondary)amount*=1.18;
    if(source.type==='ram'&&BUILD_DEFS[target.type])amount*=({gatehouse:15,great_gatehouse:15,drawbridge:15})[target.type]||6;
    if(target.onWall||target.type==='keep')amount*=Forts.rangedCover(this,target,source);
    if(target.defenseLevel>1&&(source.projectileType==='rock'||source.type==='ram'||source.impactKind==='siege'))amount*=1-.05*(target.defenseLevel-1);
    amount=this.specialistDamage(target,amount,source)*Companies.damageFactor(this,target,source);amount*=heroDamageTakenMultiplier(this,target,source);if(!source.projectileType&&(source.impactKind==='brace'||source.impactKind==='weapon'&&!source.secondary)){const striker=this.sourceUnit(source);if(striker)amount*=heroWeaponMultiplier(this,striker,target,{brace:source.impactKind==='brace'&&source.bracedContact===true});}const facingFactor=this.facingDamageMultiplier(target,source),shieldFactor=shieldFacingMultiplier(target,source,this.unitDefinition(target)?.shieldType||null);amount*=facingFactor*shieldFactor;if(UNIT_DEFS[target.type])amount*=this.combatTerrain.coverMultiplier(target,source.projectileType)*this.armorFactor(target,source);amount*=target.bearUntil>this.time?.7:1;amount*=1-this.specialistGuard(target,source);if(this.hostile(source.team,target.team)&&target.order?.mode==='expand')this.interruptExpansion(target,source,responses);
    // Determine cover and formation protection once at the initial impact.
    // A later heat tick cannot trigger another guard reaction or roll for cover.
    if(heat){
      const flash=Math.min(amount,target.maxHp*.32);
      heat.damage=amount-flash;amount=flash;
    }
    this.applyResolvedDamage(target,amount,source,shieldFactor<1||facingFactor<1);
  }
  applyResolvedDamage(target,amount,source,blocked=false){
    const dealt=Math.min(target.hp,amount);target.hp-=amount;target.hit=.16;
    if(target.type==='keep'||target.fort){const keep=target.fort?this.byId.get(target.fort):target;if(keep)keep.quietAfter=this.time+18;}
    Companies.onHit(this,target,source,dealt,UNIT_DEFS);
    if(UNIT_DEFS[target.type]&&!source.secondary&&Number.isFinite(source.originX)&&Number.isFinite(source.originY)){
      const dx=target.x-source.originX,dy=target.y-source.originY,length=Math.hypot(dx,dy)||1;
      target.hitVisual={at:this.time,dx:dx/length,dy:dy/length,blocked};
      if(blocked&&this.effects.length<180)this.effects.push({x:target.x,y:target.y,type:'blockImpact',life:.2,maxLife:.2,team:target.team,dx:dx/length,dy:dy/length});
    }
    const attacker=this.teams[source.team],attackerUnit=this.sourceUnit(source);if(this.unitClass(source)==='infantry'&&attacker?.sigil==='flayed'&&attackerUnit?.hp>0){if(attackerUnit.harvestUntil>this.time)attackerUnit.hp=Math.min(attackerUnit.maxHp,attackerUnit.hp+dealt*.25);if(target.hp<=0&&UNIT_DEFS[target.type])attackerUnit.hp=Math.min(attackerUnit.maxHp,attackerUnit.hp+8);}
    if(source.crossbow&&source.projectileType==='bolt'&&UNIT_DEFS[target.type]&&target.hp>0){
      this.boltImpact(target,source,blocked);
    }
    this.specialistHit(target,amount,source);
    if(target.hp<=0){
      if(UNIT_DEFS[target.type]?.train||target.type==='siege'||target.type==='trebuchet'||target.type==='siege_camp'){
        this.effects.push({x:target.x,y:target.y,type:'timberFall',kind:target.type,team:target.team,life:1.5,maxLife:1.5});
      }
      const s=this.teams[source.team];if(s){s.kills++;s.gold+=heroKillReward(this,target,source);}this.stats.dead++;if(UNIT_DEFS[target.type]){if(target.type==='hero'){target.heroDeathMode=target.heroMode;BattleStandards.heroDied(this,target);}this.aftermath.record(target,this.teams[target.team],this.aftermath.time,this.unitClass(target));this.teams[target.team].count-=UNIT_DEFS[target.type].supply||1;if(target.type==='dragon')delete this.teams[target.team].dragonId;if(target.isKing&&this.mode.kingSurvival){this.eliminate(target.team,'king',target);return;}if(this.unitClass(target)==='hero'){this.teams[target.team].heroTimer=35;this.event(`${heroProfile(this.teams[target.team]).name} has fallen.`,target.team,target);}}else{this.event(`${this.teams[target.team].name} lost a ${BUILD_DEFS[target.type].label.toLowerCase()}.`,target.team,target);this.effects.push({x:target.x,y:target.y,type:'explosion',life:1.1,maxLife:1.1,team:target.team});if(target.fort||target.type==='keep')Forts.destroyFort(this,target);if(target.type==='keep')this.ruinCastle(target);}}
  }
  trebuchetTargetInRange(u,target){return ds(u,target)<=(this.unitRange(u)+(BUILD_DEFS[target.type]?this.buildingRadius(target):.07))**2;}
  onAttackRoute(u,e){
    const o=u.order,dx=e.x-u.x,dy=e.y-u.y;
    const forward=dx*o.routeX+dy*o.routeY;
    // A 120-degree forward arc, bounded to each soldier's file. At the
    // destination defend the immediate area without chasing past the mark.
    if(ds(u,o)<=1)return ds(e,o)<=2.5**2;
    if(forward<0||4*forward*forward<dx*dx+dy*dy)return false;
    const ex=e.x-o.x,ey=e.y-o.y;
    return ex*o.routeX+ey*o.routeY<=2.5&&Math.abs(ex*o.routeY-ey*o.routeX)<=3;
  }
  findTarget(u){
    if(u.standardAction||u.trebuchetState&&u.trebuchetState!=='deployed')return null;
    const autonomous=this.autonomousAggro(u),direct=this.isRanged(u)||u.type==='beacon_engineer',reach=this.unitRange(u),range=autonomous?this.aggroRange(u):this.unitClass(u)==='cavalry'&&u.order?.mode==='attack'?6.2:reach+1.5;let best=null,bestScore=Infinity;
    const directed=u.order?.mode==='attack'&&u.order.routeX!=null;
    const lane=u.order?.mode==='attack'&&Number.isFinite(u.order.attackSideX)?u.order:null;
    const kind=this.unitClass(u),aiCavalry=kind==='cavalry'&&!this.isHuman(u.team)&&!UNIT_DEFS[u.type].noCharge;
    const range2=range*range,reach2=(reach+.07)**2,deployed=u.trebuchetState==='deployed';
    // No later candidate can improve the score beyond this radius. Include
    // every possible preference discount (priority, role and exposed flank).
    // Lane and guard penalties only increase a score. Keep bucket iteration
    // order and a small margin so exact ties resolve identically.
    const priority=u.order?.priority,crossbow=kind==='archer'&&UNIT_DEFS[u.type].crossbow;
    const breaker=u.type==='beacon_engineer'||u.type==='bear_mauler';
    const roleFloor=breaker?.55:kind==='cavalry' ? (aiCavalry ? .58*.6 : .58) :
      kind==='archer' ? (crossbow ? .54 : .73) : kind==='infantry' ? .75 : 1;
    const scoreFloor=(priority ? .42 : 1)*roleFloor;
    let limit=deployed?Math.min(range2,reach2):range2;
    const nearby=this.hash.targetBuckets??=[];
    const cells=this.hash.queryBuckets(u.x,u.y,range,nearby,u.team);
    for(let i=0;i<cells;i++){
      const bucket=nearby[i];
      for(let j=0;j<bucket.length;j++){
        const e=bucket[j];
        const distance=ds(u,e);
        if(distance>limit||e.team===u.team||e.hp<=0||!this.hostile(e.team,u.team))continue;
        if(directed&&!this.onAttackRoute(u,e))continue;
        const enemyKind=this.unitClass(e);let score=distance*(priority===enemyKind?.42:1);
        if(kind==='cavalry'&&enemyKind==='archer')score*=.58;
        if(aiCavalry){
          const approach=((u.x-e.x)*(e.facingX||0)+(u.y-e.y)*(e.facingY||0))/(Math.sqrt(distance)||1);
          if(UNIT_DEFS[e.type].spearBrace&&e.spearState==='braced'&&approach>Math.SQRT1_2)score*=4;
          else if(UNIT_DEFS[e.type].shieldType){if(approach<-.5)score*=.6;else if(approach>.5&&e.shieldGuard==='guard')score*=1.5;}
        }
        if(kind==='archer'){
          if(crossbow){
            if(enemyKind==='cavalry'||e.type==='dragon')score*=.54;
            else if(UNIT_DEFS[e.type].shieldType==='heavy'||e.forgedArmor||e.elite)score*=.72;
          }else if(enemyKind==='archer'||enemyKind==='infantry'&&!UNIT_DEFS[e.type].shieldType)score*=.73;
        }
        if(breaker&&enemyKind==='infantry'&&distance<=reach2)score*=.55;
        if(kind==='infantry'&&enemyKind==='cavalry')score*=.75;
        // A formed attack-move prefers enemies in each soldier's own file.
        if(lane&&distance>reach2)score+=Math.min(4,((e.x-lane.x)*lane.attackSideX+(e.y-lane.y)*lane.attackSideY)**2)*.75;
        if(score<bestScore&&this.isVisibleTo(u.team,e)&&this.canAttackFacing(u,e)&&(autonomous?this.canAggro(u,e):!direct||this.combatTerrain.canShoot(u,e))){
          best=e;bestScore=score;limit=Math.min(limit,score/scoreFloor+1e-9);
        }
      }
    }
    // Guards and patrols ignore forts; expanders defending an actual attack
    // may retaliate against nearby structures within the same pursuit leash.
    if(autonomous&&u.order?.mode!=='expand')return best;
    const buildingRange2=(range+.6)**2,weight=kind==='siege'&&!breaker?.32:1.7;
    for(const b of this.buildings){
      const distance=ds(u,b),score=distance*weight;
      if(distance>buildingRange2||score>=bestScore||b.hp<=0||!this.hostile(b.team,u.team)||
        !this.teams[b.team]?.alive||!this.isVisibleTo(u.team,b)||!this.canAttackFacing(u,b)||
        deployed&&!this.trebuchetTargetInRange(u,b))continue;
      if(directed&&!this.onAttackRoute(u,b))continue;
      if(autonomous?this.canAggro(u,b):!direct||this.combatTerrain.canShoot(u,b)){
        best=b;bestScore=score;
      }
    }
    return best;
  }
  migrateLegacyRegiments(){migrateLegacyRegiments(this,UNIT_DEFS,BUILD_DEFS);return this;}
  interruptAction(u){
    if(u.standardAction)BattleStandards.cancelStandard(this,u.id);
    if(['guard','raising'].includes(u.shieldGuard))u.shieldLowerUntil=this.time+.14;
    if(u.reload){checkpointReload(u.reload);u.reloading=false;u.cooldown=u.reload.duration-u.reload.progress;}
    u.crossbowAim=null;u.tacticalFlank=null;u.tacticalApproachAt=0;u.attackVisual=null;u.attackAnim=0;u.braceTime=0;u.spearState=this.unitDefinition(u).spearBrace?'moving':undefined;
    u.shieldGuard='lowered';u.shieldGuardTime=0;u.shieldBraceUntil=0;
  }
  updateCrossbowReload(u,dt){
    if(!u.reload){u.reloading=false;u.crossbowState=u.crossbowAim?'aiming':'loaded';return;}
    const drift=Math.hypot(u.x-(u.reloadX??u.x),u.y-(u.reloadY??u.y));
    const ordered=['move','advance','expand','patrol','retreat'].includes(u.order?.mode)&&Math.hypot(u.x-u.order.x,u.y-u.order.y)>.22;
    // Collision jitter does not erase a loading stage; meaningful displacement,
    // commanded travel and knockback do. Work never advances while walking.
    const moving=ordered||Math.hypot(u.vx||0,u.vy||0)>.18||u.knockT>0||u.shockUntil>this.time||u.dragonPanicUntil>this.time||drift>.06;
    u.reloadX=u.x;u.reloadY=u.y;u.reloading=!moving;
    if(moving)checkpointReload(u.reload);
    else if(advanceReload(u.reload,dt*heroActionRate(this,u,'reload'))){u.reload=null;u.reloading=false;u.cooldown=0;u.crossbowState='loaded';return;}
    u.crossbowState=u.reloading?u.reload.stage:'unloaded';u.cooldown=Math.max(0,u.reload.duration-u.reload.progress);
  }
  rangedMiss(u,target,d){
    if(!UNIT_DEFS[target.type])return false;
    let risk=0;
    if(d.crossbow&&!u.onWall&&target.type!=='dragon'){
      // Resolve at release only. The same bucket query handles allied armies
      // and narrow gaps, without checking all sight lines every frame.
      const dx=target.x-u.x,dy=target.y-u.y,len=Math.hypot(dx,dy)||1;
      this.hash.visit(u.x+dx/2,u.y+dy/2,len/2+.3,ally=>{
        if(risk>=.5||ally===u||ally.hp<=0||ally.onWall||!this.allied(u.team,ally.team))return;
        const ax=ally.x-u.x,ay=ally.y-u.y,along=(ax*dx+ay*dy)/len;
        if(along>.12&&along<len-.12&&Math.abs(ax*dy-ay*dx)<len*ally.radius*.85)risk+=.25;
      });
    }else if(!d.crossbow&&Math.hypot(u.vx,u.vy)>.18)risk=.12;
    if(!risk)return false;
    // A local sequence keeps missed shots independent of world/AI randomness.
    u.riskyShots=(u.riskyShots||0)+1;
    return ((Math.imul(u.id,0x9e3779b1)+Math.imul(u.riskyShots,0x6c8e9cf5))>>>0)/4294967296<risk;
  }
  updateCrossbowAim(u,dt){
    const aim=u.crossbowAim;if(!aim)return;
    const target=this.byId.get(aim.targetId);
    if(u.reload||u.knockT>0||u.shockUntil>this.time||Math.hypot(u.vx||0,u.vy||0)>.18||!target||target.hp<=0||!this.hostile(u.team,target.team)||!this.canAttackFacing(u,target)||Math.hypot(target.x-u.x,target.y-u.y)>this.unitRange(u)+(BUILD_DEFS[target.type]?this.buildingRadius(target):.07)||!this.combatTerrain.canShoot(u,target)){u.crossbowAim=null;return;}
    const dx=target.x-u.x,dy=target.y-u.y,length=Math.hypot(dx,dy)||1;
    if((dx*(u.facingX||0)+dy*(u.facingY||0))/length<(u.type==='hero'?.9:.5)){aim.elapsed=0;return;}
    aim.elapsed+=dt*heroActionRate(this,u,'aim');
    if(aim.elapsed>=.12)this.attack(u,target,true);
  }
  attack(u,target,release=false){
    if(u.dragonPanicUntil>this.time||u.standardAction?.phase==='handling'||u.type==='supply_wagon'||u.type==='mantlet'||u.type==='ram'&&target.fort&&!(u.deployment>=1))return;
    if(u.hp<=0||target.hp<=0||target.remembered||!this.hostile(u.team,target.team)||!this.isVisibleTo(u.team,target)||u.shockUntil>this.time||!this.canAttackFacing(u,target)||(this.isRanged(u)||u.type==='beacon_engineer'||UNIT_DEFS[u.type].lanceChampion)&&!this.combatTerrain.canShoot(u,target))return;
    const d=this.unitDefinition(u);
    if(d.setupSeconds){
      const ready=u.trebuchetState?u.trebuchetState==='deployed':(u.setupProgress||0)>=d.setupSeconds;
      if(!ready||Math.hypot(u.vx||0,u.vy||0)>.03||u.knockT>0)return;
    }
    if(d.crossbow&&(u.reload||u.knockT>0||Math.hypot(u.vx||0,u.vy||0)>.03))return;
    if(d.crossbow&&release){const dx=target.x-u.x,dy=target.y-u.y,length=Math.hypot(dx,dy)||1;if((dx*(u.facingX||0)+dy*(u.facingY||0))/length<(u.type==='hero'?.9:.5))return;}
    if(u.type==='hero'&&d.ranged){const dx=target.x-u.x,dy=target.y-u.y,l=Math.hypot(dx,dy)||1;if((dx*u.facingX+dy*u.facingY)/l<.9||Math.hypot(u.vx||0,u.vy||0)>.03)return;}
    if(d.crossbow&&!release){u.crossbowAim??={targetId:target.id,elapsed:0};u.crossbowState='aiming';return;}
    if(d.crossbow){if(!u.crossbowAim)return;u.crossbowAim=null;}
    if(this.config.fogOfWar)this.vision.giveAwayPosition(u,target.team);
    const s=this.teams[u.team],heroWeapon=this.isRanged(u)||this.unitClass(u)==='siege'?heroWeaponMultiplier(this,u,target,{projectile:true}):1;let amount=d.damage*this.upgradeMultiplier('weapons',s.upgrades.weapons)*(u.elite?1.35:1)*heroWeapon,counter=1;this.stats.battles++;
    if(this.unitClass(u)==='infantry'&&this.unitClass(target)==='cavalry')counter=d.spearBrace?(d.weaponKind==='pike'?2.5:u.type==='bridge_warden'?2.15:2):d.spearWeapon?2:1.55;
    if(this.isRanged(u)&&!d.crossbow&&this.unitClass(target)==='infantry'){
      counter=(u.type==='archer'||u.type==='freefolk_archer'||u.type==='freefolk_slinger')&&UNIT_DEFS[target.type].shieldType?(UNIT_DEFS[target.type].shieldBearer?.72:1):1.3;
    }
    if(this.unitClass(u)==='cavalry'&&!d.ranged&&this.unitClass(target)==='archer')counter=1.65;
    // Impact is resolved by swept physical contact, separately from weapon strikes.
    // A rider can strike while galloping, spending momentum on each weapon attack.
    if(this.unitClass(u)==='cavalry'&&u.charging)u.momentum=Math.max(0,u.momentum-.04);
    const building=!!BUILD_DEFS[target.type];if(building)amount*=this.unitClass(u)==='siege'?3:this.isRanged(u)?.5:.8;
    const disciplined=s.sigil==='huntsman'&&this.unitClass(u)==='infantry'&&u.order?.formation==='line',woodland=s.sigil==='frog'&&this.unitClass(u)==='archer'&&this.tileAt(u.x,u.y)?.terrain==='forest';amount*=counter;if(d.hammer&&!building&&this.isSpearBraced(target,{x:target.x-u.x,y:target.y-u.y}))amount*=1.25;u.cooldown=d.rate/(!d.crossbow&&(disciplined||woodland)?1.15:1);u.attackAnim=1;
    // Formed, stationary archers release in a shared cadence. The first
    // arrow is immediate and subsequent reloads converge on the next volley.
    if((u.type==='archer'||u.type==='freefolk_archer')&&(u.order?.mode==='hold'||this.hasFacingOrder(u))&&Math.hypot(u.vx,u.vy)<.18){
      const ready=this.time+u.cooldown;
      u.cooldown+=Math.min(.35,Math.ceil((ready-.05)/d.rate)*d.rate-ready);
    }
    const visualDX=target.x-u.x,visualDY=target.y-u.y,visualDistance=Math.hypot(visualDX,visualDY)||1;u.attackVisual={at:this.time,elapsed:0,faceX:u.facingX,faceY:u.facingY,cycle:u.cooldown,dx:visualDX/visualDistance,dy:visualDY/visualDistance,distance:visualDistance,action:d.crossbow||this.isRanged(u)?'fire':d.weaponKind==='halberd'?((u.weaponSwings=(u.weaponSwings||0)+1)%2===0?'swing':'thrust'):'thrust'};
    if(d.crossbow){u.reload={progress:0,duration:u.cooldown,baseDuration:d.rate,stage:'lower',completedStage:-1};u.reloading=true;u.crossbowState='fire';u.reloadX=u.x;u.reloadY=u.y;}
    if(u.type==='dragon'){
      this.breatheFire(u,target,d.damage*this.upgradeMultiplier('weapons',s.upgrades.weapons)*heroWeapon*(u.elite?1.35:1));
      return;
    }
    if(this.isRanged(u)||this.unitClass(u)==='siege'){
      const type=d.projectile||(u.type==='beacon_engineer'?'bolt':this.unitClass(u)==='siege'?'rock':'arrow');
      const duration=projectileFlightDuration(type,u.type,Math.sqrt(ds(u,target)));
      const miss=(d.crossbow||type==='arrow'||type==='sling')&&this.rangedMiss(u,target,d);
      if(u.type==='saltwind_axethrower'&&!(u.saltwindSprintReadyAt>this.time)){
        u.saltwindSprintUntil=this.time+3;
        u.saltwindSprintReadyAt=this.time+60;
      }
      const offset=miss?(u.id%2?1:-1)*(.4+(target.radius||0)):0;
      this.projectiles.push({sx:u.x,sy:u.y,x:u.x,y:u.y,tx:target.x-offset*visualDY/visualDistance,ty:target.y+offset*visualDX/visualDistance,t:0,duration,type,team:u.team,target:miss?null:target.id,sourceId:u.id,sourceType:u.type,crossbow:!!d.crossbow,cavalryBonus:d.cavalryBonus||1,held:u.order?.mode==='hold',weaponScale:this.upgradeMultiplier('weapons',s.upgrades.weapons),damage:amount,siegeBaseDamage:d.damage*this.upgradeMultiplier('weapons',s.upgrades.weapons)*(u.elite?1.35:1)*heroWeapon,venom:this.isRanged(u)&&u.venomUntil>this.time,piercing:u.type==='beacon_engineer',splash:this.unitClass(u)==='siege'&&u.type!=='beacon_engineer'?(d.splashRadius||1.3):0});
    }else{const source=this.unitSource(u);if(u.type==='bear_mauler'){u.maulSwings=(u.maulSwings||0)+1;source.cleaveReady=u.maulSwings%3===0;}this.damage(target,amount,source);if(d.hammer)this.heavyImpact(u,target);if(u.type==='giant'){
      const center={x:target.x,y:target.y},radius=d.splashRadius;
      const shove=(foe,travel)=>{
        if(!UNIT_DEFS[foe.type]||foe.hp<=0||!this.hostile(u.team,foe.team))return;
        let dx=foe.x-u.x,dy=foe.y-u.y,length=Math.hypot(dx,dy);if(length<.00001){const angle=foe.id*2.399963;dx=Math.cos(angle);dy=Math.sin(angle);length=1;}
        const kind=this.unitClass(foe),mass=foe.type==='giant'?.35:kind==='hero'?.5:kind==='siege'?.4:kind==='cavalry'?.7:1,front=-(dx*(foe.facingX||0)+dy*(foe.facingY||0))/length>.5,shield=UNIT_DEFS[foe.type].shieldType&&foe.shieldGuard==='guard'&&front?(UNIT_DEFS[foe.type].shieldType==='heavy'?.55:.85):1,duration=.42,kick=travel*mass*shield*this.knockbackFactor(foe,front)*2/duration;
        foe.knockVX=dx/length*kick;foe.knockVY=dy/length*kick;foe.knockT=duration;foe.knockDuration=duration;if(kind==='cavalry')this.stopCharge(foe);
      };
      shove(target,1.3);
      this.hash.visit(center.x,center.y,radius,foe=>{if(foe!==target&&foe.hp>0&&this.hostile(u.team,foe.team)&&ds(foe,center)<=radius*radius){this.damage(foe,amount*.65,{...source,secondary:true,impactKind:'cleave'});shove(foe,1);}});
      this.specialCue('cleave',center,u.team);if(this.effects.length<230)this.effects.push({...center,type:'explosion',life:.3,maxLife:.3,team:u.team,radius,strength:.45});
    }if(this.effects.length<180&&this.random()<.35)this.effects.push({x:(u.x+target.x)/2,y:(u.y+target.y)/2,type:'hit',life:.22,maxLife:.22,team:u.team});}
  }

  boltImpact(u,source,blocked){
    const dx=source.travelX,dy=source.travelY,length=Math.hypot(dx,dy);
    if(!(length>.001))return;
    if(!blocked&&this.effects.length<180){
      this.effects.push({type:'boltImpact',x:u.x,y:u.y,dx:dx/length,dy:dy/length,team:source.team,life:.18,maxLife:.18});
    }
    // Brief physical displacement, independent of stun and charge state.
    // A simultaneous volley cannot stack pushes or replace a heavier impact.
    if(u.knockT>0||u.boltRecoilUntil>this.time||u.onWall||u.order?.postId||trebuchetAnchored(u)||u.type==='dragon'||UNIT_DEFS[u.type].train)return;
    const kind=this.unitClass(u),mass=u.type==='giant'?.22:kind==='hero'||kind==='siege'?.35:kind==='cavalry'?.55:1;
    const front=dx*u.facingX+dy*u.facingY<-.5*length;
    const travel=.145*mass*(blocked?.28:1)*this.knockbackFactor(u,front);
    u.boltRecoil={x:dx/length*travel,y:dy/length*travel,remaining:.15};
    u.boltRecoilUntil=this.time+.4;
  }
  heavyImpact(attacker,target,travel=1.15){
    const dx=target.x-attacker.x,dy=target.y-attacker.y,length=Math.hypot(dx,dy)||1;
    if(this.effects.length<230)this.effects.push({x:target.x,y:target.y,type:'hammerImpact',life:.48,maxLife:.48,team:attacker.team,dx:dx/length,dy:dy/length});
    if(!UNIT_DEFS[target.type]||target.hp<=0)return;
    const kind=this.unitClass(target),front=-(dx*(target.facingX||0)+dy*(target.facingY||0))/length>.5;
    const braced=this.isSpearBraced(target,{x:dx/length,y:dy/length}),mass=target.type==='giant'?.25:kind==='hero'?.4:kind==='siege'?.35:kind==='cavalry'?.6:1;
    const resistance=(braced?.3:1)*(UNIT_DEFS[target.type].shieldType&&target.shieldGuard==='guard'&&front?(UNIT_DEFS[target.type].shieldType==='heavy'?.45:.8):1)*this.knockbackFactor(target,front),duration=.38,kick=travel*mass*resistance*2/duration;
    target.knockVX=dx/length*kick;target.knockVY=dy/length*kick;target.knockT=duration;target.knockDuration=duration;
    if(kind==='cavalry')this.stopCharge(target);
  }
  applyCavalryMotion(u,wantVX,wantVY,dt,returnGoal=null){
    wantVX=Number.isFinite(wantVX)?wantVX:0;wantVY=Number.isFinite(wantVY)?wantVY:0;dt=clamp(Number.isFinite(dt)?dt:0,0,.06);
    if(this.unitClass(u)!=='cavalry')return {x:wantVX,y:wantVY};
    const base=UNIT_DEFS[u.type].speed,currentVX=Number.isFinite(u.motionVX)?u.motionVX:(u.vx||0),currentVY=Number.isFinite(u.motionVY)?u.motionVY:(u.vy||0),speed=Math.hypot(currentVX,currentVY);
    let wantedSpeed=Math.hypot(wantVX,wantVY),angle=speed>.025?Math.atan2(currentVY,currentVX):this.hasFacingOrder(u)&&Math.hypot(wantVX,wantVY)>.001?Math.atan2(wantVY,wantVX):Math.atan2(u.facingY??u.chargeDir?.y??0,u.facingX??u.chargeDir?.x??1),wantedAngle=wantedSpeed>.001?Math.atan2(wantVY,wantVX):angle;
    if(u.charging&&u.chargeDir)wantedAngle=Math.atan2(u.chargeDir.y,u.chargeDir.x);
    let delta=Math.atan2(Math.sin(wantedAngle-angle),Math.cos(wantedAngle-angle));
    // Horses preserve pace through gentle curves. Sharp turns spend speed,
    // and moving riders can rotate only about two radians per second.
    const withdrawing=!!UNIT_DEFS[u.type].lanceChampion&&u.order?.mode==='move',bend=Math.abs(delta),turnRate=(2+6*(1-clamp(speed/base,0,1)))*(withdrawing?1.5:1);
    if(!u.charging&&wantedSpeed>.001){const turnFactor=bend<=.35?1:bend<=1.2?1-(bend-.35)/.85*.45:bend<=2.3?.55-(bend-1.2)/1.1*.41:.08;wantedSpeed*=withdrawing?Math.max(.35,turnFactor):turnFactor;}
    angle+=clamp(delta,-turnRate*dt,turnRate*dt);
    const order=returnGoal||u.order,arriving=order&&!u.charging&&(!u.target||order.mode==='move');
    let goalX=0,goalY=0,goalDistance=Infinity;
    if(arriving){
      goalX=order.x-u.x;goalY=order.y-u.y;goalDistance=Math.hypot(goalX,goalY);
      // Brake toward the file's speed while it moves. Only a fixed
      // destination needs the final tenth of a tile to come to rest.
      const pace=order.mode==='advance'&&order.advanceSpeed>0?order.advanceSpeed:0;
      const runway=Math.max(0,goalDistance-(pace?pace*dt:.1));
      wantedSpeed=Math.min(wantedSpeed,Math.sqrt(pace*pace+14*runway));
    }
    // Even a full gallop can be reined in within roughly a third of a cell.
    const stopping=wantedSpeed<.001,brake=stopping?Math.max(7,u.motionBraking||0,speed*speed/.72):7,change=(wantedSpeed>speed?5:brake)*dt;
    u.motionBraking=stopping?brake:0;
    let nextSpeed=wantedSpeed>speed?Math.min(wantedSpeed,speed+change):Math.max(wantedSpeed,speed-change);
    const facingX=Math.cos(angle),facingY=Math.sin(angle);
    if(arriving&&dt>0){const forward=goalX*facingX+goalY*facingY;if(forward>0&&forward<nextSpeed*dt)nextSpeed=forward/dt;}
    let vx=facingX*nextSpeed,vy=facingY*nextSpeed;
    if(u.x<=1.23&&vx<0||u.x>=this.W-1.23&&vx>0)vx=0;if(u.y<=1.23&&vy<0||u.y>=this.H-1.23&&vy>0)vy=0;
    if(nextSpeed<.002){vx=0;vy=0;}
    u.motionVX=vx;u.motionVY=vy;u.motionSpeed=Math.hypot(vx,vy);if(!this.hasFacingOrder(u)||u.dragonPanicUntil>this.time){u.facingX=facingX;u.facingY=facingY;}
    return {x:vx,y:vy};
  }

  stopCharge(u){
    if(u.charging&&UNIT_DEFS[u.type].lanceChampion&&u.championChargeHit&&!this.isHuman(u.team)&&u.order?.mode==='attack')u.championCyclePending=true;
    if(u.charging)u.chargeCooldown=Math.max(u.chargeCooldown||0,3);
    u.charging=false;u.momentum=0;u.charge=0;u.chargeRunup=0;u.chargeTravel=0;u.chargeSpeed=0;u.chargeElapsed=0;
  }
  beginCharge(u,target){
    if(UNIT_DEFS[u.type].noCharge)return;
    u.championChargeHit=false;
    u.charging=true;u.momentum=clamp(u.momentum,.86,1);u.chargeElapsed=0;u.chargeSpeed=UNIT_DEFS[u.type].speed*(1+.85*u.momentum);
    if(UNIT_DEFS[u.type].lanceChampion)u.lanceFirstStrike=true;
    const breakthrough=u.type==='thorn_lancer'?6.4:4.8;u.chargeEnd={x:target.x+u.chargeDir.x*breakthrough,y:target.y+u.chargeDir.y*breakthrough};
    for(const [id,time]of u.chargeHits)if(this.time-time>2.8)u.chargeHits.delete(id);
    if(u.spearContacts)for(const [id,time]of u.spearContacts)if(this.time-time>2.8)u.spearContacts.delete(id);
  }
  shieldContact(e,dir,dot){
    if(this.unitClass(e)!=='infantry'||!UNIT_DEFS[e.type].shieldType||e.knockT>0||e.shockUntil>this.time||e.dragonPanicUntil>this.time)return null;
    if(dot>.5)return {guard:.9}; // 10% off normal rear charge damage
    if(dot>-.5)return null;
    if(e.shieldGuard!=='guard')return e.shieldGuard==='raising'?{guard:.65}:null;
    const ready=this.formationSettled(e)&&Math.hypot(e.vx,e.vy)<.18;
    const wall=e.order?.tactic==='shield'||e.order?.formationPreset==='shield';
    const supports=[];
    if(ready&&e.order?.formation!=='spread'&&(e.integrity??100)>=50){
      this.hash.visit(e.x,e.y,.85,ally=>{
        if(ally===e||ally.team!==e.team||ally.hp<=0||ally.shieldGuard!=='guard'||ally.knockT>0||
          this.unitClass(ally)!=='infantry'||!this.formationSettled(ally)||ds(e,ally)>.85**2||
          ally.facingX*dir.x+ally.facingY*dir.y>-.7)return;
        // A file of lone swordsmen is not a wall. Neighbours must physically
        // cover one of the defender's shoulders, in a common rank.
        const ax=ally.x-e.x,ay=ally.y-e.y;
        if(Math.abs(ax*dir.x+ay*dir.y)<.32&&Math.abs(ax*dir.y-ay*dir.x)>.22)supports.push(ally);
      });
    }
    if(!supports.length)return {guard:ready?.45:.65,loss:UNIT_DEFS[e.type].shieldBearer?.34:.06};
    const braced=wall&&dot<=-Math.SQRT1_2&&e.shieldBraceUntil>this.time;
    return {guard:braced?.1:.25,loss:braced?1:.57,braced,supports};
  }
  repelCharge(horse,guard,dir){
    this.stopCharge(horse);
    horse.chargeBlockedUntil=this.time+1.05;horse.shockUntil=this.time+.42;
    horse.motionVX=horse.motionVY=0;
    horse.knockVX=-dir.x*1.7;horse.knockVY=-dir.y*1.7;
    horse.knockT=horse.knockDuration=.24;
    if(this.effects.length<220)this.effects.push({type:'braceImpact',team:guard.team,x:guard.x,y:guard.y,dx:dir.x,dy:dir.y,life:.45,maxLife:.45});
  }
  chargeContact(u,oldX,oldY,dt){
    if(!u.charging)return;this.interceptSpears(u,oldX,oldY);if(!u.charging)return;const dx=u.x-oldX,dy=u.y-oldY,length2=dx*dx+dy*dy,dir=u.chargeDir;
    const alongPoint=p=>length2>1e-9?clamp(((p.x-oldX)*dx+(p.y-oldY)*dy)/length2,0,1):0;
    // A solid building consumes the charge; horses never tunnel through a fort.
    for(const b of this.buildings){if(b.hp<=0)continue;const t=alongPoint(b),px=oldX+dx*t,py=oldY+dy*t,rad=this.buildingRadius(b)+UNIT_DEFS[u.type].radius+.06;
      if((px-b.x)**2+(py-b.y)**2<rad*rad){const distance=Math.hypot(oldX-b.x,oldY-b.y)||1;u.x=b.x+(oldX-b.x)/distance*(rad+.015);u.y=b.y+(oldY-b.y)/distance*(rad+.015);this.bound(u);this.stopCharge(u);return;}
    }
    const champion=!!UNIT_DEFS[u.type].lanceChampion,reach=champion?UNIT_DEFS[u.type].range:0,hitDX=dx+dir.x*reach,hitDY=dy+dir.y*reach,hitLength2=hitDX*hitDX+hitDY*hitDY;
    const hitAlong=p=>hitLength2>1e-9?clamp(((p.x-oldX)*hitDX+(p.y-oldY)*hitDY)/hitLength2,0,1):0;
    const hits=[];
    this.hash.visit(oldX+hitDX/2,oldY+hitDY/2,.72+Math.sqrt(hitLength2),e=>{
      if(!this.hostile(e.team,u.team)||e.hp<=0||(u.chargeHits.get(e.id)??-Infinity)>this.time-2.8)return;
      if(champion&&!this.combatTerrain.canShoot(u,e))return;
      if((e.x-oldX)*dir.x+(e.y-oldY)*dir.y<-.18)return;
      const t=hitAlong(e),px=oldX+hitDX*t,py=oldY+hitDY*t,rad=UNIT_DEFS[u.type].radius+UNIT_DEFS[e.type].radius+.085;
      if((px-e.x)**2+(py-e.y)**2<=rad*rad)hits.push({e,t});
    });
    hits.sort((a,b)=>a.t-b.t||a.e.id-b.e.id);
    for(const {e}of hits){
      if(!u.charging||u.momentum<.18||u.hp<=0)break;if(e.hp<=0)continue;
      const power=u.momentum,ex=e.braceDir?.x??e.facingX??0,ey=e.braceDir?.y??e.facingY??0,faceLength=Math.hypot(ex,ey)||1,dot=(ex*dir.x+ey*dir.y)/faceLength;
      const frontal=dot<-.4,rear=dot>.5,flank=!frontal&&!rear;
      const braced=this.unitClass(e)==='infantry'&&this.formationSettled(e)&&Math.hypot(e.vx||0,e.vy||0)<.45&&frontal,lancer=u.type==='thorn_lancer';
      const shield=this.shieldContact(e,dir,dot);
      const resistance=shield?1:braced?.78:this.unitClass(e)==='hero'?.6:this.unitClass(e)==='siege'?.65:this.unitClass(e)==='cavalry'?.78:this.unitClass(e)==='archer'?1.12:.95;
      const cost=(braced?.2:this.unitClass(e)==='infantry'?.16:this.unitClass(e)==='hero'?.4:this.unitClass(e)==='siege'?.35:this.unitClass(e)==='cavalry'?.28:.105)*(rear?.45:flank?.75:1)*(this.teams[u.team].sigil==='stag'?.75:1)*(u.stormUntil>this.time?.75:1)*(lancer?.65:1);
      // Passing a shield's edge helps a little. Keep frontal bracing, rear
      // contacts and sustained weapon damage on their existing rules.
      const hasShield=UNIT_DEFS[e.type].shieldType;
      const angleBonus=flank?(hasShield?1.04:1.2):rear&&(shield||!hasShield)?1.45:1;
      const firstLance=champion&&u.lanceFirstStrike,amount=(24+62*power)*this.upgradeMultiplier('weapons',this.teams[u.team].upgrades.weapons)*resistance*angleBonus*(lancer?1.2:1)*(lancer&&braced&&!shield?.supports?1.25:1)*(champion?(firstLance?1.8:.5):1);
      if(champion){u.lanceFirstStrike=false;u.championChargeHit=true;}
      const impact={...this.unitSource(u,'charge'),originX:e.x-dir.x,originY:e.y-dir.y,chargeGuard:shield?.guard};
      const before=e.hp;
      u.chargeHits.set(e.id,this.time);this.damage(e,amount,impact);this.stats.chargeImpacts++;
      if(shield?.supports){
        const share=(before-Math.max(0,e.hp))*.16/shield.supports.length;
        for(const ally of shield.supports)this.damage(ally,share,{...impact,secondary:true});
      }
      if(u.type==='cavalry')u.attackVisual={at:this.time,elapsed:0,faceX:u.facingX,faceY:u.facingY,cycle:.4,dx:dir.x,dy:dir.y,distance:Math.hypot(e.x-u.x,e.y-u.y),action:'charge'};
      if(u.type==='storm_rider'&&e.hp>0&&!shield?.braced){e.shockUntil=this.time+.65;this.specialCue('shock',e,u.team);}
      const distance=(braced?.6+.5*power:this.unitClass(e)==='archer'?1.1+1.05*power:this.unitClass(e)==='infantry'?.8+.85*power:this.unitClass(e)==='hero'?.35+.3*power:this.unitClass(e)==='siege'?.3+.2*power:.7+.65*power)*this.knockbackFactor(e,frontal)*(this.teams[u.team].sigil==='stag'?1.2:1)*(lancer?1.3:1)*(firstLance?1.5:1)*(shield?shield.guard:UNIT_DEFS[e.type].shieldType&&e.shieldGuard==='guard'&&frontal?.8:1);
      const lateral=(e.x-u.x)*-dir.y+(e.y-u.y)*dir.x,side=Math.abs(lateral)>.04?Math.sign(lateral):e.id%2?1:-1,scatter=braced?.45:this.unitClass(e)==='archer'?.9:this.unitClass(e)==='infantry'?.72:.45;
      const kickX=dir.x-dir.y*side*scatter,kickY=dir.y+dir.x*side*scatter,kickLength=Math.hypot(kickX,kickY);
      const duration=.5,kick=Math.min(11,distance*2/duration),blend=e.knockT>0?.6:1;
      if(!shield?.braced){e.knockVX=(e.knockVX||0)*(1-blend)+kickX/kickLength*kick*blend;e.knockVY=(e.knockVY||0)*(1-blend)+kickY/kickLength*kick*blend;e.knockT=duration;e.knockDuration=duration;}
      if(this.unitClass(e)==='cavalry'&&e.charging)this.stopCharge(e);
      if(shield?.braced&&e.hp>0){
        // A shield stops a body at contact. Unlike a pike, there is no
        // interception or retaliation at reach.
        this.repelCharge(u,e,dir);
        break;
      }
      u.momentum=Math.max(0,u.momentum-cost-(shield?.loss||0));u.attackAnim=Math.max(u.attackAnim,.8);
      if(this.effects.length<220)this.effects.push({type:'chargeImpact',x:e.x,y:e.y,dx:dir.x,dy:dir.y,life:.48,maxLife:.48,team:u.team,strength:power});
      if(u.momentum<.18)this.stopCharge(u);
    }
    if(u.charging){u.momentum=Math.max(0,u.momentum-dt*.04);u.chargeElapsed+=dt;const end=u.chargeEnd,passed=end&&(u.x-end.x)*dir.x+(u.y-end.y)*dir.y>=0;if(u.momentum<.18||passed||u.chargeElapsed>4.5)this.stopCharge(u);}
  }
  isSpearBraced(u,chargeDir){
    const facing=u.braceDir||{x:u.facingX,y:u.facingY},len=Math.hypot(chargeDir.x,chargeDir.y)||1;
    return !!(UNIT_DEFS[u.type]?.spearBrace&&u.hp>0&&this.formationSettled(u)&&(u.braceTime||0)>=heroSettleDuration(this,u,.5)-1e-7&&!(u.knockT>0)&&!(u.shockUntil>this.time)&&Math.hypot(u.vx||0,u.vy||0)<.18&&facing&&facing.x*chargeDir.x/len+facing.y*chargeDir.y/len<=-Math.SQRT1_2);
  }
  spearLaneClear(defender,point){
    if(!this.navigation.clearSegment(defender,point,.025))return false;
    const dx=point.x-defender.x,dy=point.y-defender.y,length2=dx*dx+dy*dy;
    if(length2<.01)return true;
    for(const b of this.buildings){if(b.hp<=0)continue;const t=clamp(((b.x-defender.x)*dx+(b.y-defender.y)*dy)/length2,0,1);if((b.x-defender.x-dx*t)**2+(b.y-defender.y-dy*t)**2<(this.buildingRadius(b)+.03)**2)return false;}
    let blocked=false,alignedRanks=0;
    this.hash.visit(defender.x+dx/2,defender.y+dy/2,Math.sqrt(length2)/2+.4,o=>{
      if(blocked||o===defender||o.hp<=0||o.team!==defender.team)return;
      const t=((o.x-defender.x)*dx+(o.y-defender.y)*dy)/length2;
      if(t<=.07||t>=1)return;
      const side=Math.abs((o.x-defender.x)*dy-(o.y-defender.y)*dx)/Math.sqrt(length2);
      if(side>o.radius*.7+.025)return;
      const paired=UNIT_DEFS[o.type].spearBrace&&(o.facingX*defender.facingX+o.facingY*defender.facingY)>.9&&o.order?.formation!=='spread';
      // Shafts can pass through the authored staggered shoulder lanes of up to
      // three aligned spear ranks, never arbitrary friendly bodies or walls.
      if(paired&&++alignedRanks<=3)return;blocked=true;
    });return !blocked;
  }
  interceptSpears(horse,oldX,oldY){
    const dx=horse.x-oldX,dy=horse.y-oldY,speed=Math.hypot(dx,dy);if(speed<1e-7)return;
    const dir={x:dx/speed,y:dy/speed},hits=[];horse.spearContacts??=new Map();
    this.hash.visit((oldX+horse.x)/2,(oldY+horse.y)/2,2.6+speed,e=>{
      const d=UNIT_DEFS[e.type];
      if(e.hp<=0||!this.hostile(e.team,horse.team))return;
      if(d?.shieldType&&this.unitClass(e)==='infantry'&&!d.spearBrace){
        const ax=e.x-oldX,ay=e.y-oldY;
        // Reuse the swept charge query. Only a rider actually bearing down
        // on this rank can trigger the automatic brace.
        if(ax*dir.x+ay*dir.y>0&&Math.abs(ax*dir.y-ay*dir.x)<1.1&&ax*ax+ay*ay<2.65**2&&
          e.facingX*dir.x+e.facingY*dir.y<-.5&&!e.knockT&&!(e.shockUntil>this.time)&&this.isVisibleTo(e.team,horse)){
          if(!(e.shieldBraceUntil>this.time)&&this.effects.length<150)this.effects.push({type:'dust',x:e.x,y:e.y,team:e.team,life:.3,maxLife:.3});
          e.shieldBraceUntil=this.time+.28;
        }
      }
      if(!d?.spearBrace||(horse.spearContacts.get(e.id)??-Infinity)>this.time-2.8)return;
      if((e.facingX*dir.x+e.facingY*dir.y)>-Math.SQRT1_2||e.knockT>0||e.shockUntil>this.time)return;
      const full=this.isSpearBraced(e,dir),presented=full||e.spearState==='lowering'||e.order?.mode==='advance'||e.backpedaling;
      if(!presented)return;
      const contact=sweptWeaponContact({x:oldX,y:oldY},horse,e,d.weaponReach||d.range,horse.radius+.055);
      if(contact&&this.spearLaneClear(e,contact))hits.push({e,contact,full});
    },horse.team,false,true);
    hits.sort((a,b)=>a.contact.t-b.contact.t||a.e.id-b.e.id);
    for(const {e,contact,full}of hits){
      if(horse.hp<=0)break;
      const d=UNIT_DEFS[e.type],power=horse.momentum||0,reduction=full?(d.interception||.55):.3;
      horse.spearContacts.set(e.id,this.time);
      this.damage(horse,(full?34+26*power:18+12*power)*this.upgradeMultiplier('weapons',this.teams[e.team].upgrades.weapons),{...this.unitSource(e,'brace'),bracedContact:full,secondary:true});
      horse.momentum=Math.max(0,power*(1-reduction));horse.motionVX=(horse.motionVX||0)*(1-reduction);horse.motionVY=(horse.motionVY||0)*(1-reduction);
      e.attackVisual={at:this.time,faceX:e.facingX,faceY:e.facingY,cycle:.3,dx:e.facingX,dy:e.facingY,distance:d.weaponReach||d.range,action:'thrust'};
      if(full&&reduction>=.8){
        horse.chargeBlockedUntil=this.time+.9;horse.snaredUntil=this.time+(e.type==='dread_pike'?.9:.35);this.stopCharge(horse);
        horse.x=contact.x-dir.x*.015;horse.y=contact.y-dir.y*.015;horse.motionVX=horse.motionVY=0;
        horse.knockVX=-dir.x*1.4;horse.knockVY=-dir.y*1.4;horse.knockT=horse.knockDuration=.18;
      }else if(horse.momentum<.18&&horse.charging)this.stopCharge(horse);
      if(this.effects.length<220)this.effects.push({type:'braceImpact',x:contact.x,y:contact.y,dx:dir.x,dy:dir.y,life:.5,maxLife:.5,team:e.team});
      if(!horse.charging)break;
    }
  }
  aiCavalryApproach(u,target){
    const cached=u.tacticalFlank;
    if(cached&&cached.targetId===target.id&&cached.until>this.time&&Math.hypot(cached.x-u.x,cached.y-u.y)>.45)return cached;
    u.tacticalFlank=null;
    if(u.tacticalApproachAt>this.time&&u.tacticalApproachTarget===target.id)return target;
    u.tacticalApproachAt=this.time+.35;u.tacticalApproachTarget=target.id;
    let threat=null,best=Infinity;
    this.hash.visit(u.x,u.y,5,e=>{
      if(e.hp<=0||!this.hostile(u.team,e.team)||!this.isVisibleTo(u.team,e)||!UNIT_DEFS[e.type].spearBrace||e.spearState!=='braced')return;
      const travel=Math.hypot(target.x-u.x,target.y-u.y)||1,dx=(target.x-u.x)/travel,dy=(target.y-u.y)/travel;
      if(e.facingX*dx+e.facingY*dy>-Math.SQRT1_2)return;
      const contact=sweptWeaponContact(u,target,e,UNIT_DEFS[e.type].weaponReach||UNIT_DEFS[e.type].range,u.radius+.08);
      if(contact&&contact.t<best){best=contact.t;threat=e;}
    },u.team);
    if(!threat&&UNIT_DEFS[target.type]?.shieldType&&target.shieldGuard==='guard'){
      const dx=u.x-target.x,dy=u.y-target.y,length=Math.hypot(dx,dy)||1;
      if((dx*target.facingX+dy*target.facingY)/length>.5)threat=target;
    }
    if(!threat)return target;
    const fx=threat.facingX,fy=threat.facingY,offset=Math.max(1.5,(UNIT_DEFS[threat.type].weaponReach||1)*.9),options=[];
    for(const side of [-1,1]){
      const point=this.bound({x:threat.x-fy*side*offset+fx*.4,y:threat.y+fx*side*offset+fy*.4});
      if(!this.navigation.isClearPoint(point.x,point.y,u.radius)||!this.navigation.clearSegment(u,point,u.radius))continue;
      let risk=0;this.hash.visit(point.x,point.y,2.6,e=>{if(e.hp>0&&this.hostile(e.team,u.team)&&this.isVisibleTo(u.team,e)){const d=UNIT_DEFS[e.type];risk+=d.spearBrace&&e.spearState==='braced'?3:1;}},u.team);
      options.push({...point,score:Math.hypot(point.x-u.x,point.y-u.y)+risk*1.2,side});
    }
    options.sort((a,b)=>a.score-b.score||a.side-b.side);
    if(!options.length)return target;
    const point=options[0];u.tacticalFlank={x:point.x,y:point.y,targetId:target.id,until:this.time+2};return u.tacticalFlank;
  }
  updateDefensiveReadiness(u,dt,d=this.unitDefinition(u)){
    if(!d.spearBrace&&!d.shieldType||u.standardAction?.phase==='handling')return;
    const o=u.order||{},speed=Math.hypot(u.vx||0,u.vy||0),drift=Math.hypot(u.x-(u.readinessX??u.x),u.y-(u.readinessY??u.y));
    const disrupted=u.knockT>0||u.shockUntil>this.time||u.dragonPanicUntil>this.time||drift>.1;
    const desired=this.hasFacingOrder(u)?{x:o.facingX,y:o.facingY}:d.spearBrace&&u.braceDir;
    const aligned=!desired||(u.facingX*desired.x+u.facingY*desired.y)>.985;
    const planted=speed<.18&&aligned&&!disrupted&&this.formationSettled(u);
    if(d.spearBrace){
      if(disrupted){u.braceTime=0;u.spearState='disrupted';}
      else if(!aligned){u.braceTime=0;u.spearState='turning';}
      else if(!planted){u.braceTime=0;u.spearState=speed>.18?'moving':'forming';}
      else{u.braceDir={x:u.facingX,y:u.facingY};const settling=heroSettleDuration(this,u,.5);u.braceTime=Math.min(settling,(u.braceTime||0)+dt);u.spearState=u.braceTime>=settling-1e-7?'braced':'lowering';}
    }
    if(d.shieldType){
      const autoBrace=u.shieldBraceUntil>this.time&&speed<.18&&aligned&&!disrupted&&!o.slotBlocked;
      const spearBusy=d.spearBrace&&['lowering','braced'].includes(u.spearState),guard=(planted||autoBrace)&&d.authoredGuard&&!spearBusy&&!u.reloading&&!u.crossbowAim;
      const guardSeconds=heroSettleDuration(this,u,.3);u.shieldGuardTime=guard?Math.min(guardSeconds,(u.shieldGuardTime||0)+dt):0;
      const nextGuard=disrupted?'disrupted':guard?(u.shieldGuardTime>=guardSeconds?'guard':'raising'):'lowered';
      if(['guard','raising'].includes(u.shieldGuard)&&!['guard','raising'].includes(nextGuard))u.shieldLowerUntil=this.time+.14;
      u.shieldGuard=nextGuard;
    }
    u.readinessX=u.x;u.readinessY=u.y;
  }

  updateAftermath(dt){if(!this.paused&&Number.isFinite(dt)&&dt>0)this.aftermath.update(this.aftermath.time+dt);}
  update(dt){
    if(this.regimentSchemaVersion!==REGIMENT_SCHEMA)this.migrateLegacyRegiments();
    if(this.paused)return;dt=clamp(dt,0,.06);this.updateAftermath(dt);if(this.winner!==null)return;this.time+=dt;this.navigation.beginUpdate();this.hash.rebuild(this.units);this.vision?.update();
    for(const s of this.teams)if(s.alive){
      refreshManpowerRate(s);
      s.manpower=Math.min(s.manpowerCap,s.manpower+s.manpowerRate*dt);
      s.gold+=s.income*dt;if(!this.isHuman(s.id)){s.aiClock-=dt;if(s.aiClock<=0){this.ai(s);s.aiClock=this.aiRules.decision;}}
      if(s.heroTimer>0&&!this.mode.kingSurvival){s.heroTimer-=dt;if(s.heroTimer<=0){const keep=this.buildings.find(b=>b.team===s.id&&b.type==='keep'&&b.hp>0);if(keep){this.addUnit(s.id,'hero',keep.x+this.buildingRadius(keep)+.5,keep.y);this.event(`${heroProfile(s).name} returns.`,s.id);}}}
    }
    updateSieges(this,dt);
    Forts.updateForts(this,dt);
    this.updateBuildings(dt);if(this.winner!==null)return;this.updateUnits(dt);if(this.winner!==null)return;this.updateProjectiles(dt);if(this.winner!==null)return;this.updateHouseEffects(dt);this.updateStandards(dt);this.updateObjectives(dt);if(this.winner!==null)return;this.updateCastles(dt);this.teamOrders=this.teamOrders.filter(o=>o.expiresAt>this.time);
    for(const f of this.effects)f.life-=dt;this.effects=this.effects.filter(f=>f.life>0);if(this.effects.length>240)this.effects.splice(0,this.effects.length-240);
    this.captureClock+=dt;this.economyClock+=dt;this.cleanClock+=dt;
    if(this.captureClock>=.2){this.capture(this.captureClock);updateFarms(this,this.captureClock);this.captureClock=0;}
    if(this.economyClock>=1){this.recount();this.checkVictory();this.economyClock=0;}
    if(this.cleanClock>=.4){this.units=this.units.filter(u=>u.hp>0);this.buildings=this.buildings.filter(b=>b.hp>0);for(const [id,e]of this.byId)if(e.hp<=0)this.byId.delete(id);this.cleanClock=0;}
  }

  fireTower(b,d,s,watch){
    const defense=b.type==='keep'?HALL_LEVELS[b.level||1]:b.type==='tower'?TOWER_LEVELS[b.level||1]:d;
    const falcon=s.sigil==='falcon'&&b.type==='tower',guard=falcon&&s.buffs.falconUntil>this.time;
    const range=Forts.defensiveRange(b,defense.range)+(falcon?.7:0)+(guard?1.2:0);
    let target=null,best=range*range;
    this.hash.visit(b.x,b.y,range,u=>{
      if(!this.hostile(u.team,b.team)||u.hp<=0||!this.isVisibleTo(b.team,u))return;
      const distance=ds(b,u);
      if(distance<best&&this.combatTerrain.canShoot(b,u)){target=u;best=distance;}
    },b.team);
    if(!target)return;
    const damage=Forts.defensiveDamage(b,defense.damage)*this.upgradeMultiplier('weapons',s.upgrades.weapons);
    this.projectiles.push({sx:b.x,sy:b.y,x:b.x,y:b.y,tx:target.x,ty:target.y,t:0,duration:.34,type:'arrow',sourceType:b.type,team:b.team,target:target.id,damage,splash:0});
    b.cooldown=d.rate*(watch?2:1)/(guard?1.4:1)/(1+.08*((b.defenseLevel||1)-1));
  }
  trainingCost(b,d=BUILD_DEFS[b.type],unit=this.productionUnit(b),free=this.teams[b.team].cap-this.teams[b.team].count){
    if(free<=0)return 0;
    const n=Math.min(d.batch,Math.floor(free/(UNIT_DEFS[unit].supply||1)));
    let cost=n*manpowerCost(unit);
    if(b.type==='keep'&&b.cityLevel>=2){
      // City batches fill supply in spawn order. Bows come before specialists.
      const bows=Math.min(b.cityLevel>=3?2:1,free-n);
      cost+=bows;
      if(b.cityLevel>=4)cost+=Math.min(b.cityLevel===5?2:1,free-n-bows)*manpowerCost(this.houseContent(b.team).unit);
    }
    return cost;
  }
  trainingDemand(team=this.playerTeam??0){
    const s=this.teams[team];
    if(!s?.alive||s.count>=s.cap)return 0;
    let demand=0,dragon=0;
    for(const b of this.buildings){
      if(b.team!==team||b.hp<=0||b.recruitPriority==='stop')continue;
      const unit=this.productionUnit(b);
      if(!unit||!houseCanRecruit(unit,s.sigil)||unit==='dragon'&&this.byId.get(s.dragonId)?.hp>0)continue;
      const d=BUILD_DEFS[b.type],rate=this.trainingRate(b)*(b.rationedUntil>this.time?.42:1);
      const seconds=Math.max(d.interval/rate,UNIT_DEFS[unit].musterSeconds||0);
      const perMinute=this.trainingCost(b,d,unit,Infinity)*60/seconds;
      if(unit==='dragon')dragon=Math.max(dragon,perMinute);
      else demand+=perMinute;
    }
    return demand+dragon;
  }
  trainCompany(b,d=BUILD_DEFS[b.type]){
    const s=this.teams[b.team],unit=this.productionUnit(b);
    if(b.recruitPriority==='stop'||unit==='dragon'&&this.byId.get(s.dragonId)?.hp>0)return true;
    const cost=this.trainingCost(b,d,unit);
    if(!cost)return true;
    // False keeps the rest of this house's queue waiting behind the oldest
    // funded slot. Other houses and castle defenses continue independently.
    if(cost>s.manpower-(s.manpowerReserve||0))return false;
    const joined=this.spawnBatch(b,unit,d.batch);
    if(!joined)return true;
    s.manpower-=joined*manpowerCost(unit);
    b.spawnTimer=0;b.readySince=null;
    if(b.type==='keep'&&b.cityLevel>=2){
      s.manpower-=this.spawnBatch(b,s.sigil==='bone'?'freefolk_archer':'archer',b.cityLevel>=3?2:1);
      if(b.cityLevel>=4){
        const specialist=this.houseContent(b.team).unit;
        s.manpower-=this.spawnBatch(b,specialist,b.cityLevel===5?2:1)*manpowerCost(specialist);
      }
    }
    return true;
  }
  updateBuildings(dt){
    for(const b of this.buildings){if(b.hp<=0)continue;const d=BUILD_DEFS[b.type],s=this.teams[b.team];b.hit=Math.max(0,b.hit-dt);b.cooldown-=dt;if(b.musterCooldown>0)b.musterCooldown=Math.max(0,b.musterCooldown-dt);
      const unit=this.productionUnit(b);
      if(unit&&b.recruitPriority!=='stop'&&houseCanRecruit(unit,s.sigil)&&!(unit==='dragon'&&this.byId.get(s.dragonId)?.hp>0)){
        if(b.spawnTimer<d.interval||b.spawnTimer==null)b.spawnTimer=Math.min(d.interval,(b.spawnTimer||0)+dt*this.trainingRate(b)*(b.rationedUntil>this.time?.42:1));
        if(b.spawnTimer>=d.interval-1e-7&&s.cap-s.count>=(UNIT_DEFS[unit].supply||1)&&!(b.musterCooldown>0)){
          b.readySince??=this.time;
          if(s.manpower-(s.manpowerReserve||0)>=1)queueCompany(this,b);
        }
      }
      // The defense track pays for a small standing watch. Assigning troops
      // doubles its firing speed. Ordinary unstaffed wall posts stay silent.
      if(d.range&&b.cooldown<=0&&(!b.fort||b.progress>=1)){
        const watch=b.fort&&!b.manned&&d.tower&&b.defenseLevel>=2;
        if(!b.fort||b.manned||watch)this.fireTower(b,d,s,watch);
      }
      if(b.type==='keep'&&b.hp<b.maxHp&&this.time%1<dt&&!(b.rationedUntil>this.time))b.hp=Math.min(b.maxHp,b.hp+2);
    }
    trainQueuedCompanies(this);
  }
  buildingCollisionGrid(){
    const size=4,stride=Math.ceil(this.W/size)+2,bins=new Map(),padding=MAX_UNIT_RADIUS;
    // Each bucket retains the original building iteration order. Pruning
    // distant buildings therefore preserves every force and floating-point
    // addition, including keep upgrades, new construction and destroyed posts.
    for(const b of this.buildings){
      if(b.hp<=0||b.fort)continue;const radius=this.buildingRadius(b)+padding;
      for(let y=Math.floor((b.y-radius)/size);y<=Math.floor((b.y+radius)/size);y++)for(let x=Math.floor((b.x-radius)/size);x<=Math.floor((b.x+radius)/size);x++){
        const key=y*stride+x;let bucket=bins.get(key);if(!bucket)bins.set(key,bucket=[]);bucket.push(b);
      }
    }
    return {bins,size,stride};
  }
  meleeApproach(u,target,reach,distance){
    if(distance<=reach||distance>reach+2.1||u.charging||u.knockT>0||u.order?.advanceId!=null||
      u.order?.placementId!=null||tightFormationGround(this,u)||tightFormationGround(this,target))return target;
    const dx=(target.x-u.x)/distance,dy=(target.y-u.y)/distance;
    const riders=this.unitClass(u)==='cavalry',radius=this.unitDefinition(u).radius;
    // One scratch buffer per simulation. No ally objects outlive this query.
    const crowd=this.meleeCrowd??=[];
    let count=0;
    const nearby=this.hash.approachBuckets??=[];
    const cells=this.hash.queryBuckets(u.x,u.y,1.75,nearby);
    for(let i=0;i<cells;i++){
      const bucket=nearby[i];
      for(let j=0;j<bucket.length;j++){
        const ally=bucket[j];
        if(ally===u||ally.hp<=0||!this.allied(u.team,ally.team))continue;
        const x=ally.x-u.x,y=ally.y-u.y,forward=x*dx+y*dy;
        if(forward>.04&&forward<distance){
          crowd[count++]=x;crowd[count++]=y;crowd[count++]=radius+ally.radius+.16;
        }
      }
    }
    if(!count)return target;

    // Offer a side route around the bodies already between us and the target.
    // Check the path as well as the ending position so two units can pass.
    const ring=reach-.055,forward=distance-ring;
    let best=target,bestCost=crowdCost(crowd,count,dx*forward,dy*forward);
    if(bestCost<.05)return target;
    // Horse approaches use shallower turns to let riders build a real run-up.
    const firstSide=u.id%2?1:-1;
    for(const angle of (riders?cavalryApproachAngles:meleeApproachAngles)){
      for(let attempt=0;attempt<2;attempt++){
        if(angle.cost>=bestCost-.025)break;
        const side=attempt===0?firstSide:-firstSide;
        const depth=distance-ring*angle.back,lateral=ring*angle.side*side;
        const x=dx*depth-dy*lateral,y=dy*depth+dx*lateral;
        const cost=crowdCost(crowd,count,x,y,bestCost-.025)+angle.cost;
        if(cost>=bestCost-.025)continue;
        const end={x:u.x+x,y:u.y+y};
        if(this.navigation.clearSegment(u,end,radius)){
          bestCost=cost;best=end;
        }
      }
    }
    return best;
  }
  updateUnits(dt){
    Companies.update(this,dt,UNIT_DEFS);
    this.updateExpansionOrders();this.updatePatrolOrders();this.updateSpecialists(dt);updateFormationAdvances(this,dt,UNIT_DEFS);
    const collisionBuildings=this.buildingCollisionGrid(),emptyBuildings=[];
    for(const u of this.units)if(u.hp>0&&u.standardAction&&(u.knockT>0||u.shockUntil>this.time||u.stunUntil>this.time))BattleStandards.cancelStandard(this,u.id,true,'The standard interaction was interrupted.');
    for(const u of this.units)if(u.hp>0)this.stepSoldier(u,dt,collisionBuildings,emptyBuildings);
    this.resolveUnitContacts(dt);
  }
  stepSoldier(u,dt,collisionBuildings,emptyBuildings){
      if(this.captureUnitPresentation){
        u.previousRenderX=u.x;u.previousRenderY=u.y;u.previousRenderPhase=u.phase;
      }
      if(u.onWall||u.order?.postId)Forts.advanceGuard(this,u,dt);
      const d=this.unitDefinition(u),kind=this.unitClass(u),ranged=kind==='archer'||!!d.ranged;
      const recoveryWork=dt*heroActionRate(this,u,'reload');if(!u.reload)u.cooldown-=recoveryWork;u.seek-=dt;u.attackAnim=Math.max(0,u.attackAnim-recoveryWork*3.6);if(u.attackVisual)u.attackVisual.elapsed=(u.attackVisual.elapsed??Math.max(0,this.time-dt-u.attackVisual.at))+recoveryWork;u.hit=Math.max(0,u.hit-dt);if(kind==='cavalry')u.chargeCooldown=Math.max(0,(u.chargeCooldown||0)-dt*heroActionRate(this,u,'charge-recovery'));
      const team=this.teams[u.team],range=this.unitRange(u,d,kind);if(u.target&&(u.target.hp<=0||!this.isVisibleTo(u.team,u.target))){u.target=null;u.seek=0;}
      if(d.lanceChampion&&u.championCyclePending){u.championCyclePending=false;this.regroupChampion(u);}
      if(u.championRegroup&&ds(u,u.championRegroup.rally)<.65**2&&u.chargeCooldown<=0){
        // Keep the original wave membership while withdrawing, then require a
        // fresh physical run-up on the resumed attack.
        const resume=u.championRegroup.resumeOrder,goal=this.config.fogOfWar?[...this.knownUnits(u.team),...this.knownBuildings(u.team)].find(e=>e.id===resume.aiTarget):this.byId.get(resume.aiTarget),stale=resume.aiTarget!=null&&(!goal||goal.hp<=0||!this.hostile(u.team,goal.team))||resume.aiOrder!=null&&!this.teamOrders.some(o=>o.id===resume.aiOrder&&o.expiresAt>this.time&&o.alliance===team.alliance);
        if(stale){this.idle([u.id]);u.order.aiTask='muster';}
        else{u.order={...resume};u.championRegroup=null;u.target=null;u.seek=0;}
      }
      if(d.setupSeconds&&!u.trebuchetState&&this.isHuman(u.team)){
        // A restored campaign may predate manual deployment for both houses.
        const work=Math.min(1,(u.setupProgress||0)/d.setupSeconds);
        if(work>0){
          this.beginTrebuchetTransition(u,true);
          if(work===1){u.trebuchetState='deployed';delete u.trebuchetRemaining;}
          else u.trebuchetRemaining=TREBUCHET_TIMES.setup*(1-work);
        }else u.trebuchetState='packed';
        delete u.setupProgress;
      }
      const trebuchetLocked=trebuchetAnchored(u);
      if(u.trebuchetRemaining>0){
        u.trebuchetRemaining-=dt*(u.trebuchetState==='settingUp'?heroActionRate(this,u,'setup'):1);
        if(u.trebuchetRemaining<=1e-7){
          u.trebuchetState=u.trebuchetState==='settingUp'?'deployed':'packed';
          delete u.trebuchetRemaining;
          u.seek=0;
        }
      }else if(d.setupSeconds&&!u.trebuchetState){
        // Setup follows physical motion, including pushes and knockback; new
        // engines cannot fire on the frame they are created.
        const drift=Math.hypot(u.x-(u.setupX??u.x),u.y-(u.setupY??u.y)),moving=Math.hypot(u.vx||0,u.vy||0)>.03||u.knockT>0||drift>.003;
        u.setupProgress=moving?0:Math.min(d.setupSeconds,(u.setupProgress||0)+dt*heroActionRate(this,u,'setup'));u.setupX=u.x;u.setupY=u.y;
      }
      if(u.poisonUntil>this.time&&this.hostile(u.poisonTeam,u.team)){this.damage(u,3*dt,{team:u.poisonTeam});if(u.hp<=0)return;}if(u.resolveUntil>this.time)u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.008*dt);
      if(u.canoe&&updateRiverCrossing(this,u,dt))return;
      const flight=u.dragonPanicUntil>this.time&&!u.onWall&&this.dragonBurns?.get(u.id)?.flight;
      if(!flight&&d.spearBrace&&!this.isHuman(u.team)){
        // Rival spear factions prepare a line against an approaching gallop;
        // human spearmen follow the player's Hold order instead.
        let threat=null,nearest=7.2**2;
        this.hash.visit(u.x,u.y,7.2,e=>{
          if(e.order?.mode!=='attack'||e.hp<=0||!this.hostile(e.team,u.team))return;
          const dx=u.x-e.x,dy=u.y-e.y,distance=dx*dx+dy*dy;
          if(distance>=nearest||!this.isVisibleTo(u.team,e))return;
          const speed=Math.hypot(e.vx||0,e.vy||0);
          if(speed>.5&&((e.vx||0)*dx+(e.vy||0)*dy)/(speed*Math.sqrt(distance)||1)>.7){threat=e;nearest=distance;}
        },u.team,true);
        if(threat){u.spearThreatAt=this.time;if(u.order?.mode!=='hold'&&u.order?.aiTask!=='spearBrace'){u.spearResumeOrder=u.order?{...u.order}:null;this.hold([u.id]);const dx=threat.x-u.x,dy=threat.y-u.y,length=Math.hypot(dx,dy)||1;u.braceDir={x:dx/length,y:dy/length};u.order.aiTask='spearBrace';}}
        else if(u.order?.aiTask==='spearBrace'&&this.time-(u.spearThreatAt||0)>2){u.order=u.spearResumeOrder||{x:u.x,y:u.y,mode:'hold'};u.spearResumeOrder=null;u.braceDir=null;u.braceTime=0;}
      }
      if(!u.order)this.idle([u.id]);
      // Panic redirects this tick's movement only. A new player command
      // during the scramble is still the order followed when it ends.
      const order=u.order,mode=flight?'panic':order.mode,locked=!flight&&this.hasFacingOrder(u),autonomous=!flight&&this.autonomousAggro(u);u.backpedaling=false;
      const preciseSlot=mode==='advance'||(mode==='move'&&order.placementId!=null&&!order.slotBlocked);
      // A moving slot advances less than the usual arrival radius each tick.
      // Applying that radius en route makes a whole rank stop, lower pikes
      // and sprint to catch up. Keep the tolerance for stationary goals.
      const following=mode==='advance'&&order.advanceSpeed>0;
      const arrival=following ? .0001 : mode==='advance'&&order.forward ? .009 : preciseSlot ? .075 : .16;
      if(locked)this.turnFacing(u,order.facingX,order.facingY,dt);else if(!flight&&d.spearBrace&&u.braceDir&&this.formationSettled(u))this.turnFacing(u,u.braceDir.x,u.braceDir.y,dt);
      const stagger=(u.knockT||0)>0;if(kind==='cavalry'&&(mode!=='attack'||stagger&&u.charging))this.stopCharge(u);
      if(!u.target&&u.hit===0&&u.hp<u.maxHp){const recovery=this.recoveryRate(u,mode);if(this.tileAt(u.x,u.y)?.owner===u.team||u.houseAura&&(team.sigil==='bear'||team.sigil==='fish'))u.hp=Math.min(u.maxHp,u.hp+u.maxHp*recovery*dt);}
      if(!autonomous&&!flight)u.aggroAnchor=null;
      if(flight)u.target=null;
      else if(autonomous){
        const anchor=u.aggroAnchor,leash=this.aggroRange(u)+2;
        if(anchor&&(ds(anchor,u)>leash*leash||u.target&&ds(anchor,u.target)>leash*leash)){u.target=null;anchor.returning=true;}
        if(u.target&&(!this.hostile(u.team,u.target.team)||!this.isVisibleTo(u.team,u.target)))u.target=null;
        if(u.target&&u.seek<=0){if(!this.canAggro(u,u.target))u.target=null;u.seek=.2+((u.id%7)*.018);}
        if(anchor?.returning&&ds(u,anchor)<.3**2){u.aggroAnchor=null;u.seek=0;if(mode==='expand')delete order.defending;}
        if(!u.target&&!u.aggroAnchor?.returning&&u.seek<=0&&(mode!=='expand'||order.defending)){
          // A patrol anchors pursuit where contact began, independent of its
          // next waypoint. Keep the original order intact for resumption.
          u.aggroAnchor??=mode==='idle'?{x:order.x,y:order.y}:{x:u.x,y:u.y};
          u.target=this.findTarget(u);
          if(!u.target){if(anchor===u.aggroAnchor)u.aggroAnchor.returning=true;else u.aggroAnchor=null;}
          u.seek=.2+((u.id%7)*.018);
        }
        // Expansion already has its own frontier to resume. Do not require a
        // return to the contact point, which may now be occupied by a building.
        if(mode==='expand'&&(!u.aggroAnchor||u.aggroAnchor.returning)){u.aggroAnchor=null;delete order.defending;}
      }else if(mode==='move'||mode==='expand')u.target=null;
      else if((mode==='attack'||u.trebuchetState==='deployed')&&order.targetId!=null){
        const explicit=this.byId.get(order.targetId);
        if(explicit?.hp>0&&this.teams[explicit.team]?.alive&&this.hostile(u.team,explicit.team)&&this.isVisibleTo(u.team,explicit)&&
          (!trebuchetLocked||this.trebuchetTargetInRange(u,explicit)))u.target=explicit;
        else{delete order.targetId;u.target=null;u.seek=0;}
      }else if(u.seek<=0){u.target=this.findTarget(u);u.seek=.2+((u.id%7)*.018);}
      if(d.spearBrace&&u.target&&!u.braceDir&&this.formationSettled(u)){const dx=locked?u.facingX:u.target.x-u.x,dy=locked?u.facingY:u.target.y-u.y,length=Math.hypot(dx,dy)||1;u.braceDir={x:dx/length,y:dy/length};}
      let tx=u.x,ty=u.y,moving=false,target=this.fortObstacles?Forts.interceptWall(this,u,u.target):u.target;
      if(!locked&&target&&(kind!=='cavalry'||d.ranged)&&!(d.spearBrace&&u.braceDir))this.turnFacing(u,target.x-u.x,target.y-u.y,dt);
      if(target){const distance=Math.sqrt(ds(u,target)),extra=BUILD_DEFS[target.type]?this.buildingRadius(target):.07;
        const leash=mode==='hold'?range+1:6.5;if(distance>leash&&mode==='hold'){u.target=null;target=null;}
        else if(distance<=range+extra&&(order.targetId==null||!(ranged||u.type==='beacon_engineer'||d.lanceChampion)||this.combatTerrain.canShoot(u,target))){if(u.cooldown<=0)this.attack(u,target);if(u.charging&&BUILD_DEFS[target.type])this.stopCharge(u);}
        else if(mode!=='hold'&&!locked){
          const approach=(kind==='infantry'||kind==='cavalry')&&!ranged?
            this.meleeApproach(u,target,range+extra,distance):target;
          tx=approach.x;ty=approach.y;moving=true;
        }
      }
      if(!target&&order){const goal=u.aggroAnchor?.returning?u.aggroAnchor:order,distance=Math.hypot(goal.x-u.x,goal.y-u.y);if(distance>arrival){tx=goal.x;ty=goal.y;moving=true;}}
      // A facing order is a deliberate formation march, never an invitation to
      // chase a flank target away from the ordered line or orderly withdrawal.
      if(locked&&mode!=='hold'&&(target||u.aggroAnchor?.returning)&&Math.hypot(order.x-u.x,order.y-u.y)>arrival){tx=order.x;ty=order.y;moving=true;}
      if(team.sigil==='sun'&&ranged&&mode==='attack'){let danger=null,nearest=1.7**2;this.hash.visit(u.x,u.y,1.7,e=>{if(this.hostile(e.team,u.team)&&e.hp>0&&this.isVisibleTo(u.team,e)&&this.unitClass(e)!=='archer'&&this.unitClass(e)!=='siege'){const dd=ds(u,e);if(dd<nearest){nearest=dd;danger=e;}}},u.team);if(danger){const away=Math.sqrt(nearest)||1;tx=u.x+(u.x-danger.x)/away;ty=u.y+(u.y-danger.y)/away;moving=true;}}
      if(u.disciplineUntil>this.time&&mode==='attack'&&order&&Math.hypot(order.x-u.x,order.y-u.y)>.16){tx=order.x;ty=order.y;moving=true;}
      if(u.charging){tx=u.x+u.chargeDir.x;ty=u.y+u.chargeDir.y;moving=true;}
      if(!flight&&d.crossbow&&(u.reload||u.crossbowAim)&&!['move','advance','expand','patrol','retreat'].includes(mode)){moving=false;tx=u.x;ty=u.y;}
      if(moving&&!u.charging&&!this.isHuman(u.team)&&kind==='cavalry'&&!d.noCharge&&mode==='attack'&&!locked&&target){
        const approach=this.aiCavalryApproach(u,target);
        if(approach!==target){tx=approach.x;ty=approach.y;}
      }
      if(flight){tx=u.x+flight.x*3;ty=u.y+flight.y*3;moving=true;}
      if(trebuchetLocked||u.onWall)moving=false;
      if(!flight&&u.shieldBraceUntil>this.time&&(mode==='idle'||mode==='advance'&&order.formationPreset==='shield'))moving=false;
      // Local flight uses the same separation and swept terrain constraints as
      // every other movement, without plotting a route through a closed gate.
      if(moving&&!u.charging&&!flight){const goal={x:tx,y:ty},waypoint=this.navigation.steer(u,this.fortObstacles?Forts.nearBank(this,u,goal):goal,kind);tx=waypoint.x;ty=waypoint.y;if(waypoint.blocked)moving=false;}
      const speedFactor=this.specialistSpeed(u);
      let mx=0,my=0;
      if(moving){const dx=tx-u.x,dy=ty-u.y,len=Math.hypot(dx,dy)||1;let speed=d.speed*this.movementMultiplier(u)*speedFactor*(d.lanceChampion&&mode==='move'?d.withdrawSpeed:1);
        if(d.lanceChampion&&mode==='move'){
          // Champions can work their way out of a melee, but a packed crowd
          // still slows the horse until it physically reaches clear ground.
          let crowd=0;this.hash.visit(u.x,u.y,1.1,o=>{if(o!==u&&o.hp>0){const distance=Math.sqrt(ds(u,o));if(distance<1.1)crowd+=1-distance/1.1;}});speed*=Math.max(.65,1-crowd*.08);
        }
        const tile=this.tileAt(u.x,u.y);speed/=tileTravelCost(tile,kind);speed*=Forts.fortSpeed(this,u);if(tile?.terrain==='forest'&&u.pathsUntil>this.time){speed*=1.3*tileTravelCost(tile,kind);}if(u.rushUntil>this.time)speed*=1.15;if(u.poisonUntil>this.time)speed*=.84;
        // Attack marching pauses briefly to secure land; a pure move order never stops.
        // Riders need a genuine run-up across neutral ground and capture passively.
        if(kind!=='cavalry'&&!['bridge','ford','pass'].includes(tile?.feature)&&!(u.rushUntil>this.time)&&!(u.disciplineUntil>this.time)&&!(u.pathsUntil>this.time&&tile?.terrain==='forest')&&!target&&mode==='attack'&&tile&&tile.owner!==u.team&&this.canCapture(tile,u.team)&&tile.capture<.95){speed*=.16;u.sweepWait=(u.sweepWait||0)+dt;if(u.sweepWait>3)speed=d.speed*.65;}
        else u.sweepWait=0;
        if(locked&&!u.charging){const alignment=(dx*u.facingX+dy*u.facingY)/len;if(alignment<-.25){speed*=.55;u.backpedaling=true;}else if(alignment<.5)speed*=.8;}
        if(flight)speed*=1.25;if(u.charging)speed*=1+.85*u.momentum;if(stagger)speed*=.1;
        // Proportional catch-up keeps the inside files moving continuously
        // during a wheel. The longer outside arc naturally gets more speed.
        if(preciseSlot&&tx===order.x&&ty===order.y){
          speed=Math.min(speed,len/dt);
          if(mode==='advance'&&order.forward)speed=Math.min(speed,len*9);
          else if(following){
            const lag=Math.max(0,len-order.advanceSpeed*dt);
            speed=Math.min(speed,order.advanceSpeed+lag*9);
          }
        }
        mx=dx/len*speed;my=dy/len*speed;
      }
      if(!locked&&!target&&kind!=='cavalry'&&moving)this.turnFacing(u,mx,my,dt);
      if(kind==='cavalry'){const motion=this.applyCavalryMotion(u,mx,my,dt,flight?{x:tx,y:ty}:u.aggroAnchor?.returning?u.aggroAnchor:null);mx=motion.x;my=motion.y;}
      // Give allied files room to pass and fight on open ground. Troops in
      // the same formation use their slots for spacing, while troops at a
      // choke use body clearance so the rear can follow through the gap.
      if(u.onWall)return;
      if(!trebuchetLocked){
        const tightGround=tightFormationGround(this,u);
        const anchored=kind==='infantry'&&order.formation!=='spread'&&this.formationSettled(u)&&!stagger;
        this.hash.visitBodies(this,u,d.radius,ALLY_CLEARANCE,false,order,anchored,d.lanceChampion&&mode==='move',tightGround);
        let pushX=this.hash.pushX,pushY=this.hash.pushY;
        for(const b of collisionBuildings.bins.get(Math.floor(u.y/collisionBuildings.size)*collisionBuildings.stride+Math.floor(u.x/collisionBuildings.size))||emptyBuildings){
          if(b.hp<=0||u.type==='dragon'&&moving&&this.allied(u.team,b.team))continue;
          const rad=this.buildingRadius(b)+d.radius,dx=u.x-b.x,dy=u.y-b.y,dd=dx*dx+dy*dy;
          if(dd>=rad*rad||dd<=.000001)continue;
          const len=Math.sqrt(dd),nx=dx/len,ny=dy/len,force=(rad-len)/rad*3.5;
          pushX+=nx*force;pushY+=ny*force;
          // A straight march into a keep used to cancel out its repulsion
          // exactly. Deflect toward the nearest clear side of the footprint.
          const inward=-(mx*nx+my*ny);
          if(inward>.01&&moving&&this.allied(u.team,b.team)&&ds(order,b)>rad*rad){
            const lateral=my*nx-mx*ny;
            let side=Math.abs(lateral)>.01?Math.sign(lateral):u.id%2?1:-1;
            if(this.fortObstacles){
              const nav=this.navigation.forTeam(u.team),margin=Math.min(.44,d.radius);
              if(!nav.isClearPoint(u.x-ny*side*.32,u.y+nx*side*.32,margin))side=-side;
            }
            pushX-=ny*side*inward*.82;pushY+=nx*side*inward*.82;
          }
        }
        mx+=pushX;my+=pushY;const speed=Math.hypot(mx,my),limit=(u.charging?d.speed*(1+.9*u.momentum):d.speed*1.3*(d.lanceChampion&&mode==='move'?d.withdrawSpeed:1))*speedFactor;if(speed>limit){mx*=limit/speed;my*=limit/speed;}
      }
      if(stagger){const fade=trebuchetLocked?0:u.knockT/(u.knockDuration||.34);mx+=(u.knockVX||0)*fade;my+=(u.knockVY||0)*fade;u.knockT=Math.max(0,u.knockT-dt);if(!u.knockT){u.knockVX=0;u.knockVY=0;}}
      if(u.boltRecoil){
        const push=u.boltRecoil;
        if(!stagger&&!trebuchetLocked&&dt>0){
          // Integrate the exact deceleration curve even on slow frames.
          const before=push.remaining;push.remaining=Math.max(0,before-dt);
          const fade=(before*before-push.remaining*push.remaining)/(.15*.15*dt);
          mx+=push.x*fade;my+=push.y*fade;
        }
        if(stagger||trebuchetLocked||!push.remaining)u.boltRecoil=null;
      }
      const oldX=u.x,oldY=u.y;u.x+=mx*dt;u.y+=my*dt;this.bound(u);
      if(this.navigation.constrain(u,oldX,oldY)&&u.charging)this.stopCharge(u);
      if(u.charging){this.chargeContact(u,oldX,oldY,dt);this.navigation.constrain(u,oldX,oldY);}
      u.vx=(u.x-oldX)/dt;u.vy=(u.y-oldY)/dt;
      const actual=Math.hypot(u.vx,u.vy);if(d.stationaryReload)u.stationaryTime=actual>.03||stagger?0:(u.stationaryTime||0)+dt;u.phase+=actual*dt*9;if(d.setupSeconds&&!u.trebuchetState&&actual>.03)u.setupProgress=0;
      if(trebuchetLocked){order.x=u.x;order.y=u.y;}
      if(kind==='cavalry'){
        if(!u.charging){
          if(!d.noCharge&&mode==='attack'&&moving&&!stagger&&u.chargeCooldown<=0&&actual>d.speed*.75&&(!locked||(u.vx*u.facingX+u.vy*u.facingY)/actual>.8)){
            const nx=u.vx/actual,ny=u.vy/actual,dot=nx*u.chargeDir.x+ny*u.chargeDir.y;
            const preparation=(team.sigil==='wolf'?.8:1)*(u.stormUntil>this.time?1.5:1);if(dot>.92){u.chargeRunup+=dt*preparation;u.chargeTravel+=actual*dt;}else{u.chargeRunup=dt*preparation;u.chargeTravel=actual*dt;}
            u.chargeDir={x:nx,y:ny};u.momentum=clamp(u.chargeRunup/1.25,0,1)*clamp(u.chargeTravel/2.6,0,1);
            const travelNeeded=u.stormUntil>this.time?2.1:2.6;if(u.stormUntil>this.time)u.momentum=clamp(u.chargeRunup/1.25,0,1)*clamp(u.chargeTravel/travelNeeded,0,1);if(u.chargeRunup>=1.2&&u.chargeTravel>=travelNeeded&&u.momentum>=.85&&target&&!BUILD_DEFS[target.type])this.beginCharge(u,target);
          }else{u.chargeRunup=0;u.chargeTravel=0;u.momentum=Math.max(0,u.momentum-dt*1.6);}
        }
        u.charge=u.momentum;u.chargeSpeed=u.charging?actual:0;
      }
      if(mode==='move'&&!order.canoe&&u.order===order&&Math.hypot(u.x-order.x,u.y-order.y)<(preciseSlot?.08:.22)){if(order.setupOnArrival){this.beginTrebuchetTransition(u,true);return;}order.mode=locked||order.placementId!=null||order.postId?'hold':'idle';u.aggroAnchor=null;u.seek=0;u.target=null;}
  }
  resolveUnitContacts(dt){
    // Symmetric positional relaxation prevents front ranks from occupying the same ground.
    this.hash.rebuild(this.units);
    for(const u of this.units){
      if(u.hp<=0||isSailing(u))continue;
      this.hash.visitBodies(this,u,u.radius,ALLY_BODY_CLEARANCE,true);
    }
    // Resolve reload work after every physical displacement, including the
    // final collision pass, so a shove cannot complete a stationary reload.
    for(const u of this.units)if(u.hp>0){
      const d=this.unitDefinition(u);
      this.updateDefensiveReadiness(u,dt,d);
      if(d.crossbow){this.updateCrossbowReload(u,dt);this.updateCrossbowAim(u,dt);}
    }
  }

  relaxContact(u,o,dx,dy,dd,min){
    if(dd<.0000001){dx=.0001*Math.cos(u.id);dy=.0001*Math.sin(u.id);dd=dx*dx+dy*dy;}
    const len=Math.sqrt(dd),shift=Math.min(.055,(min-len)*.4);
    // A struck fighter is deflected out of the rider's lane, rather than
    // becoming an unlimited forward-moving bulldozer for the whole charge.
    const horse=this.hostile(u.team,o.team)?(u.charging?u:o.charging?o:null):null,foe=horse===u?o:u;
    const ux=u.x,uy=u.y,ox=o.x,oy=o.y;
    if(horse&&!trebuchetAnchored(foe)&&foe.knockT>0&&(horse.chargeHits.get(foe.id)??-Infinity)>this.time-.5){const dir=horse.chargeDir,lateral=(foe.x-horse.x)*-dir.y+(foe.y-horse.y)*dir.x,side=Math.abs(lateral)>.03?Math.sign(lateral):foe.id%2?1:-1;foe.x-=dir.y*side*shift*2;foe.y+=dir.x*side*shift*2;this.bound(foe);this.navigation.constrain(foe,foe===u?ux:ox,foe===u?uy:oy);return;}
    const fixedU=trebuchetAnchored(u),fixedO=trebuchetAnchored(o);
    if(fixedU&&fixedO)return;
    dx=dx/len*shift;dy=dy/len*shift;const pullingU=!!UNIT_DEFS[u.type].lanceChampion&&u.order?.mode==='move',pullingO=!!UNIT_DEFS[o.type].lanceChampion&&o.order?.mode==='move',anchoredU=this.unitClass(u)==='infantry'&&u.order?.formation!=='spread'&&this.formationSettled(u)&&!(u.knockT>0),anchoredO=this.unitClass(o)==='infantry'&&o.order?.formation!=='spread'&&this.formationSettled(o)&&!(o.knockT>0),weight=fixedU?0:fixedO?1:pullingU!==pullingO?(pullingU?.2:.8):anchoredU!==anchoredO?(anchoredU?.2:.8):this.hostile(u.team,o.team)?(u.charging?.2:o.charging?.8:.5):.5;u.x+=dx*weight*2;u.y+=dy*weight*2;o.x-=dx*(1-weight)*2;o.y-=dy*(1-weight)*2;this.bound(u);this.bound(o);this.navigation.constrain(u,ux,uy);this.navigation.constrain(o,ox,oy);
  }

  updateProjectiles(dt){
    for(const p of this.projectiles){p.t+=dt;const t=Math.min(1,p.t/p.duration);p.x=p.sx+(p.tx-p.sx)*t;p.y=p.sy+(p.ty-p.sy)*t;if(p.t<p.duration)continue;
      const source={team:p.team,type:p.sourceType,sourceId:p.sourceId,crossbow:p.crossbow,cavalryBonus:p.cavalryBonus,held:p.held,weaponScale:p.weaponScale,impactKind:'weapon',projectileType:p.type,originX:p.sx,originY:p.sy,travelX:p.tx-p.sx,travelY:p.ty-p.sy};if(p.piercing){this.houseProjectileImpact(p);this.ballistaImpact(p);}else if(p.splash){this.houseProjectileImpact(p);this.siegeImpact(p);}
      else{const target=this.byId.get(p.target);if(target&&target.hp>0&&this.combatTerrain.canShoot({x:p.sx,y:p.sy},target)){this.houseProjectileImpact(p);this.damage(target,p.damage,source);}if(this.effects.length<180&&this.random()<.2)this.effects.push({x:p.tx,y:p.ty,type:'hit',life:.18,maxLife:.18,team:p.team});}
    }
    this.projectiles=this.projectiles.filter(p=>p.t<p.duration);
  }
  canPlanCapture(tile,team,owners){
    if(!owners)return this.canCapture(tile,team);
    const x=tile.x,y=tile.y,index=y*this.W+x,owner=owners[index];if(owner===team)return true;if(this.allied(owner,team))return false;
    return x>0&&this.allied(owners[index-1],team)||x<this.W-1&&this.allied(owners[index+1],team)||y>0&&this.allied(owners[index-this.W],team)||y<this.H-1&&this.allied(owners[index+this.W],team);
  }
  canCapture(tile,team){if(tile.owner===team)return true;if(this.allied(tile.owner,team))return false;const x=tile.x,y=tile.y;return (x>0&&this.allied(this.tiles[y*this.W+x-1].owner,team))||(x<this.W-1&&this.allied(this.tiles[y*this.W+x+1].owner,team))||(y>0&&this.allied(this.tiles[(y-1)*this.W+x].owner,team))||(y<this.H-1&&this.allied(this.tiles[(y+1)*this.W+x].owner,team));}
  capture(dt){
    const len=this.tiles.length,power=this.capturePower;
    const bonus=this.heroCapturePower?.length===power.length?this.heroCapturePower:(this.heroCapturePower=new Float32Array(power.length));
    // Only occupied or decaying tiles need faction comparisons. Keep ascending
    // tile order so connected captures and seeded rewards match the full scan.
    // A bit means this house's cell is live for this pass. Initialize on
    // first touch instead of clearing two continent-sized grids per house.
    const marked=this.captureMarked??=new Uint16Array(len),touched=this.captureTouched;
    touched.length=0;marked.fill(0);
    for(const u of this.units){
      if(u.hp<=0||isSailing(u))continue;
      const x=Math.floor(u.x),y=Math.floor(u.y),strength=this.unitClass(u)==='hero'?1.7:1;
      const captureExtra=heroCaptureMultiplier(this,u)-1,bit=1<<u.team,offset=u.team*len;
      for(let yy=y-1;yy<=y+1;yy++)for(let xx=x-1;xx<=x+1;xx++){
        if(xx<1||yy<1||xx>=this.W-1||yy>=this.H-1)continue;
        const dd=(u.x-(xx+.5))**2+(u.y-(yy+.5))**2;
        if(dd>=1.3)continue;
        const i=yy*this.W+xx,k=offset+i,contribution=strength*Math.max(.15,1-dd*.65);
        if(!(marked[i]&bit)){
          if(!marked[i])touched.push(i);
          marked[i]|=bit;power[k]=0;bonus[k]=0;
        }
        power[k]+=contribution;bonus[k]+=contribution*captureExtra;
      }
    }
    for(let i=0;i<len;i++){
      const tile=this.tiles[i];
      if(marked[i]||(tile.capture===0&&tile.claim===-1)||!isPassableTile(tile))continue;
      if(tile.capture>0)touched.push(i);else if(tile.capture===0)tile.claim=-1;
    }
    touched.sort((a,b)=>a-b);
    const alliancePower=Array(this.objectiveScores.length).fill(0);
    for(const i of touched){const tile=this.tiles[i];if(!isPassableTile(tile))continue;alliancePower.fill(0);let best=-1,max=0,second=0,strongest=0;
      for(let bits=marked[i];bits;bits&=bits-1){
        const t=31-Math.clz32(bits&-bits),team=this.teams[t];
        if(team.alive)alliancePower[team.alliance]+=power[t*len+i];
      }
      let leading=-1;for(let a=0;a<alliancePower.length;a++){const v=alliancePower[a];if(v>max){second=max;max=v;leading=a;}else if(v>second)second=v;}
      for(let bits=marked[i];bits;bits&=bits-1){
        const t=31-Math.clz32(bits&-bits),team=this.teams[t];
        if(team.alive&&team.alliance===leading&&power[t*len+i]>strongest){best=t;strongest=power[t*len+i];}
      }
      if(best<0||max<.12||max<=second*1.15||best===tile.owner||!this.canCapture(tile,best)){tile.capture=Math.max(0,tile.capture-dt*.16);if(tile.capture===0)tile.claim=-1;continue;}
      if(tile.claim!==best){tile.capture=Math.max(0,tile.capture-dt*.55);if(tile.capture>0)continue;tile.claim=best;}
      const rate=(tile.owner===-1?.39:.24)*Math.min(2.1,Math.sqrt(Math.max(.1,max-second*.75)));tile.capture+=dt*rate*(1+(bonus[best*len+i]||0)/(power[best*len+i]||1));
      if(tile.capture>=1){const previous=tile.owner;if(previous>=0&&previous!==best&&this.teams[best].sigil==='kraken'&&!((tile.raidMask||0)&(1<<best))){tile.raidMask=(tile.raidMask||0)|(1<<best);this.teams[best].gold+=6;}tile.owner=best;tile.capture=0;tile.claim=-1;if(this.isHuman(best))this.stats.captured++;if(this.random()<.08&&this.effects.length<180)this.effects.push({x:tile.x+.5,y:tile.y+.5,type:'capture',life:.6,maxLife:.6,team:best});}
    }
  }
  recount(){
    for(const s of this.teams){s.tiles=0;s.count=0;s.value=0;s.banners=0;if(s.sigil==='dragon')s.dragonId=null;}
    const previous=this.supplyOwners??=new Int8Array(this.tiles.length).fill(-1);
    let changed=false;
    for(let i=0;i<this.tiles.length;i++){
      const t=this.tiles[i];
      if(t.owner!==previous[i]){previous[i]=t.owner;changed=true;}
      if(t.owner>=0){this.teams[t.owner].tiles++;this.teams[t.owner].value+=t.value;}
    }
    if(changed)this.supplyRevision=(this.supplyRevision||0)+1;
    for(const u of this.units)if(u.hp>0){const team=this.teams[u.team];team.count+=UNIT_DEFS[u.type].supply||1;if(u.type==='dragon')team.dragonId=u.id;}
    for(let y=1;y<this.H-4;y+=4)for(let x=1;x<this.W-4;x+=4){const team=this.tiles[y*this.W+x].owner;if(team<0)continue;let owned=true;for(let yy=y;yy<y+4&&owned;yy++)for(let xx=x;xx<x+4;xx++)if(this.tiles[yy*this.W+xx].owner!==team){owned=false;break;}if(owned)this.teams[team].banners++;}
    this.recountCastles();
  }
  recountCastles(){
    for(const s of this.teams){s.keeps=0;s.cityIncome=0;s.citySupply=0;s.castleUpgrades=0;}
    const keeps=[];
    for(const b of this.buildings)if(b.type==='keep'&&b.hp>0){
      keeps.push(b);
      const s=this.teams[b.team];
      s.keeps++;s.cityIncome+=Forts.cityIncome(b);s.citySupply+=Forts.citySupply(b);
      s.castleUpgrades+=(b.level||1)+(b.cityLevel||1)+(b.defenseLevel||1)-3;
    }
    for(const b of this.buildings)if(b.hp>0&&!b.fort&&(b.type==='tower'||BUILD_DEFS[b.type].unit)){
      const hp=b.type==='tower'?TOWER_LEVELS[b.level||1].hp:BUILD_DEFS[b.type].hp;
      Forts.localBenefits(b,keeps,hp);
    }
    // The first castle is included in starting capacity. City bonuses stack per keep.
    recountManpower(this);
    refreshRecruitment(this);
    for(const s of this.teams)s.manpowerDemand=this.trainingDemand(s.id);
  }
  checkVictory(){
    if(this.winner!==null)return;
    for(const s of this.teams)if(s.alive&&(this.mode.kingSurvival?!this.kingFor(s.id):!this.buildings.some(b=>b.team===s.id&&b.type==='keep'&&b.hp>0))){this.eliminate(s.id,this.mode.kingSurvival?'king':'castle');if(this.winner!==null)return;}
    const alive=this.teams.filter(s=>s.alive);
    if(!this.config.multiplayer&&!this.teams[0].alive){this.winner=alive.find(s=>this.hostile(s.id,0))?.id??this.teams.find(s=>this.hostile(s.id,0))?.id??-1;this.victoryReason=this.mode.kingSurvival?'Your king was slain':'Your last castle was destroyed';return;}
    const alliances=new Set(alive.map(s=>s.alliance));if(alliances.size===1&&alive.length){this.winner=alive.find(s=>s.id===0)?.id??alive[0].id;this.victoryReason=this.mode.kingSurvival?'All rival kings defeated':'All rival castles destroyed';this.event(`${alive[0].teamName} rules the realm.`,this.winner);return;}
    if(this.mode.id.endsWith('dominion')&&this.time>90){const territory=Array(this.objectiveScores.length).fill(0);for(const s of alive)territory[s.alliance]+=s.tiles;const alliance=territory.findIndex(n=>n/this.playable>=.65);if(alliance>=0){this.winner=alive.find(s=>s.id===0&&s.alliance===alliance)?.id??alive.find(s=>s.alliance===alliance).id;this.victoryReason='Controls 65% of the realm';this.event(`${this.teams[this.winner].teamName} controls the realm.`,this.winner);}}
  }

  aiPlanFor(s){
    if(s.aiPlan){
      // Older campaign plans acquire the new optional state lazily.
      const p=s.aiPlan;p.baseStyle??=p.style;p.baseFraction??=p.fraction;p.baseReserve??=p.reserve;p.baseExpansion??=p.expansion;p.role??=({mass:'invader',raider:'raider',siege:'siege',defensive:'defender',objective:'objective'})[p.style]||'invader';p.secondary??=null;
      return p;
    }
    const styles={wolf:'defensive',lion:'mass',dragon:'siege',stag:'raider',rose:'objective',sun:'raider',kraken:'raider',falcon:'defensive',flayed:'mass',bridge:'mass',bear:'defensive',fish:'objective',frog:'raider',beacon:'siege',huntsman:'siege',bone:'mass'};
    const plans={
      mass:{label:'Grand host',fraction:.76,reserve:.18,min:38,rest:34,opening:1,expansion:.14},
      raider:{label:'Flanking raiders',fraction:.5,reserve:.2,min:20,rest:25,opening:.85,expansion:.24},
      siege:{label:'Siege column',fraction:.68,reserve:.22,min:34,rest:42,opening:1.3,expansion:.16},
      defensive:{label:'Bastion & counterattack',fraction:.56,reserve:.3,min:34,rest:42,opening:1.65,expansion:.18},
      objective:{label:'Banner guard',fraction:.6,reserve:.2,min:28,rest:30,opening:1.05,expansion:.18}
    };
    const style=typeof s.strategy==='string'&&plans[s.strategy]?s.strategy:styles[s.sigil]||'mass';
    s.strategy=style;
    s.aiPlan={...plans[style],rest:plans[style].rest*this.aiRules.assaultEvery/24,fraction:clamp(plans[style].fraction+(this.aiRules.force-.62)*.2,.35,.86),style,phase:'muster',cohort:[],nextAttackAt:this.aiRules.firstAssault*plans[style].opening+s.id*1.1,startedAt:this.time,economyAt:0,frontierAt:0,coordinationId:null};
    return s.aiPlan;
  }
  aiCampaignAssessment(s,plan=this.aiPlanFor(s),force=false){
    this.rivalAssessments??=new Map();const previous=this.rivalAssessments.get(s.id);
    if(!force&&previous&&this.time<previous.nextAt)return previous.report;
    const report=evaluateRivals(this,s,plan);this.rivalAssessments.set(s.id,{nextAt:this.time+this.aiRules.review,report});return report;
  }
  aiReviewCampaign(s){
    if(!s.alive)return;const plan=this.aiPlanFor(s),army=this.group(s.id),report=this.aiCampaignAssessment(s,plan),rules=this.aiRules;
    plan.baseStyle??=plan.style;plan.baseFraction??=plan.fraction;plan.baseReserve??=plan.reserve;plan.baseExpansion??=plan.expansion;
    const previousSize=plan.lastArmySize??army.length,healthy=army.filter(u=>u.hp>=u.maxHp*.6&&!u.isKing).length;
    plan.peakArmySize=Math.max(plan.peakArmySize||army.length,army.length);plan.lastArmySize=army.length;
    const loss=previousSize>24&&army.length<previousSize*.68,exhausted=healthy<Math.max(16,plan.min*.6)&&army.length<plan.peakArmySize*.65;
    if(loss||exhausted&&this.time>=(plan.rebuildUntil||0))plan.rebuildUntil=this.time+rules.recovery;
    const immediate=report.immediateTarget,leader=report.strategicTarget,opening=report.invasionTarget;
    const immediateDanger=immediate?.immediateDanger??immediate?.danger??0;
    const active=['advance','objective','coordinate'].includes(plan.phase);
    // A living company keeps its mission. Survival, observed losses and a
    // completed/failed mission are the triggers for an early reassessment.
    if(active&&!loss&&immediateDanger<35){plan.reviewAt=this.time+rules.review;return;}
    if(!loss&&immediateDanger<35&&this.time<(plan.roleUntil||0))return;
    let role=({mass:'invader',raider:'raider',siege:'siege',defensive:'defender',objective:'objective'})[plan.baseStyle]||'invader',reason='house tendency',targetTeam=null;
    const rivals=report.rivals||[],otherThreats=rivals.filter(r=>r!==leader).map(r=>r.strategicThreat).sort((a,b)=>a-b),comparison=otherThreats[Math.floor(otherThreats.length/2)]||0;
    const urgentMode=!!(this.mode.flagPriority||this.mode.objectiveGoal||this.mode.controlGoal||this.mode.kingSurvival);
    if(immediateDanger>=35){role='defender';reason='visible immediate danger';targetTeam=immediate.team;}
    else if(this.time<(plan.rebuildUntil||0)){role='rebuild';reason='recovering after observed own losses';}
    else if(urgentMode&&(this.objectives.some(o=>!o.consumed)||this.mode.kingSurvival)){role='objective';reason='current victory condition';targetTeam=leader?.team??null;}
    else if(leader&&leader.strategicThreat>=rules.threatThreshold&&leader.strategicThreat>=comparison+8){role='counterweight';reason='developing campaign leader';targetTeam=leader.team;}
    else if(opening?.feasible&&opening.invasionOpportunity>=rules.opportunityThreshold){role=plan.baseStyle==='raider'?'raider':'invader';reason='reachable exposed rival';targetTeam=opening.target?.team??null;}
    else if(!opening||!opening.feasible){role='expansionist';reason='secure ground while investigating resistance';}
    plan.role=role;plan.roleReason=reason;plan.intentTeam=targetTeam;plan.roleAt=this.time;plan.roleUntil=this.time+rules.commitment;
    plan.reviewAt=this.time+rules.review;plan.strategicLeader=leader?.team??null;plan.strategicThreat=leader?.strategicThreat||0;
    plan.fraction=clamp(plan.baseFraction+(role==='counterweight'?.06:role==='rebuild'?-.12:0),.35,.86);
    plan.reserve=Math.max(plan.baseReserve,role==='rebuild'?.34:role==='defender'?.3:plan.baseReserve);
    plan.expansion=role==='expansionist'?Math.max(plan.baseExpansion,.28):role==='rebuild'?.08:plan.baseExpansion;
    plan.uncertainTarget=opening&&opening.confidence<.75?{x:opening.target.x,y:opening.target.y,id:opening.target.id}:null;
  }
  aiStrategicBias(s,plan,target){
    // Geography and resistance still decide whether confronting a leader is
    // practical. This bounded preference cannot erase a costly distant march.
    const report=this.aiCampaignAssessment(s,plan),rival=report.rivals.find(r=>r.team===target.team);
    if(!rival)return 0;
    if(plan.role==='counterweight')return -Math.min(24,rival.strategicThreat*.3)+(target.team===plan.intentTeam?-5:0);
    if(plan.role==='invader'||plan.role==='raider')return -Math.min(10,rival.invasionOpportunity*.1);
    return 0;
  }
  aiGuardCastles(s,plan,army,committed){
    const keeps=this.buildings.filter(b=>b.hp>0&&b.team===s.id&&b.type==='keep'&&ds(b,s.home)>64),budget=Math.max(0,Math.floor(army.length*.16));let used=0;
    for(const keep of keeps){
      const count=Math.min(6+2*((keep.cityLevel||1)-1),budget-used);if(count<3)break;
      const guards=army.filter(u=>!committed.has(u.id)&&u.hp>=u.maxHp*.55&&!['assault','raid','objective','team','scout','frontier','pressure','forage','retreat'].includes(this.aiTaskOf(u))).sort((a,b)=>ds(a,keep)-ds(b,keep)).slice(0,count);
      for(const u of guards){committed.add(u.id);if(u.order?.aiCastle!==keep.id||ds(u.order,keep)>25)this.aiIssue([u],keep,'move','castleGuard',{aiCastle:keep.id});}used+=guards.length;
    }
  }
  aiPressureFront(s,plan,army,committed,garrison,emergency=false){
    const current=plan.secondary,top=this.config.difficulty==='conqueror';
    const window=plan.phase==='advance'||top&&['muster','objective','regroup'].includes(plan.phase);
    if(!current&&(emergency||this.aiRules.fronts<2||!window||army.length<(top?56:90)||
      this.time<Math.max(plan.pressureAt||0,plan.rebuildUntil||0,this.aiRules.firstAssault)))return;
    const known=this.config.fogOfWar?new Map(this.knownBuildings(s.id).map(b=>[b.id,b])):this.byId;
    if(current){
      const force=current.cohort.map(id=>this.byId.get(id))
        .filter(u=>u?.hp>0&&this.aiTaskOf(u)==='pressure'&&!committed.has(u.id));
      const target=known.get(current.targetId);
      const depleted=force.length<current.initial*.55||this.time<(plan.rebuildUntil||0);
      const lost=!target||target.hp<=0||!this.hostile(s.id,target.team);
      const overwhelmed=!lost&&raidOvermatched(this,s,force,target,current);
      if(emergency||lost||overwhelmed||this.time>current.until||!force.length||depleted&&!this.aiFieldAdvantage(s,force,target)){
        this.aiIssue(force,s.home,'move','muster');plan.secondary=null;
        plan.pressureAt=this.time+(top&&!emergency?9:plan.rest);
        if(overwhelmed)plan.avoidPost={id:target.id,until:this.time+24};
      }else advanceRaid(this,force,target,'pressure',current);
      for(const u of force)committed.add(u.id);
      return;
    }
    // Keep the garrison and a full main column in reserve. A relief call,
    // a royal escort or a committed scout always has first claim.
    plan.pressureAt=this.time+this.aiRules.review;
    const ready=army.filter(u=>!committed.has(u.id)&&!garrison.includes(u)&&!u.target&&!u.isKing&&
      !u.onWall&&!u.standardAction&&!u.championRegroup&&[undefined,'muster'].includes(this.aiTaskOf(u))&&
      u.hp>=u.maxHp*.8&&['cavalry','infantry','archer'].includes(this.unitClass(u))&&ds(u,s.home)<225);
    const saved=['regroup','muster'].includes(plan.phase)?Math.ceil(Math.max(plan.min,this.aiRules.minArmy*.55)):0;
    const size=Math.min(top?16:18,Math.floor(army.length*(top?.17:.14)),ready.length-saved);
    if(size<(top?7:12))return;
    const force=ready.sort((a,b)=>(this.unitClass(a)==='cavalry'?0:1)-(this.unitClass(b)==='cavalry'?0:1)||a.id-b.id).slice(0,size);
    const power=force.reduce((n,u)=>n+observedStrength(this,u),0);
    let choice=null,best=-Infinity;
    for(const rival of this.aiCampaignAssessment(s,plan).rivals)for(const t of rival.targets){
      const b=known.get(t.target.id);
      if(!b||b.hp<=0||b.id===plan.targetId&&plan.phase==='advance'||b.team!==t.team||b.type==='keep'||
         plan.avoidPost?.id===b.id&&plan.avoidPost.until>this.time||!t.feasible||t.invasionOpportunity<(top?48:55)||
         b.remembered&&this.time-b.lastSeen>(top?22:35)||power<t.expectedResistance+t.reserves*.5)continue;
      const priority=b.type==='dragonspire'||b.type==='workshop'||BUILD_DEFS[b.type]?.house;
      const opening=!b.remembered&&t.departed>0;
      const score=t.invasionOpportunity-t.costRisk*.3+(priority?12:0)+(b.team===plan.targetTeam?15:0)+
        (opening?30:0)+(1-b.hp/b.maxHp)*10;
      if(score>best){choice=t;best=score;}
    }
    if(!choice&&top)choice=isolatedWatch(this,s,plan,power);
    if(!choice)return;
    const path=raidApproach(this,s,s.home,choice.target,'cavalry',choice.route);
    const mission=plan.secondary={targetId:choice.target.id,cohort:force.map(u=>u.id),initial:force.length,
      until:this.time+Math.min(230,30+path.cost*1.8)};
    dispatchRaid(this,force,choice.target,'pressure',mission,path);
    for(const u of force)committed.add(u.id);
    plan.pressureAt=this.time+(top?20:35);
  }
  aiIncursion(s){
    const advanced=this.aiRules.review<=5,radius=advanced?(this.aiRules.fronts>1?16:14):11;
    let threatenedKeep=null,threats=[],severity=0,danger=false;
    for(const keep of this.buildings){
      if(keep.hp<=0||keep.type!=='keep'||!this.allied(s.id,keep.team))continue;
      let power=0,artillery=0;
      const nearby=[];
      this.hash.visit(keep.x,keep.y,radius,u=>{
        if(u.hp<=0||!this.hostile(s.id,u.team)||ds(u,keep)>=radius**2||!this.isVisibleTo(s.id,u))return;
        const gun=advanced&&this.unitClass(u)==='siege';
        // Beyond the usual alarm radius react only to inbound formations or
        // artillery, not a scout crossing a distant border.
        if(ds(u,keep)>=121&&!gun&&(u.x-keep.x)*u.vx+(u.y-keep.y)*u.vy>=-2)return;
        nearby.push(u);power+=advanced?observedStrength(this,u):1;
        if(gun)artillery++;
      },s.id);
      if(nearby.length<5&&(!advanced||artillery<2&&power<6))continue;
      if(keep.team===s.id&&ds(keep,s.home)<4)danger=true;
      const value=(power+artillery*2)*((keep.team===s.id?1.8:1)+(1-keep.hp/keep.maxHp)*2);
      if(value>severity){threatenedKeep=keep;threats=nearby;severity=value;}
    }
    return {threatenedKeep,threats,danger};
  }
  aiDefenseForce(army,committed,garrison,keep,threats,emergency){
    const counter=this.aiRules.review<=5&&threats.some(u=>this.unitClass(u)==='siege');
    const ready=army.filter(u=>u.hp>=u.maxHp*.3&&this.aiTaskOf(u)!=='retreat'&&
      (emergency||(!committed.has(u.id)||garrison.includes(u)||u.order?.aiCastle===keep.id)&&
       !['assault','raid','objective','team'].includes(this.aiTaskOf(u))));
    const score=u=>ds(u,keep)-(counter&&this.unitClass(u)==='cavalry'&&!this.isRanged(u)?49:0);
    return ready.sort((a,b)=>score(a)-score(b)).slice(0,Math.ceil(threats.length*1.7)+14);
  }
  aiDefendApproach(s,plan,defenders,threats,keep){
    const focus={x:0,y:0};
    let artillery=null;
    for(const u of threats){
      focus.x+=u.x/threats.length;focus.y+=u.y/threats.length;
      if(this.unitClass(u)==='siege'&&(!artillery||ds(u,keep)<ds(artillery,keep)))artillery=u;
    }
    const advanced=this.aiRules.review<=5;
    const riders=advanced&&artillery&&defenders.length>=10?
      defenders.filter(u=>this.unitClass(u)==='cavalry'&&!this.isRanged(u))
        .slice(0,Math.min(this.aiRules.fronts>1?8:5,Math.floor(defenders.length/3))):[];
    // Hold the line inside tower range instead of dragging every defender
    // out to a distant, potentially decoying, approach.
    if(advanced&&(!artillery||riders.length>=2)&&ds(focus,keep)>36){
      const scale=6/Math.sqrt(ds(focus,keep));
      focus.x=keep.x+(focus.x-keep.x)*scale;focus.y=keep.y+(focus.y-keep.y)*scale;
    }
    if(plan.defensePoint&&ds(plan.defensePoint,focus)<=9&&plan.defenseGun===artillery?.id&&this.time<=(plan.defenseAt||0))return;
    plan.defenseGun=artillery?.id;
    if(riders.length>=2){
      this.aiIssue(riders,artillery,'attack','defend',{aiDefend:keep.id,aiTarget:artillery.id});
      defenders=defenders.filter(u=>!riders.includes(u));
    }
    this.aiIssue(defenders,focus,'attack','defend',{aiDefend:keep.id});
    plan.defensePoint=focus;plan.defenseAt=this.time+(advanced?3:5);
  }
  aiRecallNeeded(s,plan,keep,threats,army){
    if(!keep||keep.team!==s.id&&keep.hp>=keep.maxHp*.55)return false;
    if(keep.hp<keep.maxHp*.55||!['advance','objective','coordinate'].includes(plan.phase))return true;
    // A raid at home should draw the reserve, not reverse an entire invasion
    // that's already across the map. Recall it if the reserve cannot cope.
    let away=0,guard=0;
    for(const u of army){
      if(['assault','raid','objective','team'].includes(this.aiTaskOf(u))){
        if(ds(u,keep)>18**2)away++;
      }else if(ds(u,keep)<14**2&&u.hp>=u.maxHp*.3)guard+=observedStrength(this,u);
    }
    return away<3||guard<threats.reduce((n,u)=>n+observedStrength(this,u),0)*1.2;
  }
  aiAllianceOrder(s,plan){
    const busy=plan.phase==='advance'||plan.phase==='objective';
    return this.teamOrders.filter(o=>o.alliance===s.alliance&&o.expiresAt>this.time&&
      // The launching house already has its orders. Do not call it home to
      // assemble a second time, or let automatic requests cancel a live push.
      (this.isHuman(o.issuer)||!busy&&o.issuer!==s.id))
      .sort((a,b)=>Number(this.isHuman(b.issuer))-Number(this.isHuman(a.issuer))||(b.kind==='defend')-(a.kind==='defend')||b.id-a.id)[0];
  }
  aiFieldAdvantage(s,force,point,ruin=false){
    // Compare survivors actually at the front with defenders in sight.
    // A column still at home, or scattered stragglers, cannot hold a breach.
    let near=0,power=0,resistance=0;
    for(const u of force)if(ds(u,point)<18**2&&!u.championRegroup){
      near++;power+=observedStrength(this,u);
    }
    if(near<(ruin?1:4)||near<force.length*.4)return false;
    this.hash.visit(point.x,point.y,12,u=>{
      if(u.hp>0&&this.hostile(s.id,u.team)&&ds(u,point)<144&&this.isVisibleTo(s.id,u))
        resistance+=observedStrength(this,u);
    },s.id);
    return power>=resistance*1.15;
  }
  aiBreakthrough(s,plan,force,target){
    // The battle may have been won on the road, beyond sight of the keep.
    // Give survivors one renewed march, conditional on forward progress.
    if(force.length<7)return false;
    const center={x:0,y:0};
    let veterans=0;
    for(const u of force){
      center.x+=u.x/force.length;center.y+=u.y/force.length;
      if(this.time-u.lastCombat<=10)veterans++;
    }
    const distance=Math.sqrt(ds(center,target));
    if(distance<18||ds(center,s.home)<18**2||!this.aiFieldAdvantage(s,force,center))return false;
    if(plan.breakthrough?.start!==plan.startedAt){
      if(veterans<3)return false;
      plan.breakthrough={start:plan.startedAt,distance,at:this.time};
      plan.timeout=Math.max(plan.timeout,this.time-plan.startedAt+35+distance*2);
    }else if(distance<plan.breakthrough.distance-1){
      plan.breakthrough.distance=distance;plan.breakthrough.at=this.time;
    }
    return this.time-plan.breakthrough.at<25;
  }
  aiPressOn(s,plan,force){
    // After a raid or capture, exploit nearby openings from here, without
    // drawing the next levy or the home guard away from their own missions.
    if(force.length<4||this.mode.flagPriority||this.mode.objectiveGoal)return false;
    const center=force.reduce((p,u)=>({x:p.x+u.x/force.length,y:p.y+u.y/force.length}),{x:0,y:0});
    if(ds(center,s.home)<12**2)return false;
    const choices=[...this.knownCastleSites(s.id).filter(c=>c.ruined),
      ...this.knownBuildings(s.id).filter(b=>b.type==='keep'&&this.hostile(s.id,b.team))];
    const next=choices.filter(b=>!b.remembered&&ds(center,b)<18**2)
      .sort((a,b)=>ds(center,a)-ds(center,b)||a.id-b.id)
      .find(b=>this.aiFieldAdvantage(s,force,b,b.ruined)&&campaignRoute(this,b,center).reachable);
    if(!next)return false;
    const common={cohort:force.map(u=>u.id),initialSize:force.length,startedAt:this.time};
    if(next.ruined){
      this.aiIssue(force,next,'attack','objective');
      Object.assign(plan,common,{phase:'objective',objectiveKind:'castle',objectiveId:next.id});
    }else{
      this.aiIssue(force,next,'attack','assault',{aiTarget:next.id});
      Object.assign(plan,common,{phase:'advance',targetId:next.id,targetCastleId:next.castleId,
        targetTeam:next.team,attackKind:'assault',stage:'strike',timeout:90});
    }
    return true;
  }
  aiFinishMission(s,plan,force,won=false){
    if(won&&this.aiPressOn(s,plan,force))return;
    if(won&&force.length){
      // Secure the borders of a captured province while the bulk regroups.
      const scouts=force.filter(u=>this.unitClass(u)==='infantry'&&!u.onWall&&!u.standardAction)
        .slice(0,Math.min(6,Math.floor(force.length/3)));
      if(scouts.length&&this.expand(scouts.map(u=>u.id)).ok){
        for(const u of scouts)u.order.aiTask='frontier';
        force=force.filter(u=>!scouts.includes(u));
      }
    }
    this.aiIssue(force,s.home,'move','muster');
    Object.assign(plan,{phase:'regroup',startedAt:this.time,nextAttackAt:this.time+plan.rest,cohort:[]});
  }
  aiLaunchStrike(s,plan,target,pool,strike){
    const force=this.aiStrikeCompany(s,plan,pool,target,strike),home=s.home,distance=Math.sqrt(ds(home,target));
    const raid=target.type!=='keep';
    Object.assign(plan,{phase:'advance',targetId:target.id,targetCastleId:target.castleId??null,targetTeam:target.team,
      role:plan.role==='counterweight'?'counterweight':raid?'raider':plan.style==='siege'?'siege':'invader',
      roleUntil:this.time+this.aiRules.commitment,attackKind:raid?'raid':'assault',cohort:force.map(u=>u.id),
      initialSize:force.length,startedAt:this.time,timeout:70+(strike.route?.cost||distance)*2.5,stage:'strike'});
    if(plan.style==='raider'||raid){
      let approach;
      if(scoutingRules(this).sides){
        approach=raidApproach(this,s,home,target,'cavalry',strike.route);
      }else{
        const nav=terrainSurvey(this),dx=(target.x-home.x)/(distance||1),dy=(target.y-home.y)/(distance||1);
        const bend=Math.min(14,distance*.2)*(s.id%2?1:-1);
        const waypoint=nav.nearestPassable({x:home.x+(target.x-home.x)*.58-dy*bend,y:home.y+(target.y-home.y)*.58+dx*bend});
        const route=nav.route(home,waypoint,'cavalry');
        if(route.reachable&&nav.route(waypoint,target,'cavalry').reachable)approach={waypoint,flankTimeout:15+route.cost*2.2};
      }
      dispatchRaid(this,force,target,'raid',plan,approach);
    }else this.aiIssue(force,target,'attack','assault',{aiTarget:target.id});
    s.assault=this.time;
  }
  aiAdvanceMission(s,plan,committed){
    const force=plan.cohort.map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&['assault','raid'].includes(this.aiTaskOf(u)));
    for(const u of force)committed.add(u.id);
    // Frozen last-seen observations keep a hidden change from cancelling an invasion.
    const target=this.knownBuildings(s.id).find(b=>b.id===plan.targetId);
    const ruin=this.knownCastleSites(s.id).find(c=>c.id===plan.targetCastleId&&c.ruined);
    if(ruin&&(force.length>=Math.max(7,plan.initialSize*.4)||this.aiFieldAdvantage(s,force,ruin,true))){
      this.aiIssue(force,ruin,'attack','objective');
      Object.assign(plan,{phase:'objective',objectiveKind:'castle',objectiveId:ruin.id,initialSize:force.length,startedAt:this.time});
      return;
    }
    if(!target||target.hp<=0||!this.hostile(s.id,target.team)){
      this.aiFinishMission(s,plan,force,plan.attackKind==='raid');return;
    }
    const depleted=force.length<Math.max(7,plan.initialSize*.4)||plan.role==='rebuild'&&this.time<plan.rebuildUntil,
      expired=this.time-plan.startedAt>plan.timeout;
    if(depleted||expired){
      const winning=this.aiFieldAdvantage(s,force,target)||this.aiBreakthrough(s,plan,force,target);
      // A winning company gets time to finish. Do not extend an immobile
      // siege indefinitely if it has dealt no damage since its last chance.
      const previous=plan.lastPush;
      if(!winning||expired&&previous?.start===plan.startedAt&&target.hp>=previous.hp){
        this.aiFinishMission(s,plan,force);return;
      }
      if(expired){plan.lastPush={start:plan.startedAt,hp:target.hp};plan.timeout+=40;}
    }
    if(plan.attackKind==='raid'||plan.stage==='flank'){
      if(plan.attackKind==='raid'&&raidOvermatched(this,s,force,target,plan)){
        plan.avoidPost={id:target.id,until:this.time+24};
        this.aiFinishMission(s,plan,force);return;
      }
      advanceRaid(this,force,target,'raid',plan);
    }
    if(!this.aiReconsiderAttack(s,plan,target,force))this.aiEscortSiege(s,plan,force);
  }
  aiObjectiveMission(s,plan,committed){
    const castle=plan.objectiveKind==='castle';
    const objective=(castle?this.knownCastleSites(s.id):this.knownObjectives(s.id)).find(o=>o.id===plan.objectiveId);
    const force=plan.cohort.map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&this.aiTaskOf(u)==='objective');
    for(const u of force)committed.add(u.id);
    if(castle&&objective&&!objective.ruined){
      this.aiFinishMission(s,plan,force,this.allied(s.id,objective.team));return;
    }
    if(!objective||this.isVisibleTo(s.id,objective)&&objective.cooldownUntil>this.time&&!this.flagWorthTaking(s,objective)||
       this.time-plan.startedAt>(castle?300:180)||
       force.length<Math.max(7,plan.initialSize*.35)&&!(castle&&this.aiFieldAdvantage(s,force,objective,true))){
      this.aiFinishMission(s,plan,force);return;
    }
    for(const u of force)if(ds(u,objective)<(objective.radius*.8)**2&&u.order?.mode!=='idle'&&u.order?.aiTask!=='spearBrace'){
      this.idle([u.id]);u.order.aiTask='objective';
    }
  }
  aiReconsiderAttack(s,plan,target,force){
    if(!target||!force.length||this.time<(plan.reconsiderAt||0)||this.time-plan.startedAt<12)return false;plan.reconsiderAt=this.time+5;
    // Only current sight can invalidate a military estimate; a stale memory
    // leads to reconnaissance, never knowledge of hidden reinforcements.
    if(!this.isVisibleTo(s.id,target))return false;
    const visible=this.knownUnits(s.id).filter(u=>this.hostile(s.id,u.team)),center=force.reduce((p,u)=>({x:p.x+u.x/force.length,y:p.y+u.y/force.length}),{x:0,y:0}),close=visible.filter(u=>ds(u,center)<100),guards=visible.filter(u=>this.allied(u.team,target.team)&&ds(u,target)<100);
    const siege=force.filter(u=>this.unitClass(u)==='siege'),health=force.reduce((n,u)=>n+u.hp/u.maxHp,0)/force.length;
    const trapped=plan.style==='raider'&&close.length>force.length*1.45,unsupported=plan.style==='siege'&&siege.length===0&&guards.length>force.length*.9,untenable=health<.5&&guards.length>force.length;
    if(!(trapped||unsupported||untenable)||!trapped&&this.aiFieldAdvantage(s,force,target))return false;
    this.aiIssue(force,s.home,'move','retreat');Object.assign(plan,{phase:'regroup',cohort:[],startedAt:this.time,nextAttackAt:this.time+plan.rest,role:'rebuild',roleReason:'observed attack became untenable',roleUntil:this.time+this.aiRules.recovery,rebuildUntil:this.time+this.aiRules.recovery});return true;
  }
  aiAttackReady(s,plan,target,pool=null){
    if(!target||target.hp<=0||!this.hostile(s.id,target.team)||this.time<(plan.rebuildUntil||0))return false;
    // A cached hostile observation cannot override a later legitimate sighting
    // of its destruction or an ally taking this site. Hidden changes still
    // resolve to the same last-seen record through knownBuildings.
    const known=this.knownBuildings(s.id).find(b=>b.id===target.id);
    if(!known||known.hp<=0||!this.hostile(s.id,known.team))return false;
    if(this.config.fogOfWar&&target.remembered&&this.time-(target.lastSeen||0)>45){plan.uncertainTarget={x:target.x,y:target.y,id:target.id};return false;}
    let report=this.aiCampaignAssessment(s,plan),entry=report.rivals.flatMap(r=>r.targets).find(t=>t.target.id===target.id);
    if(!entry){report=this.aiCampaignAssessment(s,plan,true);entry=report.rivals.flatMap(r=>r.targets).find(t=>t.target.id===target.id);}
    if(!entry)return false;
    if(entry){
      const strength=pool?pool.reduce((n,u)=>n+observedStrength(this,u),0):report.availableStrength;
      if(!entry.feasible||strength<entry.expectedResistance*.9){plan.preparationReason='Assemble enough healthy troops while retaining defenses.';if(this.config.fogOfWar)plan.uncertainTarget={x:target.x,y:target.y,id:target.id};return false;}
      if(plan.style==='siege'&&target.type==='keep'&&entry.towers>0&&pool&&!pool.some(u=>this.unitClass(u)==='siege')){plan.preparationReason='Wait for siege support against observed fortifications.';return false;}
    }
    plan.preparationReason=null;
    return true;
  }
  aiPreparedTarget(s,plan,preferred,pool){
    if(this.aiAttackReady(s,plan,preferred,pool))return preferred;
    const report=this.aiCampaignAssessment(s,plan),options=report.rivals.flatMap(r=>r.targets).filter(t=>t.target.id!==preferred?.id&&t.feasible).sort((a,b)=>((plan.role==='counterweight'&&b.team===plan.intentTeam?18:0)+b.invasionOpportunity)-((plan.role==='counterweight'&&a.team===plan.intentTeam?18:0)+a.invasionOpportunity)||a.target.id-b.target.id);
    for(const candidate of options)if(this.aiAttackReady(s,plan,candidate.target,pool)){plan.targetRoute={distance:candidate.route.distance,cost:candidate.route.cost,crossings:candidate.route.crossings};return candidate.target;}
    return null;
  }
  aiStrikePlan(s,plan,pool){
    const rules=this.aiRules,normal=Math.max(plan.min,rules.minArmy*.55);
    const top=this.config.difficulty==='conqueror',early=this.time<plan.nextAttackAt;
    if(plan.phase!=='muster'||early&&(!top||this.time<this.aiRules.firstAssault)||this.time<(plan.rebuildUntil||0))return null;
    if(rules.review>5)return pool.length>=normal?{}:null;
    const warlord=rules.fronts>1,urgent=this.mode.flagPriority||this.mode.objectiveGoal;
    if(pool.length<Math.ceil(normal*(warlord?.62:.78)))return null;

    // Reuse the strategic survey. One pass over its observations replaces
    // a second map scan, route searches and repeated per-target army scans.
    const report=this.aiCampaignAssessment(s,plan);
    const power=pool.reduce((n,u)=>n+observedStrength(this,u),0);
    const guns=pool.some(u=>this.unitClass(u)==='siege');
    const visible=this.config.fogOfWar?new Map(this.knownBuildings(s.id).map(b=>[b.id,b])):this.byId;
    let best=-Infinity,choice=null;
    for(const rival of report.rivals)for(const entry of rival.targets){
      const b=visible.get(entry.target.id);
      if(b&&(b.id===plan.secondary?.targetId||b.id===plan.avoidPost?.id&&plan.avoidPost.until>this.time))continue;
      if(!entry.feasible||!b||b.hp<=0||b.team!==rival.team||!this.hostile(s.id,b.team))continue;
      if(b.remembered&&this.time-b.lastSeen>45){
        if(!plan.uncertainTarget)plan.uncertainTarget={x:b.x,y:b.y,id:b.id};
        continue;
      }
      const keep=b.type==='keep',health=b.hp/b.maxHp;
      // Distinguish a genuinely thin front from a garrison waiting just
      // outside the walls. The strongest commanders plan for faster relief.
      const relief=entry.reserves*(warlord?.65:.4);
      const need=entry.expectedResistance+relief;
      if(power<need*(warlord?1.08:1)||keep&&entry.towers&&plan.style==='siege'&&!guns)continue;
      const exposed=!b.remembered&&entry.guards+relief<power*.25&&power>=need*1.35;
      const retaliate=plan.counterattackTeam===b.team&&this.time-s.lastThreat<30;
      const cutOff=!keep&&(b.type==='workshop'||b.type==='dragonspire'||BUILD_DEFS[b.type]?.house);
      const finish=keep&&rival.knownKeeps===1;
      const opening=top&&exposed&&entry.departed>0;
      const exploit=!!(!urgent&&exposed&&(opening||health<.65||retaliate||
        entry.route.cost<(warlord?65:48)&&(keep||cutOff||plan.style==='raider')));
      if(early&&!(exploit&&opening)||pool.length<normal&&!exploit)continue;
      const score=entry.invasionOpportunity-entry.costRisk*.42-need/Math.max(1,power)*25+
        (exposed?12:0)+(opening?35:0)+(1-health)*18+(retaliate?16:0)+
        (plan.role==='counterweight'&&plan.intentTeam===b.team?20:0)+
        (keep?(finish?27:18)+(guns&&entry.towers?5:0)+castleHarvest(this,s,b.castleId):
          (cutOff?10:0)+(plan.style==='raider'?20:0));
      if(score>best){best=score;choice={advanced:true,target:b,need,exploit,route:entry.route};}
    }
    if(!choice){
      if(early)return null;
      plan.preparationReason='Assemble enough healthy troops to overcome the garrison and nearby reserves.';
      return pool.length>=normal?{advanced:true}:null;
    }
    plan.preparationReason=null;
    return choice;
  }
  aiStrikeCompany(s,plan,pool,target,strike){
    if(!strike.advanced)return [...pool].sort((a,b)=>plan.style==='raider'?(this.unitClass(a)==='cavalry'?0:1)-(this.unitClass(b)==='cavalry'?0:1)||ds(a,s.home)-ds(b,s.home):ds(a,s.home)-ds(b,s.home)).slice(0,this.aiWaveSize(s,plan,pool,target));
    const {distance,cost,crossings}=strike.route;
    plan.targetRoute={distance,cost,crossings};
    const raid=target.type!=='keep',warlord=this.aiRules.fronts>1;
    const size=Math.min(pool.length,Math.max(raid?14:plan.min,Math.ceil(pool.length*(raid?.45:plan.fraction))));
    // Select a mixed column from the uncommitted pool. Reserve room for a
    // siege train on a keep attack and prefer mobile raiders on supply runs.
    const first=[],second=[],rest=[];
    for(const u of pool){
      const kind=this.unitClass(u);
      if(kind===(raid?'cavalry':'siege')&&first.length<Math.ceil(size*(raid?.6:.15)))first.push(u);
      else if(kind==='infantry'&&second.length<Math.ceil(size*.4))second.push(u);
      else rest.push(u);
    }
    let power=0;
    const force=[];
    for(const u of [...first,...second,...rest]){
      force.push(u);power+=observedStrength(this,u);
      if(force.length>=size&&power>=strike.need*(warlord?1.32:1.16))break;
    }
    return force;
  }
  aiWaveSize(s,plan,pool,target){
    const entry=this.aiCampaignAssessment(s,plan).rivals.flatMap(r=>r.targets).find(t=>t.target.id===target.id),average=pool.reduce((n,u)=>n+observedStrength(this,u),0)/Math.max(1,pool.length),prepared=entry?Math.ceil(entry.expectedResistance*.95/Math.max(.5,average)):0;
    return Math.min(pool.length,Math.max(plan.min,Math.floor(pool.length*plan.fraction),prepared));
  }
  flagWorthTaking(s,o){
    if(this.mode.flagPriority||this.mode.objectiveGoal)return !(o.cooldownUntil>this.time);
    return o.ownerAlliance!==s.alliance||o.contested;
  }
  aiObjectiveDefense(s,plan,army,committed){
    if(!(this.mode.flagPriority||this.mode.objectiveGoal||this.objectives.some(o=>o.ownerAlliance===s.alliance)))return;
    const visible=this.knownUnits(s.id).filter(u=>this.hostile(s.id,u.team));
    for(const objective of this.objectives){
      if(!this.isVisibleTo(s.id,objective)||objective.controller!==s.alliance&&objective.ownerAlliance!==s.alliance)continue;
      const enemies=visible.filter(u=>ds(u,objective)<121);if(enemies.length<(objective.ownerAlliance===s.alliance?1:5))continue;
      const defenders=army.filter(u=>!committed.has(u.id)&&u.hp>=u.maxHp*.5&&ds(u,objective)<900&&!['assault','raid','team','retreat','pressure','forage'].includes(this.aiTaskOf(u))).sort((a,b)=>ds(a,objective)-ds(b,objective)).slice(0,Math.min(22,Math.ceil(enemies.length*1.5)+6));
      for(const u of defenders){committed.add(u.id);if(u.order?.aiObjectiveDefend!==objective.id)this.aiIssue([u],objective,'attack','objectiveDefense',{aiObjectiveDefend:objective.id});}
    }
  }
  aiEscortSiege(s,plan,force){
    if(this.aiRules.review>5||plan.style!=='siege'||this.time<(plan.escortAt||0))return;plan.escortAt=this.time+6;
    const guns=force.filter(u=>this.unitClass(u)==='siege'),enemies=this.knownUnits(s.id).filter(u=>this.hostile(s.id,u.team));
    for(const gun of guns){const threat=enemies.filter(u=>ds(u,gun)<36).sort((a,b)=>ds(a,gun)-ds(b,gun))[0];if(!threat)continue;const escort=force.filter(u=>this.unitClass(u)==='infantry'&&ds(u,gun)<100).sort((a,b)=>ds(a,gun)-ds(b,gun)).slice(0,5);for(const u of escort)if(!u.target)this.aiIssue([u],threat,'attack','assault',{aiTarget:plan.targetId});}
  }
  aiIssue(troops,point,mode,task,extra={}){
    troops=troops.filter(u=>!u.standardAction||task==='retreat');
    if(!troops.length)return;
    if(!Companies.deployRival(this,troops,point,mode,task,UNIT_DEFS))
      this.command(troops.map(u=>u.id),point.x,point.y,mode,task==='raid'?'spread':'line');
    for(const u of troops)if(u.order)Object.assign(u.order,{aiTask:task,...extra});
    Companies.rivalOrders(this,troops,task,UNIT_DEFS);
  }
  aiTaskOf(u){return u.order?.aiTask==='spearBrace'?u.spearResumeOrder?.aiTask:u.order?.aiTask;}
  aiFogTarget(s,plan){
    const buildings=this.knownBuildings(s.id),enemies=this.knownUnits(s.id).filter(u=>u.hp>0&&this.hostile(s.id,u.team));
    const candidates=buildings.filter(b=>b.hp>0&&this.hostile(s.id,b.team)&&(b.type==='keep'||plan.style==='raider'&&BUILD_DEFS[b.type]?.unit));
    let best=null,score=Infinity;
    for(const b of candidates){
      const route=campaignRoute(this,s.home,b,plan.style==='raider'?'cavalry':plan.style==='siege'?'siege':'infantry');if(!route.reachable)continue;
      const guards=enemies.filter(u=>this.allied(u.team,b.team)&&ds(u,b)<100).reduce((n,u)=>n+(this.unitClass(u)==='siege'?2:this.unitClass(u)==='hero'?3:1),0),forts=buildings.filter(f=>f.hp>0&&this.hostile(s.id,f.team)&&f.type==='tower'&&ds(f,b)<81).length;
      const value=route.cost+guards*(plan.style==='siege'?.65:1.5)+forts*(plan.style==='siege'?3:9)+(b.hp/Math.max(1,b.maxHp))*14+(b.remembered?4:0)+(plan.style==='raider'?(b.type==='keep'?22:-18):0)+this.aiStrategicBias(s,plan,b);
      const adjusted=value-(b.type==='keep'?castleHarvest(this,s,b.castleId):0);
      if(adjusted<score-1e-7||Math.abs(adjusted-score)<1e-7&&b.id<best?.id){best=b;score=adjusted;plan.targetRoute={distance:route.distance,cost:route.cost,crossings:route.crossings};}
    }
    return best;
  }
  aiFogCastleTarget(s){
    const enemies=this.knownUnits(s.id).filter(u=>u.hp>0&&this.hostile(s.id,u.team));let best=null,score=Infinity;
    for(const site of this.knownCastleSites(s.id)){
      if(!site.ruined)continue;const route=campaignRoute(this,s.home,site);if(!route.reachable)continue;
      const danger=enemies.filter(u=>ds(u,site)<81).length,value=route.cost+danger*1.7-(site.progress?.[s.alliance]||0)*.8-castleHarvest(this,s,site.id);
      if(value<score){best=site;score=value;}
    }return best;
  }
  aiFogProductionSite(s,type){
    if(type==='tower'){const watch=this.aiFogTowerSite(s);return watch?{x:watch.x,y:watch.y}:null;}
    const d=BUILD_DEFS[type],buildings=this.knownBuildings(s.id).filter(b=>b.hp>0),sites=this.knownCastleSites(s.id),enemies=this.knownUnits(s.id).filter(u=>u.hp>0&&this.hostile(s.id,u.team)),owners=this.vision?.ownersFor(s.id);let best=null,score=Infinity;
    for(let i=0;i<this.tiles.length;i++){
      if((owners?owners[i]:this.tiles[i].owner)!==s.id)continue;
      const tile=this.tiles[i];if(!isPassableTile(tile))continue;
      const p={x:tile.x+.5,y:tile.y+.5};
      if(!this.buildingGround(type,p.x,p.y)||buildings.some(b=>ds(b,p)<(this.buildingRadius(b)+d.radius+.45)**2)||sites.some(c=>c.ruined&&ds(c,p)<(BUILD_DEFS.keep.radius+d.radius+.45)**2)||enemies.some(u=>ds(u,p)<(this.unitClass(u)==='siege'?8:6.5)**2))continue;
      if(buildings.some(b=>this.hostile(s.id,b.team)&&['keep','tower'].includes(b.type)&&ds(b,p)<((b.type==='keep'?5.5+(b.level||1)*.5:4.6+(b.level||1)*.5)+d.radius+1)**2))continue;
      const value=ds(p,s.home)*.02+(tile.terrain==='forest'?.2:0);if(value<score){best=p;score=value;}
    }return best;
  }
  aiFogTowerSite(s){
    const plan=this.aiPlanFor(s);if(plan.watchSiteAt>this.time)return plan.watchSite;
    const buildings=this.knownBuildings(s.id).filter(b=>b.hp>0),sites=this.knownCastleSites(s.id),enemies=this.knownUnits(s.id).filter(u=>u.hp>0&&this.hostile(s.id,u.team)),watch=buildings.filter(b=>this.allied(s.id,b.team)&&['keep','tower'].includes(b.type)),grid=this.vision?.gridFor(s.id),owners=this.vision?.ownersFor(s.id),radius=12;let best=null,score=-Infinity;
    for(let y=0;y<this.H;y+=2)for(let x=0;x<this.W;x+=2){
      const i=y*this.W+x;
      if((owners?owners[i]:this.tiles[i].owner)!==s.id)continue;
      const tile=this.tiles[i];if(!isPassableTile(tile))continue;
      const p={x:tile.x+.5,y:tile.y+.5};
      if(!this.buildingGround('tower',p.x,p.y)||watch.some(b=>ds(b,p)<(b.type==='tower'?10:8)**2)||buildings.some(b=>ds(b,p)<(this.buildingRadius(b)+BUILD_DEFS.tower.radius+.45)**2)||sites.some(c=>c.ruined&&ds(c,p)<(BUILD_DEFS.keep.radius+BUILD_DEFS.tower.radius+.45)**2)||enemies.some(u=>ds(u,p)<64))continue;
      let gain=0;for(let yy=-radius;yy<=radius;yy+=4)for(let xx=-radius;xx<=radius;xx+=4){if(xx*xx+yy*yy>radius*radius)continue;const t=this.tileAt(p.x+xx,p.y+yy);if(t&&isPassableTile(t)&&!grid?.[t.y*this.W+t.x])gain++;}
      const value=gain-ds(p,s.home)*.002+(tile.terrain==='hill'?2:0);if(gain>=8&&value>score){score=value;best={...p,gain};}
    }
    plan.watchSiteAt=this.time+5;plan.watchSite=best;return best;
  }
  aiFogScoutGoal(s,plan,scout,index=0){
    const explored=this.vision?.exploredFor(s.id),visible=this.vision?.gridFor(s.id);
    const visits=plan.scoutVisits??={},style=plan.scoutStyle,candidates=[];
    const {revisit}=scoutingRules(this),nav=terrainSurvey(this);
    const points=revisit?scoutLeads(this,s,plan,scoutedDistricts(this,s),index):[];
    for(let y=5;y<this.H-4;y+=8)for(let x=5;x<this.W-4;x+=8)points.push({x:x+.5,y:y+.5});
    if(plan.uncertainTarget)points.push({...plan.uncertainTarget,interest:78,inspect:!!revisit});
    if(style==='crossing survey'||this.aiRules.fronts>1&&index===2)
      for(const l of this.landmarks||[])if(['bridge','ford','pass'].includes(l.kind))points.push({x:l.x,y:l.y,interest:25});
    const others=revisit?this.group(s.id).filter(u=>u.id!==scout.id&&this.aiTaskOf(u)==='scout'&&u.order?.mode!=='patrol').map(u=>u.order):[];
    for(const p of points){
      if(!this.isWalkable(p.x,p.y)||ds(p,scout)<16)continue;
      const i=nav.index(p);
      if(i<0||visible?.[i]||p.deep&&explored?.[i])continue;
      const distance=Math.sqrt(ds(p,scout)),homeDistance=Math.sqrt(ds(p,s.home)),angle=Math.atan2(p.y-s.home.y,p.x-s.home.x);
      const sector=Math.cos(angle-(s.id+index)*2.399963),elapsed=this.time-(visits[i]??-1e6);
      if(revisit&&(elapsed<revisit||others.some(q=>ds(q,p)<100)))continue;
      const priority=(explored?.[i]?0:35)+(p.interest||0)+Math.min(18,elapsed*.05);
      const value=priority+(style==='deep probes'?homeDistance*.16:sector*12)-
        distance*(p.deep?.18:style==='deep probes'?.3:style==='cautious survey'?.9:.65);
      candidates.push({point:p,score:value,index:i});
    }
    // Bound the number of A* searches. Candidate ranking uses public terrain
    // and reports only, including when an enemy gate changes out of sight.
    candidates.sort((a,b)=>b.score-a.score);
    for(const candidate of candidates.slice(0,8)){
      const spot=scoutVantage(this,scout,candidate.point);
      if(!nav.route(scout,spot,this.unitClass(scout),{maxVisited:revisit?6000:undefined}).reachable)continue;
      visits[candidate.index]=this.time;
      return {x:spot.x,y:spot.y};
    }
    return null;
  }
  aiFogScouts(s,plan,army,committed,danger=false){
    const styles={defensive:'border screen',raider:'deep probes',objective:'crossing survey',siege:'cautious survey',mass:'fan sweep'};
    plan.scoutStyle=this.mode.kingSurvival?'royal reconnaissance':styles[plan.style]||'fan sweep';
    const scouts=army.filter(u=>this.aiTaskOf(u)==='scout');
    for(const u of scouts)committed.add(u.id);
    if(danger)return;
    const {extra,revisit}=scoutingRules(this);
    const desired=Math.max(1,(plan.style==='defensive'?2:plan.style==='raider'?4:3)+extra);
    const send=(unit,index)=>{
      const point=this.aiFogScoutGoal(s,plan,unit,index);
      if(!point)return false;
      this.aiIssue([unit],point,'move','scout',{surveyAt:this.time,surveyDistance:ds(unit,point)});
      return true;
    };
    if(scouts.length<desired&&this.time>=(plan.scoutAt||0)){
      const candidates=army.filter(u=>!committed.has(u.id)&&!u.onWall&&!u.isKing&&!u.standardAction&&
        !u.championRegroup&&u.hp>u.maxHp*.65&&['cavalry','infantry'].includes(this.unitClass(u))&&
        !['assault','raid','objective','team','pressure','forage','retreat','castleGuard','defend'].includes(this.aiTaskOf(u)))
        .sort((a,b)=>(this.unitClass(a)==='cavalry'?0:1)-(this.unitClass(b)==='cavalry'?0:1)||a.id-b.id).slice(0,desired-scouts.length);
      for(const u of candidates){
        const screen=!revisit||!scouts.some(v=>v.order?.mode==='patrol');
        if(plan.style==='defensive'&&screen&&!this.mode.kingSurvival&&this.patrol&&this.unitClass(u)==='cavalry'&&!(plan.uncertainTarget&&!scouts.length)){
          const result=this.patrol([u.id],s.id);
          if(result?.ok&&u.order)u.order.aiTask='scout';else continue;
        }else if(!send(u,scouts.length))continue;
        committed.add(u.id);scouts.push(u);
      }
      plan.scoutAt=this.time+Math.max(5,this.aiRules.review*1.5);
    }
    for(let i=0;i<scouts.length;i++){
      const u=scouts[i],order=u.order;
      let nearby=0;
      this.hash.visit(u.x,u.y,5,e=>{
        if(e.hp>0&&this.hostile(s.id,e.team)&&ds(e,u)<25&&this.isVisibleTo(s.id,e))nearby++;
      },s.id);
      if(u.hp<u.maxHp*(revisit?.58:.4)||nearby>=(revisit?2:4)){
        this.aiIssue([u],s.home,'move','retreat',{withdrawUntil:this.time+Math.min(12,Math.sqrt(ds(u,s.home))*.6)});
        continue;
      }
      if(order?.mode==='patrol'||order?.mode==='hold'&&order.aiTask==='spearBrace'||this.time<(order?.retryAt||0))continue;
      const remaining=ds(u,order||u);
      let stalled=false;
      if(revisit&&this.time>=(order.surveyAt??0)+8){
        stalled=remaining>=(order.surveyDistance??Infinity)-1;
        order.surveyAt=this.time;order.surveyDistance=remaining;
      }
      if(stalled||remaining<1||order.mode==='hold'||order.mode==='idle'){
        if(!send(u,i))order.retryAt=this.time+3;
      }
    }
    plan.scouting={style:plan.scoutStyle,count:scouts.length};
  }
  aiCastleTarget(s){
    if(this.config.fogOfWar)return this.aiFogCastleTarget(s);
    let best=null,score=Infinity;
    for(const site of this.castles){
      if(!site.ruined)continue;const route=campaignRoute(this,s.home,site);if(!route.reachable)continue;
      let enemies=0,allies=0;this.hash.visit(site.x,site.y,9,u=>{if(u.hp<=0||ds(u,site)>81)return;if(this.hostile(s.id,u.team))enemies++;else if(u.team!==s.id&&this.allied(s.id,u.team))allies++;});
      // Existing progress makes staying with a siege worthwhile; avoid sending
      // another allied army to an uncontested ruin already being restored.
      const value=route.cost+enemies*1.7+allies*.4-(site.progress[s.alliance]||0)*.8-castleHarvest(this,s,site.id);
      if(value<score){score=value;best=site;}
    }
    return best;
  }
  aiTarget(s,plan){
    if(this.config.fogOfWar)return this.aiFogTarget(s,plan);
    const candidates=this.buildings.filter(b=>b.hp>0&&this.teams[b.team]?.alive&&this.hostile(s.id,b.team)&&(b.type==='keep'||plan.style==='raider'&&!!BUILD_DEFS[b.type].unit));
    if(!candidates.length)return null;
    const leader=Math.max(1,...this.teams.filter(t=>t.alive&&this.hostile(s.id,t.id)).map(t=>t.tiles||0));
    // Waves muster at home; a remote foothold can support an invasion, but cannot erase its march.
    const frontier=[s.home],borders=new Map(),pressure=new Map();
    for(const tile of this.tiles){
      if(tile.owner!==s.id||!isPassableTile(tile))continue;
      let edge=false;
      for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){
        const x=tile.x+dx,y=tile.y+dy;if(x<0||y<0||x>=this.W||y>=this.H)continue;
        const next=this.tiles[y*this.W+x];if(!isPassableTile(next)||this.allied(s.id,next.owner))continue;
        edge=true;
        if(this.teams[next.owner]?.alive&&this.hostile(s.id,next.owner)){const alliance=this.teams[next.owner].alliance;borders.set(alliance,(borders.get(alliance)||0)+1);}
      }
      if(edge)frontier.push({x:tile.x+.5,y:tile.y+.5});
    }
    // Independent rivals avoid piling onto an already contested front. Allied joint assaults stay useful.
    for(const rival of this.teams){
      const wave=rival.aiPlan,goal=this.byId.get(wave?.targetId);
      if(!rival.alive||!this.hostile(s.id,rival.id)||wave?.phase!=='advance'||!goal||goal.hp<=0||!this.teams[goal.team]?.alive||!this.hostile(rival.id,goal.team)||this.time-wave.startedAt>wave.timeout)continue;
      const troops=(wave.cohort||[]).filter(id=>{const u=this.byId.get(id);return u?.hp>0&&u.team===rival.id&&['assault','raid'].includes(this.aiTaskOf(u));}).length;
      if(troops){const alliance=this.teams[goal.team].alliance;pressure.set(alliance,(pressure.get(alliance)||0)+Math.min(1,troops/Math.max(1,wave.initialSize||wave.cohort.length)));}
    }
    const forts=this.buildings.filter(b=>b.hp>0&&this.teams[b.team]?.alive&&this.hostile(s.id,b.team)&&['keep','tower'].includes(b.type));
    let target=null,best=Infinity,bestTie=Infinity;
    for(const b of candidates){
      const route=campaignRoute(this,s.home,b,plan.style==='raider'?'cavalry':plan.style==='siege'?'siege':'infantry');if(!route.reachable)continue;
      let guards=0,retaliation=0;this.hash.visit(b.x,b.y,10,u=>{if(u.hp>0&&this.allied(u.team,b.team)&&ds(u,b)<100)guards+=this.unitClass(u)==='siege'?2:this.unitClass(u)==='hero'?3:1;});
      this.hash.visit(s.home.x,s.home.y,13,u=>{if(u.hp>0&&u.team===b.team&&ds(u,s.home)<169)retaliation++;});
      const towers=this.buildings.filter(p=>p.hp>0&&this.allied(p.team,b.team)&&p.type==='tower'&&ds(p,b)<81).length;
      const distance=Math.sqrt(ds(b,s.home)),vulnerability=b.hp/b.maxHp;
      let frontierDistance=distance;for(const point of frontier)frontierDistance=Math.min(frontierDistance,Math.sqrt(ds(b,point)));
      const alliance=this.teams[b.team].alliance,samples=Math.max(1,route.points.length);let crossings=0;
      for(const point of route.points){const tile=this.tileAt(point.x,point.y);if(tile&&this.teams[tile.owner]?.alive&&this.hostile(s.id,tile.owner)&&!this.allied(tile.owner,b.team))crossings++;}
      let routeForts=0;const exposed=new Set();
      for(const crossing of route.crossings)this.hash.visit(crossing.x,crossing.y,6,u=>{if(u.hp>0&&this.hostile(s.id,u.team)&&ds(u,crossing)<36)exposed.add(u.id);});
      for(const fort of forts){
        if(ds(fort,b)<100)continue;
        const range=fort.type==='keep'?this.townHallDetails(fort.team).range:this.towerDetails(fort.id,fort.team).range;
        if(route.points.some(point=>ds(fort,point)<(range+1)**2))routeForts+=fort.type==='keep'?8:5;
      }
      const geography=route.cost+frontierDistance*.3-Math.min(10,Math.sqrt(borders.get(alliance)||0)*2)+crossings/samples*20+Math.min(24,routeForts)+Math.min(24,exposed.size*(plan.style==='siege'?.4:1));
      let score=geography+guards*(plan.style==='siege'?.65:1.5)+towers*(plan.style==='siege'?3:9)+vulnerability*22-Math.min(12,retaliation*1.5)-(this.teams[b.team].tiles||0)/leader*12+Math.min(16,(pressure.get(alliance)||0)*8)+this.aiStrategicBias(s,plan,b);
      if(plan.style==='raider'){score+=b.type==='keep'?22:-18;score+=guards*.5;}
      if(b.type==='keep')score-=(this.teams[b.team].keeps<=1?12:8)+castleHarvest(this,s,b.castleId);
      // Stable seeded ties neither favor the first-created (player) building nor change on every decision.
      let tie=(Number(this.config.seed)||44277)^Math.imul(s.id+1,0x9e3779b1)^Math.imul(b.id,0x85ebca6b);tie=Math.imul(tie^(tie>>>16),0x7feb352d);tie=Math.imul(tie^(tie>>>15),0x846ca68b);tie=(tie^(tie>>>16))>>>0;
      if(score<best-1e-7||Math.abs(score-best)<=1e-7&&tie<bestTie){best=score;bestTie=tie;target=b;plan.targetRoute={distance:route.distance,cost:route.cost,crossings:route.crossings};}
    }
    return target;
  }
  aiProductionPlan(s,plan,army,threatened){
    const owned=this.buildings.filter(b=>b.hp>0&&b.team===s.id),content=this.houseContent(s.id),kinds=['infantry','archer','cavalry','siege'],weights={infantry:1,archer:1.05,cavalry:1.35,siege:3.2};
    const profiles={mass:[.57,.27,.11,.05],raider:[.32,.23,.4,.05],siege:[.4,.3,.12,.18],defensive:[.5,.35,.1,.05],objective:[.4,.39,.16,.05]};
    const ratios=Object.fromEntries(kinds.map((k,i)=>[k,(profiles[plan.style]||profiles.mass)[i]])),counts=Object.fromEntries(kinds.map(k=>[k,0])),throughput={...counts},sites={};
    for(const u of army){const kind=this.unitClass(u);if(kind in counts)counts[kind]+=weights[kind];}
    // Distinguish tactical value from the actual Manpower paid per company.
    const manpowerDemand=this.trainingDemand(s.id)/60;
    for(const b of owned){
      sites[b.type]=(sites[b.type]||0)+1;
      const d=BUILD_DEFS[b.type],unit=this.productionUnit(b);
      if(!unit||b.recruitPriority==='stop'||!houseCanRecruit(unit,s.sigil))continue;
      const kind=this.unitClass(unit),cycles=this.trainingRate(b)/d.interval;
      if(kind in throughput)throughput[kind]+=d.batch*cycles*weights[kind];
    }
    // Coarse scout coverage remembers what our troops and outposts could actually observe.
    const sight=new Set();for(const p of [...army,...owned]){const x=Math.floor(p.x/8),y=Math.floor(p.y/8);for(let yy=-1;yy<=1;yy++)for(let xx=-1;xx<=1;xx++)sight.add(`${x+xx},${y+yy}`);}
    const mix={...Object.fromEntries(kinds.map(k=>[k,0]))};let observed=0,forts=0;
    for(const u of (this.config.fogOfWar?this.knownUnits(s.id):this.units))if(u.hp>0&&this.hostile(s.id,u.team)&&(this.config.fogOfWar||sight.has(`${Math.floor(u.x/8)},${Math.floor(u.y/8)}`))){const k=this.unitClass(u);if(k in mix){mix[k]++;observed++;}}
    for(const b of (this.config.fogOfWar?this.knownBuildings(s.id):this.buildings))if(b.hp>0&&this.hostile(s.id,b.team)&&['keep','tower'].includes(b.type)&&(this.config.fogOfWar||sight.has(`${Math.floor(b.x/8)},${Math.floor(b.y/8)}`)))forts++;
    if(observed||forts)plan.productionIntel={mix,observed,forts,until:this.time+45};
    const intel=plan.productionIntel?.until>=this.time?plan.productionIntel:{mix,observed,forts};let counter='';
    if(intel.observed>=6){
      if(intel.mix.archer/intel.observed>.4){ratios.cavalry+=.18;ratios.infantry-=.1;ratios.archer-=.08;counter='archers';}
      else if(intel.mix.cavalry/intel.observed>.32){ratios.infantry+=.17;ratios.cavalry-=.1;ratios.archer-=.07;counter='cavalry';}
      else if(intel.mix.infantry/intel.observed>.55){ratios.archer+=.15;ratios.infantry-=.12;ratios.cavalry-=.03;counter='infantry';}
      else if(intel.mix.siege/intel.observed>.12){ratios.cavalry+=.12;ratios.infantry-=.06;ratios.archer-=.06;counter='artillery';}
    }
    if(intel.forts>=2){ratios.siege+=.09;ratios.infantry-=.05;ratios.archer-=.04;if(!counter)counter='forts';}
    const sum=kinds.reduce((n,k)=>n+Math.max(.03,ratios[k]),0);for(const k of kinds)ratios[k]=Math.max(.03,ratios[k])/sum;
    if(s.sigil==='bone'){
      // Giants cover the breach role. Hunters cover what other houses spend on horsemen.
      ratios.infantry+=ratios.siege;
      ratios.archer+=ratios.cavalry;
      ratios.cavalry=ratios.siege=0;
    }
    const previousIds=plan.productionArmyIds||[],elapsed=Math.max(1,this.time-(plan.productionSampleAt??this.time-8)),lost=previousIds.filter(id=>!this.byId.get(id)||this.byId.get(id).hp<=0).length;
    plan.productionLossRate=(plan.productionLossRate||0)*.65+lost/elapsed*.35;plan.productionSampleAt=this.time;plan.productionArmyIds=army.map(u=>u.id);
    // Farm speed changes the entire network. Scale the desired rate too so
    // a slower start doesn't turn every missing counter into more infantry.
    const spare=Math.max(0,s.cap-s.count),income=Math.max(0,s.income||this.incomeFor(s.id)),desired=trainingFactor(s)*Math.min(s.cap/24,.65+Math.sqrt(Math.max(0,s.tiles))/28+income*.12+plan.productionLossRate*1.5),current=kinds.reduce((n,k)=>n+throughput[k],0);
    const shortOnRecruits=s.manpower-(s.manpowerReserve||0)<8&&manpowerDemand>=s.manpowerRate;
    const total=owned.filter(b=>b.type!=='keep'&&BUILD_DEFS[b.type].unit).length,slots=this.buildingStatus(s.id),value=kinds.reduce((n,k)=>n+counts[k],0),forceValue=value+spare*.8;
    const target=Math.max(total,Math.min(slots.cap-1,total+Math.ceil(Math.max(0,desired-current)/Math.max(.1,current/Math.max(1,total+1))))),previous=plan.production,options=[];
    const reasonFor=(type,kind,rebuild)=>rebuild?`Rebuild lost ${BUILD_DEFS[type].label.toLowerCase()} training.`:counter==='archers'&&kind==='cavalry'?'Scouted archers call for more cavalry training.':counter==='cavalry'&&kind==='infantry'?'Enemy cavalry calls for a stronger infantry screen.':counter==='infantry'&&kind==='archer'?'Scouted infantry calls for more ranged volleys.':counter==='artillery'&&kind==='cavalry'?'Train riders to hunt enemy artillery.':counter==='forts'&&kind==='siege'?'Scouted enemy forts require more siege support.':(type===content?.building||BUILD_DEFS[type].regimentBuilding||BUILD_DEFS[type].conquestBuilding)&&!sites[type]?`Unlock ${UNIT_DEFS[BUILD_DEFS[type].unit].label.toLowerCase()} and strengthen the ${kind} force.`:plan.productionLossRate>.25?'Expand training to replace battlefield losses.':`Add ${kind} training for the ${plan.label.toLowerCase()}.`;
    const reserveAfterPurchase=100;
    for(const type of houseBuildings(s.sigil)){
      if(!BUILD_DEFS[type].unit)continue;
      // Establish ordinary artillery before saving for a unique, two-minute hatch.
      // A rich opening can afford the spire outright; one spire serves the whole army.
      if(type==='dragonspire'&&(sites[type]||!sites.workshop&&!sites.dragonfire_foundry&&s.gold<BUILD_DEFS[type].cost+reserveAfterPurchase))continue;
      if(type==='giant_camp'&&(sites[type]||0)>=Math.max(1,s.keeps||1))continue;
      // Preserve funding for giants and replacement camps when current
      // training can already use the village network's entire output.
      if(type==='spear_camp'&&sites[type]&&manpowerDemand>=s.manpowerRate)continue;
      // Both slingers and archers fill the same ranged role.
      if(s.sigil==='bone'&&(type==='warband_camp'||type==='range')&&sites[type]){
        if(manpowerDemand>=s.manpowerRate||sites[type]>(sites[type==='warband_camp'?'range':'warband_camp']||0))continue;
      }
      const d=BUILD_DEFS[type],kind=this.unitClass(d.unit),gap=desired*ratios[kind]-throughput[kind],rebuild=(plan.productionKnown?.[type]||0)>0&&!sites[type];
      if(gap<=desired*.025&&!rebuild)continue;
      const rate=d.batch/d.interval*weights[kind]*(d.trainingFactor||1),deficit=Math.max(0,forceValue*ratios[kind]-counts[kind])/Math.max(12,forceValue*ratios[kind]);
      const score=gap/Math.max(.5,desired)*5+deficit*.7+rate/d.cost*180+(rebuild?1.5:0)+(type===content?.building&&!sites[type] ? .25 : 0)+((d.regimentBuilding||d.conquestBuilding)&&!sites[type]?.45:0);
      options.push({type,label:d.label,cost:d.cost,score,reason:reasonFor(type,kind,rebuild),kind,rebuild});
    }
    const towerLimit=Math.min(Math.floor((total+2)/(plan.style==='defensive'?3:5)),Math.max(1,Math.floor(Math.sqrt(Math.max(0,s.tiles))/25)));
    if((sites.tower||0)<towerLimit&&(plan.style==='defensive'||this.time-s.lastThreat<60))options.push({type:'tower',label:BUILD_DEFS.tower.label,cost:BUILD_DEFS.tower.cost,score:(plan.style==='defensive'?.8:.35)+(s.lastThreat>0&&this.time-s.lastThreat<60?.7:0),reason:'Guard the expanding recruitment network.',kind:'defense'});
    if(this.config.fogOfWar){
      const desiredWatch=Math.min(10,Math.max(1,Math.ceil(Math.max(0,s.tiles)/(plan.style==='defensive'?160:240)))),watch=this.aiFogTowerSite(s);
      if(watch&&(sites.tower||0)<desiredWatch){const existing=options.find(o=>o.type==='tower'),score=(plan.style==='defensive'?2:1.05)+Math.min(1,watch.gain/35);if(existing){existing.score=Math.max(existing.score,score);existing.reason='Extend the watchtower sight network into unobserved territory.';}else options.push({type:'tower',label:BUILD_DEFS.tower.label,cost:BUILD_DEFS.tower.cost,score,reason:'Extend the watchtower sight network into unobserved territory.',kind:'defense'});}
    }
    options.sort((a,b)=>b.score-a.score||a.cost-b.cost||a.type.localeCompare(b.type));
    // A hatch now needs twenty recruits. Avoid adding another hungry queue
    // during a shortage, but keep defensive towers available.
    const affordable=o=>!shortOnRecruits||o.kind==='defense';
    let chosen=options.find(affordable);
    const retained=options.find(o=>o.type===previous?.type),changedCounter=previous?.counter!==counter&&intel.observed>=6;
    if(retained&&affordable(retained)&&['saving','blocked'].includes(previous.status)&&!changedCounter&&!chosen.rebuild&&chosen.score<retained.score*1.5+.2)chosen=retained;
    plan.productionKnown={...plan.productionKnown};for(const [type,count] of Object.entries(sites))plan.productionKnown[type]=Math.max(plan.productionKnown[type]||0,count);
    const state={type:chosen?.type||null,label:chosen?.label||'Balanced training',reason:chosen?.reason||'Existing training covers the current army plan.',status:'enough',target:chosen?Math.max(target,total+Number(chosen.type!=='tower')):target,total,cost:chosen?.cost||0,reserved:0,throughput:current,desiredThroughput:desired,ratios,counts,spare,counter,options:options.map(({type,label,cost,reason,score})=>({type,label,cost,reason,score}))};
    if(threatened){state.status='threat';state.reason='Capital under attack: spend on immediate defenders.';}
    else if(spare<Math.max(16,s.cap*.1)&&!(this.config.fogOfWar&&chosen?.type==='tower')){state.status='supply';state.reason='Army supply is nearly full; resume construction after losses or capturing another castle.';}
    else if(shortOnRecruits&&!chosen){state.status='manpower';state.target=total;state.reason='Link farms to castles to supply the existing training queues.';}
    else if(chosen&&slots.count>=slots.cap){state.status='blocked';state.reason='All land-based structure slots are occupied; capture more land.';}
    else if(chosen){state.status='saving';state.reserved=chosen.cost+reserveAfterPurchase;state.decidedAt=previous?.type===chosen.type?previous.decidedAt:this.time;}
    plan.production=state;return state;
  }
  aiProductionSite(s,type){
    if(this.config.fogOfWar)return this.aiFogProductionSite(s,type);
    const d=BUILD_DEFS[type],buildings=this.buildings.filter(b=>b.hp>0),forts=buildings.filter(b=>this.hostile(s.id,b.team)&&['keep','tower'].includes(b.type));let best=null,bestScore=Infinity;
    for(const tile of this.tiles){
      if(tile.owner!==s.id||!isPassableTile(tile)||!this.buildingGround(type,tile.x+.5,tile.y+.5))continue;const p={x:tile.x+.5,y:tile.y+.5};
      if(buildings.some(b=>ds(b,p)<(this.buildingRadius(b)+d.radius+.45)**2))continue;
      if(forts.some(b=>ds(b,p)<((b.type==='keep'?this.townHallDetails(b.team).range:this.towerDetails?.(b.id,b.team)?.range||BUILD_DEFS.tower.range)+d.radius+1)**2))continue;
      if(this.castles.some(c=>c.ruined&&ds(c,p)<(BUILD_DEFS.keep.radius+d.radius+.45)**2))continue;
      let unsafe=false;this.hash.visit(p.x,p.y,8,u=>{if(!unsafe&&u.hp>0&&this.hostile(s.id,u.team)&&ds(u,p)<(this.unitClass(u)==='siege'?8:6.5)**2)unsafe=true;});if(unsafe)continue;
      const score=ds(p,s.home)*.02+(tile.terrain==='forest'?.2:0)-(type==='tower'&&tile.terrain==='hill'?.6:0);
      if(score<bestScore){best=p;bestScore=score;}
    }
    return best;
  }
  aiEconomy(s,plan,army,threatened){
    if(this.time<plan.economyAt)return;plan.economyAt=this.time+5+this.aiRules.decision;
    const counts={};for(const u of army){const kind=this.unitClass(u);counts[kind]=(counts[kind]||0)+1;}
    const owned=this.buildings.filter(b=>b.hp>0&&b.team===s.id),content=this.houseContent(s.id),production=this.aiProductionPlan(s,plan,army,threatened);
    if(production.status==='saving'&&s.gold>=production.reserved){
      const site=this.aiProductionSite(s,production.type),purchase=site?this.build(production.type,site.x,site.y,s.id):null;
      if(purchase?.ok){production.status='built';production.reserved=0;production.total+=Number(production.type!=='tower');production.reason=`Built ${production.label.toLowerCase()} for this army plan.`;production.site=site;}
      else{production.status='blocked';production.reserved=0;production.reason=site?purchase.message:'No safe, clear building site on owned land; reclaim or defend more ground.';}
    }
    const factoryReserve=production.reserved,hall=this.townHallDetails?.(s.id),canUpgradeHall=!threatened&&army.length>48&&hall&&hall.level<(hall.max||3)&&this.time>(plan.style==='defensive'?45:85);
    let reserve=factoryReserve,upgradedHall=false;
    if(canUpgradeHall&&['enough','supply','blocked','manpower'].includes(production.status))reserve=Math.max(reserve,hall.cost+180);
    // Useful production has first claim on savings. Capital upgrades use surplus, never a permanent lock.
    if(canUpgradeHall&&s.gold>=hall.cost+factoryReserve+180){upgradedHall=this.upgradeTownHall(s.id).ok;if(upgradedHall)reserve=factoryReserve;}
    if(!threatened&&!upgradedHall&&army.length>48&&this.time>=(plan.towerInvestAt||0)&&typeof this.towerDetails==='function'&&typeof this.upgradeTower==='function'){
      const defensive=plan.style==='defensive'&&hall?.level>=2,towers=owned.filter(b=>b.type==='tower').map(b=>({b,d:this.towerDetails(b.id,s.id)})).filter(({d})=>d.alive&&!d.maxed&&d.level<(d.max||3));
      towers.sort((a,b)=>(a.d.level-b.d.level)*24+(Math.sqrt(ds(a.b,s.home))-Math.sqrt(ds(b.b,s.home)))*(defensive?.6:.15));
      const next=towers[0],budget=reserve+(defensive?180:250);
      if(next&&s.gold>=next.d.cost+budget&&this.upgradeTower(next.b.id,s.id).ok)plan.towerInvestAt=this.time+(defensive?40:70);
    }
    reserve=manageDistricts(this,s,plan,owned,army,threatened,reserve)??reserve;
    plan.economyReserve=reserve;
    if(!threatened&&s.gold>reserve+420&&army.length>55){
      const preferred=plan.style==='defensive'?['armor','economy','weapons']:plan.style==='siege'?['weapons','economy','armor']:['economy','weapons','armor'];
      const key=preferred.sort((a,b)=>s.upgrades[a]-s.upgrades[b]).find(k=>{const next=this.upgradeDetails(k,s.id);return next.level<next.max&&s.gold-next.cost>=reserve+180;});if(key)this.upgrade(key,s.id);
    }
    if(s.count>=s.cap-8)return;
    const candidates=s.sigil==='bone'?['infantry','archer']:['infantry','archer','cavalry','siege'].filter(type=>houseCanRecruit(type,s.sigil)),weights={infantry:1,archer:1.05,cavalry:1.35,siege:3.2},total=candidates.reduce((n,k)=>n+(counts[k]||0)*weights[k],0);
    let type=candidates.sort((a,b)=>(production.ratios[b]*(total+18)-(counts[b]||0)*weights[b])/weights[b]-(production.ratios[a]*(total+18)-(counts[a]||0)*weights[a])/weights[a])[0];
    const regiment=regimentsForHouse(s.sigil).filter(type=>this.recruitDetails(type,s.id)?.unlocked).sort((a,b)=>army.filter(u=>u.type===a).length-army.filter(u=>u.type===b).length)[0],regimentDetails=regiment?this.recruitDetails(regiment,s.id):null;
    if(regimentDetails?.unlocked&&!regimentDetails.remaining&&!regimentDetails.blocked&&regimentDetails.supplyRequired<=s.cap-s.count&&this.unitClass(regiment)===type&&army.filter(u=>u.type===regiment).length+regimentDetails.batch<=Math.max(regimentDetails.batch,army.length*.12)&&s.gold>=regimentDetails.cost+reserve)type=regiment;
    else if(content){const special=this.recruitDetails(content.unit,s.id);if(special.unlocked&&this.unitClass(content.unit)===type&&army.filter(u=>u.type===content.unit).length<army.length*.22&&s.gold>=special.cost+reserve)type=content.unit;}
    if(s.sigil==='bone'){
      if(type==='infantry')type='freefolk_spear';
      if(type==='archer')type='freefolk_archer';
    }
    // Do not spend the next two automatic batches on an elective purchase.
    // Emergency levies can draw on the full stockpile.
    const purchase=this.recruitDetails(type,s.id),available=s.manpower-(threatened?0:Math.max(8,s.manpowerReserve||0));
    if(purchase?.unlocked&&!purchase.remaining&&!purchase.blocked&&s.gold>=purchase.cost+reserve&&
       available>=purchase.manpowerCost&&s.cap-s.count>=purchase.supplyRequired)this.recruit(type,s.id);
    else if(threatened)this.recruit(s.sigil==='bone'?'freefolk_spear':'infantry',s.id);
  }
  aiFog(s){
    if(!s.alive)return;const plan=this.aiPlanFor(s),home=s.home;s.rally={...home};
    const {threatenedKeep,threats,danger}=this.aiIncursion(s);
    let army=this.group(s.id);
    this.aiEconomy(s,plan,army,danger);army=this.group(s.id);this.aiHousePower(s,army);if(!army.length)return;
    const committed=new Set(army.filter(u=>u.championRegroup||u.order?.siegeKeep||u.order?.defendId).map(u=>u.id));
    const wounded=army.filter(u=>u.hp<u.maxHp*(u.type==='dragon'?.4:.25)&&this.aiTaskOf(u)!=='retreat');this.aiIssue(wounded,home,'move','retreat');
    for(const u of army)if(this.aiTaskOf(u)==='retreat'){
      if(u.hp<u.maxHp*.6||this.time<(u.order.withdrawUntil||0)&&ds(u,home)>36)committed.add(u.id);
      else this.idle([u.id]);
    }
    this.aiGuardCastles(s,plan,army,committed);
    const emergency=this.aiRecallNeeded(s,plan,threatenedKeep,threats,army);
    this.aiFogScouts(s,plan,army,committed,!!threatenedKeep);
    const reserveCount=Math.max(10,Math.ceil(army.length*plan.reserve)),garrison=army.filter(u=>!committed.has(u.id)&&!['assault','raid','objective','team','frontier','scout','castleGuard','pressure','forage'].includes(this.aiTaskOf(u))).sort((a,b)=>(this.unitClass(a)==='hero'?-25:0)+ds(a,home)-(this.unitClass(b)==='hero'?-25:0)-ds(b,home)).slice(0,reserveCount);
    for(const u of garrison)committed.add(u.id);
    if(threatenedKeep){
      const defenders=this.aiDefenseForce(army,committed,garrison,threatenedKeep,threats,emergency);
      this.aiDefendApproach(s,plan,defenders,threats,threatenedKeep);
      for(const u of defenders)committed.add(u.id);s.lastThreat=this.time;plan.counterattackTeam=threats[0]?.team;
      if(this.mode.teams&&this.time>=(s.defenseCallAt||0)){this.callTeamOrder('defend',threatenedKeep.x,threatenedKeep.y,s.id);s.defenseCallAt=this.time+28;}
      if(emergency){plan.role='defender';plan.roleReason='visible capital emergency';const recalled=army.filter(u=>['assault','raid','objective','team','scout'].includes(this.aiTaskOf(u))&&!defenders.includes(u));this.aiIssue(recalled,home,'move','muster');for(const u of recalled)committed.add(u.id);Object.assign(plan,{phase:'defend',cohort:[],teamCohort:[],coordinationId:null,teamLaunched:false,nextAttackAt:Math.max(plan.nextAttackAt,this.time+16)});}
    }else{
      for(const u of army)if(this.aiTaskOf(u)==='defend')this.aiIssue([u],home,'move','muster');plan.defensePoint=null;if(plan.phase==='defend')Object.assign(plan,{phase:'regroup',cohort:[],startedAt:this.time,role:'counterweight',roleReason:'limited counterattack after defending',intentTeam:plan.counterattackTeam,nextAttackAt:Math.min(plan.nextAttackAt,this.time+Math.min(10,this.aiRules.review*1.3))});
    }
    const activeOrder=this.aiAllianceOrder(s,plan),coordinated=activeOrder&&!emergency;
    if(coordinated){
      const order=activeOrder;
      if(plan.coordinationId!==order.id){
        const force=army.filter(u=>u.hp>=u.maxHp*.4&&this.aiTaskOf(u)!=='retreat'&&!garrison.includes(u)).slice(0,Math.max(8,Math.floor(army.length*plan.fraction))),chosen=new Set(force.map(u=>u.id)),released=army.filter(u=>!chosen.has(u.id)&&['assault','raid','objective','team'].includes(this.aiTaskOf(u)));
        this.aiIssue(released,home,'move','muster');Object.assign(plan,{cohort:[],coordinationId:order.id,coordinationKind:order.kind,teamCohort:force.map(u=>u.id),teamLaunched:false,phase:'coordinate'});this.aiIssue(force,home,'move','team',{aiOrder:order.id});
      }
      const force=(plan.teamCohort||[]).map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&this.aiTaskOf(u)!=='retreat');
      if((this.time>=order.launchAt||order.kind==='defend')&&!plan.teamLaunched){this.aiIssue(force,order,'attack','team',{aiOrder:order.id});plan.teamLaunched=true;}for(const u of force)committed.add(u.id);
    }else if(plan.coordinationId!=null){
      const force=(plan.teamCohort||[]).map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&this.aiTaskOf(u)==='team');
      for(const u of force)committed.add(u.id);
      plan.coordinationId=null;plan.teamCohort=[];
      if(plan.coordinationKind!=='assault'||!plan.teamLaunched||!this.aiPressOn(s,plan,force))this.aiFinishMission(s,plan,force);
    }
    if(!coordinated&&plan.phase==='advance')this.aiAdvanceMission(s,plan,committed);
    if(!coordinated&&plan.phase==='objective')this.aiObjectiveMission(s,plan,committed);
    this.aiPressureFront(s,plan,army,committed,garrison,!!threatenedKeep||!!coordinated);
    this.aiObjectiveDefense(s,plan,army,committed);
    sendForagers(this,s,plan,army,committed,garrison,!!threatenedKeep||coordinated);
    if(plan.phase==='regroup'&&this.time>=plan.nextAttackAt)plan.phase='muster';
    const expansion=army.filter(u=>this.aiTaskOf(u)==='frontier'&&u.order?.mode==='expand');for(const u of expansion)committed.add(u.id);
    if(!coordinated&&!threatenedKeep&&this.time>=plan.frontierAt&&expansion.length<Math.floor(army.length*plan.expansion)){
      plan.frontierAt=this.time+15;const scouts=army.filter(u=>!committed.has(u.id)&&u.hp>=u.maxHp*.6&&!['assault','raid','objective','team','scout','pressure','castleGuard'].includes(this.aiTaskOf(u))).slice(0,Math.min(6,Math.floor(army.length*plan.expansion)-expansion.length));
      if(scouts.length){this.expand(scouts.map(u=>u.id));for(const u of scouts){u.order.aiTask='frontier';committed.add(u.id);}}
    }
    const available=army.filter(u=>!committed.has(u.id)&&u.hp>=u.maxHp*.6&&!u.target),pool=available.filter(u=>ds(u,home)<225);
    const strike=!coordinated&&!threatenedKeep&&this.aiStrikePlan(s,plan,pool);
    if(strike){
      const castle=!strike.exploit&&!this.mode.flagPriority&&this.aiFogCastleTarget(s),target=strike.advanced?strike.target:this.aiPreparedTarget(s,plan,this.aiFogTarget(s,plan),pool),explored=this.vision?.exploredFor(s.id),flags=this.knownObjectives(s.id).filter(o=>explored?.[Math.floor(o.y)*this.W+Math.floor(o.x)]&&(!this.isVisibleTo(s.id,o)||this.flagWorthTaking(s,o)));
      if(castle&&!this.mode.flagPriority){const force=pool.slice(0,Math.max(plan.min,Math.floor(pool.length*.82)));this.aiIssue(force,castle,'attack','objective');Object.assign(plan,{phase:'objective',objectiveKind:'castle',objectiveId:castle.id,cohort:force.map(u=>u.id),initialSize:force.length,startedAt:this.time});}
      else if(!strike.exploit&&flags.length&&(this.mode.flagPriority||plan.style==='objective'||plan.style==='raider'||plan.role==='objective'||this.mode.objectiveGoal||s.gold<150)){
        const flag=chooseFlag(this,s,flags,o=>campaignRoute(this,home,o).cost),force=pool.slice(0,Math.max(plan.min,Math.floor(pool.length*.82)));this.aiIssue(force,flag,'attack','objective');Object.assign(plan,{phase:'objective',objectiveKind:'flag',objectiveId:flag.id,cohort:force.map(u=>u.id),initialSize:force.length,startedAt:this.time});
      }else if(target){
        this.aiLaunchStrike(s,plan,target,pool,strike);
      }
    }else if(!coordinated&&!threatenedKeep&&['muster','regroup'].includes(plan.phase)){const strays=available.filter(u=>ds(u,home)>64&&this.aiTaskOf(u)!=='muster');this.aiIssue(strays,home,'move','muster');}
    if(!threatenedKeep){const strays=garrison.filter(u=>ds(u,home)>49&&this.aiTaskOf(u)!=='muster');this.aiIssue(strays,home,'move','muster');}
  }
  aiKing(s){
    if(!s.alive)return;const king=this.kingFor(s.id);if(!king){this.eliminate(s.id,'king');return;}
    const plan=this.aiPlanFor(s),known=this.knownUnits(s.id),threats=known.filter(u=>u.hp>0&&this.hostile(s.id,u.team)&&ds(u,king)<12**2).sort((a,b)=>ds(a,king)-ds(b,king));
    let army=this.group(s.id);s.rally={x:king.x,y:king.y};this.aiEconomy(s,plan,army,threats.length>3);army=this.group(s.id);this.aiHousePower(s,army);
    // Kings are protected leaders, never members of automatic attacking waves.
    if(threats.length&&king.hp<king.maxHp*.65&&this.time>=(s.kingWithdrawAt||0)){
      const danger=threats[0],dx=king.x-danger.x,dy=king.y-danger.y,length=Math.hypot(dx,dy)||1,point=this.navigation.nearestPassable(this.bound({x:king.x+dx/length*5,y:king.y+dy/length*5}));
      if(point){this.command([king.id],point.x,point.y,'move','spread');king.order.aiTask='kingWithdraw';s.kingWithdrawAt=this.time+5;}
    }else if(king.order?.mode!=='hold'&&king.order?.mode!=='move')this.hold([king.id]);
    const soldiers=army.filter(u=>!u.isKing),guardCount=Math.min(soldiers.length,Math.max(10,Math.ceil(soldiers.length*(threats.length?.4:.24)))),guards=soldiers.filter(u=>!['scout','retreat','forage'].includes(this.aiTaskOf(u))).sort((a,b)=>ds(a,king)-ds(b,king)).slice(0,guardCount),guardIds=new Set(guards.map(u=>u.id));
    for(const u of guards){
      if(threats.length){const target=threats[0];if(u.order?.aiTask!=='kingGuard'||u.order?.aiTarget!==target.id||ds(u.order,target)>9)this.aiIssue([u],target,'attack','kingGuard',{aiTarget:target.id});}
      else if(ds(u,king)>6**2||u.order?.aiTask!=='kingGuard'){const angle=u.id*2.399963,point=this.navigation.nearestPassable(this.bound({x:king.x+Math.cos(angle)*3,y:king.y+Math.sin(angle)*3}));if(point)this.aiIssue([u],point,'move','kingGuard');}
    }
    const committed=new Set([king.id,...guardIds]);if(this.config.fogOfWar)this.aiFogScouts(s,plan,army,committed,threats.length>3);
    sendForagers(this,s,plan,soldiers,committed,guards,threats.length>3);
    const flags=this.knownObjectives(s.id).filter(o=>!o.consumed&&!(o.cooldownUntil>this.time)),enemyKings=known.filter(u=>u.isKing&&u.hp>0&&this.hostile(s.id,u.team)).sort((a,b)=>ds(a,king)-ds(b,king)),force=soldiers.filter(u=>!committed.has(u.id)),hunters=this.time>=90?Math.ceil(force.length*.35):0;
    for(let i=0;i<force.length;i++){
      const u=force[i],hunt=enemyKings[0]&&(i<hunters||!flags.length&&this.flagWave>0&&this.time>=this.nextFlagWaveAt-this.mode.flagInterval+12);
      if(hunt){const target=enemyKings[0];if(u.order?.aiTask!=='kingHunt'||u.order.aiTarget!==target.id||ds(u.order,target)>9)this.aiIssue([u],target,'attack','kingHunt',{aiTarget:target.id});continue;}
      // A lost contact can be investigated at its last ordered location, but
      // hidden motion never updates that position or creates a new live target.
      if(this.config.fogOfWar&&u.order?.aiTask==='kingHunt'&&!this.isVisibleTo(s.id,u.order)&&ds(u,u.order)>4)continue;
      const retained=flags.find(o=>o.id===u.order?.aiFlagId),flag=retained||flags[i%Math.max(1,flags.length)];
      if(flag){
        if(!retained)this.aiIssue([u],flag,'attack','royalFlag',{aiFlagId:flag.id});
        if(ds(u,flag)<(flag.radius*.8)**2&&u.order?.mode==='attack'){this.idle([u.id]);Object.assign(u.order,{aiTask:'royalFlag',aiFlagId:flag.id});}
      }else if(u.order?.aiTask!=='royalReserve'){const point=this.navigation.nearestPassable({x:this.W/2,y:this.H/2});if(point)this.aiIssue([u],point,'attack','royalReserve');}
    }
    plan.phase=threats.length?'protect king':flags.length?'capture standards':enemyKings.length?'hunt kings':'scout center';
  }
  ai(s){
    BattleStandards.aiStandards(this,s);
    this.aiReviewCampaign(s);
    if(this.mode.kingSurvival)return this.aiKing(s);
    if(this.config.fogOfWar)return this.aiFog(s);
    if(!s.alive)return;
    const plan=this.aiPlanFor(s),home=s.home;
    // Recruits always muster at home. An invasion is a fixed company, never a recruitment route.
    s.rally={...home};
    const {threatenedKeep,threats,danger}=this.aiIncursion(s);
    let army=this.group(s.id);
    this.aiEconomy(s,plan,army,danger);army=this.group(s.id);this.aiHousePower(s,army);if(!army.length)return;
    const committed=new Set(army.filter(u=>u.championRegroup||u.order?.siegeKeep||u.order?.defendId).map(u=>u.id));
    const wounded=army.filter(u=>u.hp<u.maxHp*(u.type==='dragon'?.4:.25)&&this.aiTaskOf(u)!=='retreat');
    this.aiIssue(wounded,home,'move','retreat');
    for(const u of army){if(this.aiTaskOf(u)==='retreat'&&u.hp<u.maxHp*.6)committed.add(u.id);else if(this.aiTaskOf(u)==='retreat')this.idle([u.id]);}
    this.aiGuardCastles(s,plan,army,committed);
    // Keep an actual home guard. Heroes and ranged troops anchor the capital while waves deploy.
    const reserveCount=Math.max(10,Math.ceil(army.length*plan.reserve));
    const garrison=army.filter(u=>!committed.has(u.id)&&!['assault','raid','objective','team','frontier','scout','castleGuard','pressure','forage'].includes(this.aiTaskOf(u))).sort((a,b)=>(this.unitClass(a)==='hero'?-25:0)+ds(a,home)-(this.unitClass(b)==='hero'?-25:0)-ds(b,home)).slice(0,reserveCount);
    for(const u of garrison)committed.add(u.id);
    const emergencyDefense=this.aiRecallNeeded(s,plan,threatenedKeep,threats,army);
    if(threatenedKeep){
      const emergency=emergencyDefense;
      const defenders=this.aiDefenseForce(army,committed,garrison,threatenedKeep,threats,emergency);
      this.aiDefendApproach(s,plan,defenders,threats,threatenedKeep);
      for(const u of defenders)committed.add(u.id);s.lastThreat=this.time;plan.counterattackTeam=threats[0]?.team;
      if(this.mode?.teams&&this.time>=(s.defenseCallAt||0)){
        this.callTeamOrder('defend',threatenedKeep.x,threatenedKeep.y,s.id);s.defenseCallAt=this.time+28;
      }
      if(emergency){
        plan.role='defender';plan.roleReason='visible capital emergency';
        const recalled=army.filter(u=>['assault','raid','objective','team'].includes(this.aiTaskOf(u))&&!defenders.includes(u));
        this.aiIssue(recalled,home,'move','muster');for(const u of recalled)committed.add(u.id);
        plan.phase='defend';plan.cohort=[];plan.teamCohort=[];plan.coordinationId=null;plan.teamLaunched=false;
        plan.nextAttackAt=Math.max(plan.nextAttackAt,this.time+16);
      }
    }else{
      for(const u of army)if(this.aiTaskOf(u)==='defend')this.aiIssue([u],home,'move','muster');
      plan.defensePoint=null;if(plan.phase==='defend'){plan.phase='regroup';plan.cohort=[];plan.startedAt=this.time;plan.role='counterweight';plan.roleReason='limited counterattack after defending';plan.intentTeam=plan.counterattackTeam;plan.nextAttackAt=Math.min(plan.nextAttackAt,this.time+Math.min(10,this.aiRules.review*1.3));}
    }
    const activeOrder=this.aiAllianceOrder(s,plan);
    if(activeOrder&&!emergencyDefense){
      const order=activeOrder,launch=this.time>=order.launchAt||order.kind==='defend';
      if(plan.coordinationId!==order.id){
        // An expired wave regroups before a later call; a fresh call can redirect a living wave.
        const force=army.filter(u=>u.hp>=u.maxHp*.4&&this.aiTaskOf(u)!=='retreat'&&!garrison.includes(u)).slice(0,Math.max(8,Math.floor(army.length*plan.fraction)));
        const chosen=new Set(force.map(u=>u.id)),released=army.filter(u=>!chosen.has(u.id)&&['assault','raid','objective','team'].includes(this.aiTaskOf(u)));
        this.aiIssue(released,home,'move','muster');for(const u of released)committed.add(u.id);
        plan.cohort=[];
        plan.coordinationId=order.id;plan.coordinationKind=order.kind;plan.teamCohort=force.map(u=>u.id);plan.teamLaunched=false;plan.phase='coordinate';
        this.aiIssue(force,home,'move','team',{aiOrder:order.id});
      }
      const force=(plan.teamCohort||[]).map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&this.aiTaskOf(u)!=='retreat');
      if(launch&&!plan.teamLaunched){this.aiIssue(force,order,'attack','team',{aiOrder:order.id});plan.teamLaunched=true;}
      for(const u of force)committed.add(u.id);
    }else if(plan.coordinationId!==null){
      const force=(plan.teamCohort||[]).map(id=>this.byId.get(id)).filter(u=>u?.hp>0&&this.aiTaskOf(u)==='team');
      plan.coordinationId=null;plan.teamCohort=[];
      if(plan.coordinationKind!=='assault'||!plan.teamLaunched||!this.aiPressOn(s,plan,force))this.aiFinishMission(s,plan,force);
      for(const u of force)committed.add(u.id);
    }
    const coordinated=activeOrder&&!emergencyDefense;
    if(!coordinated&&plan.phase==='advance')this.aiAdvanceMission(s,plan,committed);
    if(!coordinated&&plan.phase==='objective')this.aiObjectiveMission(s,plan,committed);
    this.aiPressureFront(s,plan,army,committed,garrison,!!threatenedKeep||!!coordinated);
    this.aiObjectiveDefense(s,plan,army,committed);
    sendForagers(this,s,plan,army,committed,garrison,!!threatenedKeep||coordinated);
    if(plan.phase==='regroup'&&this.time>=plan.nextAttackAt)plan.phase='muster';
    // Only a small, persistent scouting company expands. The main army waits for its planned wave.
    const expansion=army.filter(u=>this.aiTaskOf(u)==='frontier'&&u.order?.mode==='expand');for(const u of expansion)committed.add(u.id);
    if(!coordinated&&!threatenedKeep&&this.time>=plan.frontierAt&&expansion.length<Math.floor(army.length*plan.expansion)){
      plan.frontierAt=this.time+15;
      const candidates=this.tiles.filter(tile=>tile.owner===-1&&isPassableTile(tile)&&this.canCapture(tile,s.id));
      if(candidates.length){
        const scouts=army.filter(u=>!committed.has(u.id)&&u.hp>=u.maxHp*.6&&!['assault','raid','objective','team','scout','pressure','castleGuard'].includes(this.aiTaskOf(u))).slice(0,Math.min(8,Math.floor(army.length*plan.expansion)-expansion.length));
        if(scouts.length){this.expand(scouts.map(u=>u.id));for(const u of scouts){u.order.aiTask='frontier';committed.add(u.id);}}
      }
    }
    const available=army.filter(u=>!committed.has(u.id)&&u.hp>=u.maxHp*.6&&!u.target),pool=available.filter(u=>ds(u,home)<225);
    const strike=!coordinated&&!threatenedKeep&&this.aiStrikePlan(s,plan,pool);
    if(strike){
      const objectives=(this.objectives||[]).filter(o=>this.flagWorthTaking(s,o)),castle=!strike.exploit&&!this.mode.flagPriority&&this.aiCastleTarget(s);
      const seekCastle=!this.mode.flagPriority&&castle&&(!this.mode?.objectiveGoal||plan.style!=='objective'||s.cap-s.count<40||this.random()<.6);
      const seekObjective=!strike.exploit&&objectives.length&&(this.mode.flagPriority||strike.advanced&&!strike.target||plan.style==='objective'||plan.role==='objective'||this.mode?.objectiveGoal||s.gold<150||this.random()<(plan.style==='raider'?.45:.3));
      if(seekCastle){
        const force=pool.slice(0,Math.max(plan.min,Math.floor(pool.length*.82)));
        this.aiIssue(force,castle,'attack','objective');Object.assign(plan,{phase:'objective',objectiveKind:'castle',objectiveId:castle.id,cohort:force.map(u=>u.id),initialSize:force.length,startedAt:this.time});
        this.event(`${s.name} marches to restore ${castle.name} and secure another realm.`,s.id);
      }else if(seekObjective){
        const objective=chooseFlag(this,s,objectives,o=>campaignRoute(this,home,o).cost);
        const force=pool.slice(0,Math.max(plan.min,Math.floor(pool.length*.82)));
        this.aiIssue(force,objective,'attack','objective');Object.assign(plan,{phase:'objective',objectiveKind:'flag',objectiveId:objective.id,cohort:force.map(u=>u.id),initialSize:force.length,startedAt:this.time});
      }else{
        const target=strike.advanced?strike.target:this.aiPreparedTarget(s,plan,this.aiTarget(s,plan),pool);
        if(target){
          this.aiLaunchStrike(s,plan,target,pool,strike);
          this.event(`${s.name}: ${plan.label.toLowerCase()} advances on ${this.teams[target.team].name}.`,s.id);
          if(this.mode?.teams&&this.time>=(s.assaultCallAt||0)&&this.teams.some(t=>t.alive&&t.id!==s.id&&this.allied(t.id,s.id))){this.callTeamOrder('assault',target.x,target.y,s.id);s.assaultCallAt=this.time+90;}
        }
      }
    }else if(!coordinated&&!threatenedKeep&&['muster','regroup'].includes(plan.phase)){
      const strays=available.filter(u=>ds(u,home)>64&&this.aiTaskOf(u)!=='muster');this.aiIssue(strays,home,'move','muster');
    }
    // Guards are returned to the capital, never absorbed into new attack or frontier orders.
    if(!threatenedKeep){const strays=garrison.filter(u=>ds(u,home)>49&&this.aiTaskOf(u)!=='muster');this.aiIssue(strays,home,'move','muster');}
  }

}
