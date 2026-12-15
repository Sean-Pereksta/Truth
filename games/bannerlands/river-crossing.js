import {isPassableTile} from './lands.js';

// No terrain changes: a canoe transports only its builder. Bridge and ford
// squares keep their normal traffic lanes and never start a crossing.
export const isOpenWater=tile=>tile?.terrain==='water'&&!isPassableTile(tile);
export const isSailing=u=>u.canoe?.phase==='sailing';
export const CANOE_SECONDS=10;
const PADDLE_SPEED=2.4, MAX_WIDTH=12;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const interior=(g,x,y)=>x>=1&&y>=1&&x<g.W-1&&y<g.H-1;
const fail=message=>({ok:false,count:0,message});

export function riverSpeed(g,u){
  if(u.type!=='river_ranger')return 1;
  // The outside water ring is a map boundary, not a river.
  const x=Math.floor(u.x),y=Math.floor(u.y);
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    if(interior(g,i,j)&&g.tiles[j*g.W+i].terrain==='water')return 1.25;
  }
  return 1;
}

function clearBank(g,nav,p){
  return nav.isClearPoint(p.x,p.y,.16)&&
    !g.buildings.some(b=>b.hp>0&&distance(b,p)<g.buildingRadius(b)+.16);
}
// Trace a single uninterrupted strip of water to real land on both sides.
// A passable bridge, a fort or a mountain is never a launch/landing point.
function strip(g,nav,x,y,dx,dy){
  if(!isOpenWater(g.tileAt(x,y)))return null;
  const banks=[];
  for(const sign of [-1,1]){
    let i=x,j=y;
    for(let n=0;n<MAX_WIDTH;n++){
      i+=sign*dx;j+=sign*dy;
      if(!interior(g,i,j))return null;
      const tile=g.tileAt(i,j);
      if(isOpenWater(tile))continue;
      if(tile?.terrain==='water'||!isPassableTile(tile))return null;
      const bank={x:i,y:j};
      if(!clearBank(g,nav,bank))return null;
      banks.push(bank);break;
    }
  }
  if(banks.length!==2||distance(...banks)>MAX_WIDTH+1)return null;
  return banks;
}

function crossingLanes(g,nav,x,y,amount){
  let best=null;
  // The shorter axis spans a winding river; never follow the water lengthwise.
  // Allow a small shift along connected water to clear a blocked bank.
  for(const [dx,dy] of [[1,0],[0,1]]){
    for(const offset of [0,-1,1,-2,2]){
      const i=x+dy*offset,j=y+dx*offset;
      if(Math.abs(offset)===2&&!isOpenWater(g.tileAt((x+i)/2,(y+j)/2)))continue;
      const pair=strip(g,nav,i,j,dx,dy);
      if(!pair)continue;
      const score=distance(...pair)+3*Math.abs(offset);
      if(!best||score<best.score)best={dx,dy,x:i,y:j,pair,score};
    }
  }
  if(!best)return [];
  const lanes=[best.pair];
  // Spread a company along the bank without hopping past a bridge or
  // assigning a neighbouring river at a bend. Large groups launch in waves.
  const open=[true,true];
  for(let step=1;step<=6&&lanes.length<amount;step++)for(let side=0;side<2;side++){
    if(!open[side]||lanes.length>=amount)continue;
    const shift=side?step:-step;
    const pair=strip(g,nav,best.x+shift*best.dy,best.y+shift*best.dx,best.dx,best.dy);
    if(!pair||pair.some((p,i)=>nav.regions[nav.index(p)]!==nav.regions[nav.index(best.pair[i])])){
      open[side]=false;continue;
    }
    lanes.push(pair);
  }
  return lanes;
}

// Grow two fronts from the banks once per order, including when a selection
// spans both sides. Prefer dry ground so a road over a bridge cannot lead
// Rangers across the river just to launch them back to their original side.
function launchSides(g,nav,pair,rangers){
  const sides=new Int8Array(g.tiles.length),queue=new Int32Array(g.tiles.length);
  for(const bridges of [false,true]){
    const needed=new Set(rangers.map(u=>nav.index(u)).filter(i=>!sides[i]));
    if(!needed.size)break;
    const seen=bridges?new Int8Array(g.tiles.length):sides;
    let head=0,tail=0;
    for(const [side,p] of pair.entries()){
      const i=nav.index(p);
      seen[i]=side+1;queue[tail++]=i;
    }
    while(needed.size&&head<tail){
      const i=queue[head++];
      if(needed.delete(i))sides[i]=seen[i];
      for(let j=i*8;j<i*8+8;j++){
        const k=nav.neighbors[j];
        if(k<0||seen[k]||!bridges&&g.tiles[k].terrain==='water')continue;
        seen[k]=seen[i];queue[tail++]=k;
      }
    }
  }
  return sides;
}

export function orderRiverCrossing(g,ids,x,y,team=g.playerTeam??0){
  if(!Number.isFinite(x)||!Number.isFinite(y)||!isOpenWater(g.tileAt(x,y)))return null;
  const rangers=[...new Set(ids||[])].map(id=>g.byId.get(id))
    .filter(u=>u?.team===team&&u.hp>0&&u.type==='river_ranger');
  if(!rangers.length)return null;
  if(!g.teams[team]?.alive||g.winner!=null||!interior(g,x,y))return fail('Choose open river water between two banks.');
  const nav=g.navigation.forTeam(team);
  const lanes=crossingLanes(g,nav,Math.floor(x)+.5,Math.floor(y)+.5,rangers.length);
  if(!lanes.length)return fail('No clear crossing here. Choose a narrower stretch with two open banks.');
  const sides=launchSides(g,nav,lanes[0],rangers),next=[0,0];
  let count=0;
  for(const u of rangers){
    if(isSailing(u))continue;
    const side=(sides[nav.index(u)]||0)-1;
    if(side<0)continue;
    const pair=lanes[next[side]++%lanes.length],from=pair[side],to=pair[1-side];
    g.interruptAction(u);
    u.canoe={phase:'approach',progress:0,from,to,terrain:g.navigation.version,sites:g.buildings.length};
    u.order={...from,mode:'move',formation:'spread',canoe:true};
    u.target=u.aggroAnchor=null;u.seek=0;u.sweepWait=0;
    count++;
  }
  return count?{ok:true,count,message:count+' River Ranger'+(count===1?'':'s')+' heading to the bank. Canoes take 10 seconds to build.'}:
    fail('Rangers must be ashore with a route to the bank.');
}

function land(g,u,c){
  const nav=g.navigation.forTeam(u.team);
  // A new fort can block a landing during construction or in transit.
  if(!c.returning&&!clearBank(g,nav,c.to)){
    c.returning=true;c.progress=0;
    [c.to,c.from]=[c.from,c.to];
    return;
  }
  const shore=nav.isClearPoint(c.to.x,c.to.y,u.radius)?c.to:nav.nearestPassable(c.to)||c.from;
  u.x=shore.x;u.y=shore.y;u.vx=u.vy=0;u.seek=0;
  if(u.order?.canoe||!u.order||['idle','hold'].includes(u.order.mode)){
    u.order={...shore,mode:u.order?.mode==='hold'?'hold':'idle',formation:'spread'};
  }
  delete u.canoe;
}

// Return true only while the canoe owns motion. Regular steering, terrain
// collision and knockback continue to work on foot during the approach.
export function updateRiverCrossing(g,u,dt){
  const c=u.canoe;
  if(!c)return false;
  if(u.hp<=0){delete u.canoe;return false;}
  const {from,to}=c,len=distance(from,to),dx=(to.x-from.x)/len,dy=(to.y-from.y)/len;
  if(isSailing(u)){
    // New ground orders issued afloat are followed after landing.
    u.target=u.aggroAnchor=u.boltRecoil=null;
    u.knockT=u.knockVX=u.knockVY=0;
    u.facingX=dx;u.facingY=dy;
    u.vx=dx*PADDLE_SPEED;u.vy=dy*PADDLE_SPEED;
    c.progress=Math.min(1,c.progress+dt*PADDLE_SPEED/len);
    u.x=from.x+dx*len*c.progress;u.y=from.y+dy*len*c.progress;
    if(c.progress>=1)land(g,u,c);
    return true;
  }
  const order=u.order;
  if(!order?.canoe||order.mode!=='move'){
    if(order)delete order.canoe;
    delete u.canoe;return false;
  }
  const nav=g.navigation.forTeam(u.team);
  if(c.terrain!==g.navigation.version||c.sites!==g.buildings.length){
    if(!clearBank(g,nav,from)||!clearBank(g,nav,to)||nav.regions[nav.index(u)]!==nav.regions[nav.index(from)]){
      delete u.canoe;g.idle([u.id]);return false;
    }
    c.terrain=g.navigation.version;c.sites=g.buildings.length;
  }
  if(u.knockT>0||u.boltRecoil||u.dragonPanicUntil>g.time||u.shockUntil>g.time||distance(u,from)>.42)return false;
  if(c.phase==='approach'){
    if(!nav.clearSegment(u,from,u.radius))return false;
    let busy=false;
    g.hash.visit(from.x,from.y,.45,v=>{
      if(v!==u&&v.hp>0&&v.canoe?.phase==='building'&&distance(v.canoe.from,from)<.45)busy=true;
    });
    if(busy)return false;
    c.phase='building';
  }
  u.x=from.x;u.y=from.y;u.vx=u.vy=0;
  u.target=u.aggroAnchor=null;u.facingX=dx;u.facingY=dy;
  c.progress=Math.min(1,c.progress+dt/CANOE_SECONDS);
  if(c.progress>=1-1e-9){c.phase='sailing';c.progress=0;}
  return true;
}
