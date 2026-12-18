// One source for collision, the route graph, radar and masonry. Each cell is
// 3.4 metres. A / V are enclosed shafts with a single south-facing threshold.
// The two vaults on the middle storey have their own portcullises.
import {WEAPONS,change,slotItems,weaponSlot} from './loadouts.js';

export const CELL=3.4, EDGE=7.5*CELL, HEIGHTS=[9,16,23,30];
export const BALLROOM=3, CORNICE=19;
export const floorOf=y=>Math.max(0,Math.min(HEIGHTS.length-1,Math.round((y-HEIGHTS[0])/7)));
export const halls=['Lower Fortress','Upper Fortress','The Citadel','Sunspire Ballroom'];
const plans=[
  [
    '##e####e####e##',
    '#a..#.....#..b#',
    '#.....###.....#',
    '#...#..#..#...#',
    'e.####.#.####.e',
    '#....#####....#',
    '###.###A###.###',
    '#...#.....#...#',
    '#.#...#.#...#.#',
    '#.###..O..###.#',
    'e...#.....#...e',
    '##.####.####.##',
    '#..c..#...r...#',
    '#..#....#..#..#',
    '##e####e####e##'
  ],[
    '#####e####e####',
    '#.f.#.......#.#',
    '#...#.###.#...e',
    '##.##....####.#',
    '#.....##.##A#.#',
    '#.###.####....#',
    'e...###V###...#',
    '#.#.#.....###.#',
    '#.#...#.#...d.e',
    'e.###.#.###.#.#',
    '#....k#...#...#',
    '##.##...#######',
    '#...#.#.....g.#',
    '#.....###.#...#',
    '###e#####e#####'
  ],[
    '###e####e######',
    '##h..#....#...#',
    '#......##...#.#',
    '#....#.#A####.e',
    '##.###....#V#.#',
    'e...#..##...#.#',
    '#.#...#...#...#',
    '#.###...#...###',
    '#...#.....#...#',
    '###...#.#...#.#',
    '#...#.....#.#.#',
    '#.#..##.###.j.e',
    'e.#...#...#...#',
    '#...i...#.....#',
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
  a:[1,3000,1.32,.91], b:[2,4000,1.09,1], c:[12,5000,2.08,.87],
  d:[9,10000,2.42,.81], k:[18,12500,1.85,.84],
  f:[8,16000,2.4,.76], g:[7,20000,3.8,.77],
  h:[14,25000,3.25,.85], i:[15,36000,5,.73], j:[17,50000,5.55,.76]
};
export const ranks=['','I','II','III'];
export const armory=new Map([[0,{...WEAPONS[0],tier:0,cost:0}]]);
for(const [id,cost,power,time] of Object.values(stock)){
  const w=WEAPONS[id],tier=cost<10000?1:cost<25000?2:3;
  armory.set(id,{...w,tier,cost,damage:Math.round(w.damage*power),
    cooldown:Math.round(w.cooldown*time*100)/100});
}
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
    const dx=side?-1:0,dz=side?0:1;
    const station=stations.push({type,label,cost,x:x+dx*2,y,z:z+dz*2,floor})-1;
    solid('iron',x+dx*CELL/2,z+dz*CELL/2,side?.32:CELL,side?CELL:.32,y,y+6.5,{floor,station});
    if(type==='vault')continue;
    const h=HEIGHTS[floor+1];
    const ladder={x,z:z-CELL/2,base:y,h,nx:0,nz:1,side:'south'};
    ladders.push(ladder);
    shafts.push({x,y,z,h,ladder,station,floor});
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
  const zone=at(7,9,0);
  const spawns=[[6,9],[8,9],[5,7],[9,7],[5,10],[9,10],[7,10],[7,7]].map(([c,r])=>at(c,r,0));
  return {id:'forsaken',name:'The Forsaken Citadel',size:80,blocks,stations,ladders,zone,
    points:[zone,at(3,7,0),at(11,7,0)],bases:[at(5,9,0),at(9,9,0)],checkpoints:[],spawns,
    keep:{floors,entries,shafts,edge:EDGE}};
}
