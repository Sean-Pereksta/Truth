import test from 'node:test'
import assert from 'node:assert/strict'
import {flagship,newGame,spawn} from './voyage.js'
import {command,issue,wireTactics} from './command.js'
import {aimOrder} from './tactics.js'

function patrol(){
 const g=newGame(),f=flagship(g)
 g.ships=[f]
 Object.assign(f,{x:1000,z:-1000})
 const a=spawn(g,5,9000,-5000),b=spawn(g,9,7000,-3000)
 const foe=spawn(g,12,-3000,3000,3)
 return {g,f,a,b,foe}
}

// Simulate an SVG displayed at half size with a nonzero screen offset.
function chart(t,g,placing=false){
 const original=globalThis.DOMPoint
 globalThis.DOMPoint=class{
  constructor(x,y){this.x=x;this.y=y}
  matrixTransform(m){return m(this)}
 }
 t.after(()=>{if(original)globalThis.DOMPoint=original;else delete globalThis.DOMPoint})
 const values={cx:280,cy:177}
 const node={setAttribute:(key,v)=>values[key]=v,getAttribute:key=>values[key]}
 const svg={
  getScreenCTM:()=>({inverse:()=>p=>({x:(p.x-20)*2,y:(p.y-80)*2})}),
  setPointerCapture(){},
  querySelector:key=>key==='#sweep'||placing?node:null
 }
 const redraw=()=>wireTactics(g,{querySelector:()=>svg},redraw,()=>{})
 redraw()
 const event=(u,v,button=0)=>({clientX:20+u/2,clientY:80+v/2,pointerId:1,button})
 return {
  node,
  click(u,v,button){const e=event(u,v,button);svg.onpointerdown(e);svg.onpointerup(e)},
  drag(x,y,u,v){svg.onpointerdown(event(x,y));svg.onpointermove(event(u,v));svg.onpointerup(event(u,v))},
  wheel(u,v,deltaY){svg.onwheel({...event(u,v),deltaY,preventDefault(){}})}
 }
}

test('Widest fleet view selects two distant escorts and directs them to the marked enemy',t=>{
 const {g,a,b,foe}=patrol()
 for(let i=0;i<10;i++)issue(g,'zoom',0)
 assert.equal(g.chartScale,.015)
 const panel=command(g,'Fleet')
 assert.match(panel,/cmd:fitFleet:0/)
 for(const ship of [a,b,foe])assert.ok(panel.includes('<title>'+ship.name))
 const map=chart(t,g)
 map.drag(350,100,420,160)
 assert.deepEqual(g.fleetIds,[a.id,b.id])
 map.click(220,237,2)
 for(const s of [a,b]){
  assert.equal(s.task,'Attack')
  assert.equal(s.orderTarget,foe.id)
 }
 for(let i=0;i<10;i++)issue(g,'zoom',1)
 assert.equal(g.chartScale,1)
 assert.deepEqual(g.fleetIds,[a.id,b.id])
})

test('Fit fleet centers on owned vessels and preserves controller and pointer order coordinates',t=>{
 const {g,f,a,b}=patrol()
 issue(g,'only',a.id)
 issue(g,'fitFleet')
 const k=g.chartScale
 assert.ok(k>0&&k*8000<560&&k*4000<354)
 const map=chart(t,g,true)
 issue(g,'zone',2)
 aimOrder(g,map.node,1000*k,500*k)
 issue(g,'place')
 assert.deepEqual(a.area,{x:6000,z:-2500,radius:250})
 assert.equal(b.task,undefined)
 issue(g,'zone',2)
 map.wheel(280,177,120)
 assert.equal(g.chartScale,k)
 issue(g,'place')
 assert.deepEqual(a.area,{x:5000,z:-3000,radius:500})
 issue(g,'scale',1)
 issue(g,'zone',2)
 issue(g,'place')
 assert.deepEqual(a.area,{x:f.x,z:f.z,radius:500})
})

test('Wheel zoom at a point keeps the same destination under the cursor',t=>{
 const {g,a}=patrol()
 issue(g,'only',a.id)
 issue(g,'scale',1)
 const map=chart(t,g)
 map.wheel(384,125,120)
 assert.ok(g.chartScale<.52)
 map.click(384,125)
 assert.equal(a.task,undefined)
 map.click(384,125,2)
 assert.equal(a.task,'Move')
 assert.deepEqual(a.station,{x:1200,z:-1100})
})
