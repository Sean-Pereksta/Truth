// Replay the four-house demonstration with normal orders and combat.
// node source/tests/giant-battle.mjs [--clash] [--trace]
// The short run checks the original march. --clash continues through the volleys.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {createHash} from 'node:crypto';
import {Game,UNIT_DEFS} from '../../core.js';
import {formationPreview,marchSpacing,placeFormation} from '../../formation-placement.js';

const g=new Game({seed:78639,scale:'continent',landscape:'open',mode:'team-conquest',
  houses:[0,9,1,4],house:0,enemies:3,humanTeams:[0,1,2,3],fogOfWar:false});
for(const u of g.units)g.byId.delete(u.id);
g.units=[];g.standards=[];
for(const team of g.teams){
  // Extra supply sites outside the arena support each 500-soldier army.
  team.count=0;
  const x=team.id<2?5+team.id*8:g.W-5-(team.id-2)*8;
  for(let i=0;i<4;i++)g.addBuilding(team.id,'keep',x,26+i*9);
}
for(const b of g.buildings)b.spawnTimer=-1e6;
g.recount();g.captureUnitPresentation=true;

const angle=-.705,dx=Math.cos(angle),dy=Math.sin(angle);
const spot=(forward,side)=>({x:121+forward*dx-side*dy,y:129+forward*dy+side*dx});
const ids=squad=>squad.troops.filter(u=>u.hp>0).map(u=>u.id);
const lines=[],bows=[],riders=[],guns=[];
function deploy(team,type,count,preset,files,forward,side){
  const center=spot(forward,side),face=angle+(team<2?0:Math.PI);
  const troops=Array.from({length:count},()=>g.addUnit(team,type,center.x,center.y));
  const squad={troops,preset,side,sign:team<2?1:-1};
  const options={...center,preset,width:(files-1)*marchSpacing(preset,troops),angle:face,lockFacing:true};
  const layout=formationPreview(g,troops,options,UNIT_DEFS);
  assert.ok(!layout.blocked,'Deployment must be clear for '+type);
  for(const [i,u] of troops.entries()){
    const p=layout.slots[i];
    u.x=p.x;u.y=p.y;u.facingX=Math.cos(face);u.facingY=Math.sin(face);
  }
  assert.ok(placeFormation(g,ids(squad),options,UNIT_DEFS).ok);
  return squad;
}
for(let team=0;team<4;team++){
  const edge=team<2?-1:1,wing=team%2?1:-1;
  const type=['winter_pikeman','bridge_warden','shield_bearer','thornwall_pikeman'][team];
  lines.push(deploy(team,type,168,team===2?'shield':'pike',14,edge*7.4,3.94*wing));
  lines.push(deploy(team,'infantry',168,'shield',14,edge*7.4,11.4*wing));
  bows.push(deploy(team,team===2?'gilded_crossbow':'archer',96,'loose',16,edge*13.24,7.64*wing));
  riders.push(deploy(team,team===3?'thorn_lancer':'cavalry',60,'wedge',10,edge*7.25,(wing===edge?20.3:18)*wing));
  guns.push(deploy(team,'siege',8,'loose',8,edge*17.2,7.74*wing));
}
g.hash.rebuild(g.units);g.vision.update(true);
assert.equal(g.units.length,2000);
for(const t of g.teams)assert.equal(g.units.filter(u=>u.team===t.id).length,500);
function advance(groups,forward){
  for(const s of groups){
    const goal=spot(s.sign*forward,s.side);
    assert.ok(g.advance(ids(s),s.preset,{lockFacing:true},goal).ok);
  }
}
function charge(groups){
  for(const s of groups)if(ids(s).length)assert.ok(g.attackNearest(ids(s)).ok);
}
function orders(t){
  if(t===39){advance(lines,3.35);advance(bows,-3.8);advance(guns,-5.1);}
  if(t===96)for(const s of riders){
    const goal=s.side*s.sign<0?spot(s.sign*6,s.side):spot(-s.sign*2,s.side*.9);
    assert.ok(g.advance(ids(s),'wedge',{lockFacing:true},goal).ok);
  }
  if(t===205||t===263)for(const s of riders){
    const outside=s.side*s.sign<0;
    if(outside!==(t===263))continue;
    const p=spot(s.sign*8,s.side*.56);
    // Hold A and right-click the route even if a defender is under the cursor.
    g.command(ids(s),p.x,p.y,'attackRoute','wedge');
    assert.ok(s.troops.some(u=>u.hp>0&&Number.isFinite(u.order.routeX)));
  }
  if(t===338)charge(bows);
  if(t===374)charge(lines.filter(s=>Math.abs(s.side)>9));
  if(t===419)charge(guns);
  if(t===463)charge(lines.filter(s=>Math.abs(s.side)<9));
}

const clash=process.argv.includes('--clash'),last=clash?809:163;
let samples=0,stops=0,lowering=0,artillerySamples=0;
const trace=process.argv.includes('--trace')?createHash('sha256'):null;
const costs=[];
for(let t=1;t<=last;t++){
  orders(t);
  const start=performance.now();
  g.update(1/30);
  costs.push(performance.now()-start);
  if(trace&&(t%10===0||t===last)){
    trace.update(JSON.stringify(g.units.map(u=>[u.id,u.x,u.y,u.hp,u.phase,u.vx,u.vy,u.target?.id,u.order.mode,u.facingX,u.facingY])));
  }
  if(t>=48&&t<=163)for(const u of lines[0].troops){
    const pace=Math.hypot(u.x-u.previousRenderX,u.y-u.previousRenderY)*30;
    samples++;
    if(pace<.009)stops++;
    if(u.spearState==='lowering'||u.spearState==='braced')lowering++;
  }
  if(t%30===0&&g.projectiles.some(p=>p.sourceType==='siege'))artillerySamples++;
}
const remaining=g.units.filter(u=>u.hp>0).length;
costs.sort((a,b)=>a-b);
const percentile=p=>+costs[Math.floor(costs.length*p)].toFixed(2);
console.log(JSON.stringify({seed:g.config.seed,ticks:last,samples,stops,lowering,remaining,artillerySamples,
  trace:trace?.digest('hex').slice(0,20),
  attacks:g.stats.battles,charges:g.stats.chargeImpacts,p50Ms:percentile(.5),p95Ms:percentile(.95)}));
assert.equal(samples,19488);
assert.equal(stops,0,'A moving slot must not trigger a synchronized stop');
assert.equal(lowering,0,'Pikemen must keep walking until the block halts');
if(clash){
  assert.ok(g.stats.battles>0&&g.stats.chargeImpacts>0&&remaining<2000,'Expected real combat and charges');
  assert.ok(artillerySamples>0,'Catapults should fire while both armies fight');
}
