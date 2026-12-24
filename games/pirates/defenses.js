// All upgrades belong to the hull, so captured or re-flagged ships keep them.
// The original six refit indices remain stable in existing voyages.
export const quarters=[
 {name:'Standard quarters',extra:0,cargo:0,cost:0},
 {name:'Basic quarters',extra:8,cargo:4,cost:800},
 {name:'Expanded quarters',extra:18,cargo:9,cost:2000},
 {name:'Marine barracks',extra:32,cargo:16,cost:4500},
 {name:'Fortified barracks',extra:50,cargo:25,cost:8500},
 {name:'Imperial barracks',extra:80,cargo:40,cost:16000}
]
export const barracks=s=>quarters[s.barracks]||quarters[0]
export const boatTypes=[
 {name:'Standard lifeboat',seats:6,speed:1,hp:1,cost:0},
 {name:'Assault boat',seats:8,speed:1.18,hp:1.1,cost:900},
 {name:'Heavy assault boat',seats:12,speed:.88,hp:1.8,cost:2100},
 {name:'Elite raiding boat',seats:10,speed:1.36,hp:1.52,cost:3900}
]
export const assaultBoat=s=>boatTypes[s.raidBoat]||boatTypes[0]
export const fittings=[
 ['rails','Reinforced railings',950,'Double the durability of rails against gunfire.'],
 ['spikes','Anti-boarding spikes',750,'Slow climbers by 20% and stagger boarders as they land.'],
 ['cutters','Rope-cutting stations',1250,'Cut hostile lines 50% faster.'],
 ['screens','Armored firing positions',1500,'Reduce small arms damage to posted musketeers by 25%.'],
 ['hatches','Fortified hatches',950,'Reduce damage to defenders guarding the stairs by 25%.'],
 ['nets','Boarding nets',1350,'Slow hostile crossings by another 40%.']
]
export const climbTime=s=>1+(s.defenses?.spikes?.2:0)+(s.defenses?.nets?.4:0)
export function cutSpeed(s){
 const cutters=s.squads?.assault?.filter(id=>id==='cutter').length||0
 return 1+(s.defenses?.cutters?.5:0)+Math.min(.6,.2*cutters)
}
// Estimate defense for off-screen battles and hostile captains' risk checks.
// A single veteran never confers a full-crew bonus.
export function defensePower(s){
 const gear=s.defenses||{}
 let bonus=0
 for(const id of s.squads?.assault||[]){
  if(id==='shield'||id==='guard'||id==='armored')bonus+=.65
  else if(id==='shipguard'||id==='pike'||id==='cutter')bonus+=.4
  else if(id)bonus+=.15
 }
 for(const grade of s.training?.assault||[])bonus+=.12*(grade-1)
 const stance=s.defense==='all'?.38:s.defense==='repel'?.26:s.defense==='fortify'?.18:0
 return 1+stance+bonus/Math.max(1,(s.assault||0)+(s.crew||0)*.3)+
  (gear.hatches?.09:0)+(gear.rails?.06:0)+(gear.screens?.04:0)+
  (climbTime(s)-1)*.28+(cutSpeed(s)-1)*.1
}
