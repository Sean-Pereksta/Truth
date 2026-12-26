import {buildCaldera} from './caldera.js';
import {buildForsaken} from './forsaken.js';
import {buildGreenwood} from './greenwood.js';
// Geometry and objectives are deterministic on all peers. Heights are measured
// from the lowest walkable level. Slabs have a bottom (base) as well as a top.
export const ARENAS={
  citadel:'Sunspire Citadel', harbor:'Tyrian Harbor', gardens:'Hanging Gardens',
  colosseum:'The Great Colosseum', valley:'Valley of the Kings', village:'The Forgotten Village',
  forge:'Ashen Forge', oracle:'Oracle of the Moon', bazaar:'Saffron Bazaar', frost:'Frostwatch Pass',
  greenwood:'Greenwood Bastion'
};
// Rain is a local climate. Older saves and room hosts may send the same
// storm to every arena, so resolve it again at the simulation/view boundary.
export const canRain=id=>id==='harbor'||id==='gardens';
export function arenaWeather(id,choice){
  if(choice==='rain'||choice==='storm')return canRain(id)?'rain':'clear';
  return choice==='fog'||choice==='sand'?choice:'clear';
}
const point=(x,z,y=0)=>({x,y,z});
const mirror=p=>point(-p.x,-p.z,p.y);
export const RUNG_SPACING=.32, FIRST_RUNG=.18;
export const RUNG_OUT=.16, RUNG_HEIGHT=.083, RUNG_DEPTH=.102;
const faces={north:[0,-1,'south'],south:[0,1,'north'],east:[1,0,'west'],west:[-1,0,'east']};
const eastWest={east:0,west:0}, northSouth={north:0,south:0};

export function getMap(id='citadel',options={}) {
  if(id==='caldera'&&(!options.mode||options.mode==='lava'))return buildCaldera();
  if(id==='forsaken' && (!options.mode||options.mode==='zombies'))return buildForsaken();
  if (!Object.hasOwn(ARENAS,id)) id='citadel';
  if (id==='greenwood') return buildGreenwood(ARENAS[id],options);
  const blocks=[], checkpoints=[], stations=[], ladders=[];
  const add=(kind,x,z,w,d,h,extra={})=>blocks.push({kind,x,z,w,d,h,base:0,...extra});
  // Ladder offsets run along +x on north/south faces and +z on east/west.
  // Rotate the entire route, including its approach, with the second block.
  // The renderer and movement code consume these same wall coordinates.
  const pair=(kind,x,z,w,d,h,{ladder,ladderBase=0,...extra}={})=>{
    for (const s of [1,-1]) {
      add(kind,s*x,s*z,w,d,h,extra);
      if(!ladder) continue;
      const block=blocks.at(-1);
      block.ladder=true;
      block.ladders=Object.entries(ladder).map(([face,offset])=>{
        const [u,v,opposite]=faces[face];
        return {x:s*(x+(u?u*w/2:offset)),z:s*(z+(v?v*d/2:offset)),
          nx:s*u,nz:s*v,side:s===1?face:opposite,base:ladderBase,h};
      });
      ladders.push(...block.ladders);
    }
  };
  const mark=(x,z,y)=>checkpoints.push(point(x,z,y));
  // A buried chamber opens onto the central plaza. Its roof doubles as a
  // traversal lane, reached by a ladder or a shorter two-stage mantle.
  const port=id==='harbor', green=id==='gardens', valley=id==='valley', rural=id==='village';
  const market=id==='bazaar';
  const skin=port?'warehouse':rural||market?'adobe':valley?'tomb':green?'garden':'crypt';
  const ledge={handhold:true};
  const beam=port||rural||market?'planks':'gallery';
  const pad=port||market?'cargo':rural?'hay':'bench';
  pair(skin,15.25,2.8,7.5,.6,2.7);
  pair(skin,15.25,8.2,7.5,.6,2.7);
  pair(skin,19.25,5.5,.5,6,2.7);
  pair(skin,11.25,3,.5,1,2.7);
  pair(skin,11.25,8,.5,1,2.7);
  // Clear the bridges joining the back wall. In Gardens the aqueduct
  // covers that end of the roof, so approach from the plaza instead.
  const roofAccess=green?{north:0}:{east:id==='oracle'?2:2.2};
  pair(beam,15.25,5.5,8.5,6,3.15,{base:2.7,ladder:roofAccess,handhold:true});
  pair(pad,id==='oracle'?18.5:14,9.5,3,2,1.35);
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
  // The base screen is solid at eye height. Its middle is a shortcut for
  // a slide or crouch. Climb the shoulders using the step at the back.
  const frame=market||port||rural?'warehouse':valley?'tomb':'wall';
  for(const x of [6.7,11.3]) pair(frame,x,21,1.8,1.8,2.7);
  pair(beam,9,21,2.8,1.8,2.7,{base:1.35,slide:true});
  pair(pad,11.3,22.9,1.8,2,1.35);
  // Break the sight line from relic to relic. Approaches on both sides.
  pair(frame,-1.2,19,5,1.6,2.7,ledge);
  pair(pad,-4.7,19,2,1.6,1.35);
  const span=(kind,x,z,w,d,h,ladder)=>pair(kind,x,z,w,d,h,{base:h-.4,ladder});
  if (id==='citadel') {
    for (const n of [1,-1]) pair('column',4.9*n,3.6,1.8,1.8,5.6);
    pair('gallery',0,3.6,8,1.8,5.6,{base:5.12,ladder:{north:-3,south:3}});
    pair('column',-17,9.2,1.75,1.75,5.3);
    pair('wall',4.5,13.25,2.4,6.5,2.7,ledge);
    pair('bench',2.38,14.6,1.84,2.4,1.2);
    pair('gallery',8.15,10.6,4.9,2.2,2.7,{base:2.3});
    pair('wall',11.3,10.2,1.4,3,2.7,ledge);
    pair('bench',-5,11.4,4.6,1.5,1.2);
    pair('gallery',15.25,0,2.4,5,3.15,{base:2.7});
    pair('wall',15.25,-3.2,2.4,1.4,3.15,ledge);
    steps(9.375,-3.2,.55,0,1.8,9,.32);
    pair('bench',6,7.45,4,1.5,.82);
    pair('gallery',9.85,3.6,8.1,1.8,5.6,{base:5.12,ladder:{north:-.8,south:-1.6}});
    pair('column',7.2,3.6,1.5,1.5,5.12);
    pair('bench',-15.5,16.9,5,1.55,1.2);
    mark(4.5,14,2.7); mark(11.3,10.5,2.7); mark(15,5,3.15);
    // The curtain wall has a lower road between its pillars.
    pair('wall',26,6,3,6,4.5,{ladder:{east:0,south:0}});
    span('gallery',22,5.5,5,2.4,3.15);
    span('gallery',26,-2,2.6,10,4.5);
    pair('column',26,-2,1.65,1.65,4.1);
    pair('wall',26,-9,3,4,4.5,{ladder:{east:0}});
    pair('bench',26,-12,2.8,2,1.35);
    pair('wall',21.5,-9,6,2.5,3.15,ledge);
    pair('bench',20,-6.75,3,2,1.35);
    pair('column',21.5,18.5,1.9,1.9,5.5);
    pair('column',-20,20,1.9,1.9,5.5);
    span('gallery',-14,20,10,1.9,5.5,{north:2.5,south:3});
    pair('column',-10,20,1.6,1.6,5.1);
    pair('bench',-15,22,4,1.35,1.2);
    mark(26,6,4.5); mark(26,-9,4.5); mark(8,3.6,5.6);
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
    pair('deck',21.2,-1,3.4,13,2.7,{base:2.32,ladder:eastWest});
    for(const z of [-6,-1,4]) pair('post',21.2,z,.9,.9,2.32);
    pair('cargo',16.4,-4,4.6,2.5,1.35);
    pair('cargo',17.75,-6.5,3.5,2.5,2.7);
    pair('cargo',8.5,-.15,2.5,3,1.35);
    // Boarding planks connect the two vessels. Stacked crates make a
    // second route up from the quay, with room beneath both hulls.
    span('deck',28,-3,3.4,15,4.05,eastWest);
    for(const z of [-9,-3,3]) pair('post',28,z,.9,.9,3.65);
    span('planks',24.6,1,3.4,2.25,2.7);
    span('planks',24.6,-5,3.4,2.25,4.05);
    pair('cargo',28,-11.75,3.4,2.5,2.7);
    pair('cargo',25.2,-11.75,2.2,2.5,1.35);
    pair('cargo',23,10.5,3.8,2.5,2.7);
    pair('cargo',23,12.75,2,2,1.35);
    pair('awning',-15.5,22,4.5,5.6,3.35,ledge);
    pair('cargo',18,21,4.8,2,1.35);
    pair('tower',-22,19,3,3,4.05,{ladder:eastWest});
    mark(3.4,10.5,2.7); mark(9,10.5,2.7); mark(15,5.5,3.15);
    mark(28,1,4.05); mark(28,-5,4.05); mark(21.2,-4,2.7);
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
    pair('garden',18.25,3.75,2,2.5,5.85,{base:3.15,ladder:{west:0},ladderBase:3.15});
    pair('aqueduct',18.25,-.75,1.9,6.5,5.85,{base:5.48});
    pair('garden',18.25,-5.5,3,3,5.85,{ladder:{north:0}});
    pair('aqueduct',11.35,-5.5,10.8,1.85,5.85,{base:5.45});
    pair('garden',4.5,-5.5,2.9,3,5.85,{ladder:{south:0,west:0}});
    pair('column',11.4,-5.5,1.4,1.4,5.45);
    pair('garden',-6,10,3.4,5,4.5,{ladder:{south:0,east:-1.8}});
    pair('garden',-8.6,10,1.8,3,3,ledge);
    pair('bench',-10.45,10,1.9,3,1.35);
    pair('gallery',-2.1,10,4.4,1.9,4.5,{base:4.15});
    pair('column',-1.45,10,1,1,4.15);
    pair('bench',-16,14,3,1.5,.76);
    mark(5.5,9.5,2.7); mark(15,5.5,3.15); mark(18.25,3.75,5.85);
    // The aqueduct branches above the cistern and rejoins it downstream.
    span('aqueduct',22.5,3.75,6.5,2,5.85);
    pair('garden',27,3.75,2.5,3,5.85,{ladder:{east:0}});
    span('aqueduct',27,-1,2,6.5,5.85);
    pair('garden',27,-5.5,2.5,2.5,5.85,{ladder:{north:0}});
    span('aqueduct',22.75,-5.5,6,2,5.85);
    pair('garden',27,6.5,2.5,2.5,4.5);
    pair('garden',27,9,2.5,2.5,3,ledge);
    pair('garden',27,11.5,2.5,2.5,1.5);
    pair('bench',21,-11,2,5,1.35);
    pair('garden',-13,20,6,2,2.7,ledge);
    pair('bench',-13,22,3,2,1.35);
    pair('garden',20,20,5,2.5,1.35);
    mark(27,3.75,5.85); mark(27,-5.5,5.85);
    mark(18.25,-5.5,5.85); mark(4.5,-5.5,5.85); mark(6,-10,4.5);
  } else if (id==='colosseum') {
    // Two banks of bleachers over vaulted tunnels ring an open arena floor.
    for(let i=0;i<7;i++) {
      const h=2.4+i*.32, z=9.4+i*.98;
      pair('seating',6.1,z,8,.98,h,{base:h-.38,ladder:i===0 && {north:2}});
      pair('seating',-6.1,z,8,.98,h,{base:h-.38,ladder:i===0 && {north:-2.45}});
    }
    for (const x of [2.5,-2.5,9.7,-9.7]) {
      pair('buttress',x,9.36,.8,.9,2.02);
      pair('buttress',x,15.28,.8,.94,3.94);
    }
    pair('gallery',0,14.72,4.2,1.9,4.32,{base:3.94,ladder:{north:1.25,south:0}});
    pair('bench',4.4,7.85,4.6,2.1,1.2);
    pair('bench',-5.3,7.85,4.6,2.1,1.2);
    pair('gallery',12.55,11.9,4.9,2.5,3.36,{base:2.98});
    pair('column',14.3,11.9,1.45,1.45,2.98);
    pair('wall',-14.85,5.5,2,8,2.7,ledge);
    pair('bench',-14.85,.5,2,2,1.35);
    pair('column',7.3,.6,2,2,4.2);
    mark(0,14.72,4.32); mark(8,12.34,3.36); mark(14.3,11.9,3.36);
    // Two staircases climb to the imperial boxes above the side entrances.
    for(const s of [1,-1]) {
      steps(26,14.1*s,0,-.6*s,3);
      pair('buttress',26,8*s,3,2,2.7);
      pair('column',22.5,8*s,1.9,1.9,5.45);
    }
    span('gallery',26,0,3,14,2.7,eastWest);
    pair('buttress',26,0,1.8,1.8,2.3);
    span('gallery',22,5.5,5,2.25,3);
    span('gallery',-15,20,10,3,4.32,northSouth);
    for(const x of [-19,-15,-11]) pair('column',x,20,1.9,1.9,3.92);
    pair('bench',18,20,4,2,1.2);
    mark(15,5.5,3.15); mark(26,5.5,2.7); mark(26,-5.5,2.7);
    mark(14.85,-5.5,2.7); mark(0,-14.72,4.32);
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
    pair('planks',5,10.5,5.3,4,2.7,{base:2.35,ladder:{north:0,west:0}});
    for(const x of [2.75,7.25]) for(const z of [8.95,12.05]) pair('post',x,z,.45,.45,2.35);
    pair('cargo',5,13.5,2,2,1.35);
    pair('planks',9.4,10.5,3.5,1.8,3,{base:2.65});
    pair('planks',11.85,9.5,1.4,2,3.15,{base:2.8});
    pair('bench',-19,10,1.8,5,1.25);
    // A smaller burial complex straddles the outer road.
    pair('tomb',26,5.5,5,5,3.15,{ladder:{east:0}});
    span('gallery',21.5,5.5,4,2.4,3.15);
    pair('tomb',26,9,5,2,1.35);
    pair('tomb',26,-5.5,5,5,3.15,{ladder:eastWest});
    pair('tomb',26,-9,5,2,1.35);
    span('gallery',26,0,3.5,6,3.15);
    pair('capstone',26,1.4,2.5,2.1,4.5,{base:3.15});
    pair('obelisk',21,12,1.8,1.8,6);
    pair('tomb',-12,21,7,3,1.35);
    pair('tomb',-12,21,4,2.5,2.7,{base:1.35});
    pair('obelisk',16,20,1.8,1.8,6.5);
    pair('bench',19,20,4,1.6,1.3);
    mark(5,10.5,2.7); mark(15,5.5,3.15); mark(26,1.4,4.5); mark(26,-5.5,3.15);
    mark(12,-3.55,1.35);
    mark(8.75,-9.5,6.75); mark(-5,-10.5,2.7); mark(-8.75,9.5,6.75);
  } else if (rural) {
    pair('awning',-5,9.5,5.6,6,3.35,ledge);
    pair('hay',-5,5.5,2.7,2,1.35);
    pair('farm',-13,13,6,5,.63);
    pair('fence',-16.25,13,.5,7,.82);
    pair('mill',-18,4,4,4,6.2,{ladder:{east:0}});
    pair('planks',-18,8,2,4,6.2,{base:5.83});
    pair('tower',-18,11.25,2.5,2.5,6.2,{ladder:{west:0,south:0}});
    pair('adobe',6.35,11.5,5.5,5,3,ledge);
    pair('hay',6.35,15,3.4,2,1.35);
    pair('planks',10.8,10,3.4,3,3.15,{base:2.78});
    pair('fence',4,5.25,4.2,.55,.81);
    pair('hay',-9.9,2,2.7,2,1.35);
    pair('planks',0,10.6,4.4,1.7,3.15,{base:2.8});
    pair('planks',2.9,10.6,1.4,1.7,3.15,{base:2.8});
    pair('bench',17,14,1.6,4,1.2);
    // Two lofts carry a timber crossing above the irrigation lane.
    pair('farm',25,12,6,5,.63);
    pair('fence',28.25,12,.5,6,.82);
    pair('adobe',26,5,5,5,3.15,{ladder:{east:0,west:-1.55}});
    span('planks',21.5,5.5,4,2.2,3.15);
    pair('hay',26,8.5,3,2,1.35);
    span('planks',26,0,2,5,3.15);
    pair('tower',26,-4,3,3,4.65,{ladder:{north:0,east:0}});
    span('planks',22.25,-4,4.5,2,4.95);
    pair('fence',-11,20,6,.55,.81);
    pair('hay',-15.5,20,3,2,1.35);
    pair('adobe',17.5,21,5,4,2.7,ledge);
    pair('hay',21,21,2,3,1.35);
    mark(6.35,11.5,3); mark(15,5.5,3.15); mark(26,5,3.15);
    mark(26,-4,4.65); mark(18,-4,6.2);
    mark(18,-11.25,6.2); mark(5,-9.5,3.35); mark(-6.35,-11.5,3);
  } else if (id==='forge') {
    // A transverse gantry crosses directly above the objective. Ascend
    // from the foundry floor or take the roof route around the furnaces.
    add('gallery',0,0,28,2.6,5.4,{base:5});
    for(const x of [6,12.5]) pair('column',x,0,1.8,1.8,5);
    pair('wall',15.5,0,3,4,5.4,{ladder:{north:0,east:0}});
    pair('buttress',15.5,3.5,3,2,4.5,{base:3.15});
    pair('wall',5.5,6.25,2.8,4.5,3.9,{ladder:eastWest});
    pair('bench',5.5,9.5,2.8,2,1.35);
    pair('bench',-6,5,5,1.8,1.25);
    pair('wall',-10,11,3,7,5.4,{ladder:northSouth});
    span('planks',-6.25,11,4.5,2.5,5.4);
    pair('post',-4.5,11,.7,.7,5);
    pair('buttress',-8,14,1,2,1.35);
    pair('wall',9,12,3,3,2.7,ledge);
    steps(9,17.325,0,-.45,2.4);
    span('gallery',12,12,3,2.5,2.7);
    pair('buttress',14.5,12,2,3,3);
    span('planks',22,5.5,5,2.2,3.15);
    pair('wall',26,6,3,5,4.5,{ladder:{south:0,east:0}});
    span('planks',26,-1.5,2.4,10,4.5);
    for(const z of [2,-4]) pair('post',26,z,.8,.8,4.1);
    pair('wall',26,-8,3,3,5.4,{ladder:eastWest});
    span('gallery',26,-11,2.4,3,5.4);
    span('gallery',18,-11,13,2.4,5.4);
    pair('column',20,-11,1.7,1.7,5);
    pair('post',26,-11,.9,.9,5);
    pair('wall',-16,20,5,2.5,3.5,{ladder:northSouth});
    pair('bench',18,21,5,1.7,1.2);
    mark(9,12,2.7); mark(15,5.5,3.15); mark(26,6,4.5); mark(26,-8,5.4);
    mark(10,-11,5.4); mark(15.5,0,5.4); mark(0,0,5.4); mark(-15.5,0,5.4);
  } else if (id==='oracle') {
    // A pair of stepped crescent terraces surround the sanctuary. Both
    // rise clockwise from the open court, above the ground-level aisles.
    for(const x of [-4.5,4.5]) pair('column',x,5,1.8,1.8,5.45);
    span('gallery',0,5,11.2,2.4,5.85,{north:-2.5,south:2});
    pair('obelisk',8,0,1.8,1.8,7.4);
    pair('bench',5.5,7.25,4,1.6,1.25);
    steps(3.5,15.93,0,-.58,2.4);
    pair('buttress',3.5,10,3,2,2.7);
    for(let i=0;i<8;i++) {
      const h=3+i*.3;
      pair('seating',5.4+.8*i,10,.8,2,h,{base:h-.4});
    }
    pair('column',10.4,10,1,1,4.4);
    span('gallery',13,10,3.2,2,5.4);
    pair('column',13,10,1.6,1.6,5);
    pair('buttress',15.7,9.75,2.2,2.5,5.4,{ladder:{south:0}});
    pair('buttress',15.7,7.4,2.2,2.2,4.5,{base:3.15});
    span('gallery',21.5,5.5,4,2.2,3.15);
    pair('column',25,5.5,3,3,3.15);
    pair('buttress',25,2.5,3,3,4.5,{ladder:eastWest});
    span('gallery',25,-3.5,3,9,4.5);
    pair('column',25,-6.5,1.8,1.8,4.1);
    span('gallery',18,-6.5,11,2.5,4.5);
    pair('column',17,-6.5,1.8,1.8,4.1);
    // A full landing on either side of the capstone, clear of both spans.
    pair('buttress',11,-6.5,3,4.25,4.5,{ladder:northSouth});
    pair('capstone',11,-6.5,2.2,2.2,5.85,{base:4.5});
    span('gallery',7.55,-5.5,3.9,2,5.85);
    pair('obelisk',-15,16,1.8,1.8,7.4);
    pair('bench',-10,20,4.5,1.8,1.2);
    pair('bench',19,20,5,2,1.35);
    pair('bench',25,12,5,2,1.35);
    mark(3.5,10,2.7); mark(13,10,5.4); mark(15.5,5,3.15); mark(25,2.5,4.5);
    mark(25,-6.5,4.5); mark(11,-6.5,5.85); mark(0,-5,5.85); mark(-15.5,-5.5,3.15);
  } else if (market) {
    // Narrow lanes between the market stalls open into a clear central
    // square. Ascend the dye warehouse to cross the street on the roofs.
    pair('awning',5,5.5,3.8,5.5,3.35,ledge);
    pair('cargo',7.9,4,2,2.4,1.35);
    pair('cargo',5,9.5,3.8,2.5,2.7);
    pair('cargo',5,11.75,2,2,1.35);
    pair('awning',-5.5,8,4,6,3.35,ledge);
    pair('hay',-5.5,4,2.7,2,1.35);
    span('planks',0,7,6.2,2,3.35);
    pair('post',2.7,7,.65,.65,2.95);
    pair('adobe',-12,11,5,6,4.7,{ladder:{north:0,east:1}});
    span('planks',-8.5,9.5,2,2,3.35);
    pair('cargo',-12,15,3,2,2.7);
    pair('cargo',-9.5,15,2,2,1.35);
    pair('cargo',15,-4,5,2.6,2.7);
    pair('cargo',15,-1.7,2,2,1.35);
    pair('awning',10,13,3,6,3.35,ledge);
    span('planks',9.75,9,2.5,2,3.15);
    span('planks',8.45,7,3.1,2,3.15);
    pair('tower',24,6,3,3,4.5,{ladder:{south:0,east:0}});
    span('planks',21,5.5,3,2.2,3.15);
    span('planks',24,2.25,2.2,4.5,4.5);
    pair('awning',24,-3.5,4.5,7,3.35,ledge);
    pair('cargo',24,-8,3.5,2,2.7);
    pair('cargo',24,-10,2,2,1.35);
    pair('adobe',-18,11,4,5,3.35,{ladder:northSouth});
    span('planks',-20.875,11,1.75,2,3.35);
    pair('cargo',27,12,3,4,1.35);
    pair('awning',-14,21,4.5,5.5,3.35,ledge);
    pair('hay',-17.5,21,2.5,2,1.35);
    pair('cargo',18,21,5,2.2,2.7);
    pair('cargo',21.5,21,2,2,1.35);
    mark(10,13,3.35); mark(15,5.5,3.15); mark(24,6,4.5); mark(24,-3.5,3.35);
    mark(24,-8,2.7); mark(18,-11,3.35); mark(12,-11,4.7); mark(5.5,-8,3.35);
    mark(-5,5.5,3.35);
  } else if (id==='frost') {
    // Interlocking walls form a zigzag pass. Both teams can reach the
    // lookout from the stairs on the slope or the ladder across the gap.
    pair('wall',5,3,2,6,3.15,{ladder:{west:0,south:0}});
    pair('bench',6.9,3,1.8,3,1.35);
    pair('wall',-6,6,7,2,3.15,{ladder:{north:2,south:0}});
    pair('bench',-7,4,4,2,1.35);
    span('planks',8.5,1.5,5,2.2,3.15);
    pair('tower',12,1.5,2,2,4.5,{ladder:{north:0,east:0}});
    pair('wall',6,11,3,3,2.7,ledge);
    steps(6,15.75,0,-.5,2.5,7,.34);
    span('gallery',10,11,5,2.4,3);
    pair('buttress',13,11.5,1,2,3.15);
    span('planks',22,5.5,5,2.2,3.15);
    pair('tower',26,5.5,3,3,4.5,{ladder:{south:0,east:0}});
    span('planks',26,-1.5,2.4,11,4.5);
    pair('post',26,-1,1,1,4.1);
    pair('tower',26,-8.5,3,3,6,{ladder:{north:0,east:0}});
    span('planks',20.25,-8.5,8.5,2.4,6);
    pair('post',19,-8.5,1,1,5.6);
    pair('tower',14.5,-8.5,3,3,6,{ladder:{south:0,west:0}});
    pair('wall',14.5,-12,3,4,4.5,{ladder:{north:0,east:0}});
    pair('wall',11.5,-12,3,4,3,ledge);
    pair('bench',9,-12,2,3,1.5);
    pair('wall',-14,21,7,2,3.15,{ladder:{north:0,west:0}});
    pair('bench',-14,23,4,2,1.35);
    pair('bench',18,21,5,2.2,1.35);
    pair('wall',25,12,5,2,2.7,ledge);
    pair('bench',25,14,3,2,1.35);
    mark(6,11,2.7); mark(15,5.5,3.15); mark(26,5.5,4.5); mark(26,-8.5,6);
    mark(14.5,-8.5,6); mark(11.5,-12,3); mark(6,-6,3.15); mark(-5,-3,3.15);
  }
  const starts=[point(-27,18),...[-19,-11,-3,3,11,19].map(x=>point(x,28)),point(27,18)];
  const zone=point(0,0), base=point(0,24), pointA=point(19.5,15.5);
  return {id,name:ARENAS[id],size:64,blocks,ladders,spawns:[...starts,...starts.map(mirror)],
    zone,points:[pointA,zone,mirror(pointA)],bases:[base,mirror(base)],checkpoints,stations};
}
