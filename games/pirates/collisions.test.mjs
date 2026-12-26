import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,local,point,wrap,classes} from './voyage.js'
import {collideShips,towGrapple,driftShip} from './collisions.js'

function pair(i,j,x,z,angle,side=1){
 const g={t:0,serial:0,ships:[],side,winched:1.65}
 const a=spawn(g,i,0,0),b=spawn(g,j,x,z,3)
 g.flag=a.id;b.a=angle
 return {g,a,b}
}
// Project each model's extremities onto the other ship's axes. Include the
// bowsprit tip, lamps and gun muzzles, plus turrets on the balcony hulls.
function model(s){
 const front=.677*s.length+.1,rear=.5*s.length+.85
 const gun=[8,12,16,17,18,19,21,22,32,33,34,36,40,41,44,45,46].includes(s.kind)?2.1:.8
 return {w:s.beam*.5+gun,h:(front+rear)*.5,centre:point(s,0,(rear-front)*.5)}
}
function clear(a,b){
 const A=model(a),B=model(b),c=Math.abs(Math.cos(a.a-b.a)),n=Math.abs(Math.sin(a.a-b.a))
 const p=local({...A.centre,a:a.a},B.centre),q=local({...B.centre,a:b.a},A.centre)
 return Math.abs(p.x)>=A.w+B.w*c+B.h*n||Math.abs(p.z)>=A.h+B.h*c+B.w*n||
  Math.abs(q.x)>=B.w+A.w*c+A.h*n||Math.abs(q.z)>=B.h+A.h*c+A.w*n
}

test('Every ship class can grapple every other class from either rail without deck penetration',()=>{
 const starts=[[0,-68,0],[0,68,Math.PI],[60,0,Math.PI/2],[20,55,-2.2],[20,-55,2.57]]
 for(let i=0;i<classes.length;i++)for(let j=0;j<classes.length;j++)for(const side of [-1,1]){
  const [x,z,angle]=starts[(i+j)%starts.length]
  const {g,a,b}=pair(i,j,x*side,z,angle*side,side)
  g.link=b.id
  const tag=i+' vs '+j+' side '+side
  for(let step=0;step<(i>=32||j>=32?360:180)&&g.t<g.winched;step++){
   const before=a.a-b.a
   g.t+=.04;towGrapple(g,a,b,.04)
   assert.ok(clear(a,b),tag)
   assert.ok(Math.abs(wrap(a.a-b.a-before))<=(a.role==='galley'?.07:.05),tag)
  }
  assert.ok(g.t>=g.winched,tag)
  const p=local(a,b),gap=p.x*side-(a.beam+b.beam)*.5
  assert.ok(Math.abs(p.z)<.33&&Math.abs(wrap(a.a-b.a))<.0061,tag)
  const decorated=[8,12,16,17,18,19,21,22,32,33,34,36,40,41,44,45,46].some(k=>i===k||j===k)
  assert.ok(gap>=1.5&&gap<=(decorated?5.2:2.5),tag)
 }
})

test('A tug on a moving flagship conserves the pair centre, slows gradually and settles without jitter',()=>{
 const {g,a,b}=pair(18,8,50,-22,0)
 g.link=b.id;a.speed=b.speed=8
 const ma=a.length*a.beam*(2+a.rows),mb=b.length*b.beam*(2+b.rows)
 const centre=()=>a.x*ma+b.x*mb
 const initial=centre()
 towGrapple(g,a,b,.05)
 assert.ok(a.speed>7&&b.speed>7)
 for(let i=0;i<180;i++){g.t+=.05;towGrapple(g,a,b,.05)}
 assert.ok(Math.abs(centre()-initial)<1e-6)
 assert.ok(Math.abs(a.x)<Math.abs(b.x-50))
 const rest=[a.x,a.z,b.x,b.z]
 for(let i=0;i<50;i++){g.t+=.05;towGrapple(g,a,b,.05)}
 assert.ok(rest.every((v,i)=>Math.abs(v-[a.x,a.z,b.x,b.z][i])<1e-6))
 assert.equal(a.hp,a.max);assert.equal(b.hp,b.max)
})

test('A fast broadside ram breaks a small keel, with one-sided damage and spray',()=>{
 const {g,a,b}=pair(18,0,0,-64,Math.PI/2),fx=[]
 a.speed=14;g.emit=name=>fx.push(name)
 assert.ok(collideShips(g,b,a,.16))
 assert.equal(b.hp,0);assert.equal(b.split,true);assert.equal(b.splitSide,-1)
 assert.ok(a.hp<a.max&&a.hp>a.max*.9&&a.speed>12)
 assert.deepEqual(fx,['wood','water'])
 assert.ok(clear(a,b))
})

test('Glancing contact, equal hulls and ordinary boarding cannot trigger a keel break',()=>{
 const {g,a,b}=pair(0,0,0,-30.5,Math.PI)
 a.speed=10;b.speed=5
 assert.ok(collideShips(g,a,b,.05))
 assert.ok(a.hp>0&&a.hp<a.max&&!a.split&&b.hp>0&&!b.split)
 assert.ok(a.holes.length&&b.holes.length)
 const hp=a.hp
 for(let i=0;i<10;i++){
  a.z-=.1;a.speed=8;b.speed=4;g.t+=.05
  collideShips(g,a,b,.05)
  assert.equal(a.hp,hp)
 }
 const p=pair(19,0,15,0,0)
 p.a.speed=16;p.b.speed=6
 collideShips(p.g,p.a,p.b,.03)
 assert.equal(p.a.hp,p.a.max);assert.equal(p.b.hp,p.b.max)
})

test('A fast coarse frame keeps the entry side and transmits lateral momentum',()=>{
 const {g,a,b}=pair(0,0,0,28,Math.PI/2)
 a.speed=25
 assert.ok(collideShips(g,a,b,2))
 assert.ok(b.z<a.z&&clear(a,b))
 const z=b.z,slip=Math.abs(b.slip)
 driftShip(b,.1)
 assert.ok(b.z<z&&Math.abs(b.slip)<slip)
})

test('A third ship cannot push an anchored vessel through the pier or overlap a grappled pair',()=>{
 const {g,a,b}=pair(8,18,15,0,0)
 g.dock=3
 collideShips(g,a,b,0)
 assert.equal(a.x,0);assert.equal(a.z,0);assert.ok(clear(a,b))
 g.dock=null;g.link=b.id
 const c=spawn(g,4,b.x+14,0,3)
 for(let i=0;i<4;i++){
  collideShips(g,b,c,0);towGrapple(g,a,b,0)
 }
 assert.ok(clear(a,b)&&clear(b,c))
})
