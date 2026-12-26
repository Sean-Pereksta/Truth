import test from 'node:test'
import assert from 'node:assert/strict'
import {Color,DoubleSide,Vector3} from '../stonefall/three.module.js'
import {spawn} from './voyage.js'
import {ensignColor,makeShip,updateShip} from './ship.js'

const rgb=(attr,i)=>new Color().fromBufferAttribute(attr,i).getHex()
function canvasStub(){
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})})
 return {getContext:()=>ctx}
}

test('Fleet colours follow a repaint or change of command without repainting the escorts',()=>{
 const fleet={ships:[],serial:0}
 const flag=spawn(fleet,10,0,0),escort=spawn(fleet,5,40,0),enemy=spawn(fleet,5,140,0,3)
 const hull=escort.color
 flag.color=0x192442
 assert.equal(ensignColor(escort,flag),flag.color)
 assert.equal(ensignColor(enemy,flag),enemy.color)
 assert.equal(ensignColor(flag,escort),hull)
 assert.equal(escort.color,hull)
 assert.equal(flag.color,0x192442)
})

test('Every detail level flies the fleet ensign, including a captured Dread Flagship',()=>{
 const previous=globalThis.document
 globalThis.document={createElement:canvasStub}
 try{
  const fleet={ships:[],serial:0},flag=spawn(fleet,10,0,0)
  flag.color=0x192442
  for(const kind of [0,5,10,19])for(const detail of [0,1,2]){
   const s=spawn(fleet,kind,40,0,3),paint=s.color
   s.faction=0
   const model=makeShip(s,detail,ensignColor(s,flag))
   const d=model.userData
   assert.equal(s.color,paint)
   if(!detail){
    // The distant flag is the last quad in a single draw call.
    assert.equal(model.children.length,1)
    const {color,position}=model.children[0].geometry.attributes
    for(let i=color.count-6;i<color.count;i++)assert.equal(rgb(color,i),flag.color)
    assert.ok(position.getX(position.count-5)>s.beam*.2)
    continue
   }
   assert.ok(d.sternFlag.position.z>=s.length*.5)
   assert.ok(d.sternFlag.position.y>s.deck+2&&d.sternFlag.position.y<d.flag.position.y)
   for(const m of [d.flag,d.sternFlag]){
    assert.equal(m.material.side,DoubleSide)
    const {color,position}=m.geometry.attributes
    for(let i=0;i<color.count;i++)assert.equal(rgb(color,i),flag.color)
    for(const wind of [0,Math.PI/2,-Math.PI/2]){
     updateShip(model,s,5+wind,wind)
     const tip=new Vector3().fromBufferAttribute(position,position.count-2).applyQuaternion(m.quaternion)
     assert.ok(Math.abs(tip.x)>s.beam*.06&&tip.z>s.beam*.05,'visible from astern and abeam')
    }
   }
   const sails=d.sails.map(v=>v.mesh.geometry.attributes.color)
   assert.ok(sails.some(attr=>Array.from({length:attr.count},(_,i)=>rgb(attr,i)).includes(flag.color)))
  }
 }finally{
  if(previous===undefined)delete globalThis.document
  else globalThis.document=previous
 }
})
