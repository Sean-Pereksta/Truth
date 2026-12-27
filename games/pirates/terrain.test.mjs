import {test} from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from './voyage.js'
import {footing,floor,shore,height,N} from './terrain.js'

// The direct reference never touches the resident triangle cache. Keep
// samples on both sides of the surf, grid edges, diagonals and slopes.
function direct(p,x,z){
 const s=2.28*p.r/N,a=x/s,b=z/s,i=Math.floor(a),j=Math.floor(b)
 const u=a-i,v=b-j,at=(x,z)=>height(p,(i+x)*s,(j+z)*s)
 return (u+v<1?(1-u-v)*at(0,0):(u+v-1)*at(1,1))+
  Math.min(u,1-v)*at(1,0)+Math.min(v,1-u)*at(0,1)
}
function walk(p,x,z){
 if(shore(p,x,z)>.977)return null
 const y=direct(p,x,z)
 if(y<.18||Math.abs(y-direct(p,x+1,z))>1.04||Math.abs(y-direct(p,x,z+1))>1.04)return null
 return y
}
test('The fast foot and blade probes match the actual triangles and coast on every island',()=>{
 for(const p of newGame().ports){
  for(let j=0;j<372;j++){
   const a=j*2.39996323,d=p.r*[.05,.32,.664,.751,.799999,.8,.81,.91,.985,1.15][j%10]
   const x=d*Math.cos(a),z=d*Math.sin(a)
   const expected=walk(p,x,z)
   assert.equal(footing(p,x,z),expected)
   assert.equal(floor(p,x,z),direct(p,x,z))
   assert.equal(footing(p,x,z),expected)
  }
 }
})
test('Changing an island replaces previously sampled cells',()=>{
 const p={...newGame().ports[31],level:3}
 for(const change of [{},{level:5},{region:3},{id:6},{r:113}]){
  Object.assign(p,change)
  for(const [x,z] of [[0,0],[4,-22],[-30,75],[55,23],[1,-33]]){
   assert.equal(floor(p,x,z),direct(p,x,z))
   assert.equal(footing(p,x,z),walk(p,x,z))
  }
 }
})
