// Append-only campaign IDs. A patrol exists in the simulation whether or
// not its captain has been sighted. Never use these entries as spawn rolls.
export const firstAdmiral=35
// name, type, home, role, captain, renown, length, beam, decks, guns,
// hands, marines, marksmen, boats, pace, turn, hold, extra timber, appraisal,
// deck battery size, swivels, preferred weapons, colors and sailing notes
const roster=[
 ['Nightjar','Corsair',14,'raider','Raider',14,64,12,2,28,104,78,22,5,19.8,.86,54,430,15200,
  6,4,['chain'],0x633960,'Fast assault cutters. Break her lateens with chain shot.'],
 ['Brass Tempest','Battery brig',21,'battery','Brawler',16,68,16,3,72,170,50,34,3,14.9,.68,64,780,21600,
  12,6,['carronade','carronade','grape','carronade'],0xb24d1e,'Six heavy carronades and grape. Keep her at long range.'],
 ['Mantis','War galley',34,'galley','Boarder',17,85,15,3,42,184,138,34,6,13.1,.51,61,1580,25300,
  8,4,['chain','grape'],0x126458,'Oars and long grapples. Cut the lines before she closes.'],
 ['Blue Heron','Marksman frigate',39,'gunship','Marksman',16,82,14,2,36,116,34,70,3,17.4,.76,64,640,23900,
  6,6,['long'],0x205ca1,'Long guns and sharpshooters. Rake the upper deck first.'],
 ['Morning Star','Clipper',43,'raider','Hunter',17,86,16,3,78,202,80,36,4,18.6,.73,105,710,29200,
  10,6,['long','chain','deck'],0x764121,'A deep hold and tall rig. Aim for the mainmast.'],
 ['Sunken Bell','Bomb ketch',50,'battery','Defensive',18,78,20,3,84,213,48,42,3,10.3,.43,88,2200,34800,
  12,8,['mortar','long','mortar','mortar'],0x175a67,'Six mortars behind a thick hull. Outrun her slow helm.'],
 ['The Viceroy','Treasure galleon',60,'battery','Admiral',19,95,25,4,120,315,86,51,5,10.1,.41,385,1940,42600,
  12,8,['long','grape','chain','carronade'],0x81263b,'Massive cargo hold. Clear the swivels before sending boats.'],
 ['Silver Pike','Lancer galley',67,'galley','Boarder',19,101,19,4,96,290,154,48,7,14.4,.49,92,1690,46200,
  10,8,['chain','long','grape'],0x345780,'Seven boats and a reinforced winch. Stop the first wave.'],
 ['Coral Queen','War junk',76,'gunship','Marksman',20,98,21,4,112,272,70,80,4,13.6,.55,128,1700,49900,
  14,10,['grape','long','grape','repeater','long'],0xb63538,'Dense rail watch under red fans. Keep your crew below.'],
 ['Saint Elmo','Fire ship',81,'battery','Destroyer',20,100,24,5,160,400,72,56,4,12,.41,103,2110,55800,
  16,10,['fire','fire','mortar','fire','chain','fire'],0x8d291d,'Incendiary battery. Send repair hands before engagement.'],
 ['Stormglass','Razée',88,'battery','Hunter',21,109,24,4,152,390,90,72,5,14.7,.51,128,2260,63800,
  18,12,['long','long','chain','long','long','deck','repeater'],0x174a70,'Fast with a long reach. Sweep across her stern.'],
 ['The Eclipse','Grand flagship',92,'battery','Veteran',24,126,31,6,252,612,128,86,6,9.2,.32,175,3550,88900,
  20,12,['long','chain','long','carronade','fire','mortar','long','carronade'],0x342049,'Six gun decks. Silence a flank and send several crews.']
]
export const admirals=roster.map(([name,type,post,role,captain,rank,length,beam,rows,guns,crew,assaultBerths,
 musketBerths,boats,cruise,agility,hold,armor,cost,battery,swivels,pattern,colors,notes],i)=>({
 kind:firstAdmiral+i,type,post,captain,battery,swivels,pattern,colors,notes,
 hull:{name,role,rank,length,beam,rows,guns,crew,assaultBerths,musketBerths,boats,cruise,agility,hold,
  armor,cost,prizeOnly:true,major:true,tier:0,...(role==='gunship'?{rangeBonus:.16,accuracyBonus:.11}:{})}
}))
export const admiral=s=>admirals[s.kind-firstAdmiral]
