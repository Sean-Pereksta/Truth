import assert from 'node:assert/strict';
import {Game,HOUSES,UNIT_DEFS} from '../../core.js';

// Reference path executes the original general-purpose neighborhood scan.
function reference(game,u,radius,spacing,pairsOnly,order,anchored,pulling){
  this.pushX=this.pushY=0;
  this.visit(u.x,u.y,Math.max(spacing,radius+this.bodyRadiusNear(u.x,u.y)+.10),o=>{
    if((pairsOnly?o.id<=u.id:o===u)||o.hp<=0||o.onWall||u.onWall)return;
    let dx=u.x-o.x,dy=u.y-o.y,dd=dx*dx+dy*dy;
    const body=radius+UNIT_DEFS[o.type].radius,clearance=Math.max(spacing,body+.10);
    // This reference field is open grass, with no held slots, ships,
    // or formation memberships. Retain the original contact equations.
    const friendly=game.allied(u.team,o.team);
    const min=friendly?clearance:pairsOnly?body*.92:body+.055;
    if(dd>=min*min)return;
    if(pairsOnly)return game.relaxContact(u,o,dx,dy,dd,min);
    if(dd<.000001){
      const angle=Math.min(u.id,o.id)*2.399963+Math.max(u.id,o.id),side=u.id<o.id?1:-1;
      dx=Math.cos(angle)*side*.001;dy=Math.sin(angle)*side*.001;dd=.000001;
    }
    const distance=Math.sqrt(dd);
    const force=(min-distance)/min*(friendly?4.5:2.6)*(u.charging&&!friendly?.12:pulling?.4:anchored?.3:1);
    this.pushX+=dx/distance*force;this.pushY+=dy/distance*force;
  });
}
function battle(){
  const game=new Game({landscape:'open',scale:'standard',enemies:1,house:HOUSES.findIndex(h=>h.sigil==='dragon'),seed:44277});
  game.units=[];game.buildings=[];game.byId.clear();
  for(const t of game.tiles){t.terrain='grass';t.feature=null;t.owner=0;}
  for(const team of game.teams){team.count=0;team.cap=2000;team.alive=true;}
  game.navigation.invalidate();
  game.captureUnitPresentation=true;
  for(let team=0;team<2;team++){
    const sign=team?-1:1;
    for(let i=0;i<144;i++){
      const type=!team&&!i?'dragon':i%5===0?'archer':i%6===0?'cavalry':'infantry';
      const u=game.addUnit(team,type,50-sign*(.3+Math.floor(i/12)*.41),20+i%12*.37);
      game.idle([u.id]);
      u.order={mode:'attack',x:50+sign*8,y:u.y,groupX:50+sign*8,groupY:23,formation:'line'};
      u.seek=i%6*.03;
    }
  }
  return game;
}
const original=battle(),optimized=battle();
original.hash.visitBodies=reference;
for(let step=0;step<60;step++){
  for(const g of [original,optimized]){
    g.time+=1/30;g.navigation.beginUpdate();g.hash.rebuild(g.units);
    g.updateUnits(1/30);g.updateProjectiles(1/30);g.updateHouseEffects(1/30);
  }
  for(let i=0;i<original.units.length;i++){
    const before=original.units[i],after=optimized.units[i];
    for(const key of ['x','y','vx','vy','hp','cooldown'])assert.equal(after[key],before[key]);
    assert.equal(after.target?.id,before.target?.id);
  }
}
console.log('PASS Dense contact preserves positions, targets, health and combat timing on every tick.');
