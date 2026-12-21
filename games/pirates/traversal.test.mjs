import assert from 'node:assert/strict'
import test from 'node:test'
import {newGame,spawn,classes,point,dist} from './voyage.js'
import {mastLocations,hullHalf} from './ship.js'
import {landing,freePoint,jump,walkDeck,pathTo,clearLine,lookout,swingRoute,swingSample} from './traversal.js'

const g=newGame(),ships=classes.map((_,i)=>spawn(g,i,0,0))
test('Helm, hatch, lower decks and lookout are connected on every class',()=>{
 for(const s of ships){
  const start=freePoint(s,0,.17*s.beam,.235*s.length),hatch=landing(s,1),foot=landing(s,-1)
  assert.ok(pathTo(s,0,start,hatch),s.kind+' top')
  assert.ok(pathTo(s,0,start,lookout(s)),s.kind+' mast')
  for(let j=1;j<=s.rows;j++){
   assert.ok(clearLine(s,j,foot,foot),s.kind+' stair '+j)
   if(j<s.rows)assert.ok(pathTo(s,j,foot,hatch),s.kind+' level '+j)
   const free=freePoint(s,j,.12*s.beam,0)
   assert.ok(pathTo(s,j,foot,free),s.kind+' aisle '+j)
   assert.ok(pathTo(s,j,free,foot),s.kind+' return '+j)
  }
 }
})
test('Jumping or dashing cannot pass through a mast or the ship rail',()=>{
 for(const s of ships){
  const z=mastLocations(s)[0]*s.length
  let h={x:-1.15,z,y:s.deck}
  jump(h)
  for(let i=0;i<70;i++)walkDeck(s,h,.25,0,.017)
  assert.ok(h.x<0,s.kind+' mast')
  assert.equal(h.air,null)
  walkDeck(s,h,-100,0,0)
  assert.ok(Math.abs(h.x)<hullHalf(s,z))
 }
})
test('All boarding pairs take off and land clear of fittings and arc above both rails',()=>{
 for(const s of ships)for(const b of ships)for(const side of [-1,1]){
  const target={...b,...point(s,side*(.5*(s.beam+b.beam)+2.3),0)}
  const {from,to}=swingRoute(s,target,side)
  const start=q=>freePoint(q,0,.17*q.beam,.235*q.length)
  assert.ok(pathTo(s,0,start(s),from),s.kind+' approach against '+target.kind)
  assert.ok(pathTo(target,0,to,start(target)),target.kind+' dismount from '+s.kind)
  assert.ok(clearLine(s,0,from,from))
  assert.ok(clearLine(target,0,to,to))
  for(let i=1;i<40;i++){
   const p=swingSample(s,target,from,to,i/40)
   for(let deck of [s,target]){
    const dz=p.z-deck.z
    if(Math.abs(dz)<deck.length*.5&&Math.abs(Math.abs(p.x-deck.x)-hullHalf(deck,dz))<.3){
     assert.ok(p.y>deck.deck+.94,s.kind+' → '+b.kind+' hit rail')
    }
   }
  }
  const end=swingSample(s,target,from,to,1)
  assert.ok(dist(end,point(target,to.x,to.z))<.001)
  assert.ok(Math.abs(end.y-target.deck)<.001)
 }
})