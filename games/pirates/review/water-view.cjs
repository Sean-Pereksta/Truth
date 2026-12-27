'use strict'
// Compare the same live GPU frame with the selected water sectors and
// with the entire ocean. Include camera turns across the wrap, a steep
// overview, a phone, a storm, wakes and a first-person deck view.
const {browserTest}=require('./lab.cjs')
const assert=require('node:assert/strict')
browserTest(async({load})=>{
 const page=await load({width:960,height:540})
 for(const [width,height] of [[960,540],[390,740]]){
  await page.setViewportSize({width,height})
  const results=await page.evaluate(async()=>{
   const {g,c,w,ship,stepAboard,helm}=game,s=ship(),p=g.ports[0]
   const water=stage.getObjectByName('Open water')
   const gl=gpu.getContext(),render=gpu.render.bind(gpu),samples=[]
   const read=()=>{
    const a=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
    gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,a)
    return a
   }
   Object.assign(s,{x:p.x-27,z:p.z+p.r+87,a:0,sail:1,speed:11})
   Object.assign(g,{t:13,day:.4,weather:.24})
   const {stageBattle}=await mod('conflicts')
   stageBattle(g,18,{x:s.x,z:s.z+63})
   w.size(1)
   draw()
   gpu.render=(scene,camera)=>{
    const geometry=water.geometry,{spokes,stride,bands}=geometry.userData
    const {start,count}=geometry.drawRange
    const full=spokes*stride
    render(scene,camera)
    const a=read()
    geometry.setDrawRange(0,full)
    render(scene,camera)
    geometry.setDrawRange(start,count)
    const b=read()
    let changed=0,max=0,total=0
    for(let i=0;i<a.length;i+=4){
     const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
     changed+=delta>20;max=Math.max(max,delta);total+=delta
    }
    samples.push({quality:g.graphics.water,full:full/3,draw:count/3,inner:bands.findLast(v=>start>=v.first).radius,
     changed,max,mean:total/(a.length/4)})
   }
   for(const quality of [0,1,2,3]){
    g.graphics.water=quality
    w.size(1)
    for(const [pitch,zoom,yaw,weather] of [
     [.25,1.07,0,.25],[.32,1.44,-1.64,.53],[.38,2.25,-1.56,1],[1.32,3.4,.2,.76],[.14,1.3,4.71,.27]
    ]){
     Object.assign(c,{pitch,zoom,yaw})
     g.weather=weather
     draw()
    }
    stepAboard(s);c.first=true;c.pitch=.05;c.yaw=1.7
    draw()
    helm()
   }
   gpu.render=render
   if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
   return samples
  })
  console.log(width,height,'views',results.length,'changed pixels',results.map(r=>r.changed),
    'High triangles',results.filter(r=>r.quality===2).map(r=>r.draw))
  assert.equal(results.length,24)
  assert.ok(results.every(r=>r.mean<.02&&r.changed<24),JSON.stringify(results.filter(r=>r.mean>=.02||r.changed>=24)))
  assert.ok(results.some(r=>r.inner>20)&&results.some(r=>r.inner===0))
  assert.ok(results.some(r=>r.draw===r.full))
 }
}).catch(e=>{console.error(e);process.exitCode=1})
