import {CELL,floorOf} from './forsaken.js';

// Shared by the paving, architecture and each player's status line.
// Wall addresses are the open cell and the wall seen from inside it.
export const wings={
  forge:    ['Ember Forge',  0x4c3232,0xcf6033,0xff982b, ['3,1,E','2,3,S','1,5,S']],
  mill:     ['Mill Race',    0x325958,0x9b7447,0x74eee4, ['5,1,W','9,1,E','7,1,S']],
  prison:   ['Iron Cells',   0x383748,0x857c8a,0xe2be92, ['11,3,W','12,3,S','13,2,E','11,5,N']],
  cellar:   ['Cask Hall',    0x603b33,0xcf9751,0xffcb75, ['1,8,E','3,10,E','1,12,W','5,12,E']],
  garden:   ['Life Grove',   0x285c48,0x95b650,0x77ffbb, ['13,8,W','11,10,W','9,12,N','13,12,E']],
  bell:     ['Bell Court',   0x552e43,0xb88a5e,0xffdc8d, ['5,9,W','9,9,E']],
  chapel:   ['Dawn Chapel',  0x8c504d,0xf3c67d,0xffdf74, ['1,1,W','3,1,E','1,2,W','3,2,E','3,4,N']],
  clock:    ['Clockworks',   0x334555,0xbf8540,0xffb44f, ['11,1,E','13,3,W','13,5,E','10,5,W','7,1,S']],
  stacks:   ['Archives',     0x572d37,0xb87849,0xff9b69, ['1,7,E','1,7,W','1,10,S','3,8,W','3,10,S','1,12,W','3,12,E','3,12,N','5,12,E','5,13,E']],
  vault:    ['Storm Treasury',0x243a57,0xe4b444,0xffed74,['11,8,N','13,9,E','11,10,S','13,12,E','11,13,W']],
  water:    ['Blue Cascade', 0x23567e,0x77c1cd,0x64eeff, ['5,7,N','9,7,N','7,9,E']],
  ice:      ['Frost Grotto', 0x38577c,0x85bdde,0xbaffff, ['1,2,W','4,3,S','2,5,S','6,1,W','5,5,N']],
  throne:   ['Royal Gallery',0x692946,0xd3a147,0xffc272, ['13,6,S','12,1,N','13,2,W','11,6,W','11,1,W']],
  swords:   ['Blade Hall',   0x41515c,0x91adb8,0xf9e6ba, ['1,8,S','3,8,E','1,10,N','5,12,N','3,12,W']],
  storm:    ['Thunder Choir',0x482f62,0x9c76ce,0xe4acff, ['12,8,S','11,10,W','13,10,E','11,12,W','9,13,W']],
  stars:    ['Star Court',   0x272645,0xbba36b,0xffedac, ['6,8,S','8,8,S','7,11,E']]
};

export function wingAt(f,c,r){
  if(f===0){
    if(r<=6)return c<=4?'forge':c>=10?'prison':'mill';
    if(c<=3||r>=12&&c<7)return 'cellar';
    if(c>=11||r>=12&&c>=8)return 'garden';
    return 'bell';
  }
  if(f===1){
    if(r<=5)return c<=5?'chapel':'clock';
    if(c<=3||c<=5&&r>=9)return 'stacks';
    if(c>=10||r>=12&&c>=8)return 'vault';
    return 'water';
  }
  if(f===2){
    if(c<=5||r<=3&&c<=7)return r<=6?'ice':'swords';
    if(c>=10||r>=12&&c>=9||r<=3&&c>=9)return r<=7?'throne':'storm';
    return 'stars';
  }
  return r<4?'north':r>10?'south':c<5?'west':c>9?'east':'center';
}

const galleries={north:'Organ Loft',south:'Rose Window',west:'Sun Gallery',east:'Moon Gallery',center:'Dance Floor'};
export function location(p){
  const floor=floorOf(p.y);
  const key=wingAt(floor,Math.round(p.x/CELL)+7,Math.round(p.z/CELL)+7);
  return (floor+1)+'F · '+(galleries[key]||wings[key][0]);
}
