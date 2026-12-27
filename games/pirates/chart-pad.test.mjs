import test from 'node:test'
import assert from 'node:assert/strict'
import {chartPad} from './chart-pad.js'

function setup(){
 const v={x:100,z:200,k:.5,width:960,height:540},state={}
 let focused,row=0
 const clicks=[],points=[],boxes=[]
 const node=(map,action)=>({
  dataset:{map,do:action},offsetWidth:100,classList:{add(){},remove(){}},
  focus(){focused=this},click(){clicks.push(map||action)},
  querySelectorAll(){return this.children||[]}
 })
 const root=node(),canvas=node(),reticle=node(),hint=node(),box=node(),list=node()
 const header=node(),detail=node(),wheel=node()
 header.children=['Ship','Chart','Council'].map(s=>node(null,'show:'+s))
 root.children=['all','follow','lootNearby'].map(m=>node(m))
 const card=(...keys)=>{state.expanded=true;detail.children=keys.map(k=>node(k))}
 const pad=chartPad({
  v,root,canvas,reticle,hint,box,list,detail,wheel,header,state:()=>state,
  dirty(){},drawer(){},clearPoint(){},focusRow:by=>row+=by,pickRow:()=>{clicks.push(row);card('huntGold','lootNearby')},
  showBox(){box.hidden=false},selectBox:(a,b)=>boxes.push([a,b]),point:send=>points.push([v.x,v.z,send]),
  button(m){clicks.push(m);if(m==='multi')state.multi=!state.multi
   if(m==='clear')Object.assign(state,{port:null,target:null,plan:null,expanded:false})}
 })
 const press=(id,axes=[],held=false)=>pad.input(id==null?[]:[id],i=>axes[i]||0,.1,held)
 pad.activate()
 return {pad,press,v,state,root,canvas,reticle,hint,box,list,card,detail,points,clicks,boxes,focus:()=>focused}
}

test('A tap selects, X sends, and both sticks move the reticle in world space',()=>{
 const {press,points,reticle}=setup()
 press(null,[1,0,0,-1])
 press(0,[],true)
 assert.equal(points.length,0)
 press(null)
 press(2)
 assert.deepEqual(points,[[196,174,false],[196,174,true]])
 assert.equal(reticle.hidden,false)
})

test('Hold A to select a region across frames, B cancels without a stray selection',()=>{
 const {press,points,boxes,box}=setup()
 press(0,[],true)
 press(null,[1,-1],true)
 assert.equal(box.hidden,false)
 press(1,[],true)
 press(null)
 assert.equal(box.hidden,true)
 assert.deepEqual(boxes,[])
 press(0,[],true)
 press(null,[-1,1],true)
 press(null,[-1,1],true)
 press(null)
 assert.deepEqual(boxes,[[{x:576,y:174},{x:480,y:270}]])
 assert.deepEqual(points,[])
})

test('Y moves to other menus, sticks leave the chart still, B and View return control',()=>{
 const {press,focus,canvas,v,reticle,clicks}=setup()
 press(3)
 assert.equal(focus().dataset.do,'show:Chart')
 assert.equal(reticle.hidden,true)
 press(null,[1])
 assert.equal(focus().dataset.do,'show:Council')
 press(2)
 assert.deepEqual(clicks,[])
 press(0)
 assert.deepEqual(clicks,['show:Council'])
 assert.equal(v.x,100)
 press(3)
 press(1)
 assert.equal(focus(),canvas)
 assert.equal(press(1),false)
 assert.equal(press(8),false)
 assert.equal(press(9),false)
})

test('Roster, individual hunt, multi-select and nearby loot are accessible without a pointer',()=>{
 const {press,list,focus,clicks}=setup()
 press(14)
 press(13)
 press(0)
 press(15)
 assert.equal(focus().dataset.map,'huntGold')
 press(2)
 press(1)
 press(14)
 press(14)
 press(0)
 assert.equal(focus(),list)
 press(13)
 press(0)
 press(1)
 press(13)
 press(13)
 press(13)
 assert.equal(focus().dataset.map,'lootNearby')
 press(0)
 assert.deepEqual(clicks,[1,'huntGold','clear','multi',1,2,'lootNearby'])
})

test('X uses the chosen travel speed across live refreshes, never a replacement action',()=>{
 const {press,pad,state,card,focus,clicks}=setup()
 state.plan={}
 card('undo','confirm:normal','confirm:fast')
 press(2)
 assert.equal(focus().dataset.map,'confirm:normal')
 press(15)
 card('undo','confirm:normal','confirm:fast')
 pad.refresh()
 assert.equal(focus().dataset.map,'confirm:fast')
 card('undo','confirm:normal','confirm:fast')
 press(2)
 assert.deepEqual(clicks,['confirm:fast'])
 state.plan=null
 card('huntGold')
 press(15)
 card('order:Recall')
 press(2)
 assert.deepEqual(clicks,['confirm:fast'])
})

test('a replacement order keeps the requested speed and consumes the trigger until confirmed',()=>{
 const {press,state,card,focus,clicks}=setup()
 Object.assign(state,{target:{},plan:{fast:true,risk:true}})
 card('undo','confirm:normal','confirm:fast')
 press(null)
 assert.equal(focus().dataset.map,'confirm:fast')
 press(7)
 assert.equal(focus().dataset.map,'undo')
 assert.deepEqual(clicks,[])
 press(14);press(0)
 assert.deepEqual(clicks,['confirm:fast'])
})

test('Island send prioritizes Defend over Travel and switching input cancels a drag',()=>{
 const {press,state,card,focus,pad,box,reticle,hint,points}=setup()
 state.port={owned:true}
 card('clear','travel:normal','order:Defend')
 press(2)
 assert.equal(focus().dataset.map,'order:Defend')
 press(1)
 assert.equal(state.port,null)
 press(0,[1],true)
 assert.equal(box.hidden,false)
 pad.pointer()
 press(null)
 assert.equal(reticle.hidden,true)
 assert.equal(box.hidden,true)
 assert.equal(hint.hidden,true)
 assert.equal(points.length,1)
})
