'use strict'
// Repaint each pose with a CPU-deformed copy of the cloth, including its
// ordinary shadow pass. Compare the entire canvas at the same game time.
const assert=require('node:assert/strict')
const {browserTest}=require('./lab.cjs')
browserTest(async({load})=>{
 const page=await load({width:1152,height:648})
 const comparisons=await page.evaluate(()=>{
  const {g,c,ship}=game,s=ship()
  g.ships=[s]
  Object.assign(s,{x:2000,z:3000,a:0})
  Object.assign(g,{t:7,day:.415,weather:.25})
  const gl=gpu.getContext(),read=()=>{
   const image=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4)
   gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,image)
   return image
  }
  const render=gpu.render.bind(gpu),direct=gpu.renderBufferDirect.bind(gpu)
  const result=[]
  for(const [sail,rig,yaw] of [[1,1,-1.04],[.43,1,.31],[.8,.72,1.6],[0,1,.54]]){
   Object.assign(s,{sail,rig})
   Object.assign(c,{yaw,zoom:1.23,pitch:.36})
   draw(.75)
   const cloth=s.view.userData.sails
   const casts=new Set(cloth.map(x=>x.mesh))
   let shadow=0
   gpu.renderBufferDirect=(eye,scene,geo,material,obj,group)=>{
    if(eye!==cam&&casts.has(obj)&&obj.customDepthMaterial===material)shadow++
    return direct(eye,scene,geo,material,obj,group)
   }
   gpu.render=(world,eye)=>{
    render(world,eye)
    const a=read()
    const saved=cloth.map(({mesh,billow})=>{
     const {geometry,material,customDepthMaterial}=mesh
     mesh.geometry=geometry.clone()
     mesh.material=material.clone()
     mesh.customDepthMaterial=undefined
     const {position:v,dropLength:drop}=mesh.geometry.attributes
     const {x:t,y:scale,z:at,w:fore}=billow
     for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i),z=v.getZ(i),h=drop.getX(i),span=z-at
      v.setXYZ(i,x+span*.026*Math.sin(t*1.9+span*.28+y*.31)*scale*fore,
       y+h-h*scale,z+.035*Math.sin(t*2+x+h)*h*scale)
     }
     return ()=>{
      mesh.geometry.dispose();mesh.material.dispose()
      Object.assign(mesh,{geometry,material,customDepthMaterial})
     }
    })
    render(world,eye)
    const b=read()
    for(const restore of saved)restore()
    let changed=0,diff=0
    for(let i=0;i<a.length;i+=4){
     const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
     if(delta>20)changed++
     diff+=delta
    }
    result.push({sail,rig,shadow,changed,fraction:4*changed/a.length,mean:4*diff/a.length})
   }
   draw()
   gpu.render=render
   gpu.renderBufferDirect=direct
  }
  if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL error')
  return result
 })
 console.log(comparisons)
 assert.equal(comparisons.length,4)
 for(const r of comparisons)assert.ok(r.shadow>0&&r.fraction<.002&&r.mean<.35)
}).catch(e=>{console.error(e);process.exitCode=1})
