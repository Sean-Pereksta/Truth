// Run with Node, g++ and libwebp.so.7. Palette and walkable heights come from the game.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {HOUSES} from '../../core.js';
import {cityStyle,deckHeights} from '../../city-art.js';

const tmp=mkdtempSync(join(tmpdir(),'bannerlands-cities-'));
try{
  const root=fileURLToPath(new URL('../../',import.meta.url)),exe=join(tmp,'cities');
  execFileSync('g++',['-O3','-std=c++17','source/art/cities.cpp','-l:libwebp.so.7','-o',exe],{cwd:root});
  const types=[...Object.keys(deckHeights),'house','hall','forge','watch','beacon','outpost'];
  const records=types.flatMap(type=>(type.endsWith('gatehouse')||type==='drawbridge'?[0,1]:[0]).map(open=>
    [type,deckHeights[type]??(type==='outpost'?30:26),open].join(' ')));
  // The model builders use these stable indices for regional details.
  const order='wolf lion dragon stag rose sun kraken falcon flayed bridge bear fish frog beacon huntsman bone'.split(' ');
  const input=order.map(sigil=>{
    const house=HOUSES.find(h=>h.sigil===sigil);
    const {stone,roof,wood}=cityStyle(house);
    return [house.sigil,...[stone,roof,wood,house.color].map(s=>s.slice(1)),records.length,...records].join(' ');
  }).join('\n');
  const manifest=execFileSync(exe,[],{cwd:root,input});
  writeFileSync(join(root,'city-sheets.js'),manifest);
}finally{rmSync(tmp,{recursive:true,force:true});}
