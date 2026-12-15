// Trust choices, never numbers supplied as combat bonuses.
const perks=['goat','feather','acrobat','marathon','survivor','explorer','gladiator','swift'];
const active=['wind','ward','renew','echo'];
const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
export function cleanBuild(b){
  return {
    warrior:index(b?.warrior,3),armor:index(b?.armor,3),mastery:index(b?.mastery,25),
    perk:perks.includes(b?.perk)?b.perk:'',
    ability:active.includes(b?.ability)?b.ability:''
  };
}
