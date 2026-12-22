import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,flagship} from './voyage.js'
import {joinBattle,shoreFire,updateLandings} from './shore-war.js'
import {alarm} from './fort.js'

function field(){
 const g=newGame(),p=g.ports[2],f=joinBattle(g,p),ship=flagship(g)
 g.ships=[ship]
 Object.assign(ship,{x:p.x+6,z:p.z+p.r+36})
 g.t=35
 alarm(g,p,g.flag,0)
 return {g,p,f,ship}
}
test('Every coastal volley follows a continuous aimed pose, recoil and reload',()=>{
 const {g,p,f}=field(),dt=1/36
 const aimed=new Map(),fired=new Set(),loaded=new Set()
 let flashes=0,rounds=0
 g.emit=kind=>{if(kind==='shot')flashes++}
 for(let i=0;i<14*36;i++){
  g.t+=dt
  updateLandings(g,dt)
  for(const u of f.units){
   if(u.action==='aim'){aimed.set(u,(aimed.get(u)||0)+dt);continue}
   if(u.action==='fire'&&u.phase===0&&aimed.has(u)){
    assert.ok(aimed.get(u)>=.8-dt)
    assert.equal(u.move,0)
    assert.ok(u.reload>0&&u.recoil>0)
    fired.add(u);rounds++
   }
   if(u.action==='reload'&&fired.has(u))loaded.add(u)
   aimed.delete(u)
  }
  assert.equal(flashes,rounds,'Unprepared shot on step '+i)
 }
 assert.ok(fired.size>=6)
 assert.equal(fired.size,loaded.size)
})
test('No firing on the march, through a friendly or immediately after a stun',()=>{
 const {g,p,f,ship}=field(),u=f.units.find(a=>a.marksman)
 Object.assign(u,{x:6,y:3.45,z:66,marchPost:{x:6,z:66},a:Math.PI,move:1})
 f.units=[u];f.ordered=false
 let shots=0
 g.emit=k=>{if(k==='shot')shots++}
 function advance(n){
  for(let i=0;i<n;i++){g.t+=.05;shoreFire(g,p,f,.05)}
 }
 advance(40);assert.equal(shots,0)
 u.move=0;advance(13);assert.equal(u.action,'aim')
 u.stun=.1;advance(2);assert.equal(u.seaAim,undefined)
 u.stun=0;advance(12);assert.equal(shots,0)
 f.units.push({foe:true,hp:50,x:6,z:67.4})
 advance(40);assert.equal(shots,0)
 f.units.pop();ship.x=p.x-29;advance(9);assert.equal(shots,0)
 ship.x=p.x+6;advance(60);assert.equal(shots,1)
})
test('A fleeing target invalidates the sight before the volley',()=>{
 const {g,p,f,ship}=field(),u=f.units.find(a=>a.marksman)
 Object.assign(u,{x:6,y:3.45,z:66,marchPost:{x:6,z:66},a:Math.PI,move:0})
 f.units=[u]
 g.emit=kind=>assert.notEqual(kind,'shot')
 shoreFire(g,p,f,.03)
 assert.equal(u.action,'aim')
 ship.z+=200
 g.t+=1.3
 shoreFire(g,p,f,.03)
 assert.equal(u.seaAim,undefined)
 assert.equal(u.action,'musket')
})
