// The forest and keep are permanent. Only Arena Siege turns the three
// crystal sites into targets. Leave the central glade clear for co-op Siege.
const level=5.4;
const p=(x,z,y=0)=>({x,y,z});
const high=(x,z)=>p(x,z,level);
const signs=[-1,1];
const normals={north:[0,-1],south:[0,1],east:[1,0],west:[-1,0]};

// Only in Crystal Siege, replace the walkable roof over the Keep with a
// sealed upper chamber. The shafts empty into the two ground-floor aisles
// on either side of B. There is no exit onto the surrounding battlements.
export function armSanctum(map) {
  if(map.sanctumDrops)return map;
  const blocks=map.blocks.filter(b=>!b.keepRoof);
  const sanctumDrops=[],garrison=[];
  function slab(kind,x,z,w,d,h,base,extra={}) {
    blocks.push({kind,x,z,w,d,h,base,sanctum:true,...extra});
  }
  slab('rampart',0,-28.575,11,3.85,level,level-.45);
  slab('rampart',0,-23.3,11,.6,level,level-.45);
  slab('rampart',0,-25.125,3.5,3.05,level,level-.45);
  for(const s of signs) {
    slab('rampart',s*5,-25.125,1,3.05,level,level-.45);
    slab('bulwark',s*5.2,-26.75,.6,6.3,9.1,level);
    slab('bulwark',0,-26.75+3.45*s,11,.6,9.1,level);
    // Lintels cut the sightline through the shafts into the courtyard.
    slab('bulwark',s*3.2375,-23.45,2.775,.9,level-.45,2.3);
    const drop={...high(s*3.125,-25.125),w:2.75,d:3.05};
    sanctumDrops.push(drop);
    for(const z of [-29.15,-27.6])for(const offset of [.85,2.4,4]) {
      const x=offset*s;
      garrison.push({...high(x,z),yaw:Math.atan2(x-drop.x,z-drop.z)});
    }
  }
  slab('rampart',0,-26.75,11,7.5,9.55,9.1,{tower:true});
  return {...map,blocks,sanctumDrops,garrison};
}

export function buildGreenwood(name,options={}) {
  const blocks=[];
  function add(kind,x,z,w,d,h,base=0,extra={}) {
    const b={kind,x,z,w,d,h,base,...extra};
    blocks.push(b);
    return b;
  }
  function ladder(b,side,offset=0) {
    const [nx,nz]=normals[side];
    const l={x:b.x+(nx?nx*b.w/2:offset),z:b.z+(nz?nz*b.d/2:offset),
      nx,nz,side,h:b.h,base:0};
    b.ladder=true;
    (b.ladders??=[]).push(l);
  }
  const deck=(kind,x,z,w,d,extra)=>add(kind,x,z,w,d,level,level-.45,extra);
  const rail=(x,z,w,d)=>add('parapet',x,z,w,d,level+.96,level);
  const tree=(x,z,w,h)=>add('tree',x,z,w,w,h,0,{noClimb:true});

  // Both approach doors line up with the bridge. Each side of the cabin
  // has an open window with a solid sill, header and corner framing.
  function cabin(s,z) {
    const x=16*s;
    const floor=deck('cabin',x,z,9,9);
    if(z)ladder(floor,'south');
    else ladder(floor,s>0?'east':'west',-2.8);
    const wall=(dx,dz,w,d,top=8.45,base=level)=>add('timber',x+s*dx,z+dz,w,d,top,base);
    for(const t of signs) {
      wall(2.45,t*3.3,2.1,.4);
      wall(-2.45,t*3.3,2.1,.4,level+.95);
      wall(-2.45,t*3.3,2.1,.4,8.45,level+2.33);
      wall(-1.6,t*3.3,.4,.4,level+2.33,level+.95);
      wall(t*3.3,-2.45,.4,1.3);
      wall(t*3.3,2.45,.4,1.3);
      wall(t*3.3,0,.4,3.6,8.45,level+2.4);
    }
    // The inward wall opens onto the crosswalk in the southern pair.
    // The northern pair connect outwards to the two lookout trees.
    wall(z?3.3:-3.3,0,.4,3.6,level+.95);
    add('canopyRoof',x,z,7.5,7.5,8.8,8.45);
    tree(x+5.8*s,z+3,2.6,z?17.8:19);
    tree(x-5.6*s,z-3,2.2,z?15:16.8);
  }
  const knot=deck('rampart',0,18,6,6,{lookout:true});
  ladder(knot,'south',1.25);
  tree(-1.4,22.2,2.4,19.5);
  tree(.5,13.8,2.4,17);
  rail(-1.7,15.2,2.6,.4);
  for(const s of signs){
    cabin(s,18);
    cabin(s,0);
    deck('bridge',s*7.25,18,8.5,3);
    deck('bridge',s*16,9,3,9);
    deck('bridge',s*16,-7.75,3,6.5);
    deck('bridge',s*24.75,0,8.5,3);
    const watch=deck('rampart',s*32,0,6,6,{lookout:true});
    ladder(watch,'south');
    rail(32*s,-2.8,6,.4);
    tree(s*36.3,0,2.6,18.6);
    tree(s*31,-4.1,2.2,15.2);
  }

  // The garrison has a continuous upper circuit. Ladders on both sides
  // of the curtain and two bridgeheads give the canopy several exits.
  const south=deck('rampart',0,-12.75,51,3.5);
  const north=deck('rampart',0,-32,51,3);
  add('bulwark',0,-12,5,1.3,4.95,3.65);
  add('bulwark',0,-32,16,1.3,4.95);
  rail(0,-11.25,5,.5);
  rail(0,-33.25,10,.5);
  for(const s of signs){
    ladder(south,'north',s*10);
    ladder(north,'south',s*16);
    ladder(north,'north',s*20);
    deck('rampart',24*s,-22.5,3,16);
    // Two wide firing slots beside the front arch and one on each
    // flank are clear at standing eye height, protected when crouched.
    const stone=(x,z,w,d,h=4.95,base=0)=>add('bulwark',s*x,z,w,d,h,base);
    stone(3.5,-12,2,1.3);
    stone(6,-12,3,1.3,1.14);
    stone(6,-12,3,1.3,4.95,2.22);
    stone(16.25,-12,17.5,1.3);
    stone(24,-14.15,1.35,3);
    stone(24,-17.15,1.35,3,1.14);
    stone(24,-17.15,1.35,3,4.95,2.22);
    stone(24,-19.325,1.35,1.35);
    stone(24,-22,1.35,4,4.95,3.55);
    stone(24,-27.675,1.35,7.35);
    stone(10.25,-32,4.5,1.3,4.95,3.5);
    stone(18.75,-32,12.5,1.3);
    rail(8.5*s,-11.25,8,.5);
    rail(12*s,-33.25,8,.5);
    rail(25.25*s,-22, .5,10);
    // Sheltered corner sentries. The rear posts are outside the line
    // from the bridge into the yard, leaving an open drop to the sites.
    for(const x of [20.7,24.7])for(const z of [-11.65,-13.85])
      add('timber',s*x,z,.54,.54,8.45,level);
    add('rampart',s*22.7,-12.75,5.5,3.5,8.8,8.45,{tower:true});
    rail(22.7*s,-11.65,3.46,.42);
    // Screen the side door, forcing a turn before a crystal is exposed.
    stone(19.8,-19.925,1.15,6.65,2.95);
    add('log',s*13.8,-24,5,1.2,1.85);
    add('timber',s*12.4,-17,1,3,2.25);
    add('timber',s*5,-26.5,.75,7,4.95);
  }
  // A screened front entrance and two rear openings protect the Keep.
  deck('rampart',0,-26.75,11,7.5,{keepRoof:true});
  add('bulwark',0,-23.45,3.7,.9,4.95);
  add('bulwark',0,-29.5,4.8,1,4.95);
  add('bulwark',0,-18,6.4,1.1,2.75);
  for(const [x,z] of [[8,25],[-9,-21]]) {
    for(const s of signs)add('timber',x+s*1.9,z,1.1,1.55,2.6);
    add('timber',x,z,2.7,1.55,2.6,1.35,{slide:true});
  }

  // Opening the two shutters gives access to the stores under the
  // northern treehouses. Keep station indices stable for existing saves.
  const stations=[
    ['gate',10.5,0],['district',-10.5,0],['fountain',16,0],
    ['chest',6,17.5],['blessing',4.8,-9.1],['upgrade',-16,0],
    ['revive',-4,13],['barricade',0,9.85],['chest',-6,-17.5]
  ].map(([type,x,z])=>({type,...p(x,z)}));
  for(const s of signs) {
    const station=s===1?0:1;
    add(stations[station].type,12*s,0,.5,3,3,0,{station,disabled:options.mode!=='zombies'});
    add('timber',12*s,0,.5,3,4.95,3);
    for(const t of signs) {
      add('timber',12*s,2.3*t,.5,1.6,4.95);
      add('timber',16*s,3.35*t,8.5,.5,4.95);
    }
    add('timber',20*s,0,.5,6.2,4.95);
  }
  add('barricade',0,8.5,3.8,.44,1.65,0,{station:7,disabled:true});

  // Leave a continuous path along both outer edges of the forest.
  for(const s of signs) {
    for(const [x,z,w,h] of [
      [7.5,-4,2.2,16],[7.5,4.75,1.9,13],[10,9,2,14.8],[4.3,20.6,1.8,12],
      [19.7,9.3,2.4,17.3],[20.4,-7.4,2.5,17.5],[25.6,4.7,1.8,15.2],
      [29,12,2.6,16.5],[33,19,2.3,18.5],[27,24,2.1,16],[21,30,2.4,15],
      [19,38.8,1.8,12],[9.5,33,2.4,14.5],[37.5,32,2.2,17],[37,13,1.7,12],
      [37.7,-9.8,2.1,15],[28,-10,2,15.9],[34,-17,2.35,16.7],[28,-27,2,13],
      [35,-31,2.2,17],[38.7,-24,1.55,13],[29.5,-37.8,2.1,14.5]
    ])tree(x*s,z,w,h+(s===1?.7:0));
    add('log',s*5.5,10.8,4.6,1.3,1);
    add('log',s*21.6,13.1,5,1.15,1.25);
    add('log',s*26.1,-6,4.4,1.2,.98);
    add('boulder',s*12,-7.5,3.2,2.35,1.65);
    add('boulder',s*31.5,-25.5,3.1,2.6,1.8);
    add('boulder',s*34.5,8.5,3.5,2.7,1.98);
    add('boulder',s*30.5,31.8,3.9,2.4,1.75);
    add('boulder',s*13.2,28.8,3.4,2,1.3);
  }
  add('log',-2.6,28.2,6,1.6,1.45);
  add('boulder',3.7,-6.8,3.4,1.9,1.26);
  add('log',-4.5,-7.5,4.1,1.4,1.12);

  const zone=p(0,0);
  const spawns=[
    ...[-26,-16,-6,-2,2,6,16,26].map(x=>p(x,36)),
    ...[-26,-16,-10,-3,3,10,16,26].map(x=>p(x,-37))
  ];
  const checkpoints=[
    p(16,24),high(16,18),high(16,9),high(16,0),high(32,0),high(16,-1),
    high(16,-12.75),high(0,-12.75),high(-16,-12.75),high(-16,0),
    high(-16,18),high(0,18),p(2,26)
  ];
  const crystalSites=[{...p(-15,-19),name:'West'},{...p(0,-27),name:'Keep'},{...p(15,-19),name:'East'}];
  const siegeRoutes=[];
  for(const s of signs){
    const site=s+1;
    siegeRoutes[site]={site,guard:p(22.4*s,-17.5),watch:p(28*s,-17),path:[
      p(24.5*s,22),p(27*s,7),p(29.4*s,-4),p(30*s,-14),p(26*s,-21.5),p(23*s,-22),
      p(21*s,-15.5),p(18*s,-15.5),p(17*s,-17.5)
    ]};
    siegeRoutes[site+3]={site,guard:high(18.5*s,-12.5),watch:high(16*s,0),path:[
      p(16*s,24),high(16*s,18),high(16*s,0),high(16*s,-12.75),p(16*s,-16.8)
    ]};
  }
  for(const s of signs) siegeRoutes[s<0?1:4]={site:1,guard:p(s*6,-13.35),watch:p(s*2,0),path:[
    p(s*3.4,16),p(s*2.25,11),p(s*1.2,-9),p(s*1.2,-14.5),
    p(s*4.6,-18),p(s*3,-22),p(s*3,-25.5)
  ]};
  const ladders=blocks.flatMap(b=>b.ladders??[]);
  return {id:'greenwood',name,size:82,blocks,ladders,spawns,zone,checkpoints,stations,
    points:[p(16,10),zone,p(-16,-9.5)],bases:[p(0,32),p(0,-35)],crystalSites,siegeRoutes};
}
