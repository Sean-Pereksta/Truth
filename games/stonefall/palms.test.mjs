import test from 'node:test';
import assert from 'node:assert/strict';
import {sculptHand} from './palms.js';

// Record each loft as it is emitted, before normal generation or UV seams
// are welded. A strip starts with two corners on the first free section.
function sample(side,closed,pose=0){
  const starts=[];
  const part={
    p:[],i:[],detail:false,
    swatch(){starts.push(this.p.length);},
    vertex(point){const index=this.p.length/3;this.p.push(...point);return index;},
    patch(){}
  };
  sculptHand(part,null,side,closed,pose);
  assert.ok(part.p.every(Number.isFinite));
  const [, ...digits]=starts;
  assert.equal(digits.length,5);
  return digits.map((base,id)=>{
    const count=id===4?10:closed?18:12;
    return (corner,row=0)=>{
      const j=base+6*(corner*count+row);
      return part.p.slice(j,j+3).map(x=>x*1000);
    };
  });
}
const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const center=(at,row)=>at(0,row).map((v,i)=>(v+at(4,row)[i])/2);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('both radii grow by seven percent without moving the finger or thumb centreline',()=>{
  for(const side of [-1,1])for(const closed of [false,true]){
    const digits=sample(side,closed);
    const radii=closed?[14.9,15.25,14.5,13.2]:[14.25,14.8,13.9,12.7];
    for(const [i,at] of digits.entries()){
      const width=i===4?(closed?28:20):radii[i]*(closed?.995:.93);
      const depth=i===4?(closed?24:19):(closed?17:15.2);
      close(distance(at(0),at(1)),2*.67*width*1.07);
      close(distance(at(0),at(5)),2*depth*1.07);
    }
    const check=(actual,expected)=>expected.forEach((v,i)=>close(actual[i],i===0?side*v:v));
    check(center(digits[0],0),closed?[43,43,-30]:[18,37.21,-43]);
    check(center(digits[0],closed?17:11),closed?[-32,45,30]:[-24,57,-132.32]);
    check(center(digits[4],9),closed?[-67,32,4]:[-70,65,-38]);
    for(const pose of closed?['shaft']:[1/3,2/3,1,'rung'])sample(side,closed,pose);
  }
});
