import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame} from './voyage.js'
import {fitBounds,project,worldBounds} from './flotillas.js'
import {chartLabels} from './chart-labels.js'

function labels(g,v,lands,selected){
 const drawn=[]
 const noop=()=>{}
 const c={save:noop,restore:noop,strokeText:noop,beginPath:noop,lineTo:noop,
  closePath:noop,stroke:noop,fill:noop,measureText:text=>({width:text.length*8}),
  fillText:(text,x,y)=>drawn.push({text,x,y})}
 chartLabels(c,g,v,lands,selected)
 return drawn
}

const port=(id,x,y,options={})=>({
 p:{id,r:75,name:'Port '+id,...options},x,y,r:20,top:25,bottom:19
})
const view={width:960,height:540,k:.55}

test('An island in the way moves a name below its port and the hit area follows',()=>{
 const a=port(1,280,200),b=port(2,280,140)
 const entries=labels({t:0},view,[a,b])
 assert.equal(entries.length,2)
 assert.ok(a.dy>a.bottom)
 assert.ok(a.radius>24)
 assert.deepEqual(entries[0],{text:a.p.name,x:a.x,y:a.y+a.dy})
 // The same object can be repainted at world zoom. No invisible hit areas.
 assert.deepEqual(labels({t:0},{...view,k:.08},[a,b]),[])
 assert.equal(a.radius,0)
 assert.equal(a.dy,0)
})

test('Limited space goes to selected ports, then alarms and owned ports without reordering picks',()=>{
 const g={t:3},a=port(1,200,100),b=port(2,250,100,{owned:true})
 const lands=[a,b],names=selected=>labels(g,view,lands,selected).map(e=>e.text)
 assert.deepEqual(names(),['Port 2'])
 a.p.alarm={until:5}
 assert.deepEqual(names(),['Port 1'])
 assert.deepEqual(names(b.p),['Port 2'])
 assert.equal(a.radius,0)
 assert.equal(lands[0],a)
})

test('The full chart names the eight regions without obscuring the islands',()=>{
 const g=newGame(),v={width:1440,height:870,min:.012}
 fitBounds(v,worldBounds(g))
 const lands=g.ports.map(p=>({...project(v,p),p,r:14,top:19,bottom:14}))
 const entries=labels(g,v,lands)
 assert.deepEqual(entries.map(e=>e.text),g.regions.map(r=>r.name))
 for(const e of entries)for(const a of lands){
  const r=e.text.length*4
  assert.ok(Math.abs(a.x-e.x)>r+a.r||e.y+10<a.y-a.top||e.y-10>a.y+a.bottom)
 }
})

test('The world view leaves room for the top controls, and distant regions stay off screen',()=>{
 const g=newGame(),v={width:1830,height:640,min:.012}
 fitBounds(v,worldBounds(g))
 assert.ok(g.ports.every(p=>project(v,p).y>80))
 v.z+=20000
 assert.deepEqual(labels(g,v,[]),[])
})
