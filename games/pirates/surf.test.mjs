import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from './voyage.js'
import {floor} from './terrain.js'
import {tideline,beachDistance,surfField,surfHeight,samples} from './surf.js'
import {height,wetAt} from './swell.js'

test('Packed shore contours follow the actual beach across every island and stay continuous at the seam',()=>{
 let worst=0,sum=0,count=0
 for(const p of newGame().ports){
  const data=tideline(p)
  assert.equal(tideline(p),data)
  assert.ok(Math.abs(beachDistance(p,p.r,-1e-7)-beachDistance(p,p.r,1e-7))<1e-5)
  for(let j=0;j<2*samples;j++){
   const a=j*Math.PI/samples,dx=Math.cos(a),dz=Math.sin(a)
   const radius=p.r-beachDistance(p,dx*p.r,dz*p.r)
   const delta=Math.abs(floor(p,dx*radius,dz*radius))
   worst=Math.max(worst,delta)
   sum+=delta;count++
   if(j%2)continue
   const offset=2*j
   const nx=data[offset+2]/127.5-1,nz=data[offset+3]/127.5-1
   assert.ok(Math.abs(Math.hypot(nx,nz)-1)<.006)
   assert.ok(nx*dx+nz*dz>0)
  }
 }
 assert.ok(worst<.4,'largest vertical error '+worst)
 assert.ok(sum/count<.025,'mean vertical error '+sum/count)
})

test('The ship, swimming and shot samplers use the same wave near shore and unchanged swell at sea',()=>{
 const ports=newGame().ports,field=surfField(ports,10)
 for(const p of ports){
  for(const a of [-2,-1.3,0,.5,2.3])for(const t of [1.4,395,2846.3]){
   const u=Math.cos(a),v=Math.sin(a)
   const r=p.r-beachDistance(p,p.r*u,p.r*v)
   for(const d of [0,7,25,43,54]){
    const x=p.x+u*(r+d),z=p.z+v*(r+d),h=height(x,z,t,.7)
    const y=field.sample(x,z,t,.7)
    assert.ok(Math.abs(y-surfHeight(h,x,z,d,t,.7))<1e-7)
    assert.ok(Math.abs(y)<3.3)
   }
  }
 }
 const p=ports[0],x=p.x,z=p.z+p.r+6,t=3.2
 const g={weather:.57,waterHeight:(x,z,t)=>field.sample(x,z,t,.57)}
 const f=wetAt(g,{x,z,y:2},{x,z,y:-2},t,.04)
 assert.ok(f>0&&f<1)
 assert.ok(Math.abs(2-4*f-g.waterHeight(x,z,t+.04*f))<.009)
 assert.equal(field.sample(80000,-1000,7,1),height(80000,-1000,7,1))
})

test('A breaking crest advances toward the sand, then recedes through the next trough',()=>{
 // At each distance, locate the first high point of the same wave.
 const crest=d=>{
  let at=0,high=-Infinity,low=Infinity
  for(let i=0;i<390;i++){
   const y=surfHeight(0,0,d,d,i/100,.3)
   low=Math.min(low,y)
   if(y>high){high=y;at=i/100}
  }
  return {at,high,low}
 }
 const outer=crest(10),inner=crest(6)
 assert.ok(outer.at<inner.at)
 assert.ok(inner.high-inner.low>.48)
 assert.ok(outer.high>inner.high)
 for(const y of [-1,.23,1]){
  assert.equal(surfHeight(y,1,3,43,2,.8),y)
  assert.ok(Math.abs(surfHeight(y,1,3,42.9999,2,.8)-y)<1e-8)
 }
})

test('Loading a voyage or joining a second helm replaces the title islands in the water lookup',()=>{
 const sampleAt=(field,p)=>field.sample(p.x+p.r+6,p.z,18,.35)
 const a={id:2,x:20,z:20,r:66},b={id:6,x:-1420,z:-250,r:84}
 const ports=[a],field=surfField(ports,10)
 assert.equal(sampleAt(field,a),sampleAt(surfField([a],10),a))
 ports.splice(0,ports.length,b)
 assert.equal(sampleAt(field,b),sampleAt(surfField([b],10),b))
 assert.notEqual(sampleAt(field,b),height(b.x+b.r+6,b.z,18,.35))
 assert.equal(sampleAt(field,a),height(a.x+a.r+6,a.z,18,.35))
 ports.length=0
 assert.equal(sampleAt(field,b),height(b.x+b.r+6,b.z,18,.35))
})

test('The shore texture uploads only when the set or order of active contours changes',()=>{
 const a={id:2,x:20,z:50,r:60},b={id:6,x:450,z:50,r:90},c={id:5,x:910,z:50,r:90}
 const {bank,update}=surfField([a,b,c],3)
 assert.equal(update([a,b,c],0,0),2)
 const v=bank.version
 assert.equal(update([a,b,c],90,10),2)
 assert.equal(v,bank.version)
 assert.equal(update([b,a,c],380,60),3)
 assert.ok(bank.version>v)
 assert.deepEqual(bank.image.data.slice(0,samples*4),tideline(b))
 assert.deepEqual(bank.image.data.slice(4*samples,8*samples),tideline(a))
 assert.equal(update([],0,0),0)
})
