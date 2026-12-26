// Trust choices, never numbers supplied as combat bonuses.
import {armors,abilities,talents} from './career.js';
const perks=Object.keys(talents), active=Object.keys(abilities);
const index=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max?n:0;
export function cleanBuild(b){
  return {
    ...(Number.isInteger(b?.pose)?{pose:index(b.pose,9)}:{}),
    ...(Number.isInteger(b?.victoryTitle)?{victoryTitle:index(b.victoryTitle,14)}:{}),
    warrior:index(b?.warrior,3),armor:index(b?.armor,armors.length-1),mastery:index(b?.mastery,25),
    perk:perks.includes(b?.perk)?b.perk:'',
    ability:active.includes(b?.ability)?b.ability:''
  };
}
