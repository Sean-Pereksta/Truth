// Read from the hull type each time so older voyages get the same crews.
// Merchant galleons and corvettes are easier prizes than the specialist
// raiders or a ship of the line, regardless of the size of the hull.
const regular={name:'Regular',tier:1,cutters:false}
const veteran={name:'Veteran',tier:2,cutters:false}
const raiders={...veteran,cutters:true}
const elite={name:'Elite',tier:3,cutters:false}
const guards={...elite,cutters:true}

export function crewProfile(ship){
  if(!ship?.faction)return regular
  switch(ship.kind){
    case 6: case 7: case 11: case 12: case 14:return raiders
    case 10: case 13:return veteran
    case 15:return elite
    case 16: case 17: case 18: case 19:return guards
    default:return regular
  }
}
