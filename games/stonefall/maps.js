// Geometry and objectives are deterministic on all peers. Heights are measured
// from the lowest walkable level. Slabs have a bottom (base) as well as a top.
export const ARENAS={
  citadel:'Sunspire Citadel', harbor:'Tyrian Harbor', gardens:'Hanging Gardens',
  colosseum:'The Great Colosseum', valley:'Valley of the Kings', village:'The Forgotten Village'
};
const point=(x,z,y=0)=>({x,y,z});
const mirror=p=>point(-p.x,-p.z,p.y);

export function getMap(id='citadel',options={}) {
  if (!Object.hasOwn(ARENAS,id)) id='citadel';
  const blocks=[], checkpoints=[], stations=[];
  const add=(kind,x,z,w,d,h,extra={})=>blocks.push({kind,x,z,w,d,h,base:0,...extra});
  const pair=(kind,x,z,w,d,h,extra)=>{
    for (const s of [1,-1]) add(kind,s*x,s*z,w,d,h,extra);
  };
  const mark=(x,z,y)=>checkpoints.push(point(x,z,y));
  // A buried chamber opens onto the central plaza. Its roof doubles as a
  // traversal lane, reached by a ladder or a shorter two-stage mantle.
  const port=id==='harbor', green=id==='gardens', valley=id==='valley', rural=id==='village';
  const skin=port?'warehouse':rural?'adobe':valley?'tomb':green?'garden':'crypt';
  const ledge={handhold:true};
  const beam=port||rural?'planks':'gallery';
  const pad=port?'cargo':rural?'hay':'bench';
  pair(skin,15.25,2.8,7.5,.6,2.7);
  pair(skin,15.25,8.2,7.5,.6,2.7);
  pair(skin,19.25,5.5,.5,6,2.7);
  pair(skin,11.25,3,.5,1,2.7);
  pair(skin,11.25,8,.5,1,2.7);
  pair(beam,15.25,5.5,8.5,6,3.15,{base:2.7,ladder:true,handhold:true});
  pair(pad,14,9.5,3,2,1.35);
  // Store indexes are stable across map changes, relocation and network play.
  for(const [type,x,z] of [
    ['gate',9.9,5.5], ['district',-9.9,-5.5], ['fountain',15,5.5],
    ['chest',6,17.5], ['blessing',0,-13], ['upgrade',-15,-5.5],
    ['revive',0,13], ['barricade',0,9.85], ['chest',-6,-17.5]
  ]) stations.push({type,x,y:0,z});
  for (const s of [1,-1]) {
    const station=s===1?0:1;
    add(stations[station].type,11.25*s,5.5*s,.5,4,2.7,{station,disabled:options.mode!=='zombies'});
  }
  add('barricade',0,8.5,3.8,.44,1.65,{station:7,disabled:true});
  // Switchbacks use normal step resolution. Thin upper decks leave the
  // entrance and the scoring circle accessible at ground level.
  function steps(x,z,dx,dz,width,count=9,rise=.3) {
    for(let i=0;i<count;i++)
      pair('step',x+dx*i,z+dz*i,dx?Math.abs(dx):width,dz?Math.abs(dz):width,(i+1)*rise);
  }
  if (id==='citadel') {
    for (const n of [1,-1]) pair('column',4.9*n,3.6,1.8,1.8,5.6);
    pair('gallery',0,3.6,8,1.8,5.6,{base:5.12,ladder:true});
    pair('column',-17,9.2,1.75,1.75,5.3);
    pair('wall',4.5,13.25,2.4,6.5,2.7,ledge);
    pair('bench',2.38,14.6,1.84,2.4,1.2);
    pair('gallery',8.15,10.6,4.9,2.2,2.7,{base:2.3});
    pair('wall',11.3,10.2,1.4,3,2.7,ledge);
    pair('bench',-5,11.4,4.6,1.5,1.2);
    pair('gallery',15.25,0,2.4,5,3.15,{base:2.7});
    pair('wall',15.25,-3.2,2.4,1.4,3.15,ledge);
    steps(9.35,-3.2,.55,0,1.8,9,.32);
    pair('bench',6,7.45,4,1.5,.82);
    pair('gallery',9.85,3.6,8.1,1.8,5.6,{base:5.12,ladder:true});
    pair('column',7.2,3.6,1.5,1.5,5.12);
    pair('bench',-15.5,16.9,5,1.55,1.2);
    mark(4.5,14,2.7); mark(11.3,10.5,2.7); mark(15,5,3.15); mark(8,3.6,5.6);
    mark(0,3.6,5.6); mark(-5,-11.5,2.7);
  } else if(port) {
    pair('obelisk',4.3,3.1,1.8,1.8,5.9);
    pair('cargo',-4.6,3.8,3.4,2.1,1.35);
    pair('cargo',3.4,10.5,4.6,2.5,2.7);
    pair('cargo',3.4,12.85,2.3,2.2,1.35);
    pair('planks',8.6,10.5,5.8,2.4,2.7,{base:2.36});
    pair('post',10.9,10.5,.7,.7,2.36);
    pair('planks',11.55,9.5,1.9,2,3.02,{base:2.7});
    pair('cargo',-15.5,17.3,3.8,2.5,1.35);
    pair('awning',-8.2,12.1,5.5,7,3.5,ledge);
    pair('cargo',-6.7,7.3,3.8,2.6,2.7);
    pair('cargo',-11.9,13.4,1.9,2.8,2.7);
    pair('cargo',-12.1,15.85,2.2,2.1,1.35);
    pair('deck',21.2,-1,3.4,13,2.7,{base:2.32,ladder:true});
    for(const z of [-6,-1,4]) pair('post',21.2,z,.9,.9,2.32);
    pair('cargo',16.4,-4,4.6,2.5,1.35);
    pair('cargo',17.75,-6.5,3.5,2.5,2.7);
    pair('cargo',8.5,-.15,2.5,3,1.35);
    mark(3.4,10.5,2.7); mark(9,10.5,2.7); mark(15,5.5,3.15); mark(21.2,-4,2.7);
    mark(16.4,-4,1.35); mark(8,-12,3.5); mark(-3.4,-10.5,2.7);
  } else if (green) {
    // An ascending garden route winds over the aqueduct and crosses the
    // lower road, with a vine ladder down into the opposite wing.
    steps(5.5,15.7,0,-.6,2.6,8);
    pair('garden',5.5,9.5,3.8,3.4,2.7,ledge);
    pair('bench',3,9.5,1.2,2.4,1.35);
    pair('gallery',9.3,9.5,3.8,1.85,3,{base:2.65});
    pair('garden',11.85,9.5,1.3,2,3.15,ledge);
    pair('garden',17.75,6.75,3,3.5,4.5,{base:3.15});
    pair('garden',18.25,3.75,2,2.5,5.85,{base:3.15,ladder:true});
    pair('aqueduct',18.25,-.75,1.9,6.5,5.85,{base:5.48});
    pair('garden',18.25,-5.5,3,3,5.85,{ladder:true});
    pair('aqueduct',11.35,-5.5,10.8,1.85,5.85,{base:5.45});
    pair('garden',4.5,-5.5,2.9,3,5.85,{ladder:true});
    pair('column',11.4,-5.5,1.4,1.4,5.45);
    pair('garden',-6,10,3.4,5,4.5,{ladder:true});
    pair('garden',-8.6,10,1.8,3,3,ledge);
    pair('bench',-10.45,10,1.9,3,1.35);
    pair('gallery',-2.1,10,4.4,1.9,4.5,{base:4.15});
    pair('column',-1.45,10,1,1,4.15);
    pair('bench',-16,14,3,1.5,.76);
    mark(5.5,9.5,2.7); mark(15,5.5,3.15); mark(18.25,3.75,5.85);
    mark(18.25,-5.5,5.85); mark(4.5,-5.5,5.85); mark(6,-10,4.5);
  } else if (id==='colosseum') {
    // Two banks of bleachers over vaulted tunnels ring an open arena floor.
    for(let i=0;i<7;i++) {
      const h=2.4+i*.32, z=9.4+i*.98;
      pair('seating',6.1,z,8,.98,h,{base:h-.38,ladder:i===0});
      pair('seating',-6.1,z,8,.98,h,{base:h-.38,ladder:i===0});
    }
    for (const x of [2.5,-2.5,9.7,-9.7]) {
      pair('buttress',x,9.36,.8,.9,2.02);
      pair('buttress',x,15.28,.8,.94,3.94);
    }
    pair('gallery',0,14.72,4.2,1.9,4.32,{base:3.94,ladder:true});
    pair('bench',4.4,7.85,4.6,2.1,1.2);
    pair('bench',-5.3,7.85,4.6,2.1,1.2);
    pair('gallery',12.55,11.9,4.9,2.5,3.36,{base:2.98});
    pair('column',14.3,11.9,1.45,1.45,2.98);
    pair('wall',-14.85,5.5,2,8,2.7,ledge);
    pair('bench',-14.85,.5,2,2,1.35);
    pair('column',7.3,.6,2,2,4.2);
    mark(0,14.72,4.32); mark(8,12.34,3.36); mark(14.3,11.9,3.36);
    mark(15,5.5,3.15); mark(14.85,-5.5,2.7); mark(0,-14.72,4.32);
  } else if (valley) {
    // A twin stepped pyramid straddles the tomb road. The gallery runs
    // through the stone, so a player underneath is safe from above.
    pair('tomb',-11.7,9.5,5.4,13,1.35);
    pair('tomb',-11.7,9.5,3.4,10.5,2.7,{base:1.35});
    pair('tomb',-5.3,9.5,3,13,1.35);
    pair('tomb',-5.3,9.5,2.3,10.5,2.7,{base:1.35});
    pair('tomb',-8.75,9.5,8.1,8.1,4.05,{base:2.7});
    pair('tomb',-8.75,9.5,5.15,5.15,5.4,{base:4.05});
    pair('capstone',-8.75,9.5,2.45,2.45,6.75,{base:5.4});
    pair('obelisk',5,3.8,1.8,1.8,6.65);
    pair('obelisk',17.2,10.6,1.55,1.55,5.1);
    pair('planks',5,10.5,5.3,4,2.7,{base:2.35,ladder:true});
    for(const x of [2.75,7.25]) for(const z of [8.95,12.05]) pair('post',x,z,.45,.45,2.35);
    pair('cargo',5,13.5,2,2,1.35);
    pair('planks',9.4,10.5,3.5,1.8,3,{base:2.65});
    pair('planks',11.85,9.5,1.4,2,3.15,{base:2.8});
    pair('bench',-19,10,1.8,5,1.25);
    mark(5,10.5,2.7); mark(15,5.5,3.15); mark(12,-3.55,1.35);
    mark(8.75,-9.5,6.75); mark(-5,-10.5,2.7); mark(-8.75,9.5,6.75);
  } else {
    pair('awning',-5,9.5,5.6,6,3.35,ledge);
    pair('hay',-5,5.5,2.7,2,1.35);
    pair('farm',-13,13,6,5,.63);
    pair('fence',-16.25,13,.5,7,.82);
    pair('mill',-18,4,4,4,6.2,{ladder:true});
    pair('planks',-18,8,2,4,6.2,{base:5.83});
    pair('tower',-18,11.25,2.5,2.5,6.2,{ladder:true});
    pair('adobe',6.35,11.5,5.5,5,3,ledge);
    pair('hay',6.35,15,3.4,2,1.35);
    pair('planks',10.8,10,3.4,3,3.15,{base:2.78});
    pair('fence',4,5.25,4.2,.55,.81);
    pair('hay',-9.9,2,2.7,2,1.35);
    pair('planks',0,10.6,4.4,1.7,3.15,{base:2.8});
    pair('planks',2.9,10.6,1.4,1.7,3.15,{base:2.8});
    pair('bench',18.5,14,1.6,4,1.2);
    mark(6.35,11.5,3); mark(15,5.5,3.15); mark(18,-4,6.2);
    mark(18,-11.25,6.2); mark(5,-9.5,3.35); mark(-6.35,-11.5,3);
  }
  const starts=[-21,-16,-10,-5,0,6,13,20].map(x=>point(x,21.5));
  const zone=point(0,0), base=point(0,19), pointA=point(15,14.5);
  return {id,name:ARENAS[id],size:48,blocks,spawns:[...starts,...starts.map(mirror)],
    zone,points:[pointA,zone,mirror(pointA)],bases:[base,mirror(base)],checkpoints,stations};
}
