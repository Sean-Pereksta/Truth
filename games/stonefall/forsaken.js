// One source for collision, the route graph, radar and masonry. Each cell is
// 3.4 metres. A / V are opposite ends of a through-climb.
// The two vaults on the middle storey have their own portcullises.
import {WEAPONS,change,slotItems,weaponSlot} from './loadouts.js';
import {armorSets,BASE_HP} from './equipment.js';

export const CELL=3.4, EDGE=7.5*CELL, HEIGHTS=[9,16,23,30];
export const BALLROOM=3, CORNICE=19;
export const floorOf=y=>Math.max(0,Math.min(HEIGHTS.length-1,Math.round((y-HEIGHTS[0])/7)));
export const halls=['Lower Fortress','Upper Fortress','The Citadel','Sunspire Ballroom'];
const plans=[
  [
    '##e####e####e##',
    '#a..#.....#..b#',
    '#....l###.....#',
    '#...#..#..#...#',
    'e.####.#.####.e',
    '#.m..#####..n.#',
    '###.###A###.###',
    '#...#.....#...#',
    '#.#...#.#...#.#',
    '#.###..O..###.#',
    'e...#.....#...e',
    '##.####.####.##',
    '#..c..#...r...#',
    '#..#....#..#o.#',
    '##e####e####e##'
  ],[
    '#####e####e####',
    '#.f.#...p...#.#',
    '#...#.###.#...e',
    '##.##....####.#',
    '#.....#..##A#.#',
    '#.###.#.##....#',
    'e...###V###...#',
    '#.#.#.....###.#',
    '#.#...#.#...d.e',
    'e.###.#.###.#.#',
    '#....k#.q.#...#',
    '##.##...#######',
    '#...#.#.....g.#',
    '#.s...###.#...#',
    '###e#####e#####'
  ],[
    '###e####e######',
    '##h..#....#...#',
    '#......#..t.#.#',
    '#....#.#A##.#.e',
    '##.###....#V#.#',
    'e...#..##...#.#',
    '#.#...#...#...#',
    '#.###...#...###',
    '#...#.....#...#',
    '###...#.#...#.#',
    '#...#.....#.#.#',
    '#.#..##.###.j.e',
    'e.#...#...#...#',
    '#...i...#.u...#',
    '#####e#####e###'
  ],[
    '#e###########e#',
    '#.............#',
    '#......###....#',
    'e......#V#....#',
    '#.............#',
    '#.............e',
    '#.............#',
    '#.............#',
    '#.............#',
    '#.............e',
    '#.............#',
    'e.............#',
    '#.............#',
    '#.............#',
    '#e###########e#'
  ]
];
// Weapon, price, damage factor, recovery factor. All stats are derived
// from the original weapons, never written back to the shared catalogue.
const stock={
  a:[1,2000,1.32,.91], b:[2,2600,1.09,1], c:[12,3200,2.08,.87],
  d:[9,6000,2.42,.81], k:[18,7500,1.85,.84],
  f:[8,9000,2.4,.76], g:[7,11000,3.8,.77],
  l:[19,2300,1.58,.89],m:[22,2800,1.45,.97],n:[24,3100,1.49,.94],o:[29,3600,1.65,.9],
  p:[21,6300,2.3,.9],q:[25,8100,2.16,.8],s:[27,7600,2.43,.85],
  t:[23,16100,3.32,.79],u:[28,19600,4.2,.76],
  h:[14,14000,3.25,.85], i:[15,18000,5,.73], j:[17,24000,5.55,.76]
};
export const ranks=['','I','II','III','IV'];
export const armory=new Map([[0,{...WEAPONS[0],tier:0,cost:0}]]);
for(const [tile,[id,cost,power,time]] of Object.entries(stock)){
  const w=WEAPONS[id],tier=1+plans.findIndex(rows=>rows.some(row=>row.includes(tile)));
  armory.set(id,{...w,tier,cost,damage:Math.round(w.damage*power),
    cooldown:Math.round(w.cooldown*time*100)/100});
}
// Use an otherwise unstocked melee variant for the Citadel-only hammer.
// Its inventory bit, kit slot and kill credit fit the existing wire format.
export const SUNBREAK=5;
armory.set(SUNBREAK,{...WEAPONS[SUNBREAK],name:'Sunbreak Hammer',tier:4,cost:30000,
  damage:1100,cooldown:.72,range:3.5,shock:450,radius:4.5,
  effect:'Lightning hits nearby undead for 450 damage within 4.5 m.'});
export const keepArmor=[
  [0,BASE_HP,0], [1,200,1500], [2,275,4500], [6,375,9500], [9,500,20000]
].map(([id,hp,cost],tier)=>({id,hp,cost,tier,name:armorSets[id][0],bonus:armorSets[id][2]}));
export const suitFor=id=>keepArmor.find(a=>a.id===id);
export const suitHP=(suit,blessings)=>suit.hp+(blessings?.includes('Hercules')?50:0);
export function equipRack(p,id){
  const slot=weaponSlot(id);
  p.kit=change(p.kit,slot,'variant',slotItems[slot].indexOf(id));
  p.weapon=id;
  p.charge=0;
}
export const owns=(m,p,id)=>!!(m.zstate.arsenal[p.id]&(1<<id));
const at=(col,row,floor)=>({x:(col-7)*CELL,y:HEIGHTS[floor],z:(row-7)*CELL});
export function buildForsaken(){
  const blocks=[],stations=[],ladders=[],entries=[],floors=[],shafts=[];
  const solid=(kind,x,z,w,d,base,h,extra)=>blocks.push({kind,x,z,w,d,base,h,noClimb:true,...extra});
  const slab=(x0,z0,x1,z1,y)=>solid('vault', (x0+x1)/2,(z0+z1)/2,x1-x0,z1-z0,y-.5,y);
  solid('foundation',0,0,2*EDGE,2*EDGE,0,HEIGHTS[0]);
  const doors=[
    [0,7,6,'gate','Upper Fortress',2500],
    [1,11,4,'district','The Citadel',5000],
    [2,8,3,'ballroom',halls[BALLROOM],25000],
    [1,2,2,'vault','Dawn chapel',1750],
    [1,11,12,'vault','Storm treasury',2750]
  ];
  for(const [floor,col,row,type,label,cost] of doors){
    const {x,y,z}=at(col,row,floor);
    const side=type==='vault'&&col===11;
    // Face the last climb south so it opens onto the dance floor.
    const dx=side?-1:0,dz=side?0:floor===BALLROOM-1?-1:1;
    const station=stations.push({type,label,cost,x:x+dx*2,y,z:z+dz*2,floor})-1;
    solid('iron',x+dx*CELL/2,z+dz*CELL/2,side?.32:CELL,side?CELL:.32,y,y+6.5,{floor,station});
    if(type==='vault')continue;
    const h=HEIGHTS[floor+1];
    const ladder={x,z:z-dz*CELL/2,base:y,h,nx:0,nz:dz,side:dz>0?'south':'north'};
    ladders.push(ladder);
    const foot=at(col,row+dz,floor),landing=at(col,row-dz,floor+1);
    shafts.push({x,y,z,h,ladder,station,floor,foot,landing});
    // Back the old doorway with solid stone. Neither hall has a blind drop.
    const upper=dz>0,back=upper?h:y;
    solid('back',x,z+CELL/2+(upper?-.1:.1),CELL,.2,back,back+6.5,{floor:floor+Number(upper)});
    // The only hole in each continuous ceiling is the enclosed ladder well.
    const l=x-CELL/2,r=x+CELL/2,n=z-CELL/2,s=z+CELL/2;
    slab(-EDGE,-EDGE,EDGE,n,h);slab(-EDGE,s,EDGE,EDGE,h);
    slab(-EDGE,n,l,s,h);slab(r,n,EDGE,s,h);
  }
  for(const [floor,rows] of plans.entries()){
    const nodes=[],height=floor===BALLROOM?CORNICE:6.5;
    floors.push(nodes);
    for(const [row,line] of rows.entries())for(let col=0;col<15;col++){
      const tile=line[col],{x,y,z}=at(col,row,floor);
      if(tile==='#'){
        let end=col;
        while(line[end+1]==='#')end++;
        solid('ashlar',x+(end-col)*CELL/2,z,(end-col+1)*CELL,CELL,y,y+height,{floor});
        col=end;
        continue;
      }
      if(tile==='A'||tile==='V')continue;
      const node={x,y,z,col,row,floor};
      nodes.push(node);
      if(tile==='e'){
        const nx=col===0?-1:col===14?1:0,nz=row===0?-1:row===14?1:0;
        entries.push({x:x+nx*CELL/2,z:z+nz*CELL/2,nx,nz,base:0,h:y,floor,landing:node});
        solid('lintel',x,z,CELL,CELL,y+5.45,y+height,{floor});
      }else if(stock[tile]){
        const weapon=stock[tile][0],cost=stock[tile][1];
        const wall=[[0,-1],[1,0],[0,1],[-1,0]].find(([a,b])=>rows[row+b]?.[col+a]==='#');
        const [nx,nz]=wall;
        stations.push({x:x+nx*1.42,y,z:z+nz*1.42,nx,nz,type:'rack',weapon,cost,floor,
          lock:tile==='f'?3:tile==='g'?4:null});
      }else if(tile==='r')stations.push({x,y,z,floor,type:'revive'});
    }
  }
  stations.push({...at(5,7,1),floor:1,type:'fountain'},{...at(7,10,2),floor:2,type:'blessing'});
  // Wall bays in Bell Court, Blue Cascade, Royal Gallery and Sun Gallery.
  const bays=[[5,7,0,-1],[9,7,1,0],[11,2,1,0],[1,6,-1,0]];
  for(const [floor,[c,r,nx,nz]] of bays.entries()){
    const {x,y,z}=at(c,r,floor),suit=keepArmor[floor+1];
    stations.push({type:'armor',floor,armor:suit.id,cost:suit.cost,
      x:x+nx*1.18,y,z:z+nz*1.18,nx,nz,pin:'A'});
  }
  stations.push({...at(7,13,BALLROOM),floor:BALLROOM,nx:0,nz:1,
    type:'rack',pin:'H',weapon:SUNBREAK,cost:armory.get(SUNBREAK).cost});
  const zone=at(7,9,0);
  const spawns=[[6,9],[8,9],[5,7],[9,7],[5,10],[9,10],[7,10],[7,7]].map(([c,r])=>at(c,r,0));
  return {id:'forsaken',name:'The Forsaken Citadel',size:80,blocks,stations,ladders,zone,
    points:[zone,at(3,7,0),at(11,7,0)],bases:[at(5,9,0),at(9,9,0)],checkpoints:[],spawns,
    keep:{floors,entries,shafts,edge:EDGE}};
}
